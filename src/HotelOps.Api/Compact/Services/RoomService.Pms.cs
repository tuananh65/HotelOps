using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;
namespace HotelOps.Api.Compact.Services;

// A PMS command has no human actor. room_events requires one, so the change is persisted in
// audit_logs with a null actor (as automatic shift closure already is) and read back from there.
public sealed record PmsRoomChange(string Source,string? FromStatus,string ToStatus,int TurnoverNo,string? Reason,Guid OperationKey)
{
    public const string SourceCode="BOOKING_SIMULATOR_PMS";
    public const string SourceName="Booking Simulator (PMS)";
    public const string EntityType="Room";
    // Actions that end a stay and put the room back in the cleaning queue.
    public static readonly string[] Departures=["CHECK-OUT","MOVE"];
    public static PmsRoomChange? Read(string? json){
        if(json==null)return null;
        try{var change=JsonSerializer.Deserialize<PmsRoomChange>(json);return change?.Source==SourceCode?change:null;}
        catch(JsonException){return null;}
    }
}

public sealed partial class RoomService
{
    private static readonly string[] PmsActions=["reserve","cancel-reservation","check-in","check-out","move"];

    public async Task<object> PmsBranches(CancellationToken ct)=>await db.Branches.AsNoTracking().Where(b=>b.IsActive)
        .OrderBy(b=>b.Code).Select(b=>new{b.BranchId,b.Code,b.Name}).ToArrayAsync(ct);

    // Only what a PMS needs to mirror the room board: no guest, staff, asset or work content.
    public async Task<object> PmsRooms(CancellationToken ct)=>await (
        from r in db.Rooms.AsNoTracking()
        join b in db.Branches on r.BranchId equals b.BranchId
        join v in db.VRoomReadinesses on r.RoomId equals v.RoomId
        where b.IsActive orderby b.Code,r.Code
        select new{r.RoomId,r.BranchId,r.Code,r.OperationalStatus,r.TurnoverNo,r.RowVersion,v.Readiness,isBlocked=v.Readiness=="BLOCKED",
            floor=db.Locations.Where(l=>l.LocationId==r.LocationId).Select(l=>l.Name).FirstOrDefault(),
            floorNumber=db.Locations.Where(l=>l.LocationId==r.LocationId).Select(l=>l.FloorNumber).FirstOrDefault(),
            roomTypeCode=db.RoomTypes.Where(t=>t.RoomTypeId==r.RoomTypeId).Select(t=>t.Code).FirstOrDefault(),
            roomTypeName=db.RoomTypes.Where(t=>t.RoomTypeId==r.RoomTypeId).Select(t=>t.Name).FirstOrDefault(),
            capacity=db.RoomTypes.Where(t=>t.RoomTypeId==r.RoomTypeId).Select(t=>t.Capacity).FirstOrDefault(),
            cleaningStatus=db.WorkItems.Where(w=>w.WorkId==r.CurrentCleaningWorkId&&w.TurnoverNo==r.TurnoverNo).Select(w=>w.Status).FirstOrDefault()
        }).ToArrayAsync(ct);

    // Same room-state rules as a receptionist command; only the personal admission checks
    // (permission, reception role, own shift) do not apply to a system caller.
    public Task<object> ActFromPms(long id,string action,RoomActionRequest r,CancellationToken ct)=>atomic.Run(async()=>{
        Output.Require(PmsActions.Contains(action),"UNKNOWN_ACTION",400);
        var room=await db.Rooms.SingleOrDefaultAsync(x=>x.RoomId==id,ct)??throw new ApiException(404,"ROOM_NOT_FOUND");
        Output.Require(await db.Branches.AnyAsync(b=>b.BranchId==room.BranchId&&b.IsActive,ct),"BRANCH_INACTIVE");
        Output.Key(r.OperationKey);Output.Version(room.RowVersion,r.RowVersion);Output.Require(room.IsActive,"ROOM_INACTIVE");
        var entityKey=id.ToString();
        Output.Require(!await db.AuditLogs.AnyAsync(a=>a.BranchId==room.BranchId&&a.ActorUserId==null&&a.EntityType==PmsRoomChange.EntityType
            &&a.EntityKey==entityKey&&a.OperationKey==r.OperationKey,ct),"OPERATION_ALREADY_APPLIED");
        var before=room.OperationalStatus;
        var moved=await ApplyStay(room,action,r,ct);
        if(moved is { } move)PmsHistory(move.Target,move.EventType,move.Before,r);
        PmsHistory(room,StayEventType(action,before),before,r);
        await db.SaveChangesAsync(ct);return (object)new{room=Output.Record(room),readiness=Output.Record(await db.VRoomReadinesses.SingleAsync(x=>x.RoomId==id,ct))};
    },ct);

    private void PmsHistory(Room room,string type,string previous,RoomActionRequest r)=>db.AuditLogs.Add(new AuditLog{
        ActorUserId=null,BranchId=room.BranchId,EntityType=PmsRoomChange.EntityType,EntityKey=room.RoomId.ToString(),Action=type,
        OperationKey=r.OperationKey,OccurredAt=clock.GetUtcNow().UtcDateTime,
        AfterJson=JsonSerializer.Serialize(new PmsRoomChange(PmsRoomChange.SourceCode,previous,room.OperationalStatus,room.TurnoverNo,r.Reason,r.OperationKey))});

    // Room history shows staff events and PMS changes as one timeline.
    private async Task<object[]> RoomTimeline(Room room,CancellationToken ct){
        var staff=await db.RoomEvents.AsNoTracking().Where(x=>x.RoomId==room.RoomId).OrderByDescending(x=>x.RoomEventId).Take(200).ToArrayAsync(ct);
        var entityKey=room.RoomId.ToString();
        var system=await db.AuditLogs.AsNoTracking().Where(a=>a.BranchId==room.BranchId&&a.ActorUserId==null&&a.EntityType==PmsRoomChange.EntityType&&a.EntityKey==entityKey)
            .OrderByDescending(a=>a.AuditId).Take(200).ToArrayAsync(ct);
        var pms=system.Select(a=>(a.OccurredAt,Change:PmsRoomChange.Read(a.AfterJson),a.Action)).Where(x=>x.Change!=null)
            .Select(x=>(x.OccurredAt,Record:new ResourceDto("RoomEvent",new Dictionary<string,object?>{
                ["roomId"]=room.RoomId,["branchId"]=room.BranchId,["turnoverNo"]=x.Change!.TurnoverNo,["eventType"]=x.Action,
                ["fromStatus"]=x.Change.FromStatus,["toStatus"]=x.Change.ToStatus,["actorUserId"]=null,["actor"]=PmsRoomChange.SourceName,["source"]=PmsRoomChange.SourceName,
                ["reason"]=x.Change.Reason,["operationKey"]=x.Change.OperationKey,["occurredAt"]=x.OccurredAt})));
        return staff.Select(e=>(e.OccurredAt,Record:Output.Record(e))).Concat(pms)
            .OrderByDescending(x=>x.OccurredAt).Take(200).Select(x=>(object)x.Record).ToArray();
    }
}
