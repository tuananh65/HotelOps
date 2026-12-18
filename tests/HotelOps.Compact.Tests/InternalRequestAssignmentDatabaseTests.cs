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
