using HotelOps.Api.Compact.Data;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

internal static class StaffDepartments
{
    /// <summary>Name and department of each employee at the branch, for showing who handles a request.</summary>
    internal static async Task<Dictionary<long, (string Name, string? Department)>> Read(HotelOpsCompactDbContext db,
        long branchId, long[] userIds, CancellationToken ct)
    {
        if (userIds.Length == 0) return [];
        var names = await db.Users.AsNoTracking().Where(u => userIds.Contains(u.UserId))
            .ToDictionaryAsync(u => u.UserId, u => u.FullName, ct);
        var departments = await (from m in db.Memberships.AsNoTracking()
            join d in db.Departments on m.DepartmentId equals d.DepartmentId
            where userIds.Contains(m.UserId) && m.BranchId == branchId && m.Kind == "EMPLOYMENT"
            orderby m.ValidTo == null descending, m.IsPrimary descending, m.ValidFrom descending
            select new { m.UserId, d.Name }).ToArrayAsync(ct);
        return names.ToDictionary(u => u.Key, u => (u.Value,
            departments.FirstOrDefault(d => d.UserId == u.Key)?.Name));
    }
}
