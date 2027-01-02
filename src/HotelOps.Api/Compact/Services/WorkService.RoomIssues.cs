using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;
public sealed partial class WorkService
{
    private sealed record IssueData(string Kind,long? ItemId,string ObjectName,decimal Quantity=1,string Impact="READINESS",long? CleaningWorkId=null,long? DetectedByUserId=null,bool Reusable=false,MissingDirtySource[]? DirtySources=null,bool GeneralIssue=false,
        [property:System.Text.Json.Serialization.JsonIgnore(Condition=System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)] long[]? AssetIds=null);
    private Task<bool> IsRoomIssue(long id,CancellationToken ct)=>db.WorkEvents.AnyAsync(e=>e.WorkId==id&&(e.EventType=="ROOM_ISSUE_REPORTED"||e.EventType=="LEGACY_ROOM_ISSUE_RECOVERED"),ct);
    private async Task<IssueData> IssueInfo(long id,CancellationToken ct) => JsonSerializer.Deserialize<IssueData>(
        await db.WorkEvents.Where(e=>e.WorkId==id&&(e.EventType=="ROOM_ISSUE_REPORTED"||e.EventType=="LEGACY_ROOM_ISSUE_RECOVERED")).Select(e=>e.SnapshotJson).SingleAsync(ct)
        ?? throw new ApiException(409,"ROOM_ISSUE_DATA_MISSING"))!;
    private Task<string?> IssueStage(long id,CancellationToken ct)=>db.WorkEvents.Where(e=>e.WorkId==id&&e.EventType.StartsWith("ROOM_ISSUE_"))
        .OrderByDescending(e=>e.WorkEventId).Select(e=>e.EventType).FirstOrDefaultAsync(ct);

    private sealed class DamageReport
    {
        public long WorkId { get; init; }
        public long? AssetId { get; init; }
        public required string Title { get; init; }
    }

    private IQueryable<DamageReport> OpenAssetDamage(long branch,long roomId)=>
        db.WorkItems.AsNoTracking().Where(w=>w.BranchId==branch&&w.RoomId==roomId&&w.Kind=="INCIDENT"
            &&w.Status!="CANCELLED"&&w.Status!="CLOSED"
            &&db.WorkEvents.Any(e=>e.WorkId==w.WorkId&&(e.EventType=="LEGACY_ROOM_ISSUE_RECOVERED"
                ||e.EventType=="ROOM_ISSUE_REPORTED"&&e.SnapshotJson!=null&&e.SnapshotJson.Contains("\"Kind\":\"BROKEN\""))))
            .Select(w=>new DamageReport{
                WorkId=w.WorkId,Title=w.Title,
                // A separate replacement keeps the original asset on the incident for history.
                AssetId=db.WorkItems.Where(m=>m.ParentWorkId==w.WorkId&&m.BranchId==branch&&m.RoomId==roomId
                        &&m.Kind=="MAINTENANCE"&&m.Status!="CANCELLED")
                    .OrderByDescending(m=>m.WorkId).Select(m=>m.AssetId).FirstOrDefault()??w.AssetId
            });

    private async Task<DamageReport?> ActiveDamageReport(Asset asset,CancellationToken ct)=>
        await OpenAssetDamage(asset.BranchId,asset.RoomId!.Value).Where(w=>w.AssetId==asset.AssetId)
            .OrderByDescending(w=>w.WorkId).FirstOrDefaultAsync(ct)
        ??(await OpenMergedDamage(asset.BranchId,asset.RoomId.Value,ct)).Where(d=>d.AssetIds.Contains(asset.AssetId))
            .Select(d=>new DamageReport{WorkId=d.WorkId,AssetId=asset.AssetId,Title=d.Title}).FirstOrDefault();

    internal async Task<long?> ActiveDamageReportId(Asset asset,CancellationToken ct)=>
        (await ActiveDamageReport(asset,ct))?.WorkId;

    private void BlockRoomForIssue(Room room,long workId,string title)
    {
        db.RoomBlocks.Add(new RoomBlock{RoomId=room.RoomId,BranchId=room.BranchId,SourceWorkId=workId,
            Reason=title,BlockedBy=actor.Id,BlockedAt=Now});
        db.Entry(room).Property(r=>r.Code).IsModified=true;
    }

    public static string GeneralIssueTitle(string note,string roomCode)
    {
        var description=string.Join(" ",note.Split((char[]?)null,StringSplitOptions.RemoveEmptyEntries));
        var suffix=$" · Phòng {roomCode}";
        var limit=250-suffix.Length;
        if(description.Length<=limit)return description+suffix;
        var end=limit-1;
        if(char.IsHighSurrogate(description[end-1]))end--;
        return description[..end]+"…"+suffix;
    }

