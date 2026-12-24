using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Contracts;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class RoomService
{
    private sealed record RecordedMaterials(CleaningMaterialPreview Preview,CleaningMaterialAnswer[] Answers);
    internal static object? ReadRoomMaterials(string? snapshot)
    {
        if(string.IsNullOrWhiteSpace(snapshot))return null;
        try{
            using var json=JsonDocument.Parse(snapshot);
            if(!json.RootElement.TryGetProperty("materials",out var materials))return null;
            var report=JsonSerializer.Deserialize<RecordedMaterials>(materials.GetRawText(),new JsonSerializerOptions{PropertyNameCaseInsensitive=true});
            if(report?.Preview?.Lines==null||report.Answers==null)return null;
            var recoveryRecorded=json.RootElement.TryGetProperty("reportVersion",out var version)&&version.TryGetInt32(out var number)&&number>=3;
            return new{report.Preview.AssignmentId,report.Preview.DutyId,report.Preview.ExecutionStartedAt,
                lines=report.Answers.Select(a=>{
                    var row=report.Preview.Lines.SingleOrDefault(r=>r.ItemId==a.ItemId);
                    return new{a.ItemId,a.Actual,a.Checked,a.Reason,RecoveredDirty=recoveryRecorded?(decimal?)a.RecoveredDirty:null,
                        RecoveredDamaged=recoveryRecorded?(decimal?)a.RecoveredDamaged:null,a.LinenAction,row?.Name,row?.Unit,row?.Purpose,row?.Reference};
                }).ToArray()};
        }catch(JsonException){return null;}
    }
    // Owner-approved room-scoped read capability. Does not change general asset or work access.
    public async Task<object> OperationalDetail(long id, int page, CancellationToken ct)
    {
        Output.Require(page is >=1 and <=100000,"INVALID_PAGE",400);
        var room=await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r=>r.RoomId==id,ct)
            ??throw new ApiException(404,"ROOM_NOT_FOUND");
        await access.Require("ROOM_VIEW",room.BranchId,ct:ct);
        Output.Require(await access.HasRole("OPERATION_MANAGER",room.BranchId,ct),"ROOM_DETAIL_MANAGER_REQUIRED",403);
        var overview=await (from r in db.Rooms.AsNoTracking()
            join b in db.Branches on r.BranchId equals b.BranchId
            join t in db.RoomTypes on r.RoomTypeId equals t.RoomTypeId
            join l in db.Locations on r.LocationId equals l.LocationId
            join v in RoomReadinessService.Effective(db) on r.RoomId equals v.RoomId
            where r.RoomId==id&&r.BranchId==room.BranchId
            select new{r.RoomId,r.Code,r.BranchId,branch=b.Name,floor=l.Name,roomType=t.Name,t.Capacity,
                r.OperationalStatus,r.TurnoverNo,r.IsActive,v.Readiness,v.IsOccupied,
                cleaningStatus=db.WorkItems.Where(w=>w.WorkId==r.CurrentCleaningWorkId&&w.BranchId==r.BranchId&&w.TurnoverNo==r.TurnoverNo).Select(w=>w.Status).FirstOrDefault(),
                inspectionStatus=db.WorkItems.Where(w=>w.ParentWorkId==r.CurrentCleaningWorkId&&w.BranchId==r.BranchId&&w.Kind=="INSPECTION"&&w.TurnoverNo==r.TurnoverNo).OrderByDescending(w=>w.WorkId).Select(w=>w.Status).FirstOrDefault()}).SingleAsync(ct);
        var assets=await db.Assets.AsNoTracking().Where(a=>a.BranchId==room.BranchId&&a.RoomId==id)
            .OrderBy(a=>a.AssetCode).Select(a=>new{a.AssetId,a.AssetCode,a.Name,a.ConditionCode,a.IsActive,
                typeName=db.ReferenceValues.Where(t=>t.ReferenceId==a.AssetTypeId).Select(t=>t.Name).FirstOrDefault()}).ToArrayAsync(ct);
        var canViewSupplies=await access.Allows("INVENTORY_VIEW",room.BranchId,ct:ct);
        var positions=await (from p in db.ReusablePositions.AsNoTracking()
            join i in db.InventoryItems on p.ItemId equals i.ItemId
            join c in db.ReferenceValues on i.CategoryId equals c.ReferenceId
            join u in db.ReferenceValues on i.BaseUnitId equals u.ReferenceId
            where canViewSupplies&&p.BranchId==room.BranchId&&p.RoomId==id&&p.Quantity>0
            orderby i.Name,p.Status
            select new{p.PositionId,p.ItemId,i.Code,i.Name,p.Quantity,p.Status,unit=u.Name,categoryCode=c.Code}).ToArrayAsync(ct);
        var blocks=await db.RoomBlocks.AsNoTracking().Where(b=>b.RoomId==id&&b.BranchId==room.BranchId&&b.ReleasedAt==null)
            .Select(b=>new{b.BlockId,b.Reason,b.SourceWorkId,b.BlockedAt}).ToArrayAsync(ct);
        var works=db.WorkItems.AsNoTracking().Where(w=>w.BranchId==room.BranchId&&w.RoomId==id
            &&(w.Kind=="CLEANING"||w.Kind=="REWORK"||w.Kind=="INSPECTION"||w.Kind=="INCIDENT"||w.Kind=="MAINTENANCE"));
        var openIncidents=await works.Where(w=>w.Kind=="INCIDENT"&&!WorkRules.Terminal.Contains(w.Status))
            .Select(w=>new{w.WorkId,w.WorkNo,w.Title,w.Status,w.AssetId,w.CreatedAt}).ToArrayAsync(ct);
        const int pageSize=20;
        var workTotal=await works.CountAsync(ct);
        var workHistory=await works.OrderByDescending(w=>w.CreatedAt).ThenByDescending(w=>w.WorkId)
            .Skip((page-1)*pageSize).Take(pageSize)
            .Select(w=>new{w.WorkId,w.WorkNo,w.Kind,w.Status,w.Title,w.AssetId,w.ParentWorkId,w.TurnoverNo,w.CreatedAt,w.CompletedAt}).ToArrayAsync(ct);
        var movementQuery=from m in db.ReusableMovements.AsNoTracking()
            join i in db.InventoryItems on m.ItemId equals i.ItemId
            where canViewSupplies&&m.BranchId==room.BranchId&&db.ReusablePositions.Any(p=>p.RoomId==id&&p.BranchId==room.BranchId
                &&(p.PositionId==m.SourcePositionId||p.PositionId==m.DestinationPositionId))
            orderby m.OccurredAt descending,m.ReusableMovementId descending
            select new{m.ReusableMovementId,m.ItemId,i.Name,m.Kind,m.Quantity,m.WorkId,m.SourcePositionId,m.DestinationPositionId,m.OccurredAt};
        var movementTotal=await movementQuery.CountAsync(ct);
        var movements=await movementQuery.Skip((page-1)*pageSize).Take(pageSize).ToArrayAsync(ct);
        // Only events whose own room/source-work provenance matches this room are included.
        var assetEventQuery=db.AssetEvents.AsNoTracking().Where(e=>e.BranchId==room.BranchId
            &&(e.FromRoomId==id||e.ToRoomId==id||db.WorkItems.Any(w=>w.WorkId==e.SourceWorkId&&w.BranchId==room.BranchId&&w.RoomId==id)));
        var assetEventTotal=await assetEventQuery.CountAsync(ct);
        var assetEvents=await assetEventQuery
            .OrderByDescending(e=>e.OccurredAt).ThenByDescending(e=>e.AssetEventId).Skip((page-1)*pageSize).Take(pageSize)
            .Select(e=>new{e.AssetEventId,e.AssetId,e.EventType,e.OldCondition,e.NewCondition,e.SourceWorkId,e.OccurredAt}).ToArrayAsync(ct);
        var reportQuery=from e in db.WorkEvents.AsNoTracking() join w in works on e.WorkId equals w.WorkId
            join u in db.Users on e.ActorUserId equals u.UserId
            where e.BranchId==room.BranchId&&e.EventType=="COMPLETE"&&(w.Kind=="CLEANING"||w.Kind=="REWORK")
            orderby e.OccurredAt descending,e.WorkEventId descending
            select new{e.WorkEventId,e.WorkId,w.Kind,w.TurnoverNo,e.ActorUserId,u.FullName,e.OccurredAt,e.SnapshotJson};
        var reportTotal=await reportQuery.CountAsync(ct);
        var reportRows=await reportQuery.Skip((page-1)*pageSize).Take(pageSize).ToArrayAsync(ct);
        var reports=reportRows.Select(r=>new{r.WorkEventId,r.WorkId,r.Kind,r.TurnoverNo,r.ActorUserId,r.FullName,r.OccurredAt,materials=ReadRoomMaterials(r.SnapshotJson)}).ToArray();
        return new{overview,assets,canViewSupplies,positions,blocks,openIncidents,workHistory,workTotal,reports,reportTotal,
            movements,movementTotal,assetEvents,assetEventTotal,events=await RoomTimeline(room,ct),page,pageSize,
            roomConsumableInventoryAvailable=false};
    }
}
