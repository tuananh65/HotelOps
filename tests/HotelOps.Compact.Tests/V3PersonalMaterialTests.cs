using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class PersonalKitDatabaseFactAttribute : FactAttribute
{
    public PersonalKitDatabaseFactAttribute()
    {
        if(string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_V3_KIT_TEST"))
            ||Environment.GetEnvironmentVariable("HOTELOPS_V3_KIT_TEST")!=Environment.GetEnvironmentVariable("HOTELOPS_V3_TEST"))
            Skip="Requires an explicitly isolated V3 + Dispatch + Cycle baseline; set both test connections to that fixture. No schema provisioning.";
    }
}

public sealed partial class V3IntegrationTests
{
    private static RequestWorkflowService PersonalRequests(Fixture f)=>new(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,f.Supplies,f.Documents,f.Notifications);

    // The authorized fixture must provide real on-duty recipients and, when configured,
    // an explicit eligible LINEN type. Do not invent a type, grant, or fallback recipient.
    private static (long Recipient,long? Type) LinenFixtureRoute(JsonElement options)
    {
        var context=options.GetProperty("coordination");
        var recipients=context.GetProperty("linenRecipients").EnumerateArray().Select(r=>r.GetProperty("UserId").GetInt64()).ToArray();
        Assert.NotEmpty(recipients);
        if(!context.GetProperty("linenConfigured").GetBoolean())return (recipients[0],null);
        var types=context.GetProperty("linenTypes").EnumerateArray().ToArray();
        Assert.NotEmpty(types);
        var type=types[0];
        var recipient=type.GetProperty("RecipientIds").EnumerateArray().Select(r=>r.GetInt64()).First(recipients.Contains);
        return (recipient,type.GetProperty("ReferenceId").GetInt64());
    }