    public async Task<object> CreateRoomIssue(RoomIssueCreateRequest request,CancellationToken ct)
    {
        if(request.Photo==null)return await atomic.Run(()=>CreateRoomIssueCore(request,ct),ct);
        var root=cleaningEvidenceRoot??throw new ApiException(500,"EVIDENCE_STORAGE_UNAVAILABLE");
        var path=Path.Combine(root,Guid.NewGuid().ToString("N"));
        try{
            return await atomic.Run(()=>CreateRoomIssueCore(request,ct,photoPath:path),ct);
        }catch{
            if(File.Exists(path))File.Delete(path);
            throw;
        }
    }
    // Asset changes and registrations hold the room supply lock for the whole transaction.
    internal async Task<long> ReportAssetDamage(Asset asset, string reason, Guid key, CancellationToken ct)
    {
        await access.RequireRolePermission("OPERATION_MANAGER", "ASSET_MANAGE", asset.BranchId, ct);
        Output.Require(db.Database.CurrentTransaction != null && asset.RoomId != null && asset.ConditionCode == "FAULTY",
            "ROOM_ISSUE_OBJECT_NOT_IN_ROOM");
        var active = await ActiveDamageReport(asset, ct);
        if (active != null)
        {
            if (!await db.RoomBlocks.AnyAsync(b => b.BranchId == asset.BranchId && b.RoomId == asset.RoomId
                && b.SourceWorkId == active.WorkId && b.ReleasedAt == null, ct))
            {
                var room = await db.Rooms.SingleAsync(r => r.RoomId == asset.RoomId && r.BranchId == asset.BranchId, ct);
                BlockRoomForIssue(room, active.WorkId, active.Title);
                audit.Add("WorkItem", active.WorkId, "RESTORE_ROOM_BLOCK", asset.BranchId,
                    after: new { room.RoomId, asset.AssetId }, key: key);
            }
            return active.WorkId;
        }
        var prefix = $"ROOM_ISSUE_{asset.BranchId}_";
        var defaultCode = RoomIssueCode(asset.BranchId, "BROKEN");
        var type = await db.ReferenceValues.AsNoTracking()
            .Where(t => t.Kind == "WORK_CATEGORY" && t.IsActive && t.Code.StartsWith(prefix) && t.Code.EndsWith("_BROKEN"))
            .OrderByDescending(t => t.Code == defaultCode).ThenBy(t => t.SortOrder).ThenBy(t => t.ReferenceId)
            .FirstOrDefaultAsync(ct) ?? throw new ApiException(409, "ROOM_ISSUE_TYPE_INVALID");
        var impact = IssueImpacts(type.SettingsJson).Where(i => i.IsActive && i.Code is "READINESS" or "SAFETY")
            .OrderByDescending(i => i.Code == "READINESS").FirstOrDefault()
            ?? throw new ApiException(409, "ROOM_ISSUE_IMPACT_UNAVAILABLE");
        var request = new RoomIssueCreateRequest(asset.BranchId, asset.RoomId!.Value, type.ReferenceId,
            asset.AssetId, null, "", key, reason, Impact: impact.Code);
        var result = (ResourceDto)await CreateRoomIssueCore(request, ct, checkRoomVersion: false, assetChange: asset);
        return Convert.ToInt64(result.Fields["workId"]);
    }


