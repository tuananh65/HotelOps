using System.Text.Json;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkService
{
    // Acquire the same locks as manual dispatch before the first serializable room read.
    internal async Task LockDeparture(CancellationToken ct)
    {
        await LockCleaningWorkday(ct);
        await StaffSupplyService.Lock(db, ct);
    }

    internal async Task QueueDepartureCleaning(Room room, Guid departureKey, long? receptionist, CancellationToken ct)
    {
        if (!await RoomsNeedingCleaning(room.BranchId).AnyAsync(r => r.RoomId == room.RoomId, ct)) return;
        var floor = await HousekeepingFloorPairs.ResolveRoomFloor(db, room.BranchId, room.RoomId, ct);
        if (floor == null) return;

        DispatchSnapshot snapshot;
        try
        {
            snapshot = await DispatchState(room.BranchId, null, ct);
        }
        catch (ApiException error) when (error.Code is "HOUSEKEEPING_FLOORS_UNAVAILABLE" or "HOUSEKEEPING_FLOOR_ORDER_INVALID")
        {
            // Leave the dirty room in the unassigned queue when no reliable duty can be resolved.
            return;
        }

        // On older overlapping schedules, keep responsibility with the earlier shift until it ends.
        // Workload determines the estimate, never whether a floor owner receives their room.
        var owner = snapshot.Staff.Where(s => s.Pair.Floors.Any(f => f.LocationId == floor))
            .OrderBy(s => s.Start)
            .ThenBy(s => HousekeepingDispatchEvaluator.EvaluateLoad(snapshot.Now, s.Jobs).AvailableAt ?? DateTime.MaxValue)
            .ThenBy(s => s.AssignmentId).FirstOrDefault();
        if (owner == null) return;

        var duty = await (from day in db.WorkdayAssignments.AsNoTracking()
            join shift in db.WorkdayShifts on day.ShiftId equals shift.ShiftId
            where day.AssignmentId == owner.AssignmentId && shift.BranchId == room.BranchId
            select new { day.CreatedBy, shift.DepartmentId }).SingleAsync(ct);
        var load = HousekeepingDispatchEvaluator.EvaluateLoad(snapshot.Now, owner.Jobs);
        var duration = await RoomCleaningTime.ForType(db, room.BranchId, room.RoomTypeId, ct);
        var start = load.AvailableAt ?? snapshot.Now.AddMinutes(HousekeepingDispatchEvaluator.DefaultDurationMinutes * owner.Jobs.Length);
        // As with scheduled work, the duty creator supplies required user FKs for a system source.
        // PMS audits retain a null actor, independently of the signed-in HTTP principal.
        var creator = receptionist ?? duty.CreatedBy;
        var work = new WorkItem
        {
            BranchId = room.BranchId, RoomId = room.RoomId, TurnoverNo = room.TurnoverNo,
            DepartmentId = duty.DepartmentId, WorkNo = Guid.NewGuid().ToString("N"),
            Kind = "CLEANING", Status = WorkRules.Initial("CLEANING"), Title = $"Dọn phòng {room.Code}",
            CreatedBy = creator, CreatedAt = snapshot.Now, PlannedStartAt = start, DueAt = start.AddMinutes(duration)
        };
        db.WorkItems.Add(work);
        await db.SaveChangesAsync(ct);
        room.CurrentCleaningWorkId = work.WorkId;

        const string reason = "Tự động giao theo tầng khi khách trả phòng";
        var source = receptionist == null ? PmsRoomChange.SourceCode : "RECEPTION";
        var dispatch = JsonSerializer.Serialize(new
        {
            source, departureKey, room.RoomId, room.TurnoverNo, work.PlannedStartAt, work.DueAt,
            assigneeUserId = owner.UserId, WorkdayAssignmentId = owner.AssignmentId, IsCrossFloorSupport = false
        });
        var assignmentKey = Guid.NewGuid();
        RecordEvent("CREATED", Guid.NewGuid(), null);
        var initial = work.Status;
        work.Status = "ASSIGNED";
        db.WorkAssignments.Add(new WorkAssignment
        {
            WorkId = work.WorkId, BranchId = room.BranchId, AssigneeUserId = owner.UserId,
            WorkdayAssignmentId = owner.AssignmentId, IsCrossFloorSupport = false,
            AssignedBy = creator, AssignedAt = snapshot.Now, AssignmentStatus = "ACTIVE", Reason = reason
        });
        RecordAudit("CLEANING_DISPATCH", assignmentKey, dispatch);
        RecordEvent("ASSIGN", assignmentKey, initial);
        notifications.Add(room.BranchId, owner.UserId, "WORK_ASSIGNED",
            $"{work.Title} sau khi khách rời phòng", work.WorkId, null, assignmentKey, ack: true);

        void RecordEvent(string type, Guid key, string? from)
        {
            if (receptionist != null)
            {
                Event(work, type, key, reason, from);
                return;
            }
            db.WorkEvents.Add(new WorkEvent
            {
                BranchId = work.BranchId, WorkId = work.WorkId, ActorUserId = creator, EventType = type,
                OperationKey = key, FromStatus = from, ToStatus = work.Status, Reason = reason,
                OccurredAt = snapshot.Now, ProgressPercent = work.ProgressPercent, SnapshotJson = dispatch
            });
            RecordAudit(type, key, JsonSerializer.Serialize(new { work.Status, reason, source, departureKey }));
        }

        void RecordAudit(string action, Guid key, string afterJson) => db.AuditLogs.Add(new AuditLog
        {
            ActorUserId = receptionist, BranchId = work.BranchId, EntityType = "Work", EntityKey = work.WorkId.ToString(),
            Action = action, OperationKey = key, AfterJson = afterJson, OccurredAt = snapshot.Now
        });
    }
}
