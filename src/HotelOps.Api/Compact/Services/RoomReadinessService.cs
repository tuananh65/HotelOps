using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed class RoomReadinessService(HotelOpsCompactDbContext db, Actor actor, TimeProvider clock)
{
    // Legacy faults can predate their incident and room block. Join once per room
    // so grouped dashboard queries can use the same readiness as admission.
    internal static IQueryable<VRoomReadiness> Effective(HotelOpsCompactDbContext db)
    {
        var faultyRooms = db.Assets.AsNoTracking()
            .Where(a => a.IsActive && a.RoomId != null && a.ConditionCode == "FAULTY")
            .Select(a => new { a.BranchId, a.RoomId }).Distinct();

        return from room in db.VRoomReadinesses.AsNoTracking()
               join fault in faultyRooms on new { room.BranchId, RoomId = (long?)room.RoomId }
                   equals new { fault.BranchId, fault.RoomId } into faults
               from fault in faults.DefaultIfEmpty()
               select new VRoomReadiness
               {
                   RoomId = room.RoomId,
                   BranchId = room.BranchId,
                   OperationalStatus = room.OperationalStatus,
                   TurnoverNo = room.TurnoverNo,
                   IsOccupied = room.IsOccupied,
                   Readiness = room.Readiness != "INACTIVE" && fault.RoomId != null ? "BLOCKED" : room.Readiness
               };
    }

    public async Task Reevaluate(long roomId, long? sourceWorkId, Guid operationKey, string eventType, CancellationToken ct)
    {
        Output.Require(db.Database.CurrentTransaction != null, "READINESS_TRANSACTION_REQUIRED");
        await db.SaveChangesAsync(ct);
        var room = await db.Rooms.SingleAsync(r => r.RoomId == roomId, ct);
        if (!room.IsActive || room.OperationalStatus is "OCCUPIED" or "RESERVED" or "OUT_OF_SERVICE" or "READY") return;
        var facts = await Effective(db).SingleAsync(r => r.RoomId == roomId, ct);
        if (facts.Readiness != "READY") return;
        db.RoomEvents.Add(new RoomEvent {
            BranchId = room.BranchId, RoomId = room.RoomId, SourceWorkId = sourceWorkId,
            TurnoverNo = room.TurnoverNo, EventType = eventType,
            FromStatus = room.OperationalStatus, ToStatus = "READY", ActorUserId = actor.Id,
            OperationKey = operationKey, OccurredAt = clock.GetUtcNow().UtcDateTime
        });
        room.OperationalStatus = "READY";
        await db.SaveChangesAsync(ct);
    }
}
