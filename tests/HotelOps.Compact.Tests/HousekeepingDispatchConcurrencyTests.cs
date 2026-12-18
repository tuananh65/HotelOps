using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;
using Xunit.Abstractions;
using static HotelOps.Compact.Tests.HousekeepingDispatchFixture;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class HousekeepingDispatchConcurrencyTests(ITestOutputHelper output)
{
    private sealed record Outcome(long? WorkId, string Result, int Session);

    private Task<Outcome[]> Race(HousekeepingDispatchFixture seed, Actor[] actors, CreateWorkRequest[] requests) =>
        RaceCommands(seed, actors, (worker, index) => worker.Work.Create(requests[index], Ct));

    private async Task<Outcome[]> RaceCommands(HousekeepingDispatchFixture seed, Actor[] actors,
        Func<HousekeepingDispatchFixture, int, Task<object>> command)
    {
        using var ready = new CountdownEvent(2);
        var release = new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var tasks = actors.Select(async (actor, index) =>
        {
            await using var db = await Database(true);
            await db.Database.OpenConnectionAsync(Ct);
            var session = ((SqlConnection)db.Database.GetDbConnection()).ServerProcessId;
            var worker = Worker(db, seed, actor);
            ready.Signal();
            await release.Task.WaitAsync(TimeSpan.FromSeconds(30));
            try
            {
                // No shared/outer transaction: WorkService's Atomic transaction must commit or reject independently.
                var result = (ResourceDto)await command(worker, index);
                return new Outcome(Convert.ToInt64(result.Fields["workId"]), "COMMITTED", session);
            }
            catch (ApiException error) { return new Outcome(null, error.Code, session); }
        }).ToArray();
        Assert.True(await Task.Run(() => ready.Wait(TimeSpan.FromSeconds(30))), "Both independent SQL sessions must reach the release barrier.");
        release.SetResult();
        var outcomes = await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(60));
        Assert.Equal(2, outcomes.Select(o => o.Session).Distinct().Count());
        output.WriteLine(System.Text.Json.JsonSerializer.Serialize(outcomes));
        return outcomes;
    }

    private static async Task<Actor[]> Supervisors(HousekeepingDispatchFixture f)
    {
        var first = await f.Login(f.Supervisor);
        var secondId = await f.NewUser("HOUSEKEEPING_SUPERVISOR");
        var shift = await f.Db.WorkdayShifts.SingleAsync(s => s.BranchId == f.Branch && s.RoleId ==
            f.Db.Roles.Where(r => r.Code == "HOUSEKEEPING_SUPERVISOR").Select(r => r.RoleId).Single(), Ct);
        await f.AddDuty(secondId, shift, null);
        return [first, await f.Login(secondId)];
    }

    [HousekeepingDispatchConcurrencyFact]
    public async Task SimultaneousSupervisorsCannotAssignSameRoomTurnoverTwice()
    {
        await using var seed = await Open(race: true);
        var actors = await Supervisors(seed);
        var secondStaff = await seed.NewUser("HK_STAFF");
        await seed.AddDuty(secondStaff, seed.Shift, seed.Pairs[0]);
        var room = await seed.NewRoom();
        var requests = new[] { seed.Request(room), seed.Request(room, secondStaff) };
        await seed.Commit();
        var results = await Race(seed, actors, requests);
        Assert.Single(results, o => o.WorkId != null);
        Assert.Equal("ROOM_NO_LONGER_NEEDS_CLEANING", Assert.Single(results, o => o.WorkId == null).Result);
        await using var verify = await Database(true);
        Assert.Equal(1, await verify.WorkItems.CountAsync(w => w.RoomId == room.RoomId && w.TurnoverNo == room.TurnoverNo && w.Kind == "CLEANING", Ct));
        Assert.Equal(1, await verify.WorkAssignments.CountAsync(a => a.BranchId == seed.Branch && a.AssignmentStatus == "ACTIVE", Ct));
        var persisted = await verify.WorkItems.SingleAsync(w => w.RoomId == room.RoomId, Ct);
        Assert.Equal(seed.Clock.Now, persisted.PlannedStartAt);
        Assert.Equal(seed.Clock.Now.AddMinutes(30), persisted.DueAt);
    }

    [HousekeepingDispatchConcurrencyFact]
    public async Task SimultaneousAssignmentsCannotSpendRemainingTimeTwice()
    {
        await using var seed = await Open(race: true);
        var actors = await Supervisors(seed);
        seed.Clock.Now = seed.Clock.Now.Date.AddMinutes(seed.Shift.EndMinute - 75);
        var current = await seed.Create(await seed.NewRoom());
        await seed.Start(current);
        var first = await seed.NewRoom(); var second = await seed.NewRoom();
        var requests = new[] { seed.Request(first), seed.Request(second) };
        await seed.Commit();
        var results = await Race(seed, actors, requests);
        var winner = Assert.Single(results, o => o.WorkId != null);
        Assert.Equal("CLEANING_SHIFT_TIME_INSUFFICIENT", Assert.Single(results, o => o.WorkId == null).Result);
        await using var verify = await Database(true);
        Assert.Equal(2, await verify.WorkAssignments.CountAsync(a => a.AssigneeUserId == seed.Staff && a.AssignmentStatus == "ACTIVE", Ct));
        var next = await verify.WorkItems.SingleAsync(w => w.WorkId == winner.WorkId, Ct);
        Assert.Equal(current.DueAt, next.PlannedStartAt);
        Assert.Equal(current.DueAt!.Value.AddMinutes(30), next.DueAt);
        Assert.Equal(1, await verify.WorkItems.CountAsync(w => (w.RoomId == first.RoomId || w.RoomId == second.RoomId) && w.Kind == "CLEANING", Ct));
        Assert.Equal(current.DueAt, (await verify.WorkItems.SingleAsync(w => w.WorkId == current.WorkId, Ct)).DueAt);
    }

    [HousekeepingDispatchConcurrencyFact]
    public async Task SimultaneousSupportAssignmentsCannotSpendSingleSupportSlotTwice()
    {
        await using var seed = await Open(race: true);
        var actors = await Supervisors(seed);
        var current = await seed.Create(await seed.NewRoom());
        await seed.Start(current);
        var first = await seed.NewRoom(1); var second = await seed.NewRoom(1);
        var requests = new[] { seed.Request(first, support: true), seed.Request(second, support: true) };
        await seed.Commit();
        var results = await Race(seed, actors, requests);
        var winner = Assert.Single(results, o => o.WorkId != null);
        Assert.Equal("CLEANING_SUPPORT_ALREADY_ASSIGNED", Assert.Single(results, o => o.WorkId == null).Result);
        await using var verify = await Database(true);
        Assert.Equal(1, await verify.WorkAssignments.CountAsync(a => a.AssigneeUserId == seed.Staff
            && a.AssignmentStatus == "ACTIVE" && a.IsCrossFloorSupport == true, Ct));
        Assert.Equal(2, await verify.WorkAssignments.CountAsync(a => a.AssigneeUserId == seed.Staff && a.AssignmentStatus == "ACTIVE", Ct));
        var assigned = await verify.WorkItems.SingleAsync(w => w.WorkId == winner.WorkId, Ct);
        Assert.Equal(current.DueAt, assigned.PlannedStartAt);
        Assert.Equal(current.DueAt!.Value.AddMinutes(30), assigned.DueAt);
    }

    [HousekeepingDispatchConcurrencyFact]
    public async Task SimultaneousSupportReassignmentsCannotSpendSingleSupportSlotTwice()
    {
        await using var seed = await Open(race: true);
        var actors = await Supervisors(seed);
        var firstOwner = await seed.NewUser("HK_STAFF"); await seed.AddDuty(firstOwner, seed.Shift, seed.Pairs[1]);
        var secondOwner = await seed.NewUser("HK_STAFF"); await seed.AddDuty(secondOwner, seed.Shift, seed.Pairs[1]);
        var first = await seed.Create(await seed.NewRoom(1), firstOwner);
        var second = await seed.Create(await seed.NewRoom(1), secondOwner);
        var works = new[] { first, second };
        var requests = works.Select(w => new ActionRequest(Convert.ToBase64String(w.RowVersion), Guid.NewGuid(),
            UserId: seed.Staff, DurationMinutes: 20, IsCrossFloorSupport: true)).ToArray();
        await seed.Commit();
        var results = await RaceCommands(seed, actors, (worker, index) => worker.Work.Act(works[index].WorkId, "assign", requests[index], Ct));
        Assert.Single(results, o => o.WorkId != null);
        Assert.Equal("CLEANING_SUPPORT_ALREADY_ASSIGNED", Assert.Single(results, o => o.WorkId == null).Result);
        await using var verify = await Database(true);
        Assert.Equal(1, await verify.WorkAssignments.CountAsync(a => a.AssigneeUserId == seed.Staff
            && a.AssignmentStatus == "ACTIVE" && a.IsCrossFloorSupport == true, Ct));
        Assert.Equal(1, await verify.WorkAssignments.CountAsync(a => (a.AssigneeUserId == firstOwner || a.AssigneeUserId == secondOwner)
            && a.AssignmentStatus == "ACTIVE", Ct));
    }
}
