using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using Xunit;
using static HotelOps.Compact.Tests.HousekeepingDispatchFixture;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class HousekeepingDispatchSupportTests
{
    private sealed class EvidenceEnvironment(string root) : IWebHostEnvironment
    {
        public string ApplicationName { get; set; } = "HotelOps.Api";
        public string EnvironmentName { get; set; } = "Test";
        public string ContentRootPath { get; set; } = root;
        public string WebRootPath { get; set; } = root;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task LocalUnstartedAndAcceptedWorkCountTowardSupportCapacity()
    {
        await using var f = await Open();
        var local = await f.Create(await f.NewRoom());
        await f.SetCleaningMinutes(25);
        var target = await f.NewRoom(1);
        foreach (var accepted in new[] { false, true })
        {
            if (accepted)
            {
                await f.Login(f.Staff);
                await f.Work.Act(local.WorkId, "accept", Action(local), Ct);
                await f.Login(f.Supervisor);
            }
            var queued = Assert.Single((await f.Work.CleaningDispatch(f.Branch, target.RoomId, null, Ct, support: true)).Candidates);
            Assert.Equal(1, queued.QueuedCount);
            Assert.Equal(local.DueAt, queued.ExpectedStartAt);
        }
        await f.Login(f.Staff);
        await f.Work.Act(local.WorkId, "start", Action(local), Ct);
        await f.Login(f.Supervisor);
        var candidate = Assert.Single((await f.Work.CleaningDispatch(f.Branch, target.RoomId, null, Ct, support: true)).Candidates);
        Assert.True(candidate.IsBusy); Assert.True(candidate.IsSupport);
        Assert.Equal(local.WorkId, candidate.CurrentWorkId); Assert.Null(candidate.NextWorkId);
        Assert.Equal(local.DueAt, candidate.ExpectedStartAt);
        Assert.Equal(local.DueAt!.Value.AddMinutes(25), candidate.ExpectedEndAt);
        var support = await f.Create(target, support: true);
        var nextRoom = await f.NewRoom(1);
        Assert.Equal("CLEANING_SUPPORT_ALREADY_ASSIGNED", (await Assert.ThrowsAsync<ApiException>(() => f.Create(nextRoom, support: true))).Code);
        Assert.Equal(candidate.ExpectedEndAt, support.DueAt);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task EveryUnfinishedSupportStateBlocksAnotherAndCompletionReleasesIt()
    {
        await using var f = await Open();
        var support = await f.Create(await f.NewRoom(1), support: true);
        await f.SetCleaningMinutes(20);
        var target = await f.NewRoom(1);
        foreach (var step in new[] { (Action: "", Status: "ASSIGNED"), (Action: "accept", Status: "ASSIGNED"),
            (Action: "start", Status: "IN_PROGRESS"), (Action: "pause", Status: "ON_HOLD") })
        {
            if (step.Action != "")
            {
                await f.Login(f.Staff);
                await f.Work.Act(support.WorkId, step.Action, Action(support) with { Reason = "Support lifecycle verification" }, Ct);
                await f.Login(f.Supervisor);
            }
            Assert.Equal(step.Status, support.Status);
            // Cleaning acceptance retains ASSIGNED and records acceptance on the assignment.
            var assignment = await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == support.WorkId && a.AssignmentStatus == "ACTIVE", Ct);
            Assert.Equal(step.Action != "", assignment.AcceptedAt != null);
            var result = await f.Work.CleaningDispatch(f.Branch, target.RoomId, 20, Ct, support: true);
            Assert.Empty(result.Candidates);
            Assert.Contains(result.RejectionReasons, r => r.Code == "CLEANING_SUPPORT_ALREADY_ASSIGNED");
            Assert.Equal("CLEANING_SUPPORT_ALREADY_ASSIGNED", (await Assert.ThrowsAsync<ApiException>(() => f.Create(target, support: true))).Code);
        }
        await f.Login(f.Staff);
        await f.Work.Act(support.WorkId, "resume", Action(support), Ct);
        await f.Supplies.RecordUse(support.WorkId, new(Guid.NewGuid(), [], "No materials required for this room type"), Ct);
        var evidenceParent = Path.GetFullPath(Path.Combine(Path.GetTempPath(), "HotelOps-dispatch-support"));
        var evidenceRoot = Path.Combine(evidenceParent, Guid.NewGuid().ToString("N"));
        try
        {
            var environment = new EvidenceEnvironment(evidenceRoot);
            var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
                { ["Compact:EvidenceDirectory"] = evidenceRoot }).Build();
            var work = new WorkService(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock, f.Notifications, f.Documents,
                new(f.Db, f.Actor, f.Clock), f.Supplies,
                new(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, f.Clock, f.Supplies, f.Documents, f.Notifications),
                environment, configuration);
            var evidence = new EvidenceService(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, work, f.Documents, environment, configuration, f.Clock);
            var bytes = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAQSURBVChTY/jPwPCfYRQAAAobAf8DJmCxAAAAAElFTkSuQmCC");
            using var stream = new MemoryStream(bytes);
            var photo = (ResourceDto)await evidence.Upload(f.Branch, support.WorkId, null, null,
                new FormFile(stream, 0, bytes.Length, "file", "support-completion.png")
                    { Headers = new HeaderDictionary(), ContentType = "image/png" }, Ct);
            var photoId = Convert.ToInt64(photo.Fields["attachmentId"]);
            // Align the SQL-default upload timestamp with the fixture's execution clock.
            (await f.Db.Attachments.SingleAsync(a => a.AttachmentId == photoId, Ct)).CreatedAt = f.Clock.Now;
            await f.Db.SaveChangesAsync(Ct);
            await f.CleaningCatalog();
            var preview = await work.CleaningMaterialChecklist(support.WorkId, Ct);
            await work.Act(support.WorkId, "complete", Action(support) with { AttachmentIds = [photoId],
                MaterialReport = new(preview.Version, preview.Lines.Select(l => new CleaningMaterialAnswer(l.ItemId, 0, true, null)).ToArray()) }, Ct);
        }
        finally
        {
            if (!Path.GetFullPath(evidenceRoot).StartsWith(evidenceParent + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                throw new InvalidOperationException("Unexpected evidence path");
            if (Directory.Exists(evidenceRoot)) Directory.Delete(evidenceRoot, true);
        }
        Assert.Equal("PENDING_INSPECTION", support.Status);
        Assert.NotNull(support.CompletedAt);
        Assert.False(await f.Db.WorkIntervals.AnyAsync(i => i.WorkId == support.WorkId && i.ClosedAt == null, Ct));
        await f.Login(f.Supervisor);
        var released = Assert.Single((await f.Work.CleaningDispatch(f.Branch, target.RoomId, 20, Ct, support: true)).Candidates);
        Assert.False(released.IsBusy); Assert.Null(released.CurrentWorkId); Assert.Null(released.NextWorkId);
        await f.Create(target, support: true);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task CancellationAndReassignmentAwayReleaseSupportCapacity()
    {
        await using var f = await Open();
        var other = await f.NewUser("HK_STAFF");
        await f.AddDuty(other, f.Shift, f.Pairs[0]);
        var first = await f.Create(await f.NewRoom(1), support: true);
        await f.Work.Act(first.WorkId, "assign", new(Convert.ToBase64String(first.RowVersion), Guid.NewGuid(),
            UserId: other, DurationMinutes: 20, IsCrossFloorSupport: true), Ct);
        var second = await f.Create(await f.NewRoom(1), support: true);
        await f.Work.Act(second.WorkId, "cancel", new(Convert.ToBase64String(second.RowVersion), Guid.NewGuid(), Reason: "Hủy"), Ct);
        await f.SetCleaningMinutes(20);
        var target = await f.NewRoom(1);
        Assert.Equal(f.Staff, Assert.Single((await f.Work.CleaningDispatch(f.Branch, target.RoomId, 20, Ct, support: true)).Candidates).UserId);
        await f.Create(target, support: true);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task StaleCandidateCannotReassignSecondSupportAndReportsSelectedEmployeesBlocker()
    {
        await using var f = await Open();
        var firstHelper = await f.NewUser("HK_STAFF"); await f.AddDuty(firstHelper, f.Shift, f.Pairs[0]);
        var local = await f.Create(await f.NewRoom(), firstHelper);
        var targetOwner = await f.NewUser("HK_STAFF"); await f.AddDuty(targetOwner, f.Shift, f.Pairs[1]);
        var target = await f.Create(await f.NewRoom(1), targetOwner);
        var candidate = await f.Work.CleaningDispatch(f.Branch, target.RoomId!.Value, 20, Ct, target.WorkId, support: true);
        Assert.Contains(candidate.Candidates, c => c.UserId == f.Staff);
        await f.Create(await f.NewRoom(1), support: true);
        var error = await Assert.ThrowsAsync<ApiException>(() => f.Work.Act(target.WorkId, "assign",
            new(Convert.ToBase64String(target.RowVersion), Guid.NewGuid(), UserId: f.Staff, DurationMinutes: 20, IsCrossFloorSupport: true), Ct));
        Assert.Equal("CLEANING_SUPPORT_ALREADY_ASSIGNED", error.Code);
        Assert.Equal(targetOwner, (await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == target.WorkId && a.AssignmentStatus == "ACTIVE", Ct)).AssigneeUserId);
        Assert.Equal("ASSIGNED", local.Status);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task HeldLocalJobAndUnresolvedOtherFloorJobCannotQualifyAsRunningLocalWork()
    {
        await using var f = await Open();
        var local = await f.Create(await f.NewRoom());
        await f.Start(local);
        var target = await f.NewRoom(1);
        await f.Login(f.Staff);
        await f.Work.Act(local.WorkId, "pause", new(Convert.ToBase64String(local.RowVersion), Guid.NewGuid(), Reason: "Tạm dừng"), Ct);
        await f.Login(f.Supervisor);
        Assert.Empty((await f.Work.CleaningDispatch(f.Branch, target.RoomId, 20, Ct, support: true)).Candidates);
        await f.Login(f.Staff);
        await f.Work.Act(local.WorkId, "resume", Action(local), Ct);
        await f.Login(f.Supervisor);
        var room = await f.Db.Rooms.SingleAsync(r => r.RoomId == local.RoomId, Ct);
        room.LocationId = f.Pairs[1].FirstFloorLocationId;
        await f.Db.SaveChangesAsync(Ct);
        var result = await f.Work.CleaningDispatch(f.Branch, target.RoomId, 20, Ct, support: true);
        Assert.Empty(result.Candidates);
        Assert.Contains(result.RejectionReasons, r => r.Code == "CLEANING_SUPPORT_DUTY_MISMATCH");
        Assert.Equal("CLEANING_SUPPORT_DUTY_MISMATCH", (await Assert.ThrowsAsync<ApiException>(() => f.Create(target, support: true))).Code);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task SupportFromPreviousDutyStillBlocksAfterCurrentFloorPairChanges()
    {
        await using var f = await Open();
        f.Clock.Now = f.Clock.Now.Date.AddMinutes(f.Shift.EndMinute - 45);
        var support = await f.Create(await f.NewRoom(1), support: true);
        f.Duty.Status = "ENDED"; f.Duty.EndedAt = f.Clock.Now;
        var oldSupervisorDuty = await f.Db.WorkdayAssignments.SingleAsync(a => a.UserId == f.Supervisor && a.Status == "WORKING", Ct);
        oldSupervisorDuty.Status = "ENDED"; oldSupervisorDuty.EndedAt = f.Clock.Now;
        await f.Db.SaveChangesAsync(Ct);
        // The prior-day support remains active, even though today's floor pair contains its room.
        f.Clock.Now = f.Clock.Now.AddDays(1);
        await f.AddDuty(f.Staff, f.Shift, f.Pairs[1]);
        var supervisorShift = await f.Db.WorkdayShifts.SingleAsync(s => s.ShiftId == oldSupervisorDuty.ShiftId, Ct);
        await f.AddDuty(f.Supervisor, supervisorShift, null);
        await f.Login(f.Supervisor);
        var target = await f.NewRoom();
        var result = await f.Work.CleaningDispatch(f.Branch, target.RoomId, 20, Ct, support: true);
        Assert.Empty(result.Candidates);
        Assert.Contains(result.RejectionReasons, r => r.Code == "CLEANING_SUPPORT_ALREADY_ASSIGNED");
        Assert.Equal("CLEANING_SUPPORT_ALREADY_ASSIGNED", (await Assert.ThrowsAsync<ApiException>(() => f.Create(target, support: true))).Code);
        Assert.Equal(f.Duty.AssignmentId, (await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == support.WorkId && a.AssignmentStatus == "ACTIVE", Ct)).WorkdayAssignmentId);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task PendingSupportReworkBlocksAnotherButRunningLocalReworkQualifies()
    {
        await using var f = await Open();
        var room = await f.NewRoom(1);
        var parent = await f.Create(room, support: true);
        parent.Status = "REWORK_REQUIRED"; parent.CompletedAt = f.Clock.Now;
        await f.Db.SaveChangesAsync(Ct);
        await f.SetCleaningMinutes(25);
        var result = (ResourceDto)await f.Work.Create(f.Request(room, support: true) with
            { Kind = "REWORK", ParentWorkId = parent.WorkId, RoomRowVersion = null }, Ct);
        var reworkId = Convert.ToInt64(result.Fields["workId"]);
        var rework = await f.Db.WorkItems.SingleAsync(w => w.WorkId == reworkId, Ct);
        Assert.Equal("PENDING_ACCEPTANCE", rework.Status);
        Assert.Equal(f.Clock.Now.AddMinutes(25), rework.DueAt);
        var target = await f.NewRoom(1);
        Assert.Equal("CLEANING_SUPPORT_ALREADY_ASSIGNED", (await Assert.ThrowsAsync<ApiException>(() => f.Create(target, support: true))).Code);
        await f.Work.Act(rework.WorkId, "cancel", new(Convert.ToBase64String(rework.RowVersion), Guid.NewGuid(), Reason: "Hủy"), Ct);

        var localRoom = await f.NewRoom();
        var localParent = await f.Create(localRoom);
        localParent.Status = "REWORK_REQUIRED"; localParent.CompletedAt = f.Clock.Now;
        await f.Db.SaveChangesAsync(Ct);
        var localResult = (ResourceDto)await f.Work.Create(f.Request(localRoom) with
            { Kind = "REWORK", ParentWorkId = localParent.WorkId, RoomRowVersion = null }, Ct);
        var localReworkId = Convert.ToInt64(localResult.Fields["workId"]);
        var localRework = await f.Db.WorkItems.SingleAsync(w => w.WorkId == localReworkId, Ct);
        await f.SetCleaningMinutes(20);
        var queued = Assert.Single((await f.Work.CleaningDispatch(f.Branch, target.RoomId, 20, Ct, support: true)).Candidates);
        Assert.Equal(localRework.DueAt, queued.ExpectedStartAt);
        await f.Start(localRework);
        var eligible = Assert.Single((await f.Work.CleaningDispatch(f.Branch, target.RoomId, 20, Ct, support: true)).Candidates);
        Assert.Equal(localRework.WorkId, eligible.CurrentWorkId);
        Assert.Equal(localRework.DueAt, eligible.ExpectedStartAt);
        await f.Create(target, support: true);
    }
}
