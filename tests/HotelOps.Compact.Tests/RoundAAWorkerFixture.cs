using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

internal static class RoundAAWorkerFixture
{
    internal sealed record Seed(long TemplateId, long RetiredTemplateId, long PolicyId);

    // Committed setup is restricted to the owner's disposable CLASS C API fixture.
    // It creates its own actors and branch, reuses catalog identities and existing
    // role grants, and does not depend on the old Test-Backend provisioning script.
    internal static async Task<Seed> Create(HotelOpsCompactDbContext db, CancellationToken ct)
    {
        var connection = new SqlConnectionStringBuilder(db.Database.GetConnectionString());
        Assert.Equal("HotelOpsCompactApiTest202612150001", connection.InitialCatalog);
        Assert.True(connection.IntegratedSecurity);
        Assert.Equal("KienPC\\SQL2022", await db.Database.SqlQueryRaw<string>(
            "SELECT CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')) AS Value").SingleAsync(ct), ignoreCase: true);
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var now = DateTime.UtcNow;
        var tag = "AAW" + Guid.NewGuid().ToString("N")[..18];
        var branch = new Branch { Code = tag, Name = "Synthetic worker " + tag, Timezone = "UTC", IsActive = true, CreatedAt = now };
        db.Branches.Add(branch); await db.SaveChangesAsync(ct);
        var department = new Department { BranchId = branch.BranchId, Code = "MT", Name = "Synthetic maintenance", IsActive = true };
        var location = new Location { BranchId = branch.BranchId, Code = "F1", Name = "Synthetic floor", Kind = "FLOOR", FloorNumber = 1, IsActive = true };
        var roomType = new RoomType { BranchId = branch.BranchId, Code = "STANDARD", Name = "Synthetic room type", Capacity = 2, IsActive = true };
        db.Departments.Add(department); db.Locations.Add(location); db.RoomTypes.Add(roomType); await db.SaveChangesAsync(ct);
        var room = new Room { BranchId = branch.BranchId, DepartmentId = department.DepartmentId, LocationId = location.LocationId,
            RoomTypeId = roomType.RoomTypeId, Code = "R1", OperationalStatus = "DIRTY", IsActive = true, CreatedAt = now };
        db.Rooms.Add(room); await db.SaveChangesAsync(ct);
        var type = await db.ReferenceValues.Where(r => r.Kind == "ASSET_TYPE" && r.IsActive).OrderBy(r => r.ReferenceId).FirstAsync(ct);
        var asset = new Asset { BranchId = branch.BranchId, RoomId = room.RoomId, DepartmentId = department.DepartmentId,
            AssetCode = tag, Name = "Synthetic maintenance asset", AssetTypeId = type.ReferenceId, AssetTypeKind = "ASSET_TYPE",
            ConditionCode = "GOOD", IsActive = true, CreatedAt = now };
        db.Assets.Add(asset); await db.SaveChangesAsync(ct);
        async Task<long> User(string roleCode)
        {
            var suffix = Guid.NewGuid().ToString("N")[..18];
            var user = new User { EmployeeCode = "AA" + suffix, Username = "aa_worker_" + suffix, FullName = "Synthetic " + roleCode,
                AccountStatus = "ACTIVE", EmploymentStatus = "ACTIVE", SecurityStamp = Guid.NewGuid(), CreatedAt = now };
            db.Users.Add(user); await db.SaveChangesAsync(ct);
            var role = await db.Roles.SingleAsync(r => r.Code == roleCode && r.IsActive, ct);
            db.UserRoles.Add(new UserRole { UserId = user.UserId, RoleId = role.RoleId, BranchId = branch.BranchId, AssignedAt = now.AddMinutes(-1) });
            db.Memberships.AddRange(new Membership { UserId = user.UserId, BranchId = branch.BranchId, Kind = "BRANCH_ACCESS", ValidFrom = now.AddMinutes(-1) },
                new Membership { UserId = user.UserId, BranchId = branch.BranchId, DepartmentId = department.DepartmentId, Kind = "EMPLOYMENT", ValidFrom = now.AddMinutes(-1) });
            await db.SaveChangesAsync(ct); return user.UserId;
        }
        var lead = await User("MAINTENANCE_SUPERVISOR");
        await User("STOREKEEPER");
        var warehouse = new Warehouse { BranchId = branch.BranchId, DepartmentId = department.DepartmentId,
            Code = "MAIN", Name = "Synthetic worker warehouse", IsActive = true };
        db.Warehouses.Add(warehouse); await db.SaveChangesAsync(ct);
        var item = await db.InventoryItems.SingleAsync(i => i.Code == "DEMO-ITEM-2" && i.IsActive, ct);
        var sourceProfile = await db.ItemLifecycleProfiles.AsNoTracking().Where(p => p.ItemId == item.ItemId).OrderBy(p => p.BranchId).FirstAsync(ct);
        db.ItemLifecycleProfiles.Add(new ItemLifecycleProfile { BranchId = branch.BranchId, ItemId = item.ItemId,
            Classification = sourceProfile.Classification, ExpiryPolicy = sourceProfile.ExpiryPolicy, UpdatedBy = lead, UpdatedAt = now });
        var policy = new InventoryPolicy { BranchId = branch.BranchId, WarehouseId = warehouse.WarehouseId, ItemId = item.ItemId,
            MinimumQty = 100, TargetQty = 100 };
        db.InventoryPolicies.Add(policy);
        var template = new WorkTemplate { BranchId = branch.BranchId, Code = tag, Title = "Synthetic scheduled maintenance",
            Kind = "MAINTENANCE", DepartmentId = department.DepartmentId, RoomId = room.RoomId, AssetId = asset.AssetId,
            Frequency = "DAILY", FrequencyInterval = 1, NextDueAt = now.AddMinutes(-1), CreatedBy = lead, IsActive = true };
        var retired = new WorkTemplate { BranchId = branch.BranchId, Code = tag + "OLD", Title = "Retired operational scheduling must stay inert",
            Kind = "OPERATIONAL", Frequency = "DAILY", FrequencyInterval = 1, NextDueAt = now.AddMinutes(-1), CreatedBy = lead, IsActive = true };
        db.WorkTemplates.AddRange(template, retired); await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return new(template.WorkTemplateId, retired.WorkTemplateId, policy.InventoryPolicyId);
    }
}
