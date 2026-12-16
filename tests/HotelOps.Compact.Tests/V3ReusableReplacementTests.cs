using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task ReusableReplacementRequiresApprovalAndPhysicalIssueBeforeRecoveryAndInspection()
    {
        await using var f=await Open();
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var initial=await f.Request(2);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==initial.DocumentId);
        var store=await f.Login("STOREKEEPER");
        async Task<InventoryDocument> ApproveAndDraft(InventoryDocument request,decimal quantity){
            var requested=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
            await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(requested.LineId,quantity)]),Ct);
            var result=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Physical replacement",[new(requested.LineId,quantity)]),Ct);
            var id=Convert.ToInt64(result.Fields["documentId"]);
            return await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        }
        var initialIssue=await ApproveAndDraft(initial,2);
        await f.Documents.Act(initialIssue.DocumentId,"post",new(Convert.ToBase64String(initialIssue.RowVersion),Guid.NewGuid()),Ct);
        var supervisor=await f.Login("HOUSEKEEPING_SUPERVISOR");
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==initial.ReceivingRoomId);
        var now=f.Clock.GetUtcNow().UtcDateTime;
        var cleaning=new WorkItem{BranchId=f.Branch,RoomId=room.RoomId,TurnoverNo=room.TurnoverNo,Kind="CLEANING",Status="PENDING_INSPECTION",WorkNo=Guid.NewGuid().ToString("N"),Title="Replacement inspection context",CreatedBy=supervisor,CreatedAt=now,CompletedAt=now};
        f.Db.WorkItems.Add(cleaning);await f.Db.SaveChangesAsync();
        var broken=await f.Db.ReferenceValues.FirstAsync(r=>r.Kind=="WORK_CATEGORY"&&r.Code=="ROOM_ISSUE_"+f.Branch+"_BROKEN"&&r.IsActive);
        var reported=(ResourceDto)await f.Work.CreateRoomIssue(new(f.Branch,room.RoomId,broken.ReferenceId,null,line.ItemId,Convert.ToBase64String(room.RowVersion),Guid.NewGuid(),"Damaged reusable replacement",Quantity:1,CleaningWorkId:cleaning.WorkId),Ct);
        var workId=Convert.ToInt64(reported.Fields["workId"]);
        var work=await f.Db.WorkItems.SingleAsync(w=>w.WorkId==workId);
        await f.Login("STOREKEEPER");
        var shift=await (from s in f.Db.WorkdayShifts join role in f.Db.Roles on s.RoleId equals role.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&role.Code=="STOREKEEPER"
                &&f.Db.Memberships.Any(m=>m.UserId==store&&m.Kind=="EMPLOYMENT"&&m.DepartmentId==s.DepartmentId&&m.ValidTo==null)
            orderby s.StartMinute select s).FirstAsync();
        var date=DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(now,TimeZoneInfo.FindSystemTimeZoneById("Asia/Ho_Chi_Minh"))).AddDays(1);
        var active=ShiftExpiryService.Boundary(date,shift.StartMinute,"Asia/Ho_Chi_Minh").AddMinutes(1);
        Assert.True(active>now); // Moving to the next local shift must never backdate physical posting.
        f.Clock=new Clock(active);
        await f.Login("STOREKEEPER");
        foreach(var old in await f.Db.WorkdayAssignments.Where(a=>a.UserId==store&&a.Status=="WORKING").ToArrayAsync()){old.Status="ENDED";old.EndedAt=active;}
        f.Db.WorkdayAssignments.Add(new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=store,WorkDate=date,Status="WORKING",StartedAt=active,CreatedBy=store,CreatedAt=now});
        await f.Db.SaveChangesAsync();
        var before=await f.Db.StockMovements.CountAsync();
        var beforeReusable=await f.Db.ReusableMovements.CountAsync();
        var input=new RoomIssueActionRequest(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),Quantity:1,WarehouseId:f.Warehouse);
        await f.Work.ActRoomIssue(workId,"issue-replacement",input,Ct);
        await f.Work.ActRoomIssue(workId,"issue-replacement",input,Ct);
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        Assert.Equal(beforeReusable,await f.Db.ReusableMovements.CountAsync());
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.SourceWorkId==workId&&d.Kind=="MATERIAL_REQUEST");
        Assert.Equal("PENDING_APPROVAL",request.Status);Assert.Null(request.ApprovedBy);
        var error=await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActRoomIssue(workId,"report-remedy",new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),WarehouseId:f.Warehouse,ReturnedQuantity:1),Ct));
        Assert.Equal("ROOM_ISSUE_MATERIAL_NOT_FULFILLED",error.Code);
        var issue=await ApproveAndDraft(request,1);
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        await f.Work.ActDocument(issue.DocumentId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal(before+1,await f.Db.StockMovements.CountAsync());
        await f.Work.ActRoomIssue(workId,"report-remedy",new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),WarehouseId:f.Warehouse,ReturnedQuantity:1),Ct);
        Assert.Equal("RESOLVED",work.Status);
        Assert.Equal(1,await f.Db.ReusableMovements.Where(m=>m.WorkId==workId&&m.Kind=="DAMAGE").SumAsync(m=>m.Quantity));
        Assert.False(await f.Db.ReusableMovements.AnyAsync(m=>m.WorkId==workId&&m.Kind=="REPLACEMENT"));
        Assert.True(await f.Db.WorkEvents.AnyAsync(e=>e.WorkId==workId&&e.EventType=="ROOM_ISSUE_INSPECTION_REQUESTED"));
        Assert.Null(work.VerifiedBy);
    }
}
