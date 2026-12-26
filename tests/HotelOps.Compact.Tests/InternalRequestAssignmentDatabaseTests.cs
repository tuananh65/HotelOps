using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private static async Task<Fixture> OpenInternalRequestFixture()
    {
        var connection = new SqlConnectionStringBuilder(Environment.GetEnvironmentVariable("HOTELOPS_V3_TEST")!);
        Assert.Contains(connection.InitialCatalog, new[] { "HotelOpsCompactV3Test20261204", "HotelOpsCompactDispatchTest202612062008", "HotelOpsCompactV3Test202612190304" });
        Assert.True(connection.IntegratedSecurity);
        return await Open();
    }

    private static async Task AssertIndependent(Func<Task<object>> action)
    {
        var error = await Assert.ThrowsAsync<ApiException>(action);
        Assert.Equal(403, error.Status);
        Assert.Equal("INDEPENDENT_VERIFIER_REQUIRED", error.Code);
    }

    private static async Task<(long Supervisor, long Staff, long Department)> PrepareRequestTeam(Fixture f)
    {
        var supervisor = await f.Login("HOUSEKEEPING_SUPERVISOR");
        var staff = await f.Login("HK_STAFF");
        var department = await f.Department();
        var now = f.Clock.GetUtcNow().UtcDateTime;
        if (!await f.Db.Memberships.AnyAsync(m => m.UserId == supervisor && m.BranchId == f.Branch
            && m.DepartmentId == department && m.Kind == "DEPARTMENT_AUTHORITY"
            && m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now), Ct))
        {
            f.Db.Memberships.Add(new Membership
            {
                UserId = supervisor, BranchId = f.Branch, DepartmentId = department,
                Kind = "DEPARTMENT_AUTHORITY", ValidFrom = now.AddDays(-1)
            });
            await f.Db.SaveChangesAsync(Ct);
        }
        return (supervisor, staff, department);
    }

    [V3DatabaseFact]
    public async Task LinenCoordinationIsHiddenFromRequestsWorkAndNotificationsOnlyWhenGenerated()
    {
        await using var f = await OpenInternalRequestFixture();
        var staff = await f.Login("HK_STAFF");
        var department = await f.Department();
        const string title = "Yêu cầu đồ vải — phối hợp bàn giao";
        var request = new CreateWorkRequest(f.Branch, "INTERNAL_REQUEST", title, "Linen request",
            department, null, null, null, null, null, null, null, null, null, department);
        var created = (ResourceDto)await f.Work.Create(request, Ct);
        var id = Convert.ToInt64(created.Fields["workId"]);
        var service = PersonalRequests(f);
        Assert.Equal(id, (await service.Detail(id, Ct)).Request.WorkId);
        var key = Guid.NewGuid();
        f.Audit.Add("WorkItem", id, "MATERIAL_COORDINATION_REQUESTED", f.Branch, after: new { Purpose = "LINEN" });
        f.Notifications.Add(f.Branch, staff, "WORK_ASSIGNED", title, id, null, key);
        await f.Db.SaveChangesAsync(Ct);
        var notice = await f.Db.Notifications.SingleAsync(n => n.EventKey == key, Ct);
        Assert.DoesNotContain((await service.List(f.Branch, "all", 1, 100, title, Ct)).Items, w => w.WorkId == id);
        Assert.Equal(403, (await Assert.ThrowsAsync<ApiException>(() => service.Detail(id, Ct))).Status);
        Assert.Equal(404, (await Assert.ThrowsAsync<ApiException>(() => f.Work.Detail(id, Ct))).Status);
        Assert.Equal(404, (await Assert.ThrowsAsync<ApiException>(() => f.Notifications.Read(notice.NotificationId, false, Ct))).Status);
        var inbox = ABJson(await f.Notifications.Inbox(1, 100, Ct, f.Branch));
        Assert.DoesNotContain(inbox.GetProperty("items").EnumerateArray(),
            n => n.GetProperty("fields").GetProperty("notificationId").GetInt64() == notice.NotificationId);
    }

    [V3DatabaseFact]
    public async Task DepartmentRequestWithoutCoordinatorStaysDraftUntilSomeoneCanReceiveIt()
    {
        await using var f = await OpenInternalRequestFixture();
        var (supervisor, staff, department) = await PrepareRequestTeam(f);
        var request = new CreateWorkRequest(f.Branch, "INTERNAL_REQUEST", "Department support", "Please help",
            department, null, null, null, null, null, null, null, null, null, department);
        var created = (ResourceDto)await f.Work.Create(request, Ct);
        var id = Convert.ToInt64(created.Fields["workId"]);
        var work = await f.Db.WorkItems.SingleAsync(w => w.WorkId == id, Ct);
        var now = f.Clock.GetUtcNow().UtcDateTime;
        var authorities = await f.Db.Memberships.Where(m => m.BranchId == f.Branch && m.DepartmentId == department
            && m.Kind == "DEPARTMENT_AUTHORITY" && m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now)).ToArrayAsync(Ct);
        var coordinator = authorities.Single(m => m.UserId == supervisor);
        var validTo = coordinator.ValidTo;
        foreach (var membership in authorities) membership.ValidTo = now;
        await f.Db.SaveChangesAsync(Ct);

        var submit = ExecutionAction(work);
        var error = await Assert.ThrowsAsync<ApiException>(() => f.Work.Act(id, "submit", submit, Ct));
        Assert.Equal(409, error.Status);
        Assert.Equal("REQUEST_COORDINATOR_UNAVAILABLE", error.Code);
        Assert.Equal("DRAFT", await f.Db.WorkItems.AsNoTracking().Where(w => w.WorkId == id).Select(w => w.Status).SingleAsync(Ct));
        Assert.False(await f.Db.WorkEvents.AnyAsync(e => e.WorkId == id && e.EventType == "SUBMIT", Ct));
        Assert.False(await f.Db.Notifications.AnyAsync(n => n.WorkId == id, Ct));

        coordinator.ValidTo = validTo;
        await f.Db.SaveChangesAsync(Ct);
        await f.Work.Act(id, "submit", submit, Ct);
        Assert.Equal("SUBMITTED", work.Status);
        var notice = await f.Db.Notifications.SingleAsync(n => n.WorkId == id, Ct);
        Assert.Equal(supervisor, notice.RecipientUserId);
        Assert.Equal(submit.OperationKey, notice.EventKey);
        Assert.DoesNotContain((await PersonalRequests(f).List(f.Branch, "action", 1, 100, work.Title, Ct)).Items, r => r.WorkId == id);

        coordinator.ValidTo = now;
        await f.Db.SaveChangesAsync(Ct);
        Assert.True(ABJson(await f.Work.Detail(id, Ct)).GetProperty("capabilities").GetProperty("requestCoordinatorMissing").GetBoolean());
        coordinator.ValidTo = validTo;
        await f.Db.SaveChangesAsync(Ct);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var inbox = ABJson(await f.Notifications.Inbox(1, 100, Ct, f.Branch));
        Assert.Contains(inbox.GetProperty("items").EnumerateArray(),
            n => n.GetProperty("fields").GetProperty("notificationId").GetInt64() == notice.NotificationId);
        Assert.Contains((await PersonalRequests(f).List(f.Branch, "action", 1, 100, work.Title, Ct)).Items, r => r.WorkId == id);
        Assert.True(ABJson(await f.Work.Detail(id, Ct)).GetProperty("capabilities").GetProperty("canCoordinateRequest").GetBoolean());
        await f.Work.Act(id, "assign", ExecutionAction(work) with { UserId = supervisor }, Ct);
        Assert.Equal("PENDING_ACCEPTANCE", work.Status);
        await f.Work.Act(id, "accept", ExecutionAction(work), Ct);
        Assert.Equal("ACCEPTED", work.Status);
        Assert.Equal(staff, work.CreatedBy);
    }

    [V3DatabaseFact]
    public async Task DepartmentTransferChecksTheNewCoordinatorBeforeMovingTheRequest()
    {
        await using var f = await OpenInternalRequestFixture();
        var keeper = await f.Login("STOREKEEPER");
        var target = await f.Department();
        var (_, _, department) = await PrepareRequestTeam(f);
        Assert.NotEqual(department, target);
        var created = (ResourceDto)await f.Work.Create(new(f.Branch, "INTERNAL_REQUEST", "Transfer support",
            "Arrange help", department, null, null, null, null, null, null, null, null, null, department), Ct);
        var id = Convert.ToInt64(created.Fields["workId"]);
        var work = await f.Db.WorkItems.SingleAsync(w => w.WorkId == id, Ct);
        await f.Work.Act(id, "submit", ExecutionAction(work), Ct);

        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var now = f.Clock.GetUtcNow().UtcDateTime;
        var authorities = await f.Db.Memberships.Where(m => m.BranchId == f.Branch && m.DepartmentId == target
            && m.Kind == "DEPARTMENT_AUTHORITY" && m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now)).ToArrayAsync(Ct);
        foreach (var membership in authorities) membership.ValidTo = now;
        await f.Db.SaveChangesAsync(Ct);
        var route = ExecutionAction(work) with { RelatedId = target };
        var error = await Assert.ThrowsAsync<ApiException>(() => f.Work.Act(id, "route", route, Ct));
        Assert.Equal(409, error.Status);
        Assert.Equal("REQUEST_COORDINATOR_UNAVAILABLE", error.Code);
        Assert.Equal(department, work.DepartmentId);
        Assert.Equal("SUBMITTED", work.Status);
        Assert.False(await f.Db.Notifications.AnyAsync(n => n.EventKey == route.OperationKey, Ct));

        f.Db.Memberships.Add(new Membership
        {
            UserId = keeper, BranchId = f.Branch, DepartmentId = target,
            Kind = "DEPARTMENT_AUTHORITY", ValidFrom = now, ValidTo = now.AddHours(4)
        });
        await f.Db.SaveChangesAsync(Ct);
        await f.Work.Act(id, "route", route, Ct);
        Assert.Equal(target, work.DepartmentId);
        Assert.Equal("PENDING_ACCEPTANCE", work.Status);
        var notice = await f.Db.Notifications.SingleAsync(n => n.WorkId == id && n.EventKey == route.OperationKey, Ct);
        Assert.Equal(keeper, notice.RecipientUserId);
        await f.Login("STOREKEEPER");
        Assert.Contains((await PersonalRequests(f).List(f.Branch, "action", 1, 100, work.Title, Ct)).Items, r => r.WorkId == id);
    }

    [V3DatabaseFact]
    public async Task RequesterCannotBeAssignedDirectlyByCoordinatorOrThroughHandover()
    {
        await using var f = await OpenInternalRequestFixture();
        var (supervisor, staff, department) = await PrepareRequestTeam(f);
        var request = new CreateWorkRequest(f.Branch, "INTERNAL_REQUEST", "Staff coordination", "Coordinate staff",
            department, null, null, null, null, null, null, null, null, null, department);
        await AssertIndependent(() => f.Work.Create(request with { AssigneeUserId = staff }, Ct));
        var catalog = ABJson(await f.Work.InternalRequestTypes(f.Branch, Ct));
        Assert.DoesNotContain(catalog.GetProperty("recipients").EnumerateArray(), row => row.GetProperty("userId").GetInt64() == staff);
        var created = (ResourceDto)await f.Work.Create(request, Ct);
        var id = Convert.ToInt64(created.Fields["workId"]);
        var work = await f.Db.WorkItems.SingleAsync(w => w.WorkId == id, Ct);
        await f.Work.Act(id, "submit", ExecutionAction(work), Ct);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        await f.Work.Act(id, "route", ExecutionAction(work) with { RelatedId = department }, Ct);
        var candidates = ABJson(await f.Work.Candidates(f.Branch, work.Kind, Ct, id)).EnumerateArray()
            .Select(row => row.GetProperty("userId").GetInt64()).ToArray();
        Assert.DoesNotContain(staff, candidates);
        Assert.Contains(supervisor, candidates);
        await AssertIndependent(() => f.Work.Act(id, "assign", ExecutionAction(work) with { UserId = staff }, Ct));
        await f.Work.Act(id, "assign", ExecutionAction(work) with { UserId = supervisor }, Ct);
        var prohibited = ExecutionAction(work) with { UserId = staff, Reason = "Change handler" };
        await AssertIndependent(() => f.Work.Act(id, "assign", prohibited, Ct));
        await AssertIndependent(() => f.Work.Act(id, "handover-offer", prohibited, Ct));
        var oldOffer = new WorkEvent
        {
            BranchId = f.Branch, WorkId = id, EventType = "HANDOVER_OFFERED", ActorUserId = supervisor,
            RecipientUserId = staff, OccurredAt = f.Clock.GetUtcNow().UtcDateTime, OperationKey = Guid.NewGuid(),
            Reason = "Offer before correction", FromStatus = work.Status, ToStatus = work.Status
        };
        f.Db.WorkEvents.Add(oldOffer);
        await f.Db.SaveChangesAsync(Ct);
        await f.Login("HK_STAFF");
        var response = ExecutionAction(work) with { RelatedId = oldOffer.WorkEventId, Reason = "Review old offer" };
        await AssertIndependent(() => f.Work.Act(id, "handover-accept", response, Ct));
        await f.Work.Act(id, "handover-reject", response, Ct);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        foreach (var command in new[] { "accept", "start", "complete" })
            await f.Work.Act(id, command, ExecutionAction(work), Ct);
        await f.Login("HK_STAFF");
        await f.Work.Act(id, "verify", ExecutionAction(work), Ct);
        Assert.Equal("CLOSED", work.Status);
        Assert.Equal(staff, work.VerifiedBy);
        var assignment = await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == id, Ct);
        Assert.Equal(supervisor, assignment.AssigneeUserId);
        Assert.Equal("COMPLETED", assignment.AssignmentStatus);
    }

    [V3DatabaseFact]
    public async Task RequestReassignmentAndHandoverKeepAcceptanceInSync()
    {
        await using var f = await OpenInternalRequestFixture();
        var (supervisor, staff, department) = await PrepareRequestTeam(f);
        var request = new CreateWorkRequest(f.Branch, "INTERNAL_REQUEST", "Change handler", "Cover another shift",
            department, null, null, null, null, null, null, null, null, null, department);
        var created = (ResourceDto)await f.Work.Create(request, Ct);
        var id = Convert.ToInt64(created.Fields["workId"]);
        var work = await f.Db.WorkItems.SingleAsync(w => w.WorkId == id, Ct);
        await f.Work.Act(id, "submit", ExecutionAction(work), Ct);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        await f.Work.Act(id, "route", ExecutionAction(work) with { RelatedId = department }, Ct);
        await f.Work.Act(id, "assign", ExecutionAction(work) with { UserId = supervisor }, Ct);
        await f.Work.Act(id, "accept", ExecutionAction(work), Ct);

        var candidates = ABJson(await f.Work.Candidates(f.Branch, work.Kind, Ct, id)).EnumerateArray()
            .Select(row => row.GetProperty("userId").GetInt64()).ToArray();
        var other = await (from grant in f.Db.UserRoles
                           join role in f.Db.Roles on grant.RoleId equals role.RoleId
                           where grant.BranchId == f.Branch && grant.RevokedAt == null && role.Code == "HK_STAFF"
                               && grant.UserId != staff && grant.UserId != supervisor && candidates.Contains(grant.UserId)
                           orderby grant.UserId select grant.UserId).FirstAsync(Ct);
        await f.Work.Act(id, "assign", ExecutionAction(work) with { UserId = other, Reason = "Change handler" }, Ct);
        Assert.Equal("PENDING_ACCEPTANCE", work.Status);
        var pending = await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == id && a.AssignmentStatus == "ACTIVE", Ct);
        Assert.Equal(other, pending.AssigneeUserId);
        Assert.Null(pending.AcceptedAt);

        f.PreferredUsers["HK_STAFF"] = other;
        await f.Login("HK_STAFF");
        await f.Work.Act(id, "handover-offer", ExecutionAction(work) with { UserId = supervisor, Reason = "Return to lead" }, Ct);
        var offer = await f.Db.WorkEvents.SingleAsync(e => e.WorkId == id && e.EventType == "HANDOVER_OFFERED", Ct);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        await f.Work.Act(id, "handover-accept", ExecutionAction(work) with { RelatedId = offer.WorkEventId, Reason = "Take over" }, Ct);
        Assert.Equal("ACCEPTED", work.Status);
        var accepted = await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == id && a.AssignmentStatus == "ACTIVE", Ct);
        Assert.Equal(supervisor, accepted.AssigneeUserId);
        Assert.NotNull(accepted.AcceptedAt);
        await f.Work.Act(id, "start", ExecutionAction(work), Ct);
        await f.Work.Act(id, "complete", ExecutionAction(work), Ct);
        f.PreferredUsers["HK_STAFF"] = staff;
        await f.Login("HK_STAFF");
        await f.Work.Act(id, "verify", ExecutionAction(work), Ct);
        Assert.Equal("CLOSED", work.Status);
    }

    [V3DatabaseFact]
    public async Task ExistingRequesterAssignmentRequiresReopeningAndCancellationInsteadOfSelfVerification()
    {
        await using var f = await OpenInternalRequestFixture();
        var staff = await f.Login("HK_STAFF");
        var department = await f.Department();
        var supervisor = await f.Login("HOUSEKEEPING_SUPERVISOR");
        var now = f.Clock.GetUtcNow().UtcDateTime;
        var work = new WorkItem
        {
            BranchId = f.Branch, Kind = "INTERNAL_REQUEST", WorkNo = Guid.NewGuid().ToString("N"), Status = "COMPLETED",
            Title = "Legacy self-assigned request", CreatedBy = staff, DepartmentId = department, RequesterDepartmentId = department,
            CreatedAt = now.AddHours(-1), ActualStartAt = now.AddMinutes(-10),
            CompletedAt = now, ProgressPercent = 100
        };
        f.Db.WorkItems.Add(work);
        await f.Db.SaveChangesAsync(Ct);
        var assignment = new WorkAssignment
        {
            WorkId = work.WorkId, BranchId = f.Branch, AssignedBy = supervisor, AssigneeUserId = staff,
            AssignmentStatus = "ACTIVE", AssignedAt = work.CreatedAt, AcceptedAt = work.ActualStartAt
        };
        f.Db.WorkAssignments.Add(assignment);
        await f.Db.SaveChangesAsync(Ct);
        var reopen = ExecutionAction(work) with { Reason = "Requester was also the assignee" };
        var denied = await Assert.ThrowsAsync<ApiException>(() => f.Work.Act(work.WorkId, "reopen", reopen, Ct));
        Assert.Equal(403, denied.Status);
        Assert.Equal("REQUESTER_REQUIRED", denied.Code);
        await f.Login("HK_STAFF");
        var detail = ABJson(await f.Work.Detail(work.WorkId, Ct));
        Assert.True(detail.GetProperty("capabilities").GetProperty("requestAssignmentConflict").GetBoolean());
        await AssertIndependent(() => f.Work.Act(work.WorkId, "verify", ExecutionAction(work), Ct));
        await f.Work.Act(work.WorkId, "reopen", reopen, Ct);
        Assert.Equal("ACCEPTED", work.Status);
        await AssertIndependent(() => f.Work.Act(work.WorkId, "start", ExecutionAction(work), Ct));
        await f.Work.Act(work.WorkId, "cancel", ExecutionAction(work) with { Reason = "Cancel conflicting assignment" }, Ct);
        Assert.Equal("CANCELLED", work.Status);
        Assert.Null(work.VerifiedBy);
        Assert.Equal("CANCELLED", assignment.AssignmentStatus);
        Assert.NotNull(assignment.EndedAt);
        Assert.Equal(2, await f.Db.WorkEvents.CountAsync(e => e.WorkId == work.WorkId && e.Reason != null, Ct));
    }
}
