using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using Microsoft.EntityFrameworkCore;
namespace HotelOps.Api.Compact.Services;
public sealed partial class AssetService(HotelOpsCompactDbContext db,Access access,Actor actor,Atomic atomic,Audit audit,TimeProvider clock,WorkService workService)
{
    public async Task<object> List(long branchId,CancellationToken ct)
    {
        await access.Require("ASSET_VIEW",branchId,ct:ct);
        var assets = await db.Assets.AsNoTracking().Where(a=>a.BranchId==branchId)
            .OrderBy(a=>a.RoomId).ThenBy(a=>a.Name).ThenBy(a=>a.AssetId)
            .Select(a=>new {a.AssetId,a.BranchId,a.AssetCode,a.Name,a.AssetTypeId,a.SerialNumber,a.ConditionCode,a.IsActive,a.RoomId,a.LocationId,
                roomCode=db.Rooms.Where(r=>r.RoomId==a.RoomId&&r.BranchId==branchId).Select(r=>r.Code).FirstOrDefault(),
                roomLocationId=db.Rooms.Where(r=>r.RoomId==a.RoomId&&r.BranchId==branchId).Select(r=>(long?)r.LocationId).FirstOrDefault(),
                locationName=db.Locations.Where(l=>l.LocationId==a.LocationId&&l.BranchId==branchId).Select(l=>l.Name).FirstOrDefault()})
            .ToArrayAsync(ct);
        var locations = await db.Locations.AsNoTracking().Where(l => l.BranchId == branchId)
            .Select(l => new { l.LocationId, l.ParentLocationId, l.Kind, l.Name }).ToDictionaryAsync(l => l.LocationId, ct);
        long? Floor(long? location)
        {
            var visited = new HashSet<long>();
            while (location is long id && visited.Add(id) && locations.TryGetValue(id, out var node))
            {
                if (node.Kind == "FLOOR") return id;
                location = node.ParentLocationId;
            }
            return null;
        }
        return assets.Select(a => {
            var floorId = Floor(a.roomLocationId ?? a.LocationId);
            return new { a.AssetId, a.BranchId, a.AssetCode, a.Name, a.AssetTypeId, a.SerialNumber, a.ConditionCode, a.IsActive,
                a.RoomId, a.LocationId, a.roomCode, a.locationName, floorId,
                floorName = floorId is long id ? locations[id].Name : null };
        }).ToArray();
    }
    public async Task<object> Detail(long id,CancellationToken ct){var a=await db.Assets.SingleOrDefaultAsync(x=>x.AssetId==id,ct)??throw new ApiException(404,"ASSET_NOT_FOUND");await access.Require("ASSET_VIEW",a.BranchId,ct:ct);
        var maintenance=await access.Allows("MAINTENANCE_VIEW",a.BranchId,ct:ct);var incidents=await access.Allows("INCIDENT_VIEW",a.BranchId,ct:ct);var pm=await access.Allows("PM_MANAGE",a.BranchId,ct:ct);
        var assetEvents=db.AssetEvents.AsNoTracking().Where(e=>e.AssetId==id&&e.BranchId==a.BranchId);
        var canReceiveHandover=await assetEvents.Where(e=>e.HandoverStatus!=null).OrderByDescending(e=>e.AssetEventId)
            .Select(e=>e.HandoverStatus=="PENDING"&&e.ToUserId==actor.Id).FirstOrDefaultAsync(ct);
        var events=await access.HasRole("OPERATION_MANAGER",a.BranchId,ct)
            ? await assetEvents.OrderByDescending(e=>e.AssetEventId).Take(200).ToArrayAsync(ct) : [];
        var actorIds=events.Select(e=>e.ActorUserId).Distinct().ToArray();
        var names=await db.Users.AsNoTracking().Where(u=>actorIds.Contains(u.UserId)).ToDictionaryAsync(u=>u.UserId,u=>u.FullName,ct);
        var roles=await (from ur in db.UserRoles.AsNoTracking() join role in db.Roles on ur.RoleId equals role.RoleId
            where actorIds.Contains(ur.UserId)&&(ur.BranchId==a.BranchId||ur.BranchId==null)
            select new{ur.UserId,ur.AssignedAt,ur.ExpiresAt,ur.RevokedAt,role.Name}).ToArrayAsync(ct);
        var history=events.Select(e=>new ResourceDto(nameof(AssetEvent),new Dictionary<string,object?>(Output.Record(e).Fields){
            ["actor"]=names.GetValueOrDefault(e.ActorUserId),
            ["roles"]=roles.Where(r=>r.UserId==e.ActorUserId&&r.AssignedAt<=e.OccurredAt
                &&(r.RevokedAt==null||r.RevokedAt>e.OccurredAt)&&(r.ExpiresAt==null||r.ExpiresAt>e.OccurredAt))
                .Select(r=>r.Name).Distinct().ToArray()}));
        var report=a.RoomId!=null?await workService.ActiveDamageReportId(a,ct):null;
        var merged=await workService.MergedIssueIds(a.BranchId,id,ct);
        return new{asset=Output.Record(a),hasDamageReport=report!=null,damageReportId=incidents?report:null,
            location=await db.Locations.AsNoTracking().Where(l=>l.LocationId==a.LocationId&&l.BranchId==a.BranchId).Select(l=>l.Name).SingleOrDefaultAsync(ct),
            room=await db.Rooms.AsNoTracking().Where(r=>r.RoomId==a.RoomId&&r.BranchId==a.BranchId).Select(r=>r.Code).SingleOrDefaultAsync(ct),
            work=await db.WorkItems.AsNoTracking().Where(w=>(w.AssetId==id||merged.Contains(w.WorkId)||w.ParentWorkId!=null&&merged.Contains(w.ParentWorkId.Value)||db.AssetEvents.Any(e=>e.AssetId==id&&e.SourceWorkId==w.WorkId&&e.EventType=="REPLACEMENT_OUT"))&&w.BranchId==a.BranchId&&((maintenance&&w.Kind=="MAINTENANCE")||(incidents&&w.Kind=="INCIDENT"))).OrderByDescending(w=>w.WorkId).Take(100)
                .Select(w=>new{w.WorkId,w.Kind,w.Title,w.Status,w.Result,w.CompletedAt,w.VerifiedAt,assetRelationship=w.AssetId==id||merged.Contains(w.WorkId)||w.ParentWorkId!=null&&merged.Contains(w.ParentWorkId.Value)?"CURRENT":"REPLACED",
                    roomIssueId=incidents&&db.WorkEvents.Any(e=>e.WorkId==(w.ParentWorkId??w.WorkId)&&(e.EventType=="ROOM_ISSUE_REPORTED"||e.EventType=="LEGACY_ROOM_ISSUE_RECOVERED"))
                        ?(long?)(w.ParentWorkId??w.WorkId):null}).ToArrayAsync(ct),
            plans=await db.WorkTemplates.AsNoTracking().Where(t=>pm&&t.AssetId==id&&t.BranchId==a.BranchId&&t.Kind=="MAINTENANCE").Select(t=>new{t.WorkTemplateId,t.Title,t.NextDueAt,t.IsActive}).ToArrayAsync(ct),
            canReceiveHandover,history};}
    public Task<object> Act(long id,string action,AssetActionRequest r,CancellationToken ct)=>atomic.Run(async()=>{
        if(action=="condition"&&r.Condition=="FAULTY")await StaffSupplyService.Lock(db,ct);
        var a=await db.Assets.SingleOrDefaultAsync(x=>x.AssetId==id,ct)??throw new ApiException(404,"ASSET_NOT_FOUND");
        await access.Require(action is "accept" or "reject"?"ASSET_VIEW":action=="retire"?"ASSET_RETIRE":action=="move"?"ASSET_TRANSFER":"ASSET_MANAGE",a.BranchId,ct:ct);
        if(action is "accept" or "reject"){
            // A global read grant is for monitoring. Operational recipients retain
            // their branch read path; asset managers retain their explicit write capability.
            var now=clock.GetUtcNow().UtcDateTime;
            var receiver=await (from ur in db.UserRoles join role in db.Roles on ur.RoleId equals role.RoleId
                join grant in db.RolePermissions on role.RoleId equals grant.RoleId join p in db.Permissions on grant.PermissionId equals p.PermissionId
                where ur.UserId==actor.Id&&ur.BranchId==a.BranchId&&ur.AssignedAt<=now&&ur.RevokedAt==null&&(ur.ExpiresAt==null||ur.ExpiresAt>now)
                    &&role.IsActive&&role.Code!="OWNER"&&role.Code!="SYS_ADMIN"&&p.IsActive&&p.Code=="ASSET_VIEW"&&(grant.DataScope=="BRANCH"||grant.DataScope=="ALL"||grant.DataScope=="OWN") select ur.UserRoleId).AnyAsync(ct);
            Output.Require(receiver||await access.Allows("ASSET_MANAGE",a.BranchId,ct:ct)||await access.Allows("ASSET_TRANSFER",a.BranchId,ct:ct),"ASSET_RECEIPT_CAPABILITY_REQUIRED",403);
        }
        Output.Version(a.RowVersion,r.RowVersion);Output.Reason(r.Reason);Output.Key(r.OperationKey);Output.Require(a.IsActive,"ASSET_INACTIVE");
        Output.Require(!await db.AssetEvents.AnyAsync(x=>x.AssetId==id&&x.ActorUserId==actor.Id&&x.OperationKey==r.OperationKey,ct),"OPERATION_ALREADY_APPLIED");
        var e=new AssetEvent{AssetId=id,BranchId=a.BranchId,EventType=action.ToUpperInvariant(),FromLocationId=a.LocationId,FromRoomId=a.RoomId,FromUserId=a.CustodianUserId,OldCondition=a.ConditionCode,ActorUserId=actor.Id,OperationKey=r.OperationKey,Note=r.Reason,OccurredAt=clock.GetUtcNow().UtcDateTime};
        if(action=="move"){
            Output.Require((r.RoomId!=null)^(r.LocationId!=null),"ONE_LOCATION_REQUIRED",400);
            Output.Require(a.ConditionCode!="LOST","LOST_ASSET_CANNOT_MOVE");
            if(r.RoomId!=null)Output.Require(await db.Rooms.AnyAsync(x=>x.RoomId==r.RoomId&&x.BranchId==a.BranchId&&x.IsActive,ct),"ROOM_UNAVAILABLE");
            if(r.LocationId!=null)Output.Require(await db.Locations.AnyAsync(x=>x.LocationId==r.LocationId&&x.BranchId==a.BranchId&&x.IsActive,ct),"LOCATION_UNAVAILABLE");
            a.RoomId=r.RoomId;a.LocationId=r.LocationId;
        }else if(action=="condition"){
            Output.Require(r.Condition is "GOOD" or "FAIR" or "POOR" or "FAULTY" or "UNDER_REPAIR" or "LOST","INVALID_CONDITION",400);
            if(r.Condition=="FAULTY"&&a.RoomId!=null){
                a.ConditionCode="FAULTY";
                e.SourceWorkId=await workService.ReportAssetDamage(a,r.Reason!,r.OperationKey,ct);
            }
            if(a.ConditionCode is "FAULTY" or "UNDER_REPAIR" && r.Condition is "GOOD" or "FAIR" or "POOR"){
                // Older verified repairs have no result. Replacement inspection also closes failed attempts.
                Output.Require(await db.WorkItems.AnyAsync(w=>w.AssetId==id&&w.BranchId==a.BranchId&&w.Kind=="MAINTENANCE"
                    &&w.Status=="CLOSED"&&w.VerifiedBy!=null&&(w.Result=="PASS"||w.Result==null),ct),"VERIFIED_REPAIR_REQUIRED");
            }
            a.ConditionCode=r.Condition!;
            if(a.ConditionCode=="LOST"){
                // The condition event retains the last known location. A lost asset
                // must no longer count as physically present in that room or area.
                a.RoomId=null;
                a.LocationId=null;
            }
        }else if(action=="handover"){
            Output.Require(r.UserId!=null&&r.UserId!=a.CustodianUserId,"NEW_CUSTODIAN_REQUIRED",400);await access.Eligible(r.UserId!.Value,a.BranchId,ct);
            await access.EligibleFor(r.UserId.Value,a.BranchId,"ASSET_VIEW",ct);
            var offeredAt=clock.GetUtcNow().UtcDateTime;
            Output.Require(await (from ur in db.UserRoles join role in db.Roles on ur.RoleId equals role.RoleId
                join grant in db.RolePermissions on role.RoleId equals grant.RoleId join permission in db.Permissions on grant.PermissionId equals permission.PermissionId
                where ur.UserId==r.UserId&&ur.BranchId==a.BranchId&&ur.AssignedAt<=offeredAt&&ur.RevokedAt==null&&(ur.ExpiresAt==null||ur.ExpiresAt>offeredAt)
                    &&role.IsActive&&role.Code!="OWNER"&&role.Code!="SYS_ADMIN"&&permission.IsActive&&permission.Code=="ASSET_VIEW"
                    &&(grant.DataScope=="BRANCH"||grant.DataScope=="ALL"||grant.DataScope=="OWN") select ur.UserRoleId).AnyAsync(ct),"ASSET_RECEIPT_CAPABILITY_REQUIRED",403);
            var last=await db.AssetEvents.Where(x=>x.AssetId==id&&x.HandoverStatus!=null).OrderByDescending(x=>x.AssetEventId).FirstOrDefaultAsync(ct);
            Output.Require(last?.HandoverStatus!="PENDING","HANDOVER_ALREADY_PENDING");e.HandoverStatus="PENDING";e.ToUserId=r.UserId;
        }else if(action is "accept" or "reject"){
            var offer=await db.AssetEvents.Where(x=>x.AssetId==id&&x.HandoverStatus!=null).OrderByDescending(x=>x.AssetEventId).FirstOrDefaultAsync(ct);
            Output.Require(offer?.HandoverStatus=="PENDING"&&offer.ToUserId==actor.Id,"HANDOVER_RECIPIENT_REQUIRED",403);e.HandoverStatus=action=="accept"?"ACCEPTED":"REJECTED";e.ToUserId=actor.Id;
            if(action=="accept"){a.CustodianUserId=actor.Id;e.AcceptedAt=e.OccurredAt;}
        }else if(action=="retire"){
            Output.Require(!await db.WorkItems.AnyAsync(x=>x.AssetId==id&&!WorkRules.Terminal.Contains(x.Status),ct)
                &&(a.RoomId==null||await workService.ActiveDamageReportId(a,ct)==null),"ASSET_HAS_OPEN_WORK");a.IsActive=false;a.RetiredAt=e.OccurredAt;a.RetirementReason=r.Reason;
        }else throw new ApiException(400,"UNKNOWN_ACTION");
        e.ToLocationId=a.LocationId;e.ToRoomId=a.RoomId;e.NewCondition=a.ConditionCode;db.AssetEvents.Add(e);db.Entry(a).Property(x=>x.Name).IsModified=true;
        audit.Add("Asset",id,e.EventType,a.BranchId,after:r,key:r.OperationKey);await db.SaveChangesAsync(ct);return (object)Output.Record(a);
    },ct);
}
