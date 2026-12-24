using System.Data;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class HousekeepingDispatchDatabaseFactAttribute : FactAttribute
{
    public HousekeepingDispatchDatabaseFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_DISPATCH_TEST")))
            Skip = "Requires the authorized FinalDB-derived dispatch rollback clone.";
    }
}

public sealed class HousekeepingDispatchConcurrencyFactAttribute : FactAttribute
{
    public HousekeepingDispatchConcurrencyFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_DISPATCH_CONCURRENCY_TEST")))
            Skip = "Requires the dedicated dispatch concurrency clone; uniquely tagged fixtures are committed.";
    }
}

internal sealed class HousekeepingDispatchClock(DateTime now) : TimeProvider
{
    public DateTime Now { get; set; } = now;
    public override DateTimeOffset GetUtcNow() => new(Now, TimeSpan.Zero);
}

// Each fixture has its own new branch, so forecast inputs are fully known. No historical row is changed.
internal sealed class HousekeepingDispatchFixture : IAsyncDisposable
{
    private sealed class TestContext : IHttpContextAccessor { public HttpContext? HttpContext { get; set; } }
    public static readonly CancellationToken Ct = CancellationToken.None;
    public HotelOpsCompactDbContext Db { get; }
    private readonly IDbContextTransaction? transaction;
    private bool committed;
    public HousekeepingDispatchClock Clock { get; } = new(new DateTime(2026, 12, 6, 4, 20, 0, DateTimeKind.Utc));
    public Actor Actor { get; private set; } = new(new HttpContextAccessor());
    public long Branch { get; private set; }
    public long Department { get; private set; }
    public long RoomType { get; private set; }
    public long Manager { get; private set; }
    public long Supervisor { get; private set; }
    public long Staff { get; private set; }
    public string Tag { get; } = "HD" + Guid.NewGuid().ToString("N")[..18];
    public HousekeepingFloorPairDto[] Pairs { get; private set; } = [];
    public WorkdayShift Shift { get; private set; } = null!;
    public WorkdayAssignment Duty { get; private set; } = null!;
    public Access Access => new(Db, Actor, Clock);
    public Atomic Atomic => new(Db);
    public Audit Audit => new(Db, Actor, Clock);
    public NotificationService Notifications => new(Db, Actor, Access, Atomic, Clock);
    public DocumentService Documents => new(Db, Access, Actor, Atomic, Audit, Clock, Notifications);
    public StaffSupplyService Supplies => new(Db, Access, Actor, Atomic, Audit, Clock, Documents);
    public WorkService Work => new(Db, Access, Actor, Atomic, Audit, Clock, Notifications, Documents,
        new(Db, Actor, Clock), Supplies, new(Db, Access, Actor, Atomic, Audit, Clock, Supplies, Documents, Notifications));
    public WorkdayService Workday => new(Db, Access, Actor, Atomic, Audit, Clock,
        new(Db, Atomic, Clock, Supplies), Supplies);

    private HousekeepingDispatchFixture(HotelOpsCompactDbContext db, IDbContextTransaction? tx) { Db = db; transaction = tx; }