    private async Task<object> CreateRoomIssueCore(RoomIssueCreateRequest request,CancellationToken ct,bool checkRoomVersion=true,string? photoPath=null,Asset? assetChange=null,
        RoomIssueBatchLine[]? merged=null,bool nameObject=false){
        var housekeeper=false;
        var receptionist=false;
        if(assetChange==null){
            await access.Require("IR_CREATE",request.BranchId,true,ct);
            Output.Require(!await access.HasRole("OPERATION_MANAGER",request.BranchId,ct),"OM_REQUEST_READ_ONLY",403);
            housekeeper=await access.HasRole("HK_STAFF",request.BranchId,ct);
            receptionist=await access.HasRole("RECEPTION",request.BranchId,ct);
            if(receptionist)Output.Require(await RoomService.ReceptionOnShift(db,actor.Id,clock,request.BranchId,ct),"RECEPTION_NOT_ON_SHIFT",403);
            Output.Require(housekeeper||receptionist||await access.HasRole("HOUSEKEEPING_SUPERVISOR",request.BranchId,ct),"ROOM_REPORTER_REQUIRED",403);
        }
        Output.Key(request.OperationKey);
        await StaffSupplyService.Lock(db,ct);
        // Replays compare the image digest without copying image data into the audit log.
        var photoHash=request.Photo==null?null:System.Security.Cryptography.SHA256.HashData(request.Photo);
        object auditPayload=photoHash==null?request:new{Report=request with{Photo=null},PhotoSha256=photoHash};
        if(merged!=null)auditPayload=new{Report=auditPayload,Lines=merged};
        var reportPayload=JsonSerializer.Serialize(auditPayload);
        var previousReport=await db.AuditLogs.AsNoTracking().SingleOrDefaultAsync(a=>a.ActorUserId==actor.Id&&a.OperationKey==request.OperationKey&&a.Action=="CREATE_ROOM_ISSUE",ct);
        if(previousReport!=null){
            Output.Require(previousReport.AfterJson==reportPayload,"IDEMPOTENCY_KEY_REUSED");
            var existing=await db.WorkItems.SingleAsync(w=>w.WorkId==long.Parse(previousReport.EntityKey)&&w.BranchId==request.BranchId,ct);
            return (object)Output.Record(existing);
        }
        var detectedBy=request.DetectedByUserId??actor.Id;
        await access.Eligible(detectedBy,request.BranchId,ct);
        Output.Require(!await db.WorkEvents.AnyAsync(e=>e.ActorUserId==actor.Id&&e.OperationKey==request.OperationKey,ct),"OPERATION_ALREADY_APPLIED");
        var room=await db.Rooms.SingleOrDefaultAsync(r=>r.RoomId==request.RoomId&&r.BranchId==request.BranchId&&r.IsActive,ct)??throw new ApiException(404,"ROOM_NOT_FOUND");
        if(checkRoomVersion)Output.Version(room.RowVersion,request.RoomRowVersion);
        if(assetChange==null&&!receptionist){
            var context=await db.WorkItems.SingleOrDefaultAsync(w=>w.WorkId==request.CleaningWorkId&&w.BranchId==room.BranchId&&w.RoomId==room.RoomId,ct);
            Output.Require(context!=null&&await CanReportDuringHousekeeping(context,ct),"ROOM_REPORT_EXECUTION_REQUIRED",403);
        }
        Output.Require(request.Quantity>0&&SupplyMath.ValidQuantity(request.Quantity)&&request.Impact is "READINESS" or "SAFETY","ROOM_ISSUE_DETAILS_REQUIRED",400);
        if(housekeeper){
            if(request.CleaningWorkId!=null)await RequireExistingCleaningExecution(request.CleaningWorkId.Value,request.BranchId,ct);
            Output.Require(request.CleaningWorkId!=null&&await db.WorkItems.AnyAsync(w=>w.WorkId==request.CleaningWorkId&&w.BranchId==room.BranchId&&w.RoomId==room.RoomId&&w.TurnoverNo==room.TurnoverNo
                &&(w.Kind=="CLEANING"||w.Kind=="REWORK")&&db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE"),ct),"ROOM_REPORT_REQUIRES_ASSIGNED_WORK",403);
        }
        var type=await db.ReferenceValues.AsNoTracking().SingleOrDefaultAsync(r=>r.ReferenceId==request.TypeId&&r.Kind=="WORK_CATEGORY"&&r.IsActive,ct);
        Output.Require(type!=null&&IsRoomIssueType(type.Code,room.BranchId),"ROOM_ISSUE_TYPE_INVALID",400);
        Output.Require(IssueImpacts(type!.SettingsJson).Any(i=>i.Code==request.Impact&&i.IsActive),"ROOM_ISSUE_IMPACT_UNAVAILABLE",400);
        // Reporting identifies the room and object; notes are optional even for
        // older type configurations that previously required them.
        // Reception can report a room spare; asset and item custody shortages stay with housekeeping.
        Output.Require(!receptionist||type!.Code.EndsWith("_BROKEN")||request.GeneralIssue&&request.ItemId!=null,"RECEPTION_DAMAGE_REPORT_ONLY",403);
        var reportName = !receptionist ? type!.Name
            : type!.Code.EndsWith("_MISSING", StringComparison.Ordinal) ? "Sự cố tài sản" : "Sự cố kỹ thuật";
        // A spare's name and count describe the observation. Only recorded items can affect room custody.
        string? spareName = null, spareTitle = null;
        if (request.GeneralIssue && request.ItemId is long spareId)
        {
            var missing = type!.Code.EndsWith("_MISSING", StringComparison.Ordinal);
            Output.Require(request.AssetId == null && (receptionist
                ? missing && request.CleaningWorkId == null
                : request.CleaningWorkId != null && await access.HasRole("HOUSEKEEPING_SUPERVISOR", room.BranchId, ct)), "ROOM_REPORTER_REQUIRED", 403);
            RoomIssueBatchLine[] spares = merged ?? [new(spareId, null, request.Quantity, true)];
            Output.Require(spares.All(s => decimal.Truncate(s.Quantity) == s.Quantity), "SUPPLY_WHOLE_QUANTITY_REQUIRED", 400);
            // Reception has no cleaning custody to report against, so every branch spare is available.
            var recorded = receptionist ? db.InventoryItems.Where(_ => false)
                : missing ? ReplacedItems(room.BranchId, await MissingSourceCleaning(room.BranchId, room.RoomId, request.CleaningWorkId, ct))
                : ReusableItemsInRoom(room.BranchId, room.RoomId);
            var spareIds = spares.Select(s => s.ItemId!.Value).ToArray();
            var names = await RoomSpareItems(room.BranchId).Where(i => spareIds.Contains(i.ItemId) && !recorded.Any(r => r.ItemId == i.ItemId))
                .ToDictionaryAsync(i => i.ItemId, i => i.Name, ct);
            Output.Require(names.Count == spares.Length, "ROOM_SPARE_UNAVAILABLE");
            spareName = string.Join(", ", spares.Select(s => names[s.ItemId!.Value]));
            var description = string.Join("\n", spares.Select(s => $"{reportName} · {names[s.ItemId!.Value]} × {s.Quantity:0}"));
            // The count stays in the report body; the title names only the item, or the kind of issue when there are several.
            spareTitle = merged != null ? MergedIssueName(!missing) : $"{reportName} · {spareName} {request.Note}";
            if (!string.IsNullOrWhiteSpace(request.Note)) description += "\n" + request.Note.Trim();
            Output.Require(description.Length <= 2000, "ROOM_SPARE_NOTE_TOO_LONG", 400);
            request = request with { ItemId = null, Note = description };
        }
        var broken = type!.Code.EndsWith("_BROKEN", StringComparison.Ordinal);
        Output.Require(request.GeneralIssue
            ? request.AssetId == null && request.ItemId == null && (spareName != null || broken && request.Quantity == 1)
            : (request.AssetId!=null)!=(request.ItemId!=null),"ROOM_ISSUE_OBJECT_REQUIRED",400);
        if(request.GeneralIssue)Output.Reason(request.Note);
        await StaffSupplyService.Lock(db,ct);
        var reusable=request.ItemId!=null&&await db.ItemLifecycleProfiles.AnyAsync(p=>p.BranchId==room.BranchId&&p.ItemId==request.ItemId&&p.Classification=="REUSABLE",ct);
        Output.Require(!type!.Code.EndsWith("_BROKEN")||request.AssetId!=null||reusable||request.GeneralIssue,"ROOM_ISSUE_BROKEN_OBJECT_REQUIRED",400);
        string? objectName=request.GeneralIssue ? spareName ?? "Sự cố chung trong phòng" : null;
        if(request.AssetId!=null)objectName=await db.Assets.Where(a=>a.AssetId==request.AssetId&&a.RoomId==room.RoomId&&a.BranchId==room.BranchId&&a.IsActive&&a.RetiredAt==null).Select(a=>a.Name).SingleOrDefaultAsync(ct);
        long[]? assetIds=request.AssetId!=null?merged?.Select(l=>l.AssetId!.Value).ToArray():null;
        if(assetIds!=null){
            var names=await db.Assets.Where(a=>assetIds.Contains(a.AssetId)&&a.RoomId==room.RoomId&&a.BranchId==room.BranchId&&a.IsActive&&a.RetiredAt==null)
                .ToDictionaryAsync(a=>a.AssetId,a=>a.Name,ct);
            Output.Require(names.Count==assetIds.Length,"ROOM_ISSUE_OBJECT_NOT_IN_ROOM",409);
            objectName=string.Join(", ",assetIds.Select(id=>names[id]));
        }
        else if(request.ItemId!=null)objectName=(await RoomIssuedItems(room.BranchId,room.RoomId,ct)).FirstOrDefault(i=>i.ItemId==request.ItemId)?.Name;
        var assessedConsumable=type!.Code.EndsWith("_MISSING")&&request.ItemId!=null&&
            await db.ItemLifecycleProfiles.AnyAsync(p=>p.BranchId==room.BranchId&&p.ItemId==request.ItemId&&p.Classification=="CONSUMABLE",ct);
        MissingDirtySource[]? dirtySources=null;
        if(type!.Code.EndsWith("_MISSING")&&request.AssetId!=null){
            Output.Require(request.Quantity==1,"ASSET_QUANTITY_MUST_BE_ONE",400);
            Output.Require(!await db.WorkItems.AnyAsync(w=>w.BranchId==room.BranchId&&w.AssetId==request.AssetId&&w.Kind=="INCIDENT"&&w.Status!="CANCELLED"
                &&db.WorkEvents.Any(e=>e.WorkId==w.WorkId&&e.EventType=="ROOM_ISSUE_REPORTED"&&e.SnapshotJson!=null&&e.SnapshotJson.Contains("\"Kind\":\"MISSING\"")),ct),"MISSING_ASSET_ALREADY_REPORTED",409);
        }
        if(reusable){
            Output.Require(decimal.Truncate(request.Quantity)==request.Quantity,"SUPPLY_WHOLE_QUANTITY_REQUIRED",400);
            if(type!.Code.EndsWith("_MISSING")){
                var sourceWork=await MissingSourceCleaning(room.BranchId,room.RoomId,request.CleaningWorkId,ct);
                dirtySources=ReusableMissingCustody.Reserve(await ReusableMissingCustody.Available(db,room.BranchId,room.RoomId,sourceWork,request.ItemId!.Value,ct),request.Quantity);
            }else await RequireReusableReportQuantity(room.BranchId,room.RoomId,request.ItemId!.Value,request.Quantity,ct);
            objectName=await db.InventoryItems.Where(i=>i.ItemId==request.ItemId&&i.IsActive).Select(i=>i.Name).SingleOrDefaultAsync(ct);
        }
        else if(assessedConsumable){
            var outstanding=await RoomIssueQuantityRules.AssessedOutstanding(db,room.BranchId,room.RoomId,request.CleaningWorkId,request.ItemId!.Value,ct);
            var reported=await RoomIssueQuantityRules.Reports(db,room.BranchId,room.RoomId,request.CleaningWorkId,request.ItemId.Value,ct);
            RoomIssueQuantityRules.RequireWithin(request.Quantity,outstanding-reported.Sum(r=>r.Data.Quantity),"ROOM_ISSUE_EXCEEDS_ASSESSED_MISSING");
        }
        else if(type.Code.EndsWith("_MISSING")&&request.ItemId!=null){
            var recorded=await RoomIssueQuantityRules.RecordedRoomQuantity(db,room.BranchId,room.RoomId,request.ItemId.Value,ct);
            var reported=await RoomIssueQuantityRules.Reports(db,room.BranchId,room.RoomId,request.CleaningWorkId,request.ItemId.Value,ct);
            RoomIssueQuantityRules.RequireWithin(request.Quantity,recorded-reported.Sum(r=>r.Data.Quantity),"ROOM_ISSUE_EXCEEDS_RECORDED_ROOM_QUANTITY");
        }
        if(assessedConsumable)objectName=await db.InventoryItems.Where(i=>i.ItemId==request.ItemId).Select(i=>i.Name).SingleAsync(ct);
        Output.Require(objectName!=null,"ROOM_ISSUE_OBJECT_NOT_IN_ROOM",409);
        if(request.AssetId!=null&&type.Code.EndsWith("_BROKEN")){
            long[] reported=assetIds??[request.AssetId.Value];
            Output.Require(!await OpenAssetDamage(room.BranchId,room.RoomId).AnyAsync(w=>w.AssetId!=null&&reported.Contains(w.AssetId.Value),ct)
                &&!(await OpenMergedDamage(room.BranchId,room.RoomId,ct)).Any(d=>d.AssetIds.Any(id=>reported.Contains(id))),"ASSET_DAMAGE_ALREADY_REPORTED");
        }
        long? priorityId=null;
        if(request.SeverityId!=null){
            var severity=await db.ReferenceValues.AsNoTracking().SingleOrDefaultAsync(v=>v.ReferenceId==request.SeverityId&&v.Kind=="SEVERITY"&&v.IsActive,ct);
            Output.Require(severity!=null&&(broken||spareName!=null),"INVALID_SEVERITY",400);
            priorityId=await db.ReferenceValues.AsNoTracking().Where(v=>v.Kind=="PRIORITY"&&v.IsActive&&v.Code==severity!.Code)
                .Select(v=>(long?)v.ReferenceId).SingleOrDefaultAsync(ct);
        }
        var group=type!.Code.EndsWith("_BROKEN")||request.AssetId!=null?"C":"B";
        Output.Require(request.GeneralIssue||reusable||assessedConsumable||request.AssetId!=null||await db.SupplyConfigurations.AnyAsync(c=>c.BranchId==room.BranchId&&c.IsCurrent&&c.IsActive&&c.SupplyGroup==group
            &&c.ItemId==request.ItemId&&c.AssetId==request.AssetId,ct),"ROOM_OBJECT_CLASSIFICATION_REQUIRED",409);
        var work=new WorkItem{BranchId=room.BranchId,RoomId=room.RoomId,TurnoverNo=room.TurnoverNo,Kind="INCIDENT",Status="OPEN",WorkNo=Guid.NewGuid().ToString("N"),
            SeverityId=request.SeverityId,PriorityId=priorityId,
            Title=!string.IsNullOrWhiteSpace(request.Title)?GeneralIssueTitle(nameObject?$"{request.Title} · {objectName}":request.Title,room.Code)
                :assetIds!=null?GeneralIssueTitle(MergedIssueName(true),room.Code)
                :request.GeneralIssue?GeneralIssueTitle(spareTitle??request.Note!,room.Code):$"{reportName} · {objectName} · Phòng {room.Code}",
            Description=request.Note,AssetId=request.AssetId,CategoryId=type.ReferenceId,CreatedBy=actor.Id,CreatedAt=Now};
        Output.Require(work.Title.Length<=250,"TITLE_TOO_LONG",400);
        db.WorkItems.Add(work);await db.SaveChangesAsync(ct);
        if(request.CleaningWorkId!=null)db.WorkLinks.Add(new WorkLink{BranchId=work.BranchId,SourceWorkId=work.WorkId,TargetWorkId=request.CleaningWorkId.Value,Relation="SOURCE",CreatedBy=actor.Id,CreatedAt=Now});
        Event(work,"ROOM_ISSUE_REPORTED",request.OperationKey,request.Note,null);
        // Keep the selected category and impact. General reports use the room workflow even for a reported shortage.
        var generalOrDamage = request.GeneralIssue || broken;
        var info = new IssueData(generalOrDamage ? "BROKEN" : "MISSING", request.ItemId, objectName!, request.Quantity,
            request.Impact, request.CleaningWorkId, detectedBy, reusable, dirtySources, request.GeneralIssue, assetIds);
        db.WorkEvents.Local.Single(e=>e.WorkId==work.WorkId&&e.EventType=="ROOM_ISSUE_REPORTED").SnapshotJson=JsonSerializer.Serialize(info);
        // The report blocks release until independent inspection, without falsifying the current cleaning result.
        BlockRoomForIssue(room,work.WorkId,work.Title);
        if(request.Photo is { } photo&&photoPath!=null){
            var png=photo.Length>0&&photo[0]==137;
            var mime=png?"image/png":"image/jpeg";
            EvidenceService.ValidateCleaningImage(photo,mime);
            Directory.CreateDirectory(Path.GetDirectoryName(photoPath)!);
            await File.WriteAllBytesAsync(photoPath,photo,ct);
            var attachment=new Attachment{
                BranchId=work.BranchId,WorkId=work.WorkId,StorageKey=Path.GetFileName(photoPath),
                OriginalName=png?"su-co.png":"su-co.jpg",MimeType=mime,ByteLength=photo.Length,Sha256=photoHash!,UploadedBy=actor.Id
            };
            db.Attachments.Add(attachment);
            await db.SaveChangesAsync(ct);
            audit.Add("Attachment",attachment.AttachmentId,"UPLOAD",work.BranchId,after:new{work.WorkId});
        }
        audit.Add("WorkItem",work.WorkId,"CREATE_ROOM_ISSUE",work.BranchId,null,auditPayload,request.OperationKey);
        var reporterRole = assetChange != null ? "OPERATION_MANAGER" : housekeeper ? "HK_STAFF"
            : receptionist ? "RECEPTION" : "HOUSEKEEPING_SUPERVISOR";
        var toStore = reusable && dirtySources == null;
        // Reception sends room spares and general issues to housekeeping; damaged room assets go to maintenance.
        var directMaintenance = generalOrDamage && !reusable && !(receptionist && request.GeneralIssue);
        if (directMaintenance)
        {
            // Damage reports enter the maintenance queue immediately. Keep a
            // dedicated stage event so the maintenance lead can create the
            // repair without a housekeeping approval step.
            Event(work, "ROOM_ISSUE_REPAIR_REQUESTED", Guid.NewGuid(), request.Note, work.Status);
        }
        // Loss of an asset or used stock requires a separate verifier. Reusable replacements go straight to the store.
        var confirmOnReport = !directMaintenance && reporterRole == "HOUSEKEEPING_SUPERVISOR" && !reusable && spareName == null
            && (generalOrDamage || request.AssetId == null && dirtySources == null)
            && await CanConfirmOnReport(work.BranchId, ct);
        if (!confirmOnReport)
            await NotifyIssueRole(work,directMaintenance?"MAINTENANCE_SUPERVISOR":toStore?"STOREKEEPER":"HOUSEKEEPING_SUPERVISOR",
                directMaintenance?"ROOM_ISSUE_REPAIR_REQUESTED":"ROOM_ISSUE_REPORTED",request.OperationKey,ct);
        await db.SaveChangesAsync(ct);
        await requests.RecordDomainTransition(work,generalOrDamage&&!reusable?"ROOM_EQUIPMENT_DAMAGE":"ROOM_DURABLE_ITEM_MISSING",
            directMaintenance?"PENDING_MAINTENANCE_SUPERVISOR":toStore?"PENDING_STOREKEEPER":"PENDING_SUPERVISOR",
            directMaintenance?"MAINTENANCE_SUPERVISOR":toStore?"STOREKEEPER":"HOUSEKEEPING_SUPERVISOR",
            "report",reporterRole,request.OperationKey,request.Note,ct);
        if (confirmOnReport)
            await ConfirmReportedIssue(work, "Giám sát buồng phòng trực tiếp báo sự cố khi kiểm tra phòng.", ct);
        return (object)Output.Record(work);
    }

    private async Task<bool> CanConfirmOnReport(long branch, CancellationToken ct)
    {
        // A reporter without current processing authority can still submit to the supervisor queue.
        try
        {
            await RequireRoomIssueSupervisor(branch, ct);
            await WorkdayAuthority.Require(db, access, actor, clock, branch, "HOUSEKEEPING_SUPERVISOR", ct);
            return true;
        }
        catch (ApiException error) when (error.Status == 403)
        {
            return false;
        }
    }

    private async Task<WorkItem> LoadRoomIssue(long id,CancellationToken ct)
    {
        var work=await db.WorkItems.SingleOrDefaultAsync(w=>w.WorkId==id&&w.Kind=="INCIDENT",ct)??throw new ApiException(404,"WORK_NOT_FOUND");
        Output.Require(await IsRoomIssue(id,ct),"ROOM_ISSUE_REQUIRED",404);
        if(work.AssetId!=null&&(await IssueInfo(id,ct)).Kind=="MISSING"&&await ReplacementManager(work.BranchId,ct))return work;
        if(await access.HasRole("STOREKEEPER",work.BranchId,ct)&&await access.Allows("MR_FULFILL",work.BranchId,ct:ct))
            Output.Require((await IssueInfo(id,ct)).Reusable||await db.WorkEvents.AnyAsync(e=>e.WorkId==id&&e.EventType=="ROOM_ISSUE_MATERIAL_REQUESTED",ct),"ROOM_ISSUE_NOT_ROUTED",403);
        else if(await access.HasRole("HK_STAFF",work.BranchId,ct)||await access.HasRole("RECEPTION",work.BranchId,ct)){
            await access.Require("IR_VIEW",work.BranchId,true,ct);Output.Require(work.CreatedBy==actor.Id||await db.WorkAssignments.AnyAsync(a=>a.WorkId==id&&a.AssigneeUserId==actor.Id&&(a.AssignmentStatus=="ACTIVE"||a.AssignmentStatus=="COMPLETED"),ct),"REQUEST_VISIBILITY_DENIED",403);
        }else await access.Require("INCIDENT_VIEW",work.BranchId,work.CreatedBy==actor.Id,ct);
        return work;
    }
    public async Task<object> RoomIssues(long branch,CancellationToken ct,int? page=null,string? search=null,bool assigned=false)
    {
        Output.Require(page==null||page is >=1 and <=1000000,"PAGE_INVALID",400);
        var store=await access.HasRole("STOREKEEPER",branch,ct)&&await access.Allows("MR_FULFILL",branch,ct:ct);
        var personal=await access.HasRole("HK_STAFF",branch,ct)||await access.HasRole("RECEPTION",branch,ct);
        if(personal)await access.Require("IR_VIEW",branch,true,ct);
        else if(!store)await access.Require("INCIDENT_VIEW",branch,ct:ct);
        var query=db.WorkItems.AsNoTracking().Where(w=>w.BranchId==branch&&w.Kind=="INCIDENT"
            &&w.RoomId!=null&&(!personal||w.CreatedBy==actor.Id||db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id&&(a.AssignmentStatus=="ACTIVE"||a.AssignmentStatus=="COMPLETED")))
            &&(!assigned||w.Status=="IN_PROGRESS"&&db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE"))
            &&(!store||db.WorkEvents.Any(e=>e.WorkId==w.WorkId&&(e.EventType=="ROOM_ISSUE_MATERIAL_REQUESTED"||e.EventType=="ROOM_ISSUE_REPORTED"&&e.SnapshotJson!=null&&e.SnapshotJson.Contains("\"Reusable\":true")))));
        if(!string.IsNullOrWhiteSpace(search)){
            var term=search.Trim();
            query=query.Where(w=>w.Title.Contains(term)||db.Rooms.Any(r=>r.RoomId==w.RoomId&&r.Code.Contains(term)));
        }
        var total=await query.CountAsync(ct);
        query=query.OrderByDescending(w=>w.WorkId);
        if(page!=null)query=query.Skip((page.Value-1)*25).Take(25);
        var rows=await query.Select(w=>new{w.WorkId,w.Title,w.Status,w.RoomId,w.DueAt,
                repairStatus=db.WorkItems.Where(m=>m.ParentWorkId==w.WorkId&&m.BranchId==w.BranchId&&m.Kind=="MAINTENANCE"&&m.Status!="CANCELLED")
                    .OrderByDescending(m=>m.WorkId).Select(m=>m.Status).FirstOrDefault(),
                replacementState=db.WorkItems.Where(m=>m.ParentWorkId==w.WorkId&&m.BranchId==w.BranchId&&m.Kind=="MAINTENANCE"&&m.Status!="CANCELLED")
                    .OrderByDescending(m=>m.WorkId)
                    .Select(m=>db.WorkEvents.Where(e=>e.WorkId==m.WorkId&&e.EventType.StartsWith("REPLACEMENT_"))
                        .OrderByDescending(e=>e.WorkEventId).Select(e=>e.EventType).FirstOrDefault()).FirstOrDefault(),
                legacy=!db.WorkEvents.Any(e=>e.WorkId==w.WorkId&&(e.EventType=="ROOM_ISSUE_REPORTED"||e.EventType=="LEGACY_ROOM_ISSUE_RECOVERED")),
                stage=db.WorkEvents.Where(e=>e.WorkId==w.WorkId&&e.EventType.StartsWith("ROOM_ISSUE_")).OrderByDescending(e=>e.WorkEventId).Select(e=>e.EventType).FirstOrDefault()}).ToArrayAsync(ct);
        return page==null?rows:new{items=rows,total,page=page.Value,pageSize=25};
    }
    public async Task<object> RoomIssueDetail(long id,CancellationToken ct)
    {
        // Pre-workflow incidents remain actionable through their original, permission-checked
        // work lifecycle. Reading them must never manufacture a reporting event or close a block.
        if(!await IsRoomIssue(id,ct)){
            var legacy=await Load(id,"read",ct);
            Output.Require(legacy.Kind=="INCIDENT"&&legacy.RoomId!=null,"ROOM_ISSUE_REQUIRED",404);
            var legacyRoom=await db.Rooms.AsNoTracking().SingleAsync(r=>r.RoomId==legacy.RoomId&&r.BranchId==legacy.BranchId,ct);
            return new{legacy=true,work=Output.Record(legacy),room=new{legacyRoom.Code,rowVersion=Convert.ToBase64String(legacyRoom.RowVersion)},
                canRecover=legacy.Status=="OPEN"&&await access.HasRole("HOUSEKEEPING_SUPERVISOR",legacy.BranchId,ct)&&await access.Allows("IR_PROCESS",legacy.BranchId,ct:ct)
                    &&!await access.HasRole("OPERATION_MANAGER",legacy.BranchId,ct)&&!await access.HasRole("OWNER",legacy.BranchId,ct)
                    &&!await db.RequestWorkflows.AnyAsync(w=>w.WorkId==id,ct)
                    &&!await db.WorkItems.AnyAsync(w=>w.ParentWorkId==id&&w.Kind=="MAINTENANCE"&&w.Status!="CANCELLED",ct)
                    &&!await db.WorkAssignments.AnyAsync(a=>a.WorkId==id&&a.AssignmentStatus=="ACTIVE",ct),
                assets=await db.Assets.AsNoTracking().Where(a=>a.RoomId==legacy.RoomId&&a.BranchId==legacy.BranchId&&a.IsActive&&a.RetiredAt==null).OrderBy(a=>a.Name).Select(a=>new{a.AssetId,a.Name}).ToArrayAsync(ct)};
        }
        var work=await LoadRoomIssue(id,ct);var info=await IssueInfo(id,ct);var stage=await IssueStage(id,ct);
        var canViewHistory=await access.HasRole("OPERATION_MANAGER",work.BranchId,ct);
        var canCreateRepair=stage=="ROOM_ISSUE_REPAIR_REQUESTED" && (await UnassignedRoomRework(id).AnyAsync(ct)
            ||!await db.WorkItems.AnyAsync(w=>w.ParentWorkId==id&&w.Kind=="MAINTENANCE"&&w.Status!="CLOSED"&&w.Status!="CANCELLED",ct));
        var room=await db.Rooms.AsNoTracking().SingleAsync(r=>r.RoomId==work.RoomId,ct);
        var severity=await db.ReferenceValues.AsNoTracking().Where(v=>v.ReferenceId==work.SeverityId).Select(v=>v.Name).SingleOrDefaultAsync(ct);
        var priority=await db.ReferenceValues.AsNoTracking().Where(v=>v.ReferenceId==work.PriorityId).Select(v=>v.Name).SingleOrDefaultAsync(ct);
        var isBlocked=await db.RoomBlocks.AnyAsync(b=>b.SourceWorkId==id&&b.ReleasedAt==null,ct);
        var workflowAccess = await RequestWorkflowVisibility.CanRead(db,access,actor.Id,id,Now,ct);
        var canReadPhotos = workflowAccess != false;
        var independentVerifier = work.CreatedBy != actor.Id && info.DetectedByUserId != actor.Id;
        var lead=await access.HasRole("MAINTENANCE_SUPERVISOR",work.BranchId,ct)&&await access.Allows("MAINTENANCE_ASSIGN",work.BranchId,ct:ct);
        var canReviewRepair=stage=="ROOM_ISSUE_REPAIR_REVIEW"&&canReadPhotos&&await access.HasRole("MAINTENANCE_SUPERVISOR",work.BranchId,ct)
            &&await access.Allows("MAINTENANCE_REVIEW",work.BranchId,ct:ct)&&!await PerformedRoomRepair(id,ct)
            &&!await access.HasRole("OWNER",work.BranchId,ct)&&await requests.CanHandleRepairReview(id,ct);
        var priorities=lead&&canCreateRepair
            ?await db.ReferenceValues.AsNoTracking().Where(v=>v.Kind=="PRIORITY"&&v.IsActive)
                .OrderBy(v=>v.SortOrder).ThenBy(v=>v.ReferenceId).Select(v=>new{v.ReferenceId,v.Name}).ToArrayAsync(ct)
            :[];
        return new{work=Output.Record(work),info,stage,canCreateRepair,severity,priority,isBlocked,isOccupied=room.OperationalStatus=="OCCUPIED",canRequestInspection=stage=="ROOM_ISSUE_MATERIAL_REQUESTED"&&await access.HasRole("HOUSEKEEPING_SUPERVISOR",work.BranchId,ct)&&await access.Allows("INSPECTION_PERFORM",work.BranchId,ct:ct)&&await MaterialDelivered(await CurrentIssueMaterial(id,ct),ct),canReplaceMaterial=stage=="ROOM_ISSUE_MATERIAL_REQUESTED"&&await CanReplaceMaterial(id,ct),room=new{room.Code,rowVersion=Convert.ToBase64String(room.RowVersion)},
            canIssueReusable=info.Reusable&&info.DirtySources==null&&stage is "ROOM_ISSUE_REPORTED" or "ROOM_ISSUE_REPLACEMENT_REOPENED"&&await access.HasRole("STOREKEEPER",work.BranchId,ct)&&await access.Allows("MR_FULFILL",work.BranchId,ct:ct),
            canReconcileRepair=await CanReconcileReplacement(work,info,stage,ct),
            canReviewReusable=info.Reusable&&stage=="ROOM_ISSUE_INSPECTION_REQUESTED"&&await access.HasRole("HOUSEKEEPING_SUPERVISOR",work.BranchId,ct)&&await access.Allows("INSPECTION_PERFORM",work.BranchId,ct:ct),
            canVerifyMissingReusable=independentVerifier&&info.DirtySources!=null&&stage=="ROOM_ISSUE_REPORTED"&&await access.HasRole("HOUSEKEEPING_SUPERVISOR",work.BranchId,ct)&&await access.Allows("INSPECTION_PERFORM",work.BranchId,ct:ct),
            canVerifyMissingAsset=independentVerifier&&work.AssetId!=null&&info.Kind=="MISSING"&&(stage is "ROOM_ISSUE_REPORTED" or "ROOM_ISSUE_ASSET_PURCHASE_REJECTED")&&await access.HasRole("HOUSEKEEPING_SUPERVISOR",work.BranchId,ct)&&await access.Allows("INSPECTION_PERFORM",work.BranchId,ct:ct),
            canDecideMissingAssetPurchase=work.AssetId!=null&&info.Kind=="MISSING"&&stage=="ROOM_ISSUE_ASSET_PURCHASE_REQUESTED"&&await ReplacementManager(work.BranchId,ct),
            canRecordMissingAssetDelivery=work.AssetId!=null&&info.Kind=="MISSING"&&(stage is "ROOM_ISSUE_ASSET_PURCHASE_APPROVED" or "ROOM_ISSUE_ASSET_DELIVERY_REJECTED")&&await ReplacementManager(work.BranchId,ct),
            canInspectMissingAssetDelivery=work.AssetId!=null&&info.Kind=="MISSING"&&stage=="ROOM_ISSUE_ASSET_DELIVERED"&&await access.HasRole("HOUSEKEEPING_SUPERVISOR",work.BranchId,ct)&&await access.Allows("INSPECTION_PERFORM",work.BranchId,ct:ct),
            replacementAssetId=work.AssetId!=null&&info.Kind=="MISSING"?await DeliveredMissingAsset(id,ct):null,
            replacementAssets=work.AssetId!=null&&info.Kind=="MISSING"?await MissingReplacementOptions(work,ct):[],
            reusableRemedy=info.Reusable?await ReusableRemedy(work,info,ct):null,
            head=false,investigation=await Investigation(id,ct),reporterUserId=work.CreatedBy,
            reporterName=await db.Users.AsNoTracking().Where(u=>u.UserId==work.CreatedBy).Select(u=>u.FullName).SingleAsync(ct),
            reporterDepartment=await (from m in db.Memberships.AsNoTracking() join d in db.Departments on m.DepartmentId equals d.DepartmentId
                where m.UserId==work.CreatedBy&&m.BranchId==work.BranchId&&m.Kind=="EMPLOYMENT"&&m.ValidFrom<=work.CreatedAt&&(m.ValidTo==null||m.ValidTo>work.CreatedAt)
                orderby m.MembershipId descending select d.Name).FirstOrDefaultAsync(ct),
            housekeeping=await HousekeepingRemedy(work,info,stage,ct),
            detectedByName=await db.Users.AsNoTracking().Where(u=>u.UserId==info.DetectedByUserId).Select(u=>u.FullName).SingleOrDefaultAsync(ct),
            people=await access.HasRole("HOUSEKEEPING_SUPERVISOR",work.BranchId,ct)||await access.HasRole("MAINTENANCE_SUPERVISOR",work.BranchId,ct)?await IncidentPeople(work.BranchId,ct):[],
            supervisor=await access.HasRole("HOUSEKEEPING_SUPERVISOR",work.BranchId,ct)&&await access.Allows("INSPECTION_PERFORM",work.BranchId,ct:ct),
            lead,priorities,canReviewRepair,canReadWorkflow=workflowAccess==true,
            repairReport=canReviewRepair||canReadPhotos&&await access.HasRole("MAINTENANCE_SUPERVISOR",work.BranchId,ct)
                &&await access.Allows("MAINTENANCE_VIEW",work.BranchId,ct:ct) ? await RoomRepairReport(work,ct) : null,
            photos=canReadPhotos?await db.Attachments.AsNoTracking().Where(a=>a.WorkId==id&&a.BranchId==work.BranchId&&a.InvalidatedAt==null
                &&(a.MimeType=="image/jpeg"||a.MimeType=="image/png")).Select(a=>a.AttachmentId).ToArrayAsync(ct):[],
            store=await access.HasRole("STOREKEEPER",work.BranchId,ct)&&await access.Allows("MR_FULFILL",work.BranchId,ct:ct),
            maintenance=await db.WorkItems.AsNoTracking().Where(w=>w.ParentWorkId==id&&w.Kind=="MAINTENANCE").OrderByDescending(w=>w.WorkId).Select(w=>new{w.WorkId,w.Title,w.Status,w.Result,
                replacementState=db.WorkEvents.Where(e=>e.WorkId==w.WorkId&&e.EventType.StartsWith("REPLACEMENT_"))
                    .OrderByDescending(e=>e.WorkEventId).Select(e=>e.EventType).FirstOrDefault(),
                externalRepair=db.WorkEvents.Any(e=>e.WorkId==w.WorkId&&e.EventType=="EXTERNAL_REPAIR_ACCEPTED"),
                currentAssignee=db.WorkAssignments.Any(a=>a.WorkId==w.WorkId&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE"),
                technicalReviewed=db.WorkEvents.Any(e=>e.WorkId==w.WorkId&&e.EventType=="TECHNICAL_REVIEW_PASSED"&&e.OccurredAt>=w.CompletedAt)}).ToArrayAsync(ct),
            materials=await db.InventoryDocuments.AsNoTracking().Where(d=>d.SourceWorkId==id&&d.Kind=="MATERIAL_REQUEST").Select(d=>new{d.DocumentId,d.Status}).ToArrayAsync(ct),
            currentReason=await db.WorkEvents.AsNoTracking().Where(e=>e.WorkId==id&&e.EventType==stage)
                .OrderByDescending(e=>e.WorkEventId).Select(e=>e.Reason).FirstOrDefaultAsync(ct),
            events=canViewHistory ? await db.WorkEvents.AsNoTracking().Where(e=>e.WorkId==id&&(e.EventType.StartsWith("ROOM_ISSUE_")||e.EventType=="LEGACY_ROOM_ISSUE_RECOVERED"||e.EventType=="REPLACEMENT_RECONCILED")).OrderByDescending(e=>e.WorkEventId)
                .Select(e=>new{e.EventType,e.Reason,e.OccurredAt,e.FromStatus,e.ToStatus,
                    actor=db.Users.Where(u=>u.UserId==e.ActorUserId).Select(u=>u.FullName).FirstOrDefault(),
                    role=(from h in db.RequestWorkflowEvents join role in db.Roles on h.ActorRoleId equals role.RoleId
                          where h.WorkId==id&&h.OperationKey==e.OperationKey&&h.ActorUserId==e.ActorUserId
                          select role.Name).FirstOrDefault()}).ToArrayAsync(ct) : []};
    }
    private async Task<string> NotifyIssueRole(WorkItem work,string code,string type,Guid key,CancellationToken ct,string? wording=null)
    {
        var users=await (from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.RoleId join u in db.Users on ur.UserId equals u.UserId
            where r.Code==code&&r.IsActive&&ur.BranchId==work.BranchId&&ur.RevokedAt==null&&ur.AssignedAt<=Now&&(ur.ExpiresAt==null||ur.ExpiresAt>Now)
                &&u.AccountStatus=="ACTIVE"&&u.EmploymentStatus=="ACTIVE"&&u.DeletedAt==null
                &&db.Memberships.Any(m=>m.UserId==u.UserId&&m.BranchId==work.BranchId&&m.Kind=="BRANCH_ACCESS"&&m.ValidFrom<=Now&&(m.ValidTo==null||m.ValidTo>Now)) select u.UserId).Distinct().ToArrayAsync(ct);
        var name=await db.Users.AsNoTracking().Where(u=>u.UserId==actor.Id).Select(u=>u.FullName).SingleAsync(ct);
        var title=NotificationText.RoomIssue(wording??type,name,work.Title);
        foreach(var user in users)notifications.Add(work.BranchId,user,type,title,work.WorkId,null,key,true);
        return title;
    }
}
