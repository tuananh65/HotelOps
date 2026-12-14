using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    internal async Task<long[]> RequireMaterialStorekeeperQueue(long branch,CancellationToken ct)
    {
        var now=clock.GetUtcNow().UtcDateTime;
        var users=await (from ur in db.UserRoles.AsNoTracking() join role in db.Roles on ur.RoleId equals role.RoleId
            where ur.BranchId==branch&&role.Code=="STOREKEEPER"&&role.IsActive&&ur.AssignedAt<=now&&ur.RevokedAt==null&&(ur.ExpiresAt==null||ur.ExpiresAt>now)
                &&ur.UserId!=actor.Id
                &&db.RolePermissions.Any(rp=>rp.RoleId==role.RoleId&&(rp.DataScope=="BRANCH"||rp.DataScope=="ALL")&&db.Permissions.Any(p=>p.PermissionId==rp.PermissionId&&p.IsActive&&p.Code=="MR_APPROVE_L1"))
                &&db.RolePermissions.Any(rp=>rp.RoleId==role.RoleId&&(rp.DataScope=="BRANCH"||rp.DataScope=="ALL")&&db.Permissions.Any(p=>p.PermissionId==rp.PermissionId&&p.IsActive&&p.Code=="STOCK_ISSUE_POST"))
            select ur.UserId).Distinct().ToArrayAsync(ct);
        var eligible=new List<long>();
        foreach(var user in users){try{await access.EligibleFor(user,branch,"MR_FULFILL",ct);eligible.Add(user);}catch(ApiException e) when(e.Status is 403 or 409){}}
        Output.Require(eligible.Count>0,"MATERIAL_STOREKEEPER_UNAVAILABLE",409);
        return eligible.ToArray();
    }
    // An existing permission anchors session/account/branch validation. This capability
    // applies only to room supply documents, never to general room or inventory access.
    private async Task<string?> RoomManagerPermission(long branch,CancellationToken ct)
    {
        if(await access.HasRole("OPERATION_MANAGER",branch,ct)&&await access.Allows("MR_VIEW",branch,ct:ct))return "MR_VIEW";
        if(await access.HasRole("HOUSEKEEPING_SUPERVISOR",branch,ct)&&await access.Allows("CLEANING_ASSIGN",branch,ct:ct))return "CLEANING_ASSIGN";
        return null;
    }
    private IQueryable<long> RoomSupplyDepartments(long branch)
    {
        var now=clock.GetUtcNow().UtcDateTime;
        return from m in db.Memberships.AsNoTracking() join d in db.Departments on m.DepartmentId equals d.DepartmentId
            where m.UserId==actor.Id&&m.BranchId==branch&&m.Kind=="EMPLOYMENT"&&m.ValidFrom<=now&&(m.ValidTo==null||m.ValidTo>now)
                &&d.BranchId==branch&&d.IsActive select d.DepartmentId;
    }
    private async Task<IQueryable<Room>> ManagedSupplyRooms(long branch,bool write,CancellationToken ct)
    {
        var permission=await RoomManagerPermission(branch,ct);
        Output.Require(permission!=null,"ROOM_ALLOCATION_CREATOR_REQUIRED",403);
        if(write)await access.Require(permission!,branch,ct:ct);
        var departments=RoomSupplyDepartments(branch);
        Output.Require(await departments.AnyAsync(ct),"REQUESTER_DEPARTMENT_MEMBERSHIP_REQUIRED",403);
        var rooms=db.Rooms.AsNoTracking().Where(r=>r.BranchId==branch&&r.IsActive);
        return permission=="MR_VIEW"?rooms:rooms.Where(r=>r.DepartmentId!=null&&departments.Contains(r.DepartmentId.Value));
    }
    private async Task RequireManagedSupplyRoom(long branch,long room,CancellationToken ct)
    {
        var rooms=await ManagedSupplyRooms(branch,true,ct);
        Output.Require(await rooms.AnyAsync(r=>r.RoomId==room,ct),"ROOM_SUPPLY_SCOPE_DENIED",403);
    }
    internal sealed record AssignedSupplyRoom(long WorkId,long RoomId,string Code,long AssignmentId,long DepartmentId,int TurnoverNo);
    internal async Task<AssignedSupplyRoom[]> AssignedSupplyRooms(long branch,CancellationToken ct)
    {
        await access.Require("MR_CREATE",branch,true,ct);await access.Require("IR_CREATE",branch,true,ct);
        Output.Require(await access.HasRole("HK_STAFF",branch,ct),"REFILL_REQUESTER_REQUIRED",403);
        await WorkdayAuthority.Require(db,access,actor,clock,branch,"HK_STAFF",ct);
        var now=clock.GetUtcNow().UtcDateTime;
        await ShiftCommandAccess.Require(db,actor.Id,branch,now,ct,"MR_CREATE",true);
        var zone=await db.Branches.Where(b=>b.BranchId==branch).Select(b=>b.Timezone).SingleAsync(ct);
        var departments=RoomSupplyDepartments(branch);
        var rows=await (from a in db.WorkAssignments.AsNoTracking() join w in db.WorkItems on a.WorkId equals w.WorkId
            join r in db.Rooms on w.RoomId equals r.RoomId join day in db.WorkdayAssignments on a.WorkdayAssignmentId equals day.AssignmentId
            join shift in db.WorkdayShifts on day.ShiftId equals shift.ShiftId join role in db.Roles on shift.RoleId equals role.RoleId
            where a.AssigneeUserId==actor.Id&&a.BranchId==branch&&a.AssignmentStatus=="ACTIVE"&&a.EndedAt==null
                &&w.BranchId==branch&&(w.Kind=="CLEANING"||w.Kind=="REWORK")&&w.CompletedAt==null&&w.ClosedAt==null
                &&(w.Status=="ASSIGNED"||w.Status=="ACCEPTED"||w.Status=="IN_PROGRESS"||w.Status=="ON_HOLD")
                &&r.BranchId==branch&&r.IsActive&&r.TurnoverNo==w.TurnoverNo&&r.DepartmentId==shift.DepartmentId
                &&day.UserId==actor.Id&&day.Status=="WORKING"&&day.StartedAt!=null&&day.StartedAt<=now&&day.EndedAt==null
                &&shift.BranchId==branch&&shift.IsActive&&role.IsActive&&role.Code=="HK_STAFF"&&departments.Contains(shift.DepartmentId)
            select new{w.WorkId,r.RoomId,r.Code,day.AssignmentId,shift.DepartmentId,r.TurnoverNo,day.WorkDate,shift.StartMinute,shift.EndMinute}).ToArrayAsync(ct);
        return rows.Where(r=>ShiftCommandAccess.Covers(r.WorkDate,r.StartMinute,r.EndMinute,zone,now))
            .Select(r=>new AssignedSupplyRoom(r.WorkId,r.RoomId,r.Code,r.AssignmentId,r.DepartmentId,r.TurnoverNo)).Distinct().ToArray();
    }
    private async Task RequireAssignedSupplyDocument(InventoryDocument d,CancellationToken ct)
    {
        Output.Require(d.CreatedBy==actor.Id&&await db.AuditLogs.AnyAsync(a=>a.EntityType=="AssignedRoomSupply"&&a.EntityKey==d.DocumentId.ToString()&&a.ActorUserId==actor.Id,ct),"ROOM_ALLOCATION_CREATOR_REQUIRED",403);
        Output.Require((await AssignedSupplyRooms(d.BranchId,ct)).Any(r=>r.WorkId==d.SourceWorkId&&r.RoomId==d.ReceivingRoomId&&r.DepartmentId==d.DepartmentId),"ROOM_REPORT_REQUIRES_ASSIGNED_WORK",403);
    }
    private async Task RequireRoomSupplyMutation(InventoryDocument d,CancellationToken ct)
    {
        if(await RoomManagerPermission(d.BranchId,ct)!=null)await RequireManagedSupplyRoom(d.BranchId,d.ReceivingRoomId!.Value,ct);
        else await RequireAssignedSupplyDocument(d,ct);
    }
    private async Task RequireRoomSupplyItem(InventoryDocument d,long item,CancellationToken ct)
    {
        await RequireRoomSupplyMutation(d,ct);
        var hk=await RoomManagerPermission(d.BranchId,ct)==null;
        Output.Require(await (from i in db.InventoryItems join c in db.ReferenceValues on i.CategoryId equals c.ReferenceId
            join p in db.ItemLifecycleProfiles on i.ItemId equals p.ItemId
            where i.ItemId==item&&i.IsActive&&c.IsActive&&p.BranchId==d.BranchId&&p.Classification=="REUSABLE"
                &&c.Code!="MAINTENANCE"&&(!hk||c.Code=="ROOM_SPARE")&&db.InventoryPolicies.Any(x=>x.BranchId==d.BranchId&&x.WarehouseId==d.SourceWarehouseId&&x.ItemId==item
                    &&db.Warehouses.Any(w=>w.WarehouseId==x.WarehouseId&&w.BranchId==d.BranchId&&w.IsActive))
            select i.ItemId).AnyAsync(ct),"REUSABLE_ITEM_REQUIRED",400);
    }
    internal Task<long> RequestAssignedRoomSupply(long branch,long work,long warehouse,string reason,IReadOnlyList<SupplyIssueQuantity> lines,Guid key,CancellationToken ct)=>atomic.Run(async()=>{
        await StaffSupplyService.Lock(db,ct);
        var room=(await AssignedSupplyRooms(branch,ct)).SingleOrDefault(r=>r.WorkId==work)??throw new ApiException(403,"ROOM_REPORT_REQUIRES_ASSIGNED_WORK");
        var result=(ResourceDto)await CreateCore(new(branch,"MATERIAL_REQUEST",room.DepartmentId,warehouse,null,null,work,null,reason,null,ReceivingRoomId:room.RoomId),ct,true);
        var id=Convert.ToInt64(result.Fields["documentId"]);
        var d=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id,ct);
        foreach(var line in lines){
            var unit=await db.InventoryItems.Where(i=>i.ItemId==line.ItemId).Select(i=>i.BaseUnitId).SingleAsync(ct);
            await Line(id,null,new(Convert.ToBase64String(d.RowVersion),line.ItemId,unit,line.Quantity,null,null),ct);
        }
        await Act(id,"submit",new(Convert.ToBase64String(d.RowVersion),key),ct);return id;
    },ct);
    public async Task<object> RoomSupplyOptions(long branch,CancellationToken ct)
    {
        var rooms=await ManagedSupplyRooms(branch,false,ct);
        var departments=RoomSupplyDepartments(branch);
        return new{
            rooms=await rooms.Select(r=>new{r.RoomId,r.Code,r.DepartmentId,r.LocationId,r.RoomTypeId,r.IsActive}).ToArrayAsync(ct),
            departments=await db.Departments.AsNoTracking().Where(d=>departments.Contains(d.DepartmentId)).Select(d=>new{d.DepartmentId,d.Name}).ToArrayAsync(ct),
            locations=await db.Locations.AsNoTracking().Where(l=>l.BranchId==branch&&rooms.Any(r=>r.LocationId==l.LocationId)).Select(l=>new{l.LocationId,l.Name,l.Kind,l.IsActive}).ToArrayAsync(ct),
            roomTypes=await db.RoomTypes.AsNoTracking().Where(t=>rooms.Any(r=>r.RoomTypeId==t.RoomTypeId)).Select(t=>new{t.RoomTypeId,t.Name,t.IsActive}).ToArrayAsync(ct),
            warehouses=await db.Warehouses.AsNoTracking().Where(w=>w.BranchId==branch&&w.IsActive).Select(w=>new{w.WarehouseId,w.Name}).ToArrayAsync(ct),
            items=await (from i in db.InventoryItems.AsNoTracking() join p in db.ItemLifecycleProfiles on i.ItemId equals p.ItemId
                join c in db.ReferenceValues on i.CategoryId equals c.ReferenceId
                where i.IsActive&&c.IsActive&&c.Code!="MAINTENANCE"&&p.BranchId==branch&&p.Classification=="REUSABLE"&&db.InventoryPolicies.Any(x=>x.BranchId==branch&&x.ItemId==i.ItemId&&db.Warehouses.Any(w=>w.WarehouseId==x.WarehouseId&&w.BranchId==branch&&w.IsActive))
                select new{i.ItemId,i.Name,i.Code,i.BaseUnitId,classification=p.Classification}).ToArrayAsync(ct)};
    }
}
