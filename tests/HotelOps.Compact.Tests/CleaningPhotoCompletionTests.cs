using System.Text.Json;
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
public sealed class CleaningPhotoCompletionTests
{
    [HousekeepingDispatchDatabaseFact]
    public async Task UploadedPhotoCompletesWithoutMaterialRequestOrUsageConfirmation()
    {
        await using var scenario = await Scenario.Open(confirmMaterials: false);
        var f = scenario.Fixture;
        var version = await scenario.Version();
        var photoId = await scenario.Upload();
        var request = new ActionRequest(version, Guid.NewGuid(), AttachmentIds: [photoId], MaterialReport: await scenario.ZeroMaterials());
        var result = (ResourceDto)await scenario.Work.Act(scenario.WorkId, "complete", request, Ct);
        Assert.Equal("PENDING_INSPECTION", result.Fields["status"]);
        await scenario.EndRequest();
        Assert.Equal(1, await f.Db.Attachments.CountAsync(a => a.WorkId == scenario.WorkId, Ct));
        Assert.Equal(1, await f.Db.WorkEvents.CountAsync(e => e.WorkId == scenario.WorkId && e.EventType == "COMPLETE", Ct));
        Assert.False(await f.Db.WorkIntervals.AnyAsync(i => i.WorkId == scenario.WorkId && i.ClosedAt == null, Ct));
        Assert.False(await f.Db.InventoryDocuments.AnyAsync(d => d.SourceWorkId == scenario.WorkId, Ct));
        Assert.False(await f.Db.StaffSupplyLedgers.AnyAsync(l => l.WorkId == scenario.WorkId, Ct));
        Assert.False(await f.Db.AuditLogs.AnyAsync(a => a.EntityType == "WorkItem" && a.EntityKey == scenario.WorkId.ToString()
            && a.Action == "WORK_MATERIALS_CONFIRMED", Ct));
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task UploadPreservesWorkVersionAndCompletionRetryCreatesOneReport()
    {
        await using var scenario = await Scenario.Open();
        var f = scenario.Fixture;
        var beforeUpload = await scenario.Version();
        var photoId = await scenario.Upload();

        Assert.Equal(beforeUpload, await scenario.Version());
        Assert.Equal("IN_PROGRESS", (await f.Db.WorkItems.AsNoTracking().SingleAsync(w => w.WorkId == scenario.WorkId, Ct)).Status);
        Assert.False(await f.Db.WorkEvents.AnyAsync(e => e.WorkId == scenario.WorkId && e.EventType == "COMPLETE", Ct));

        var request = new ActionRequest(beforeUpload, Guid.NewGuid(), AttachmentIds: [photoId], MaterialReport: await scenario.ZeroMaterials());
        var result = (ResourceDto)await scenario.Work.Act(scenario.WorkId, "complete", request, Ct);
        Assert.Equal("PENDING_INSPECTION", result.Fields["status"]);
        await scenario.EndRequest();

        var completed = await f.Db.WorkItems.AsNoTracking().SingleAsync(w => w.WorkId == scenario.WorkId, Ct);
        Assert.Equal("PENDING_INSPECTION", completed.Status);
        Assert.NotNull(completed.CompletedAt);
        Assert.NotEqual(beforeUpload, Convert.ToBase64String(completed.RowVersion));
        var completion = await f.Db.WorkEvents.AsNoTracking().SingleAsync(e => e.WorkId == scenario.WorkId && e.EventType == "COMPLETE", Ct);
        Assert.Equal(request.OperationKey, completion.OperationKey);
        Assert.Equal(f.Staff, completion.ActorUserId);
        using (var report = JsonDocument.Parse(completion.SnapshotJson!))
        {
            Assert.Equal(new[] { photoId }, report.RootElement.GetProperty("attachmentIds").EnumerateArray().Select(v => v.GetInt64()).ToArray());
            Assert.Equal(scenario.WorkId, report.RootElement.GetProperty("workId").GetInt64());
            var start = await f.Db.WorkEvents.AsNoTracking().SingleAsync(e => e.WorkId == scenario.WorkId && e.EventType == "START", Ct);
            Assert.Equal(start.WorkEventId, report.RootElement.GetProperty("executionEventId").GetInt64());
        }
        var interval = await f.Db.WorkIntervals.AsNoTracking().SingleAsync(i => i.WorkId == scenario.WorkId, Ct);
        Assert.NotNull(interval.ClosedAt);
        Assert.Equal("COMPLETE", interval.CloseReason);
        Assert.True(interval.EffectiveEndedAt > interval.EffectiveStartedAt);

        // A separate request retries the original operation and pre-upload version.
        var retry = (ResourceDto)await scenario.Work.Act(scenario.WorkId, "complete", request, Ct);
        Assert.Equal("PENDING_INSPECTION", retry.Fields["status"]);
        await scenario.EndRequest();
        Assert.Equal(1, await f.Db.WorkEvents.CountAsync(e => e.WorkId == scenario.WorkId && e.EventType == "COMPLETE", Ct));
        Assert.Equal(1, await f.Db.AuditLogs.CountAsync(a => a.EntityType == "Work" && a.EntityKey == scenario.WorkId.ToString()
            && a.Action == "COMPLETE" && a.OperationKey == request.OperationKey, Ct));
        var retried = await f.Db.WorkItems.AsNoTracking().SingleAsync(w => w.WorkId == scenario.WorkId, Ct);
        Assert.Equal(completed.RowVersion, retried.RowVersion);
        Assert.Equal(completed.CompletedAt, retried.CompletedAt);
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task CompletionWithoutPhotoRejectsWithoutClosingExecution()
    {
        await using var scenario = await Scenario.Open();
        var f = scenario.Fixture;
        var version = await scenario.Version();
        var error = await Assert.ThrowsAsync<ApiException>(() => scenario.Work.Act(scenario.WorkId, "complete",
            new(version, Guid.NewGuid(), AttachmentIds: []), Ct));

        Assert.Equal(400, error.Status);
        Assert.Equal("CLEANING_PHOTO_REQUIRED", error.Code);
        f.Db.ChangeTracker.Clear();
        Assert.Equal(version, await scenario.Version());
        Assert.Equal("IN_PROGRESS", (await f.Db.WorkItems.AsNoTracking().SingleAsync(w => w.WorkId == scenario.WorkId, Ct)).Status);
        Assert.True(await f.Db.WorkIntervals.AnyAsync(i => i.WorkId == scenario.WorkId && i.ClosedAt == null, Ct));
        Assert.False(await f.Db.WorkEvents.AnyAsync(e => e.WorkId == scenario.WorkId && e.EventType == "COMPLETE", Ct));
    }

    [HousekeepingDispatchDatabaseFact]
    public async Task GenuineWorkChangeAfterUploadStillRejectsStaleCompletion()
    {
        await using var scenario = await Scenario.Open();
        var f = scenario.Fixture;
        var beforeUpload = await scenario.Version();
        var photoId = await scenario.Upload();
        Assert.Equal(beforeUpload, await scenario.Version());

        // A real supported state transition changes the aggregate after the photo request.
        await scenario.Work.Act(scenario.WorkId, "pause", new(beforeUpload, Guid.NewGuid(), Reason: "Pause before completion verification"), Ct);
        await scenario.EndRequest();
        var changedVersion = await scenario.Version();
        Assert.NotEqual(beforeUpload, changedVersion);
        var error = await Assert.ThrowsAsync<ApiException>(() => scenario.Work.Act(scenario.WorkId, "complete",
            new(beforeUpload, Guid.NewGuid(), AttachmentIds: [photoId]), Ct));

        Assert.Equal(409, error.Status);
        Assert.Equal("STALE_ROW_VERSION", error.Code);
        f.Db.ChangeTracker.Clear();
        Assert.Equal(changedVersion, await scenario.Version());
        Assert.Equal("ON_HOLD", (await f.Db.WorkItems.AsNoTracking().SingleAsync(w => w.WorkId == scenario.WorkId, Ct)).Status);
        Assert.False(await f.Db.WorkEvents.AnyAsync(e => e.WorkId == scenario.WorkId && e.EventType == "COMPLETE", Ct));
        Assert.True(await f.Db.Attachments.AnyAsync(a => a.AttachmentId == photoId && a.InvalidatedAt == null, Ct));
    }

    private sealed class AdvancingClock(HousekeepingDispatchClock clock) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow()
        {
            // Different reads inside one command must not share a frozen timestamp.
            clock.Now = clock.Now.AddSeconds(1);
            return new(clock.Now, TimeSpan.Zero);
        }
    }

    private sealed class EvidenceEnvironment(string root) : IWebHostEnvironment
    {
        public string ApplicationName { get; set; } = "HotelOps.Api";
        public string EnvironmentName { get; set; } = "Test";
        public string ContentRootPath { get; set; } = root;
        public string WebRootPath { get; set; } = root;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class Scenario : IAsyncDisposable
    {
        private readonly string evidenceRoot;
        private readonly EvidenceService evidence;
        public HousekeepingDispatchFixture Fixture { get; }
        public WorkService Work { get; }
        public long WorkId { get; }

        private Scenario(HousekeepingDispatchFixture fixture, long workId)
        {
            Fixture = fixture;
            WorkId = workId;
            evidenceRoot = Path.GetFullPath(Path.Combine(Path.GetTempPath(), "HotelOps-cleaning-completion", Guid.NewGuid().ToString("N")));
            var environment = new EvidenceEnvironment(evidenceRoot);
            var configuration = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string, string?>
                { ["Compact:EvidenceDirectory"] = evidenceRoot }).Build();
            var clock = new AdvancingClock(fixture.Clock);
            var f = fixture;
            Work = new(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, clock, f.Notifications, f.Documents,
                new(f.Db, f.Actor, clock), f.Supplies,
                new(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, clock, f.Supplies, f.Documents, f.Notifications),
                environment, configuration);
            evidence = new(f.Db, f.Access, f.Actor, f.Atomic, f.Audit, Work, f.Documents, environment, configuration, clock);
        }

        public static async Task<Scenario> Open(bool confirmMaterials = true)
        {
            var fixture = await HousekeepingDispatchFixture.Open();
            Scenario? scenario = null;
            try
            {
                await fixture.CleaningCatalog();
                var work = await fixture.Create(await fixture.NewRoom());
                await fixture.Login(fixture.Staff);
                scenario = new(fixture, work.WorkId);
                await scenario.EndRequest();
                await scenario.Work.Act(work.WorkId, "accept", new(await scenario.Version(), Guid.NewGuid()), Ct);
                await scenario.EndRequest();
                await scenario.Work.Act(work.WorkId, "start", new(await scenario.Version(), Guid.NewGuid()), Ct);
                await scenario.EndRequest();
                if (confirmMaterials)
                    await fixture.Supplies.RecordUse(work.WorkId, new(Guid.NewGuid(), [], "No materials required for this room type"), Ct);
                await scenario.EndRequest();
                return scenario;
            }
            catch
            {
                if (scenario != null) await scenario.DisposeAsync();
                else await fixture.DisposeAsync();
                throw;
            }
        }

        public async Task<string> Version() => Convert.ToBase64String(await Fixture.Db.WorkItems.AsNoTracking()
            .Where(w => w.WorkId == WorkId).Select(w => w.RowVersion).SingleAsync(Ct));

        public async Task<CleaningMaterialSubmission> ZeroMaterials()
        {
            var preview = await Work.CleaningMaterialChecklist(WorkId, Ct);
            return new(preview.Version, preview.Lines.Select(l => new CleaningMaterialAnswer(l.ItemId, 0, true, null)).ToArray());
        }

        public async Task EndRequest()
        {
            // The outer rollback transaction bypasses Atomic's final save. Flush the
            // upload audit before clearing tracking, as a committed HTTP request does.
            await Fixture.Db.SaveChangesAsync(Ct);
            Fixture.Db.ChangeTracker.Clear();
            Fixture.Clock.Now = Fixture.Clock.Now.AddSeconds(15);
        }

        public async Task<long> Upload()
        {
            var bytes = Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAQSURBVChTY/jPwPCfYRQAAAobAf8DJmCxAAAAAElFTkSuQmCC");
            using var stream = new MemoryStream(bytes);
            var photo = (ResourceDto)await evidence.Upload(Fixture.Branch, WorkId, null, null,
                new FormFile(stream, 0, bytes.Length, "file", "cleaning-completion.png")
                    { Headers = new HeaderDictionary(), ContentType = "image/png" }, Ct);
            var id = Convert.ToInt64(photo.Fields["attachmentId"]);
            // SQL supplies wall-clock CreatedAt; keep this test row in the simulated
            // execution timeline, without modifying its work/assignment/event binding.
            (await Fixture.Db.Attachments.SingleAsync(a => a.AttachmentId == id, Ct)).CreatedAt = Fixture.Clock.Now;
            await EndRequest();
            Assert.True(await Fixture.Db.AuditLogs.AnyAsync(a => a.EntityType == "Attachment"
                && a.EntityKey == id.ToString() && a.Action == "UPLOAD" && a.AfterJson != null, Ct));
            return id;
        }

        public async ValueTask DisposeAsync()
        {
            try { await Fixture.DisposeAsync(); }
            finally
            {
                var parent = Path.GetFullPath(Path.Combine(Path.GetTempPath(), "HotelOps-cleaning-completion"));
                if (!evidenceRoot.StartsWith(parent + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                    throw new InvalidOperationException("Evidence cleanup path is outside the test directory.");
                if (Directory.Exists(evidenceRoot)) Directory.Delete(evidenceRoot, recursive: true);
            }
        }
    }
}
