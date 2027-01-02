using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Security;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

internal static class RequestWorkflowVisibility
{
    // Shared by request deeplinks/notifications without a DI cycle through NotificationService.
    // Null means legacy work: keep its existing authorization path.
    internal static async Task<bool?> CanRead(HotelOpsCompactDbContext db,Access access,long user,long workId,DateTime now,CancellationToken ct)
    {
        var flow=await db.RequestWorkflows.AsNoTracking().SingleOrDefaultAsync(r=>r.WorkId==workId,ct);
        if(flow==null)return null;
        // Missing assets have a dedicated procurement decision; ordinary room requests remain unchanged.
        if(await access.HasRole("OPERATION_MANAGER",flow.BranchId,ct)&&await access.Allows("ASSET_MANAGE",flow.BranchId,ct:ct)
            &&flow.RequestType=="ROOM_DURABLE_ITEM_MISSING"
            &&await db.WorkItems.AnyAsync(w=>w.WorkId==workId&&w.BranchId==flow.BranchId&&w.Kind=="INCIDENT"&&w.AssetId!=null,ct)
            &&await db.WorkEvents.AnyAsync(e=>e.WorkId==workId&&e.EventType=="ROOM_ISSUE_ASSET_PURCHASE_REQUESTED",ct))return true;
        if(!await access.Allows("IR_VIEW",flow.BranchId,true,ct:ct))return false;
        if(await access.Allows("IR_VIEW",null,ct:ct))return true;
        // Ordinary requests are read-only for OM. Warehouse replenishment is a separate explicitly owned workflow.
        if(await access.HasRole("OPERATION_MANAGER",flow.BranchId,ct))return flow.RequestType is "GENERAL_INTERNAL_REQUEST" or "WAREHOUSE_REPLENISHMENT_REQUEST" or "CONSUMABLE_REFILL_REQUEST";
        if(flow.RequestType=="MAINTENANCE_REMEDIATION"&&await access.Allows("MAINTENANCE_VIEW",flow.BranchId,true,ct:ct)
            &&await db.WorkAssignments.AnyAsync(a=>a.WorkId==workId&&a.AssigneeUserId==user&&(a.AssignmentStatus=="ACTIVE"||a.AssignmentStatus=="COMPLETED"),ct))return true;
        // A housekeeper assigned to a room issue can read it before recording any workflow event.
        if(flow.RequestType=="ROOM_EQUIPMENT_DAMAGE"&&await db.WorkAssignments.AnyAsync(a=>a.WorkId==workId&&a.AssigneeUserId==user&&(a.AssignmentStatus=="ACTIVE"||a.AssignmentStatus=="COMPLETED"),ct))return true;
        if(await db.WorkItems.AnyAsync(w=>w.WorkId==workId&&w.CreatedBy==user,ct)||flow.HandlerUserId==user)return true;
        if(await db.RequestWorkflowEvents.AnyAsync(e=>e.WorkId==workId&&(e.ActorUserId==user||e.NewHandlerUserId==user),ct))return true;
        return flow.QueueRoleId!=null&&await db.UserRoles.AnyAsync(ur=>ur.UserId==user&&ur.BranchId==flow.BranchId&&ur.RoleId==flow.QueueRoleId&&ur.AssignedAt<=now&&ur.RevokedAt==null&&(ur.ExpiresAt==null||ur.ExpiresAt>now)&&db.Roles.Any(r=>r.RoleId==ur.RoleId&&r.IsActive),ct);
    }
}