    private static async Task<long?> AssertLinenSourceLink(Fixture f,JsonElement result)
    {
        var linen=Assert.Single(result.GetProperty("groups").EnumerateArray(),g=>g.GetProperty("Purpose").GetString()=="LINEN");
        Assert.Equal("document",linen.GetProperty("Resource").GetString());
        var documentId=linen.GetProperty("DocumentId").GetInt64();
        Assert.Equal(documentId, linen.GetProperty("Id").GetInt64());
        var source=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==documentId);
        Assert.Equal("MATERIAL_REQUEST",source.Kind);Assert.Equal("PENDING_APPROVAL",source.Status);
        Assert.Null(source.SourceWorkId);Assert.Null(source.ReceivingRoomId);
        var marker=await f.Db.AuditLogs.SingleAsync(a=>a.EntityType=="LinenSupplyRequest"&&a.EntityKey==documentId.ToString()&&a.Action=="CREATED");
        using var link=JsonDocument.Parse(marker.AfterJson!);
        Assert.False(link.RootElement.TryGetProperty("workId", out _));
        Assert.True(link.RootElement.GetProperty("duty").GetInt64() > 0);
        var notification = await f.Db.Notifications.SingleAsync(n => n.DocumentId == documentId && n.NotificationType == "DOCUMENT_SUBMIT", Ct);
        Assert.Null(notification.WorkId);
        Assert.Equal(link.RootElement.GetProperty("recipient").GetInt64(), notification.RecipientUserId);
        var type = link.RootElement.GetProperty("requestTypeId");
        return type.ValueKind == JsonValueKind.Null ? null : type.GetInt64();
    }

    private static async Task<long> AssertSingleKit(Fixture f,JsonElement result,SupplyIssueQuantity[] expected)
    {
        var id=result.GetProperty("documentId").GetInt64();
        var group=Assert.Single(result.GetProperty("groups").EnumerateArray());
        Assert.Equal("PERSONAL",group.GetProperty("Purpose").GetString());
        Assert.Equal("document",group.GetProperty("Resource").GetString());
        Assert.Equal(id,group.GetProperty("Id").GetInt64());
        var receipt=Assert.Single(result.GetProperty("receipts").EnumerateArray());
        Assert.Equal(id,receipt.GetProperty("DocumentId").GetInt64());
        Assert.Equal("PENDING_APPROVAL",receipt.GetProperty("Status").GetString());
        var lines=await f.Db.InventoryDocumentLines.Where(l=>l.DocumentId==id).OrderBy(l=>l.ItemId).ToArrayAsync(Ct);
        Assert.Equal(expected.OrderBy(l=>l.ItemId),lines.Select(l=>new SupplyIssueQuantity(l.ItemId,l.RequestedQty!.Value)));
        Assert.Single(await f.Db.AuditLogs.Where(a=>a.EntityKey==id.ToString() && a.EntityType=="PersonalMaterialRequest").ToArrayAsync(Ct));
        return id;
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalKitFixedTwelveTargetsWithoutNormsOrAssignmentsValidateAndReplay()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        Assert.False(await f.Db.SupplyConfigurations.AnyAsync(c=>c.BranchId==f.Branch&&c.IsActive&&c.IsCurrent));
        Assert.False(await f.Db.WorkAssignments.AnyAsync(a=>a.AssigneeUserId==f.Actor.Id&&a.AssignmentStatus=="ACTIVE"));
        var stock=await f.Db.StockMovements.CountAsync();var balances=await f.Db.StaffSupplyBalances.CountAsync();
        var mop=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="CL-MOP");
        mop.IsActive=false;await f.Db.SaveChangesAsync();
        var missing=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct,true)).GetProperty("kit");
        Assert.Contains(missing.GetProperty("Warnings").EnumerateArray(),w=>w.GetString()!.Contains("CL-MOP"));
        Assert.Equal(11,missing.GetProperty("Lines").GetArrayLength());
        mop.IsActive=true;await f.Db.SaveChangesAsync();
        var preview=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct,true,f.Work));
        var kit=preview.GetProperty("kit");Assert.Equal(0,kit.GetProperty("Warnings").GetArrayLength());
        var expected=new Dictionary<string,decimal>{{"CL-MOP",1},{"CL-CLOTH",3},{"DEMO-ITEM-5",4},{"DEMO-ITEM-2",10},
            {"P0-FILL-BODYWASH",10},{"P0-FILL-TOOTHBRUSH",10},{"P0-FILL-TOOTHPASTE",10},{"DEMO-ITEM-4",10},{"P0-FILL-TOILETPAPER",5},
            {"LIN-SHEET",5},{"LIN-PILLOWCASE",10},{"DEMO-ITEM-3",10}};
        var catalog=preview.GetProperty("items").EnumerateArray().ToDictionary(i=>i.GetProperty("ItemId").GetInt64(),i=>i.GetProperty("Code").GetString()!);
        var lines=kit.GetProperty("Lines").EnumerateArray().Select(l=>{
            var id=l.GetProperty("ItemId").GetInt64();Assert.Equal(expected[catalog[id]],l.GetProperty("Target").GetDecimal());
            return new SupplyIssueQuantity(id,l.GetProperty("Quantity").GetDecimal());}).ToArray();
        Assert.Equal(12,lines.Length);
        var input=new PersonalMaterialRequest(f.Branch,preview.GetProperty("warehouseId").GetInt64(),lines,"Client reason ignored",Guid.NewGuid(),true,kit.GetProperty("Version").GetString());
        Assert.Equal("INITIAL_KIT_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{KitVersion="old"},Ct,f.Work))).Code);
        Assert.Equal("INITIAL_KIT_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{Items=lines.Select((l,n)=>n==0?l with{Quantity=l.Quantity+1}:l).ToArray()},Ct,f.Work))).Code);
        var count=await f.Db.InventoryDocuments.CountAsync();
        var workCount=await f.Db.WorkItems.CountAsync();
        var result=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct));
        var id=await AssertSingleKit(f,result,lines);
        var replay=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct));
        Assert.True(replay.GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(id,await AssertSingleKit(f,replay,lines));
        Assert.Equal(count+1,await f.Db.InventoryDocuments.CountAsync());
        Assert.Equal(workCount,await f.Db.WorkItems.CountAsync());
        Assert.Equal("INITIAL_MATERIAL_REQUEST_PENDING",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{OperationKey=Guid.NewGuid()},Ct,f.Work))).Code);
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{Reason="Different payload"},Ct,f.Work))).Code);
        var doc=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==result.GetProperty("documentId").GetInt64());
        Assert.Equal("PENDING_APPROVAL",doc.Status);Assert.Equal("Yêu cầu cấp vật tư phục vụ công việc buồng phòng đầu ca.",doc.Reason);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(balances,await f.Db.StaffSupplyBalances.CountAsync());
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsRoutingRejectsMaintenanceAndInvalidCoordinationWithoutDocuments()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct));
        var rows=options.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(24,rows.Length);Assert.Equal(13,rows.Count(i=>i.GetProperty("purpose").GetString()=="PERSONAL"));
        Assert.Equal(6,rows.Count(i=>i.GetProperty("purpose").GetString()=="LINEN"));Assert.Equal(5,rows.Count(i=>i.GetProperty("purpose").GetString()=="ROOM"));
        var count=await f.Db.InventoryDocuments.CountAsync();var movements=await f.Db.StockMovements.CountAsync();
        var maintenance=await (from i in f.Db.InventoryItems join c in f.Db.ReferenceValues on i.CategoryId equals c.ReferenceId
            where c.Code=="MAINTENANCE"&&i.IsActive select i.ItemId).ToArrayAsync();Assert.Equal(6,maintenance.Length);
        foreach(var item in maintenance)
            Assert.Equal("MATERIAL_ITEM_NOT_ELIGIBLE",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(new(f.Branch,f.Warehouse,[new(item,1)],"Maintenance not housekeeping",Guid.NewGuid(),false),Ct))).Code);
        foreach(var row in rows.Where(i=>i.GetProperty("purpose").GetString()!="PERSONAL"))
            Assert.Equal(row.GetProperty("purpose").GetString()=="LINEN"?"MATERIAL_COORDINATION_RECIPIENT_REQUIRED":"ROOM_REPORT_REQUIRES_ASSIGNED_WORK",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(new(f.Branch,f.Warehouse,[new(row.GetProperty("ItemId").GetInt64(),1)],"No authorized recipient",Guid.NewGuid(),false),Ct,f.Work))).Code);
        Assert.Equal(count,await f.Db.InventoryDocuments.CountAsync());Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
        var slipper=rows.Single(i=>i.GetProperty("Code").GetString()=="RM-SLIPPER");
        Assert.Equal("PERSONAL",slipper.GetProperty("purpose").GetString());
        var created=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(new(f.Branch,f.Warehouse,
            [new(slipper.GetProperty("ItemId").GetInt64(),2)],"Disposable spare needed",Guid.NewGuid(),false),Ct));
        var doc=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==created.GetProperty("documentId").GetInt64());
        Assert.Null(doc.ReceivingRoomId);Assert.Equal("MATERIAL_REQUEST",doc.Kind);
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsGenericDocumentCannotBypassLifecycleRouting()
    {
        await using var f=await Open();await PersonalDuty(f);
        var created=(ResourceDto)await f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",await f.Department(),f.Warehouse,null,null,null,null,"Generic request routing check",null),Ct);
        var id=Convert.ToInt64(created.Fields["documentId"]);
        var document=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        var prohibited=await (from i in f.Db.InventoryItems join c in f.Db.ReferenceValues on i.CategoryId equals c.ReferenceId
            join p in f.Db.ItemLifecycleProfiles on i.ItemId equals p.ItemId
            where i.IsActive&&p.BranchId==f.Branch&&(c.Code=="MAINTENANCE"||c.Code=="LINEN"||c.Code=="ROOM_SPARE"&&p.Classification=="REUSABLE")
            select new{i.ItemId,i.BaseUnitId}).ToArrayAsync();
        Assert.Equal(17,prohibited.Length);
        foreach(var item in prohibited)
            Assert.Equal("MATERIAL_ITEM_NOT_ELIGIBLE",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Line(id,null,
                new(Convert.ToBase64String(document.RowVersion),item.ItemId,item.BaseUnitId,1,null,null),Ct))).Code);
        Assert.False(await f.Db.InventoryDocumentLines.AnyAsync(l=>l.DocumentId==id));
        // A pre-existing draft must also be revalidated when submitted.
        var old=prohibited[0];
        f.Db.InventoryDocumentLines.Add(new(){BranchId=f.Branch,DocumentId=id,LineNo=1,ItemId=old.ItemId,UnitId=old.BaseUnitId,
            ConversionFactor=1,ActualQty=1,RequestedQty=1});await f.Db.SaveChangesAsync();
        Assert.Equal("MATERIAL_ITEM_NOT_ELIGIBLE",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(id,"submit",
            new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct))).Code);
        Assert.Equal("DRAFT",document.Status);
    }

    [PersonalKitDatabaseFact]
    public async Task MidShiftLinenNotifiesKeeperOfOneApprovableDocumentWithoutWork()
    {
        await using var f = await Open();
        await PersonalDuty(f);
        var service = PersonalRequests(f);
        var options = JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch, Ct, work: f.Work));
        var route = LinenFixtureRoute(options);
        var sheet = await f.Db.InventoryItems.SingleAsync(i => i.Code == "LIN-SHEET", Ct);
        var input = new PersonalMaterialRequest(f.Branch, f.Warehouse, [new(sheet.ItemId, 1)],
            "Mid-shift linen", Guid.NewGuid(), false, LinenRecipientId: route.Recipient, LinenRequestTypeId: route.Type);
        var works = await f.Db.WorkItems.CountAsync(Ct);
        var documents = await f.Db.InventoryDocuments.CountAsync(Ct);
        var result = JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input, Ct, f.Work));
        Assert.Equal(route.Type, await AssertLinenSourceLink(f, result));
        var id = result.GetProperty("documentId").GetInt64();
        var replay = JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input, Ct, f.Work));
        Assert.Equal(id, replay.GetProperty("documentId").GetInt64());
        Assert.Equal(works, await f.Db.WorkItems.CountAsync(Ct));
        Assert.Equal(documents + 1, await f.Db.InventoryDocuments.CountAsync(Ct));

        f.PreferredUsers["STOREKEEPER"] = route.Recipient;
        await f.Login("STOREKEEPER");
        // The keeper reads in a new request scope. Inbox marks delivery via ExecuteUpdate.
        f.Db.ChangeTracker.Clear();
        var inbox = ABJson(await f.Notifications.Inbox(1, 100, Ct, f.Branch));
        var notice = Assert.Single(inbox.GetProperty("items").EnumerateArray(),
            n => n.GetProperty("fields").GetProperty("documentId").ToString() == id.ToString()).GetProperty("fields");
        await f.Notifications.Read(notice.GetProperty("notificationId").GetInt64(), false, Ct);
        var detail = ABJson(await f.Documents.Detail(id, Ct)).GetProperty("document").GetProperty("fields");
        Assert.Equal("PENDING_APPROVAL", detail.GetProperty("status").GetString());
        await f.Documents.Act(id, "approve", new(detail.GetProperty("rowVersion").GetString()!, Guid.NewGuid()), Ct);
        Assert.Equal("APPROVED", (await f.Db.InventoryDocuments.SingleAsync(d => d.DocumentId == id, Ct)).Status);
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalMaterialsMixedCoordinationPreservesInventoryAndReplaysAllGroups()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        await ManualCleaning(f,f.Actor.Id,"ASSIGNED");
        Assert.Equal(1,await f.Db.Database.SqlQueryRaw<int>("SELECT COUNT(*) AS Value FROM sys.extended_properties WHERE class=0 AND name='HotelOpsHousekeepingCycle' AND CONVERT(nvarchar(20),value)='1.0.0'").SingleAsync());
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct,work:f.Work));
        var rows=options.GetProperty("items").EnumerateArray().ToArray();
        var lines=new[]{"PERSONAL","LINEN","ROOM"}.Select(p=>new SupplyIssueQuantity(rows.First(i=>i.GetProperty("purpose").GetString()==p).GetProperty("ItemId").GetInt64(),1)).ToArray();
        var route=LinenFixtureRoute(options);
        // This integrated fixture must supply a real assigned room and independent on-duty recipients.
        var room=JsonSerializer.SerializeToElement(await service.AssignedMaterialRooms(f.Branch,Ct)).EnumerateArray().First();
        var input=new PersonalMaterialRequest(f.Branch,options.GetProperty("warehouseId").GetInt64(),lines,"Mixed coordination integration",Guid.NewGuid(),false,
            RoomWorkId:room.GetProperty("WorkId").GetInt64(),LinenRecipientId:route.Recipient,LinenRequestTypeId:route.Type);
        var movement=await f.Db.StockMovements.CountAsync();var positions=await f.Db.ReusablePositions.SumAsync(p=>p.Quantity);
        var balances=await f.Db.StaffSupplyBalances.CountAsync();var documents=await f.Db.InventoryDocuments.CountAsync();var works=await f.Db.WorkItems.CountAsync();
        Assert.Equal("ROOM_REPORT_REQUIRES_ASSIGNED_WORK",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{RoomWorkId=long.MaxValue},Ct,f.Work))).Code);
        Assert.Equal(documents,await f.Db.InventoryDocuments.CountAsync());Assert.Equal(works,await f.Db.WorkItems.CountAsync());
        var result=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct,f.Work));
        Assert.Equal(3,result.GetProperty("groups").GetArrayLength());
        await AssertLinenSourceLink(f,result);
        var repeated=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct,f.Work));
        Assert.True(repeated.GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(result.GetProperty("groups").GetRawText(),repeated.GetProperty("groups").GetRawText());
        Assert.Equal(documents+3,await f.Db.InventoryDocuments.CountAsync());Assert.Equal(works,await f.Db.WorkItems.CountAsync());
        Assert.Equal(movement,await f.Db.StockMovements.CountAsync());Assert.Equal(positions,await f.Db.ReusablePositions.SumAsync(p=>p.Quantity));
        Assert.Equal(balances,await f.Db.StaffSupplyBalances.CountAsync());
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalKitAuthoritativePreviewRejectsTamperingAndReplaysWithoutStock()
    {
        await using var f=await Open();
        Assert.Equal(1,await f.Db.Database.SqlQueryRaw<int>("SELECT COUNT(*) AS Value FROM sys.extended_properties WHERE class=0 AND name='HotelOpsHousekeepingCycle' AND CONVERT(nvarchar(20),value)='1.0.0'").SingleAsync());
        await PersonalDuty(f);var service=PersonalRequests(f);
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct,initial:true,work:f.Work));
        var kit=options.GetProperty("kit");
        var lines=kit.GetProperty("Lines").EnumerateArray().Where(l=>l.GetProperty("Quantity").GetDecimal()>0)
            .Select(l=>new SupplyIssueQuantity(l.GetProperty("ItemId").GetInt64(),l.GetProperty("Quantity").GetDecimal())).ToArray();
        Assert.Equal(12,lines.Length);
        var input=new PersonalMaterialRequest(f.Branch,options.GetProperty("warehouseId").GetInt64(),lines,"Client reason is not authoritative",Guid.NewGuid(),true,kit.GetProperty("Version").GetString());
        var stock=await f.Db.StockMovements.CountAsync();var allocations=await f.Db.StaffSupplyAllocations.CountAsync();
        Assert.Equal("INITIAL_KIT_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{KitVersion="stale"},Ct,f.Work))).Code);
        var tampered=lines.Select((l,index)=>index==0?l with{Quantity=l.Quantity+1}:l).ToArray();
        Assert.Equal("INITIAL_KIT_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{Items=tampered},Ct,f.Work))).Code);
        var result=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct,f.Work));
        var id=await AssertSingleKit(f,result,lines);
        Assert.Equal("Yêu cầu cấp vật tư phục vụ công việc buồng phòng đầu ca.",(await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id)).Reason);
        Assert.True(JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct,f.Work)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal("INITIAL_MATERIAL_REQUEST_PENDING",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{OperationKey=Guid.NewGuid()},Ct,f.Work))).Code);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(allocations,await f.Db.StaffSupplyAllocations.CountAsync());
    }

    private static Task<decimal> PersonalPipeline(RequestWorkflowService service,long branch,long item)=>(Task<decimal>)
        typeof(RequestWorkflowService).GetMethod("PersonalOutstanding",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic)!
            .Invoke(service,[branch,item,Ct,null])!;

    [V3DatabaseFact]
    public async Task PersonalMaterialsOutstandingDoesNotDoubleCountPartialApprovalAndPostedIssue()
    {
        await using var f=await Open();await PersonalDuty(f);
        var service=PersonalRequests(f);
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct));
        var item=options.GetProperty("items").EnumerateArray().First(i=>i.GetProperty("Code").GetString()=="DEMO-ITEM-5");
        var itemId=item.GetProperty("ItemId").GetInt64();
        var before=await PersonalPipeline(service,f.Branch,itemId);
        var stock=await f.Db.StockMovements.CountAsync();
        var input=new PersonalMaterialRequest(f.Branch,item.GetProperty("WarehouseId").GetInt64(),[new(itemId,6)],"Need gloves for assigned work",Guid.NewGuid(),Initial:false);
        var created=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct));
        var id=created.GetProperty("documentId").GetInt64();
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==id);
        Assert.Equal(before+6,await PersonalPipeline(service,f.Branch,itemId));
        await f.Login("STOREKEEPER");
        await f.Documents.Act(id,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,4)]),Ct);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());
        Assert.Equal(before+4,await PersonalPipeline(service,f.Branch,itemId));
        var derived=(ResourceDto)await f.Documents.Derive(id,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Partial physical issue",[new(line.LineId,2)]),Ct);
        var issueId=Convert.ToInt64(derived.Fields["documentId"]);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==issueId);
        // Keep the persisted draft inside the fixture duty clock; issuance now credits that active duty.
        issue.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync();
        await f.Documents.Act(issueId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        // Two approved/unissued remain outstanding; the two issued units are already held.
        Assert.Equal(before+2,await PersonalPipeline(service,f.Branch,itemId));
        Assert.Equal(stock+1,await f.Db.StockMovements.CountAsync());
    }

    // Construct explicit synthetic duties in the rollback transaction. A sanitized
    // export is not required to contain a currently working employee or keeper.
    private static async Task PersonalDuty(Fixture f, bool withReception = false)
    {
        if(f.PersonalDutyPrepared){await f.Login("HK_STAFF");return;}
        var user=await f.Login("HK_STAFF");
        var shift=await (from s in f.Db.WorkdayShifts join role in f.Db.Roles on s.RoleId equals role.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&role.Code=="HK_STAFF"&&role.IsActive
                &&f.Db.Memberships.Any(m=>m.UserId==user&&m.Kind=="EMPLOYMENT"&&m.DepartmentId==s.DepartmentId&&m.ValidTo==null)
            orderby s.StartMinute select s).FirstAsync();
        // SQL provenance validates started_at against the database clock. Before
        // today's shift starts (including just after midnight), use a prior duty
        // date instead of fabricating a future WORKING assignment.
        var sqlNow=await f.Db.Database.SqlQueryRaw<DateTime>("SELECT SYSUTCDATETIME() AS Value").SingleAsync(Ct);
        var date=DateOnly.FromDateTime(sqlNow.AddHours(7));
        while(ShiftExpiryService.Boundary(date,shift.StartMinute,"Asia/Ho_Chi_Minh").AddMinutes(1)>sqlNow
            ||await f.Db.WorkdayAssignments.AnyAsync(a=>a.UserId==user&&a.WorkDate==date,Ct))date=date.AddDays(-1);
        var now=ShiftExpiryService.Boundary(date,shift.StartMinute,"Asia/Ho_Chi_Minh").AddMinutes(1);
        f.Clock=new Clock(now);
        async Task AddDuty(long owner,WorkdayShift template)
        {
            foreach(var old in await f.Db.WorkdayAssignments.Where(a=>a.UserId==owner&&a.Status=="WORKING").ToArrayAsync(Ct)){
                old.Status="ENDED";old.EndedAt=old.StartedAt>now?old.StartedAt:now;
            }
            await f.Db.SaveChangesAsync(Ct);
            var existing=await f.Db.WorkdayAssignments.SingleOrDefaultAsync(a=>a.UserId==owner&&a.ShiftId==template.ShiftId&&a.WorkDate==date,Ct);
            if(existing!=null){existing.Status="WORKING";existing.StartedAt=now;existing.EndedAt=null;await f.Db.SaveChangesAsync(Ct);return;}
            var day=new WorkdayAssignment{UserId=owner,ShiftId=template.ShiftId,WorkDate=date,Status="WORKING",
                StartedAt=now,CreatedBy=owner,CreatedAt=now};
            f.Db.WorkdayAssignments.Add(await DispatchRegressionFixture.WithFloorDuty(f.Db,day,Ct));
            await f.Db.SaveChangesAsync(Ct);
        }
        await AddDuty(user,shift);
        if (withReception)
        {
            var receptionist = await f.Login("RECEPTION");
            var receptionShift = await (from s in f.Db.WorkdayShifts join role in f.Db.Roles on s.RoleId equals role.RoleId
                where s.BranchId == f.Branch && s.IsActive && role.Code == "RECEPTION"
                    && s.StartMinute <= shift.StartMinute && s.EndMinute > shift.StartMinute
                select s).FirstAsync(Ct);
            await AddDuty(receptionist, receptionShift);
        }
        var keeper=await f.Login("STOREKEEPER");
        var keeperShifts=await (from s in f.Db.WorkdayShifts join role in f.Db.Roles on s.RoleId equals role.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&role.Code=="STOREKEEPER"&&role.IsActive
                &&f.Db.Memberships.Any(m=>m.UserId==keeper&&m.Kind=="EMPLOYMENT"&&m.DepartmentId==s.DepartmentId&&m.ValidTo==null)
            orderby s.StartMinute select s).ToArrayAsync(Ct);
        var keeperShift=keeperShifts.First(s=>ShiftExpiryService.Boundary(date,s.StartMinute,"Asia/Ho_Chi_Minh")<=now
            &&ShiftExpiryService.Boundary(date,s.EndMinute,"Asia/Ho_Chi_Minh")>now);
        await AddDuty(keeper,keeperShift);
        await f.Login("HK_STAFF");
        f.PersonalDutyPrepared=true;
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsZeroHoldingsCanRequestAdditionalAndRetryWithoutIssuance()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        Assert.False(await f.Db.StaffSupplyAllocations.AnyAsync(a=>a.UserId==f.Actor.Id));
        var stock=await f.Db.StockMovements.SumAsync(m=>m.SignedBaseQty);
        var count=await f.Db.InventoryDocuments.CountAsync();
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct));
        Assert.Equal(5,options.GetProperty("categories").GetArrayLength());
        Assert.Equal(24,options.GetProperty("items").GetArrayLength());
        Assert.DoesNotContain(options.GetProperty("items").EnumerateArray(),i=>i.GetProperty("CategoryCode").GetString()=="MAINTENANCE");
        Assert.Equal(count,await f.Db.InventoryDocuments.CountAsync());
        Assert.Equal(stock,await f.Db.StockMovements.SumAsync(m=>m.SignedBaseQty));
        var item=options.GetProperty("items").EnumerateArray().First(i=>i.GetProperty("purpose").GetString()=="PERSONAL");
        var input=new PersonalMaterialRequest(f.Branch,item.GetProperty("WarehouseId").GetInt64(),[new(item.GetProperty("ItemId").GetInt64(),2)],"Additional personal materials",Guid.NewGuid(),Initial:false);
        var result=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct));
        var id=result.GetProperty("documentId").GetInt64();
        var doc=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        Assert.Equal("MATERIAL_REQUEST",doc.Kind);Assert.Equal("PENDING_APPROVAL",doc.Status);Assert.Null(doc.ReceivingRoomId);
        Assert.Equal(f.Actor.Id,doc.CreatedBy);Assert.Null(doc.SourceWorkId);
        var notices=await f.Db.Notifications.Where(n=>n.DocumentId==id).ToArrayAsync();
        Assert.NotEmpty(notices);
        Assert.All(notices.GroupBy(n=>n.RecipientUserId),g=>Assert.Single(g));
        Assert.False(await f.Db.StaffSupplyAllocations.AnyAsync(a=>a.UserId==f.Actor.Id));
        Assert.Equal(stock,await f.Db.StockMovements.SumAsync(m=>m.SignedBaseQty));
        Assert.True(JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(count+1,await f.Db.InventoryDocuments.CountAsync());
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{Reason="Changed uncertain payload"},Ct))).Code);
        await service.RequestPersonalMaterials(input with{Initial=false,OperationKey=Guid.NewGuid()},Ct);
        Assert.Equal(count+2,await f.Db.InventoryDocuments.CountAsync());
        var history=JsonSerializer.SerializeToElement(await service.PersonalMaterialHistory(f.Branch,1,Ct));
        Assert.Contains(history.GetProperty("items").EnumerateArray(),d=>d.GetProperty("DocumentId").GetInt64()==id);
        var historyLine=history.GetProperty("items").EnumerateArray().Single(d=>d.GetProperty("DocumentId").GetInt64()==id).GetProperty("lines")[0];
        Assert.False(string.IsNullOrWhiteSpace(historyLine.GetProperty("unit").GetString()));
        Assert.Equal(2,historyLine.GetProperty("requested").GetDecimal());Assert.Equal(0,historyLine.GetProperty("issued").GetDecimal());
        Assert.Equal(stock,await f.Db.StockMovements.SumAsync(m=>m.SignedBaseQty));
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsRejectRoleBranchAndInactiveAccountWithoutRelaxingAccess()
    {
        await using var f=await Open();await PersonalDuty(f);
        var other=await f.Db.Branches.Where(b=>b.BranchId!=f.Branch&&b.IsActive).Select(b=>b.BranchId).FirstAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RefillOptions(other,Ct))).Status);
        var otherEmployee=await f.Db.Users.Where(u=>u.UserId!=f.Actor.Id&&u.AccountStatus=="ACTIVE").Select(u=>u.UserId).FirstAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.List(f.Branch,otherEmployee,Ct))).Status);
        var user=await f.Db.Users.SingleAsync(u=>u.UserId==f.Actor.Id);user.AccountStatus="LOCKED";await f.Db.SaveChangesAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RefillOptions(f.Branch,Ct))).Status);
        await f.Login("MAINTENANCE_STAFF");
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RefillOptions(f.Branch,Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RequestPersonalMaterials(new(f.Branch,f.Warehouse,[new(1,1)],"Denied housekeeping route",Guid.NewGuid()),Ct))).Status);
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsRequireCurrentDutyAndRejectRoomDestinationForOrdinaryStaff()
    {
        await using var f=await Open();await PersonalDuty(f);
        var now=f.Clock.GetUtcNow().UtcDateTime;f.Clock=new Clock(now.AddDays(2));await f.Login("HK_STAFF");
        Assert.Equal("ACTIVE_SHIFT_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RefillOptions(f.Branch,Ct))).Code);
        f.Clock=new Clock(now);await f.Login("HK_STAFF");
        var department=await f.Department();var room=await f.Room();
        Assert.Equal("ROOM_ALLOCATION_CREATOR_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",department,f.Warehouse,null,null,null,null,"Not personal materials",null,ReceivingRoomId:room),Ct))).Code);
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsRejectForeignWarehouseAndFractionalReusableAndPreserveCatalog()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct));
        var reusable=options.GetProperty("items").EnumerateArray().First(i=>i.GetProperty("Classification").GetString()=="REUSABLE"&&i.GetProperty("purpose").GetString()=="PERSONAL");
        var count=await f.Db.InventoryDocuments.CountAsync();
        var foreign=await f.Db.Warehouses.Where(w=>w.BranchId!=f.Branch&&w.IsActive).Select(w=>w.WarehouseId).FirstAsync();
        var request=new PersonalMaterialRequest(f.Branch,foreign,[new(reusable.GetProperty("ItemId").GetInt64(),1)],"Invalid warehouse scope",Guid.NewGuid(),Initial:false);
        Assert.Equal("MATERIAL_WAREHOUSE_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(request,Ct))).Code);
        request=request with{WarehouseId=reusable.GetProperty("WarehouseId").GetInt64(),Items=[new(reusable.GetProperty("ItemId").GetInt64(),1.5m)],OperationKey=Guid.NewGuid()};
        Assert.Equal("SUPPLY_WHOLE_QUANTITY_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(request,Ct))).Code);
        request=request with{Items=[],OperationKey=Guid.NewGuid()};
        Assert.Equal("INVALID_REQUEST_QUANTITIES",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(request,Ct))).Code);
        var rid=reusable.GetProperty("ItemId").GetInt64();
        foreach(var invalid in new IReadOnlyList<SupplyIssueQuantity>[] { [new(rid,0)], [new(rid,1),new(rid,1)], [new(rid,0.00001m)] })
            Assert.Equal("INVALID_REQUEST_QUANTITIES",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(request with{Items=invalid,OperationKey=Guid.NewGuid()},Ct))).Code);
        Assert.Equal(count,await f.Db.InventoryDocuments.CountAsync());
        await f.Login("STOREKEEPER");
        var stock=JsonSerializer.SerializeToElement(await new InsightService(f.Db,f.Access,f.Actor,f.Clock,f.Notifications).Stock(f.Branch,Ct));
        var rows=stock.EnumerateArray().ToArray();
        Assert.Equal(30,rows.Select(r=>r.GetProperty("ItemId").GetInt64()).Distinct().Count());
        Assert.Equal(5,rows.Select(r=>r.GetProperty("CategoryId").GetInt64()).Distinct().Count());
        Assert.All(rows,r=>Assert.False(string.IsNullOrWhiteSpace(r.GetProperty("CategoryCode").GetString())));
    }
}