    public static async Task<HotelOpsCompactDbContext> Database(bool race)
    {
        var connection = Environment.GetEnvironmentVariable(race ? "HOTELOPS_DISPATCH_CONCURRENCY_TEST" : "HOTELOPS_DISPATCH_TEST")!;
        var parsed = IsolatedFixtureTarget.ValidateConfiguration(connection, race ? "C" : "B");
        Assert.Contains(parsed.InitialCatalog, race
            ? new[] { "HotelOpsCompactDispatchTest20261206200802" }
            : new[] { "HotelOpsCompactDispatchTest202612062008", "HotelOpsCompactCycleTest20261207" });
        var db = new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection).Options);
        try { await IsolatedFixtureTarget.Verify(db, race ? "C" : "B", Ct); return db; }
        catch { await db.DisposeAsync(); throw; }
    }

    public static HousekeepingDispatchFixture Worker(HotelOpsCompactDbContext db, HousekeepingDispatchFixture seed, Actor actor)
    {
        var result = new HousekeepingDispatchFixture(db, null) { Branch = seed.Branch, Actor = actor };
        result.Clock.Now = seed.Clock.Now;
        return result;
    }

    public static async Task<HousekeepingDispatchFixture> Open(bool race = false)
    {
        var db = await Database(race);
        var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, Ct);
        var f = new HousekeepingDispatchFixture(db, tx);
        try { await f.Seed(); return f; }
        catch { await f.DisposeAsync(); throw; }
    }

    private async Task Seed()
    {
        var branch = new Branch { Code = Tag, Name = Tag, Timezone = "UTC", IsActive = true, CreatedAt = Clock.Now };
        Db.Branches.Add(branch); await Db.SaveChangesAsync(Ct); Branch = branch.BranchId;
        var department = new Department { BranchId = Branch, Code = "HK", Name = Tag, IsActive = true };
        var type = new RoomType { BranchId = Branch, Code = "STANDARD", Name = "Dispatch test room", Capacity = 2, IsActive = true };
        Db.Departments.Add(department); Db.RoomTypes.Add(type); await Db.SaveChangesAsync(Ct);
        Department = department.DepartmentId; RoomType = type.RoomTypeId;
        for (var i = 1; i <= 4; i++) Db.Locations.Add(new Location { BranchId = Branch, Code = "F" + i, Name = "Floor " + i, Kind = "FLOOR", FloorNumber = i, IsActive = true });
        await Db.SaveChangesAsync(Ct);
        Pairs = await HousekeepingFloorPairs.Load(Db, Branch, Ct);
        Manager = await NewUser("OPERATION_MANAGER");
        Supervisor = await NewUser("HOUSEKEEPING_SUPERVISOR");
        Staff = await NewUser("HK_STAFF");
        await Login(Manager);
        var role = await Db.Roles.SingleAsync(r => r.Code == "HK_STAFF", Ct);
        await Workday.SaveHousekeepingCycle(new(Branch, Department, role.RoleId,
            [new(Tag + " morning", 0, 480, 20), new(Tag + " afternoon", 480, 960, 20), new(Tag + " night", 960, 1440, 20)],
            [], Guid.NewGuid()), Ct);
        await Db.SaveChangesAsync(Ct);
        Shift = await NewShift("HK_STAFF", 0, 480);
        var supervisorShift = await NewShift("HOUSEKEEPING_SUPERVISOR", 0, 540);
        await AddDuty(Supervisor, supervisorShift, null);
        Duty = await AddDuty(Staff, Shift, Pairs[0]);
        await Login(Supervisor);
    }

    public async Task<long> NewUser(string roleCode)
    {
        var suffix = Guid.NewGuid().ToString("N")[..18];
        var user = new User { EmployeeCode = "HD" + suffix, Username = Tag + suffix, FullName = Tag + " " + roleCode,
            AccountStatus = "ACTIVE", EmploymentStatus = "ACTIVE", SecurityStamp = Guid.NewGuid(), CreatedAt = Clock.Now.AddDays(-1) };
        Db.Users.Add(user); await Db.SaveChangesAsync(Ct);
        var role = await Db.Roles.SingleAsync(r => r.Code == roleCode && r.IsActive, Ct);
        Db.UserRoles.Add(new UserRole { UserId = user.UserId, RoleId = role.RoleId, BranchId = Branch, AssignedAt = Clock.Now.AddDays(-1) });
        Db.Memberships.AddRange(
            new Membership { UserId = user.UserId, BranchId = Branch, Kind = "BRANCH_ACCESS", ValidFrom = Clock.Now.AddDays(-1) },
            new Membership { UserId = user.UserId, BranchId = Branch, DepartmentId = Department, Kind = "EMPLOYMENT", ValidFrom = Clock.Now.AddDays(-1) });
        await Db.SaveChangesAsync(Ct); return user.UserId;
    }

    public async Task<Actor> Login(long userId)
    {
        var user = await Db.Users.SingleAsync(u => u.UserId == userId, Ct);
        var session = new UserSession { UserId = userId, SecurityStamp = user.SecurityStamp, TokenHash = RandomNumberGenerator.GetBytes(32), CreatedAt = Clock.Now, ExpiresAt = Clock.Now.AddDays(2) };
        Db.UserSessions.Add(session); await Db.SaveChangesAsync(Ct);
        Actor = new(new TestContext { HttpContext = new DefaultHttpContext { User = new ClaimsPrincipal(new ClaimsIdentity([
            new(ClaimTypes.NameIdentifier, userId.ToString()), new("session_id", session.SessionId.ToString())], "DispatchSqlTest")) } });
        return Actor;
    }

    public async Task CleaningCatalog()
    {
        // The branch is synthetic. Reuse the verified catalog's existing lifecycle policy;
        // no stock or holdings are created for zero-use completion scenarios.
        string[] codes = ["DEMO-ITEM-2", "P0-FILL-BODYWASH", "P0-FILL-TOOTHBRUSH", "P0-FILL-TOOTHPASTE",
            "DEMO-ITEM-4", "P0-FILL-TOILETPAPER", "LIN-SHEET", "LIN-PILLOWCASE", "DEMO-ITEM-3"];
        var source = await (from p in Db.ItemLifecycleProfiles.AsNoTracking()
            join i in Db.InventoryItems on p.ItemId equals i.ItemId
            where p.BranchId != Branch && i.IsActive && codes.Contains(i.Code)
            orderby p.BranchId select p).ToArrayAsync(Ct);
        var policies = source.GroupBy(p => p.ItemId).Select(g => g.First()).ToArray();
        Assert.Equal(codes.Length, policies.Length);
        foreach (var p in policies)
            Db.ItemLifecycleProfiles.Add(new() { BranchId = Branch, ItemId = p.ItemId,
                Classification = p.Classification, ExpiryPolicy = p.ExpiryPolicy, UpdatedAt = Clock.Now, UpdatedBy = Manager });
        await Db.SaveChangesAsync(Ct);
    }

    public async Task<WorkdayShift> NewShift(string roleCode, int start, int end, long? previous = null)
    {
        var role = await Db.Roles.SingleAsync(r => r.Code == roleCode, Ct);
        if (roleCode == "HK_STAFF")
            return await Db.WorkdayShifts.SingleAsync(s => s.BranchId == Branch && s.RoleId == role.RoleId
                && s.StartMinute == start && s.EndMinute == end && s.IsActive, Ct);
        var name = Tag + " " + roleCode + " " + start;
        await Workday.SaveShift(null, new(Branch, Department, role.RoleId, name, start, end, 20, true, null, Guid.NewGuid(), previous), Ct);
        return await Db.WorkdayShifts.SingleAsync(s => s.BranchId == Branch && s.Name == name, Ct);
    }

    public async Task<WorkdayAssignment> AddDuty(long userId, WorkdayShift shift, HousekeepingFloorPairDto? pair, bool working = true, DateOnly? date = null)
    {
        var day = new WorkdayAssignment { ShiftId = shift.ShiftId, UserId = userId, WorkDate = date ?? DateOnly.FromDateTime(Clock.Now),
            CreatedBy = Manager, CreatedAt = Clock.Now, Status = working ? "WORKING" : "PLANNED",
            StartedAt = working ? Clock.Now : null, FirstFloorLocationId = pair?.FirstFloorLocationId, SecondFloorLocationId = pair?.SecondFloorLocationId };
        Db.WorkdayAssignments.Add(day); await Db.SaveChangesAsync(Ct); return day;
    }

    public async Task<string> HoursToken(long userId, WorkdayShift shift, DateOnly date) =>
        (await Workday.BatchCandidates(shift.ShiftId, [date], Ct)).Users.Single(u => u.UserId == userId).HoursToken!;

    public async Task<Room> NewRoom(int pair = 0)
    {
        var room = new Room { BranchId = Branch, LocationId = Pairs[pair].FirstFloorLocationId, RoomTypeId = RoomType,
            DepartmentId = Department, Code = "R" + Guid.NewGuid().ToString("N")[..16], OperationalStatus = "DIRTY", TurnoverNo = 1, IsActive = true, CreatedAt = Clock.Now };
        Db.Rooms.Add(room); await Db.SaveChangesAsync(Ct); return room;
    }

    public async Task SetCleaningMinutes(int cleaningMinutes)
    {
        var code = $"ROOM-{Branch}-{RoomType}";
        var setting = await Db.ReferenceValues.SingleOrDefaultAsync(v => v.Kind == "ROOM_CLEANING" && v.Code == code, Ct);
        if (setting == null)
        {
            setting = new ReferenceValue { Kind = "ROOM_CLEANING", Code = code, Name = code, IsActive = true };
            Db.ReferenceValues.Add(setting);
        }
        setting.SettingsJson = JsonSerializer.Serialize(new { cleaningMinutes });
        await Db.SaveChangesAsync(Ct);
    }

    public CreateWorkRequest Request(Room room, long? user = null, int? legacyDuration = null, bool support = false) =>
        new(Branch, "CLEANING", Tag + " cleaning", null, Department, room.RoomId, null, null, null, null, null, null, null, null,
            RoomRowVersion: Convert.ToBase64String(room.RowVersion), AssigneeUserId: user ?? Staff, DurationMinutes: legacyDuration, IsCrossFloorSupport: support);

    public async Task<WorkItem> Create(Room room, long? user = null, int? legacyDuration = null, bool support = false)
    {
        var result = (ResourceDto)await Work.Create(Request(room, user, legacyDuration, support), Ct);
        var id = Convert.ToInt64(result.Fields["workId"]);
        return await Db.WorkItems.SingleAsync(w => w.WorkId == id, Ct);
    }

    public async Task Start(WorkItem work)
    {
        await Login(Staff);
        await Work.Act(work.WorkId, "accept", Action(work), Ct);
        await Work.Act(work.WorkId, "start", Action(work), Ct);
        await Login(Supervisor);
    }

    public static ActionRequest Action(WorkItem work) => new(Convert.ToBase64String(work.RowVersion), Guid.NewGuid());
    public async Task Commit() { await transaction!.CommitAsync(Ct); committed = true; }
    public async ValueTask DisposeAsync()
    {
        if (transaction != null) { if (!committed) await transaction.RollbackAsync(Ct); await transaction.DisposeAsync(); }
        await Db.DisposeAsync();
    }
}
