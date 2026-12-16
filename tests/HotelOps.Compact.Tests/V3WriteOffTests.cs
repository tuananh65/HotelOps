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
    private static ReusableInventoryService WriteOffService(Fixture f)=>new(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,f.Notifications,new(f.Db,f.Notifications,f.Clock));
    private static async Task<ReusableWriteOff> WriteOffProposal(Fixture f)
    {
        var keeper=await f.Login("STOREKEEPER");
        var shift=await (from s in f.Db.WorkdayShifts join r in f.Db.Roles on s.RoleId equals r.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&r.Code=="STOREKEEPER"
                &&f.Db.Memberships.Any(m=>m.UserId==keeper&&m.BranchId==f.Branch&&m.DepartmentId==s.DepartmentId&&m.Kind=="EMPLOYMENT"&&m.ValidTo==null)
            orderby s.StartMinute select s).FirstAsync();
        var date=DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7)).AddDays(1);var now=ShiftExpiryService.Boundary(date,shift.StartMinute,"Asia/Ho_Chi_Minh").AddMinutes(1);
        f.Clock=new Clock(now);
        foreach(var a in await f.Db.WorkdayAssignments.Where(a=>a.UserId==keeper&&a.Status=="WORKING").ToArrayAsync()){a.Status="ENDED";a.EndedAt=now;}
        await f.Db.SaveChangesAsync(Ct);
        f.Db.WorkdayAssignments.Add(new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=keeper,WorkDate=date,Status="WORKING",StartedAt=now,CreatedBy=keeper,CreatedAt=now});
        await f.Db.SaveChangesAsync();await f.Login("STOREKEEPER");
        var (item,_)=await f.Reusable();
        var ready=await f.Db.ReusablePositions.SingleAsync(p=>p.BranchId==f.Branch&&p.ItemId==item&&p.Status=="READY"&&p.WarehouseId==f.Warehouse);
        await WriteOffService(f).Move(ready.PositionId,new(Convert.ToBase64String(ready.RowVersion),Guid.NewGuid(),3,"DAMAGED",f.Warehouse,null,null,"Physical damage identified"),Ct);
        var damaged=await f.Db.ReusablePositions.SingleAsync(p=>p.BranchId==f.Branch&&p.ItemId==item&&p.Status=="DAMAGED"&&p.WarehouseId==f.Warehouse);
        var key=Guid.NewGuid();
        await WriteOffService(f).Propose(damaged.PositionId,new(Convert.ToBase64String(damaged.RowVersion),key,2,"Confirmed damaged stock for disposal"),Ct);
        return await f.Db.ReusableWriteOffs.SingleAsync(w=>w.OperationKey==key);
    }

    private static async Task SeedApprovedWriteOffFixture(Fixture f,ReusableWriteOff proposal,Guid? decisionKey=null)
    {
        // Only the historical-movement regression seeds a legacy approved proposal.
        await f.Login("OPERATION_MANAGER");
        proposal.Status="APPROVED";proposal.DecidedBy=f.Actor.Id;proposal.DecidedAt=f.Clock.GetUtcNow().UtcDateTime;proposal.DecisionReason="Approved proposal fixture";
        if(decisionKey!=null)f.Audit.Add("ReusableCommand",proposal.WriteOffId,"APPLIED",f.Branch,key:decisionKey);
        await f.Db.SaveChangesAsync();
    }

    [V3DatabaseFact]
    public async Task WriteOffBranchOmApprovesWithoutConfigurationPermissionOrStockMovement()
    {
        await using var f=await Open();var proposal=await WriteOffProposal(f);
        var stock=await f.Db.StockMovements.CountAsync();var movements=await f.Db.ReusableMovements.CountAsync();await f.Login("OPERATION_MANAGER");
        Assert.False(await f.Access.Allows("ROOM_SUPPLY_CONFIG",f.Branch,ct:Ct));
        var grants=await f.Db.RolePermissions.CountAsync();
        Assert.Contains(JsonSerializer.SerializeToElement(await WriteOffService(f).WriteOffs(f.Branch,Ct)).EnumerateArray(),r=>r.GetProperty("WriteOffId").GetInt64()==proposal.WriteOffId);
        var input=new DecideWriteOffRequest(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),true,"Branch OM approves disposal only");
        await WriteOffService(f).Decide(proposal.WriteOffId,input,Ct);
        await WriteOffService(f).Decide(proposal.WriteOffId,input,Ct);
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Decide(proposal.WriteOffId,input with{Approve=false},Ct))).Code);
        Assert.Equal("APPROVED",proposal.Status);Assert.Equal(f.Actor.Id,proposal.DecidedBy);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(movements,await f.Db.ReusableMovements.CountAsync());
        Assert.Equal(grants,await f.Db.RolePermissions.CountAsync());Assert.False(await f.Access.Allows("ROOM_SUPPLY_CONFIG",f.Branch,ct:Ct));
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Access.Require("ROOM_SUPPLY_CONFIG",f.Branch,ct:Ct))).Status);
    }

    [V3DatabaseFact]
    public async Task WriteOffOmApprovalReservesQuantityAndOnlyKeeperPhysicallyPostsOnce()
    {
        await using var f=await Open();var proposal=await WriteOffProposal(f);
        var source=await f.Db.ReusablePositions.SingleAsync(p=>p.PositionId==proposal.PositionId);
        var quantity=source.Quantity;var stock=await f.Db.StockMovements.CountAsync();var movements=await f.Db.ReusableMovements.CountAsync();
        var beforeApproval=new ConfirmWriteOffRequest(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),"Physical disposal");
        Assert.Equal("APPROVED_WRITE_OFF_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Confirm(proposal.WriteOffId,beforeApproval,Ct))).Code);
        await f.Login("OPERATION_MANAGER");
        Assert.False(await f.Access.Allows("ROOM_SUPPLY_CONFIG",f.Branch,ct:Ct));
        await WriteOffService(f).Decide(proposal.WriteOffId,new(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),true,"Approve physical disposal by Storekeeper"),Ct);
        Assert.Equal("APPROVED",proposal.Status);Assert.Equal(quantity,source.Quantity);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(movements,await f.Db.ReusableMovements.CountAsync());
        var input=new ConfirmWriteOffRequest(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),"Disposed physically by Storekeeper");
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Confirm(proposal.WriteOffId,input,Ct))).Status);
        await f.Login("HK_STAFF");
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Confirm(proposal.WriteOffId,input,Ct))).Status);
        await f.Login("STOREKEEPER");
        var pending=JsonSerializer.SerializeToElement(await WriteOffService(f).WriteOffs(f.Branch,Ct)).EnumerateArray().Single(r=>r.GetProperty("WriteOffId").GetInt64()==proposal.WriteOffId);
        Assert.True(pending.GetProperty("canConfirm").GetBoolean());Assert.False(pending.GetProperty("physicallyApplied").GetBoolean());
        var list=JsonSerializer.SerializeToElement(await WriteOffService(f).List(f.Branch,Ct));
        Assert.Equal(2,list.GetProperty("positions").EnumerateArray().Single(r=>r.GetProperty("PositionId").GetInt64()==source.PositionId).GetProperty("pendingWriteOff").GetDecimal());
        Assert.Equal("REUSABLE_AVAILABLE_INSUFFICIENT",(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Move(source.PositionId,new(Convert.ToBase64String(source.RowVersion),Guid.NewGuid(),quantity-1,"READY",f.Warehouse,null,null,"Cannot consume approved disposal reservation"),Ct))).Code);
        await WriteOffService(f).Confirm(proposal.WriteOffId,input,Ct);
        Assert.Equal(quantity-2,source.Quantity);Assert.Equal(stock+1,await f.Db.StockMovements.CountAsync());Assert.Equal(movements+1,await f.Db.ReusableMovements.CountAsync());
        var movement=await f.Db.ReusableMovements.SingleAsync(m=>m.OperationKey==proposal.OperationKey&&m.Kind=="WRITE_OFF");
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.LineId==movement.DocumentLineId);
        var document=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==line.DocumentId);
        Assert.Equal("ADJUSTMENT",document.Kind);Assert.Equal(f.Actor.Id,document.PostedBy);Assert.Equal(proposal.DecidedBy,document.ApprovedBy);
        Assert.True(JsonSerializer.SerializeToElement(await WriteOffService(f).Confirm(proposal.WriteOffId,input,Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.True(JsonSerializer.SerializeToElement(await WriteOffService(f).Confirm(proposal.WriteOffId,input with{OperationKey=Guid.NewGuid()},Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Confirm(proposal.WriteOffId,input with{Reason="Different payload"},Ct))).Code);
        Assert.Equal(stock+1,await f.Db.StockMovements.CountAsync());
        var posted=JsonSerializer.SerializeToElement(await WriteOffService(f).WriteOffs(f.Branch,Ct)).EnumerateArray().Single(r=>r.GetProperty("WriteOffId").GetInt64()==proposal.WriteOffId);
        Assert.True(posted.GetProperty("physicallyApplied").GetBoolean());Assert.False(posted.GetProperty("canConfirm").GetBoolean());
    }

    [V3DatabaseFact]
    public async Task WriteOffOmRejectionReleasesReservationAndCannotBePhysicallyPosted()
    {
        await using var f=await Open();var proposal=await WriteOffProposal(f);var stock=await f.Db.StockMovements.CountAsync();
        await f.Login("OPERATION_MANAGER");
        Assert.False(await f.Access.Allows("ROOM_SUPPLY_CONFIG",f.Branch,ct:Ct));
        await WriteOffService(f).Decide(proposal.WriteOffId,new(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),false,"Reject disposal: repair is possible"),Ct);
        Assert.Equal("REJECTED",proposal.Status);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());
        await f.Login("STOREKEEPER");
        var list=JsonSerializer.SerializeToElement(await WriteOffService(f).List(f.Branch,Ct));
        Assert.Equal(0,list.GetProperty("positions").EnumerateArray().Single(r=>r.GetProperty("PositionId").GetInt64()==proposal.PositionId).GetProperty("pendingWriteOff").GetDecimal());
        Assert.Equal("APPROVED_WRITE_OFF_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Confirm(proposal.WriteOffId,new(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),"Must not dispose rejected stock"),Ct))).Code);
    }

    [V3DatabaseFact]
    public async Task WriteOffDecisionRejectsOtherRolesAndOtherBranchOm()
    {
        await using var f=await Open();var proposal=await WriteOffProposal(f);
        var stock=await f.Db.StockMovements.CountAsync();
        var input=new DecideWriteOffRequest(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),true,"Unauthorized approval");
        foreach(var role in new[]{"STOREKEEPER","HK_STAFF"}){
            await f.Login(role);
            Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Decide(proposal.WriteOffId,input,Ct))).Status);
        }
        var other=await f.Db.Branches.Where(b=>b.IsActive&&b.BranchId!=f.Branch).Select(b=>b.BranchId).FirstAsync();
        await f.Login("OPERATION_MANAGER",other);
        Assert.False(await f.Access.HasRole("OPERATION_MANAGER",f.Branch,Ct));
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).WriteOffs(f.Branch,Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Decide(proposal.WriteOffId,input,Ct))).Status);
        Assert.Equal("PENDING",proposal.Status);Assert.Equal(stock,await f.Db.StockMovements.CountAsync());
    }

    [V3DatabaseFact]
    public async Task WriteOffDecisionRequiresActiveSessionRoleMembershipAccountAndBranch()
    {
        await using var f=await Open();var proposal=await WriteOffProposal(f);await f.Login("OPERATION_MANAGER");
        var input=new DecideWriteOffRequest(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),true,"Must remain authorized");
        async Task Denied(){
            await f.Db.SaveChangesAsync();
            Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).WriteOffs(f.Branch,Ct))).Status);
            Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Decide(proposal.WriteOffId,input,Ct))).Status);
            Assert.Equal("PENDING",proposal.Status);
        }
        var now=f.Clock.GetUtcNow().UtcDateTime;
        var session=await f.Db.UserSessions.SingleAsync(s=>s.SessionId==f.Actor.SessionId);
        session.RevokedAt=now;await Denied();session.RevokedAt=null;
        var expires=session.ExpiresAt;var created=session.CreatedAt;session.CreatedAt=now.AddHours(-1);session.ExpiresAt=now.AddSeconds(-1);await Denied();session.ExpiresAt=expires;session.CreatedAt=created;
        var membership=await f.Db.Memberships.SingleAsync(m=>m.UserId==f.Actor.Id&&m.BranchId==f.Branch&&m.Kind=="BRANCH_ACCESS"&&m.ValidTo==null);
        membership.ValidTo=now;await Denied();membership.ValidTo=null;
        var assignment=await (from ur in f.Db.UserRoles join r in f.Db.Roles on ur.RoleId equals r.RoleId where ur.UserId==f.Actor.Id&&ur.BranchId==f.Branch&&r.Code=="OPERATION_MANAGER"&&ur.RevokedAt==null select ur).SingleAsync();
        assignment.RevokedAt=now;await Denied();assignment.RevokedAt=null;
        var user=await f.Db.Users.SingleAsync(u=>u.UserId==f.Actor.Id);
        user.DeletedAt=now;await Denied();user.DeletedAt=null;
        var branch=await f.Db.Branches.SingleAsync(b=>b.BranchId==f.Branch);
        branch.IsActive=false;await Denied();branch.IsActive=true;await f.Db.SaveChangesAsync();
        await WriteOffService(f).Decide(proposal.WriteOffId,input,Ct);Assert.Equal("APPROVED",proposal.Status);
    }

    [V3DatabaseFact]
    public async Task WriteOffOmCannotApproveOwnProposal()
    {
        await using var f=await Open();var proposal=await WriteOffProposal(f);await f.Login("OPERATION_MANAGER");
        // Model an already-existing own proposal without granting this OM a warehouse role.
        proposal.CreatedBy=f.Actor.Id;await f.Db.SaveChangesAsync();
        Assert.Equal("INDEPENDENT_APPROVER_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>WriteOffService(f).Decide(proposal.WriteOffId,new(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),true,"Self approval"),Ct))).Code);
        Assert.Equal("PENDING",proposal.Status);
    }

    [V3DatabaseFact]
    public async Task WriteOffHistoricalDecisionMovementCannotBePostedAgain()
    {
        await using var f=await Open();var proposal=await WriteOffProposal(f);await f.Login("OPERATION_MANAGER");var decisionKey=Guid.NewGuid();
        await SeedApprovedWriteOffFixture(f,proposal,decisionKey);
        // Reproduce the old immutable movement/audit linkage in a rollback fixture; no grants or schema are changed.
        var source=await f.Db.ReusablePositions.SingleAsync(p=>p.PositionId==proposal.PositionId);
        var target=await f.Db.ReusablePositions.SingleOrDefaultAsync(p=>p.BranchId==f.Branch&&p.ItemId==source.ItemId&&p.Status=="WRITTEN_OFF"&&p.WarehouseId==f.Warehouse);
        if(target==null){target=new ReusablePosition{BranchId=f.Branch,ItemId=source.ItemId,Status="WRITTEN_OFF",WarehouseId=f.Warehouse,LocationKey=$"W:{f.Warehouse}"};f.Db.ReusablePositions.Add(target);await f.Db.SaveChangesAsync();}
        source.Quantity-=proposal.Quantity;target.Quantity+=proposal.Quantity;
        f.Db.ReusableMovements.Add(new ReusableMovement{BranchId=f.Branch,ItemId=source.ItemId,SourcePositionId=source.PositionId,DestinationPositionId=target.PositionId,
            Quantity=proposal.Quantity,Kind="WRITE_OFF",Reason=proposal.Reason,ActorUserId=f.Actor.Id,OperationKey=decisionKey,OccurredAt=f.Clock.GetUtcNow().UtcDateTime});
        await f.Db.SaveChangesAsync();var stock=await f.Db.StockMovements.CountAsync();var movements=await f.Db.ReusableMovements.CountAsync();
        await f.Login("STOREKEEPER");
        Assert.True(JsonSerializer.SerializeToElement(await WriteOffService(f).Confirm(proposal.WriteOffId,new(Convert.ToBase64String(proposal.RowVersion),Guid.NewGuid(),"Retry old decision"),Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(movements,await f.Db.ReusableMovements.CountAsync());
    }
}
