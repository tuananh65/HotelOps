using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private static async Task<long> ResumedAttendance(Fixture f,string role)
    {
        var user=await f.Login(role);var now=f.Clock.GetUtcNow().UtcDateTime;
        var shift=await (from s in f.Db.WorkdayShifts join r in f.Db.Roles on s.RoleId equals r.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&r.Code==role&&s.StartMinute<=550&&s.EndMinute>550
                &&f.Db.Memberships.Any(m=>m.UserId==user&&m.DepartmentId==s.DepartmentId&&m.Kind=="EMPLOYMENT"&&m.ValidTo==null)
            select s).FirstAsync();
        foreach(var day in await f.Db.WorkdayAssignments.Where(a=>a.UserId==user&&a.Status=="WORKING").ToArrayAsync())
        {day.Status="ENDED";day.EndedAt=day.StartedAt;}
        await f.Db.SaveChangesAsync();
        f.Db.WorkdayAssignments.Add(new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=user,WorkDate=new(2026,12,8),Status="WORKING",StartedAt=now,CreatedAt=now,CreatedBy=user});
        await f.Db.SaveChangesAsync();return user;
    }

    [V3DatabaseFact]
    public async Task MaintenanceFailedIndependentInspectionReopensActualRepairAndAcceptsAdditionalUse()
    {
        await using var f=await Open();using var storage=new ExecutionEvidence();
        f.Clock=new Clock(new DateTime(2026,12,8,2,10,0,DateTimeKind.Utc));
        var worker=await ResumedAttendance(f,"MAINTENANCE_STAFF");
        await ResumedAttendance(f,"MAINTENANCE_SUPERVISOR");
        var inspector=await ResumedAttendance(f,"HOUSEKEEPING_SUPERVISOR");
        await ResumedAttendance(f,"RECEPTION");
        // AB: a newly configured type must traverse the same full repair/reinspection lifecycle.
        await GlobalCatalogLogin(f);
        var createdType=(ResourceDto)await AssetCatalogFor(f).Save("references",null,null,new(JsonSerializer.SerializeToElement(new{
            kind="ASSET_TYPE",code="AB-"+Guid.NewGuid().ToString("N"),name="Synthetic dynamic maintenance equipment "+Guid.NewGuid().ToString("N")})),Ct);
        var assetTypeId=Convert.ToInt64(createdType.Fields["referenceId"]);
        await f.Login("OPERATION_MANAGER");var plan=(await AssetPlan(f)) with{AssetTypeId=assetTypeId};
        var assetService=AssetServiceFor(f);var preview=await assetService.PreviewRegistration(plan,Ct);
        var registered=JsonSerializer.SerializeToElement(await assetService.RegisterAutomatic(new(plan,preview.Version,Guid.NewGuid()),AssetCatalogFor(f),Ct));
        var newAssetId=registered.GetProperty("assetIds")[0].GetInt64();
        var asset=await f.Db.Assets.SingleAsync(a=>a.AssetId==newAssetId,Ct);
        await f.Login("RECEPTION");
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==asset.RoomId);
        var type=await f.Db.ReferenceValues.SingleAsync(r=>r.Kind=="WORK_CATEGORY"&&r.Code=="ROOM_ISSUE_"+f.Branch+"_BROKEN"&&r.IsActive);
        var severity=await f.Db.ReferenceValues.Where(v=>v.Kind=="SEVERITY"&&v.IsActive).Select(v=>v.ReferenceId).FirstAsync(Ct);
        var reporter=storage.Services(f);
        var photo=Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAQSURBVChTY/jPwPCfYRQAAAobAf8DJmCxAAAAAElFTkSuQmCC");
        var report=new RoomIssueCreateRequest(f.Branch,room.RoomId,type.ReferenceId,asset.AssetId,null,Convert.ToBase64String(room.RowVersion),
            Guid.NewGuid(),"Equipment fails operational check",SeverityId:severity,Title:"Equipment fault",Photo:photo);
        var created=(ResourceDto)await reporter.Work.CreateRoomIssue(report,Ct);
        await reporter.Work.CreateRoomIssue(report,Ct);
        var incident=await f.Db.WorkItems.SingleAsync(w=>w.WorkId==Convert.ToInt64(created.Fields["workId"]));
        Assert.Equal("Equipment fault · Phòng "+room.Code,incident.Title);
        var evidence=await f.Db.Attachments.SingleAsync(a=>a.WorkId==incident.WorkId,Ct);
        Assert.Equal(photo,(await reporter.Evidence.Download(evidence.AttachmentId,Ct)).Data);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        await f.Work.ActRoomIssue(incident.WorkId,"approve",new(Convert.ToBase64String(incident.RowVersion),Guid.NewGuid(),"Fault confirmed independently"),Ct);
        await f.Login("MAINTENANCE_SUPERVISOR");
        var priority=await f.Db.ReferenceValues.Where(v=>v.Kind=="PRIORITY"&&v.IsActive).Select(v=>v.ReferenceId).FirstAsync(Ct);
        var due=f.Clock.GetUtcNow().AddHours(2);
        await f.Work.ActRoomIssue(incident.WorkId,"create-repair",new(Convert.ToBase64String(incident.RowVersion),Guid.NewGuid(),
            "Assign physical repair",UserId:worker,PriorityId:priority,DueAt:due),Ct);
        var repair=await f.Db.WorkItems.SingleAsync(w=>w.ParentWorkId==incident.WorkId&&w.Kind=="MAINTENANCE");
        Assert.Equal(priority,repair.PriorityId);
        Assert.Equal(severity,repair.SeverityId);
        Assert.Equal(due.UtcDateTime,repair.DueAt);
        Assert.Equal(incident.DueAt,repair.DueAt);
        await f.Login("MAINTENANCE_STAFF");var services=storage.Services(f);
        await services.Work.Act(repair.WorkId,"accept",ExecutionAction(repair),Ct);
        var item=await StockedMaintenanceItem(f);
        var requestJson=JsonSerializer.SerializeToElement(await f.Supplies.RequestWorkMaterials(repair.WorkId,new(Guid.NewGuid(),f.Warehouse,await f.Department(),item,5,"Materials for initial and remedial repair"),Ct));
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==requestJson.GetProperty("documentId").GetInt64());
        var requested=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        await f.Login("STOREKEEPER");
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(requested.LineId,5)]),Ct);
        var derived=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Physical handover",[new(requested.LineId,5)]),Ct);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(derived.Fields["documentId"]));
        issue.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync(Ct);
        await f.Documents.Act(issue.DocumentId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==issue.DocumentId);
        await f.Login("MAINTENANCE_STAFF");services=storage.Services(f);
        var receipt=JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,5)]),Ct));
        var balance=await f.Db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==receipt.GetProperty("allocationId").GetInt64());
        var stock=await f.Db.StockMovements.CountAsync();
        await f.Supplies.RecordUse(repair.WorkId,new(Guid.NewGuid(),[new(balance.BalanceId,2)],"Initial repair consumed two"),Ct);
        var firstPhoto=await ExecutionPhoto(f,services.Evidence,repair);
        await services.Work.Act(repair.WorkId,"complete",ExecutionAction(repair,[firstPhoto]),Ct);
        Assert.Equal("COMPLETED",repair.Status);Assert.Equal("RESOLVED",incident.Status);
        Assert.False(await f.Db.WorkAssignments.AnyAsync(a=>a.WorkId==repair.WorkId&&a.AssignmentStatus=="ACTIVE"));

        await f.Login("HOUSEKEEPING_SUPERVISOR");Assert.NotEqual(worker,inspector);
        await f.Work.ActRoomIssue(incident.WorkId,"inspection-fail",new(Convert.ToBase64String(incident.RowVersion),Guid.NewGuid(),"Independent functional check still fails"),Ct);
        Assert.Equal("PENDING",repair.Status);Assert.Null(repair.CompletedAt);Assert.Equal("IN_PROGRESS",incident.Status);
        Assert.True(await f.Db.WorkEvents.AnyAsync(e=>e.WorkId==repair.WorkId&&e.EventType=="REPAIR_REINSPECTION_FAILED"&&e.ActorUserId==inspector));
        Assert.Equal(2,balance.Used);Assert.Equal(stock,await f.Db.StockMovements.CountAsync());

        // Completion closes the original assignment; a real supervisor reassignment is required.
        await f.Login("MAINTENANCE_SUPERVISOR");
        await f.Work.Act(repair.WorkId,"assign",new(Convert.ToBase64String(repair.RowVersion),Guid.NewGuid(),"Reassign after failed independent inspection",UserId:worker),Ct);
        await f.Login("MAINTENANCE_STAFF");services=storage.Services(f);
        await services.Work.Act(repair.WorkId,"accept",ExecutionAction(repair),Ct);
        Assert.Equal("IN_PROGRESS",repair.Status);
        var additional=new RecordMaterialUseRequest(Guid.NewGuid(),[new(balance.BalanceId,1)],"One additional unit for correction",Additional:true);
        await f.Supplies.RecordUse(repair.WorkId,additional,Ct);await f.Supplies.RecordUse(repair.WorkId,additional,Ct);
        Assert.Equal(3,balance.Used);Assert.Equal(2,SupplyMath.Remaining(balance));
        var secondPhoto=await ExecutionPhoto(f,services.Evidence,repair);
        var completion=ExecutionAction(repair,[secondPhoto]);
        await services.Work.Act(repair.WorkId,"complete",completion,Ct);await services.Work.Act(repair.WorkId,"complete",completion,Ct);
        Assert.Equal("COMPLETED",repair.Status);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        await f.Work.ActRoomIssue(incident.WorkId,"inspection-pass",new(Convert.ToBase64String(incident.RowVersion),Guid.NewGuid(),"Independent correction check passed",RoomRowVersion:Convert.ToBase64String(room.RowVersion)),Ct);
        Assert.Equal("CLOSED",repair.Status);Assert.Equal("CLOSED",incident.Status);Assert.Equal(inspector,repair.VerifiedBy);
        Assert.Equal(2,await f.Db.WorkEvents.CountAsync(e=>e.WorkId==repair.WorkId&&e.EventType=="COMPLETE"));
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(3,balance.Used);
        Assert.Equal(2,await f.Db.StaffBatchBalances.Where(b=>b.BalanceId==balance.BalanceId).SumAsync(b=>b.Quantity));
        Assert.Equal(assetTypeId,asset.AssetTypeId);
        await f.Login("OPERATION_MANAGER");var detail=ABJson(await ABRooms(f).OperationalDetail(room.RoomId,1,Ct));
        Assert.Contains(detail.GetProperty("assets").EnumerateArray(),a=>a.GetProperty("assetId").GetInt64()==asset.AssetId);
        Assert.Contains(detail.GetProperty("workHistory").EnumerateArray(),w=>w.GetProperty("workId").GetInt64()==repair.WorkId&&w.GetProperty("assetId").GetInt64()==asset.AssetId);
        Assert.Contains(detail.GetProperty("workHistory").EnumerateArray(),w=>w.GetProperty("workId").GetInt64()==incident.WorkId);
    }
}
