using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Data;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

internal static class InternalRequestVisibility
{
    // Titles can also be typed by staff. Only the system-generated LINEN work is retired.
    internal static IQueryable<long> LinenCoordinationIds(HotelOpsCompactDbContext db) =>
        db.WorkItems.Where(w => w.Kind == "INTERNAL_REQUEST" && db.AuditLogs.Any(a =>
            a.BranchId == w.BranchId && a.EntityType == "WorkItem" && a.EntityKey == w.WorkId.ToString()
            && a.Action == "MATERIAL_COORDINATION_REQUESTED" && a.AfterJson != null
            && a.AfterJson.Contains("\"Purpose\":\"LINEN\""))).Select(w => w.WorkId);

    internal static IQueryable<WorkItem> WithoutLinenCoordination(IQueryable<WorkItem> query, HotelOpsCompactDbContext db)
    {
        var hidden = LinenCoordinationIds(db);
        return query.Where(w => w.Kind != "INTERNAL_REQUEST" || !hidden.Contains(w.WorkId));
    }

    // Before assignment, the coordinator must be able to open and process another user's request.
    internal static IQueryable<Membership> Coordinators(HotelOpsCompactDbContext db, long branch, DateTime now)
    {
        var roles = from ur in db.UserRoles
                    join role in db.Roles on ur.RoleId equals role.RoleId
                    where (ur.BranchId == branch || ur.BranchId == null) && role.IsActive
                        && ur.AssignedAt <= now && ur.RevokedAt == null && (ur.ExpiresAt == null || ur.ExpiresAt > now)
                    select new { ur.UserId, ur.RoleId, ur.BranchId, role.Code };
        var grants = from role in roles
                     join grant in db.RolePermissions on role.RoleId equals grant.RoleId
                     join permission in db.Permissions on grant.PermissionId equals permission.PermissionId
                     where permission.IsActive && (role.BranchId == null && grant.DataScope == "ALL"
                         || role.BranchId == branch && (grant.DataScope == "ALL" || grant.DataScope == "BRANCH")
                         && db.Memberships.Any(m => m.UserId == role.UserId && m.BranchId == branch
                             && m.Kind == "BRANCH_ACCESS" && m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now)))
                     select new { role.UserId, permission.Code };

        return db.Memberships.AsNoTracking().Where(m => m.BranchId == branch && m.Kind == "DEPARTMENT_AUTHORITY"
            && m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now)
            && db.Departments.Any(d => d.DepartmentId == m.DepartmentId && d.BranchId == branch && d.IsActive)
            && db.Users.Any(u => u.UserId == m.UserId && u.AccountStatus == "ACTIVE"
                && u.EmploymentStatus == "ACTIVE" && u.DeletedAt == null)
            && !roles.Any(r => r.UserId == m.UserId && (r.Code == "OWNER" || r.Code == "OPERATION_MANAGER"))
            && grants.Any(g => g.UserId == m.UserId && g.Code == "IR_VIEW")
            && grants.Any(g => g.UserId == m.UserId && g.Code == "IR_PROCESS"));
    }

    // BRANCH read permission does not make an employee a request coordinator.
    public static IQueryable<WorkItem> Apply(IQueryable<WorkItem> query, HotelOpsCompactDbContext db, long userId, DateTime now)
    {
        return WithoutLinenCoordination(query, db).Where(w => w.Kind != "INTERNAL_REQUEST" || w.CreatedBy == userId
            || db.WorkAssignments.Any(a => a.WorkId == w.WorkId && a.AssigneeUserId == userId
                && (a.AssignmentStatus == "ACTIVE" || a.AssignmentStatus == "COMPLETED" || (w.Status == "CANCELLED" && a.AssignmentStatus == "CANCELLED")))
            || db.WorkEvents.Any(e => e.WorkId == w.WorkId && e.EventType == "HANDOVER_OFFERED" && e.RecipientUserId == userId
                && !db.WorkEvents.Any(d => d.RelatedEventId == e.WorkEventId && (d.EventType == "HANDOVER_ACCEPTED" || d.EventType == "HANDOVER_REJECTED")))
            || db.Memberships.Any(m => m.UserId == userId && m.BranchId == w.BranchId
                && m.Kind == "DEPARTMENT_AUTHORITY" && m.DepartmentId == w.DepartmentId
                && m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now))
            || (from ur in db.UserRoles join role in db.Roles on ur.RoleId equals role.RoleId
                where ur.UserId == userId && ur.AssignedAt <= now && ur.RevokedAt == null
                    && (ur.ExpiresAt == null || ur.ExpiresAt > now) && role.IsActive
                    && (ur.BranchId == w.BranchId || ur.BranchId == null)
                    && (role.Code == "OPERATION_MANAGER" || role.Code == "OWNER")
                select ur.UserRoleId).Any());
    }
}

