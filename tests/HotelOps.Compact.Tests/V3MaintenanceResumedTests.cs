using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private static async Task<long> ResumedAttendance(Fixture f,string role,bool coversRoom=true)
    {
        var user=await f.Login(role);var now=f.Clock.GetUtcNow().UtcDateTime;
        var local=now.AddHours(7);
        var minute=local.Hour*60+local.Minute;
        var shift=await (from s in f.Db.WorkdayShifts join r in f.Db.Roles on s.RoleId equals r.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&r.Code==role&&s.StartMinute<=minute&&s.EndMinute>minute
                &&f.Db.Memberships.Any(m=>m.UserId==user&&m.DepartmentId==s.DepartmentId&&m.Kind=="EMPLOYMENT"&&m.ValidTo==null)
            select s).FirstAsync();
        foreach(var day in await f.Db.WorkdayAssignments.Where(a=>a.UserId==user&&a.Status=="WORKING").ToArrayAsync())
        {day.Status="ENDED";day.EndedAt=day.StartedAt;}
        await f.Db.SaveChangesAsync();
        var dayAssignment=new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=user,WorkDate=DateOnly.FromDateTime(local),Status="WORKING",StartedAt=now,CreatedAt=now,CreatedBy=user};
        if(role is "MAINTENANCE_STAFF" or "HK_STAFF"){
            var floor=await HousekeepingFloorPairs.ResolveRoomFloor(f.Db,f.Branch,await f.Room(),Ct);
            var pairs=await HousekeepingFloorPairs.Load(f.Db,f.Branch,Ct);
            var pair=pairs.First(p=>(p.FirstFloorLocationId==floor||p.SecondFloorLocationId==floor)==coversRoom);
            dayAssignment.FirstFloorLocationId=pair.FirstFloorLocationId;
            dayAssignment.SecondFloorLocationId=pair.SecondFloorLocationId;
        }
        f.Db.WorkdayAssignments.Add(dayAssignment);
        await f.Db.SaveChangesAsync();return user;
    }

    [V3DatabaseFact]
    public Task MaintenanceFloorDispatchAndFinalLeadReview()=>CheckRoomRepair(true);

    [V3DatabaseFact]
    public Task MaintenanceManualFallbackAndFinalLeadReview()=>CheckRoomRepair(false);

    [V3DatabaseFact]
    public Task SupervisorReportDispatchesOneRepairOnRetry() => CheckSupervisorReport(coversRoom: true);

    [V3DatabaseFact]
    public Task SupervisorReportQueuesForMaintenanceWhenFloorIsUncovered() => CheckSupervisorReport(coversRoom: false);

    private static async Task CheckSupervisorReport(bool coversRoom)
    {
        await using var f = await Open();
        f.Clock = new Clock(new DateTime(2026, 12, 8, 2, 10, 0, DateTimeKind.Utc));
        var technician = await ResumedAttendance(f, "MAINTENANCE_STAFF", coversRoom);
        await ResumedAttendance(f, "MAINTENANCE_SUPERVISOR");
        var cleaner = await ResumedAttendance(f, "HK_STAFF");
        var cleaning = await ManualCleaning(f, cleaner);
        cleaning.Status = "PENDING_INSPECTION";
        cleaning.CompletedAt = f.Clock.GetUtcNow().UtcDateTime;
        await f.Db.SaveChangesAsync(Ct);
        await ResumedAttendance(f, "HOUSEKEEPING_SUPERVISOR");
        var room = await f.Db.Rooms.SingleAsync(r => r.RoomId == cleaning.RoomId, Ct);
        var category = await f.Db.ReferenceValues.SingleAsync(r => r.Kind == "WORK_CATEGORY"
            && r.Code == "ROOM_ISSUE_" + f.Branch + "_BROKEN" && r.IsActive, Ct);
        var request = new RoomIssueCreateRequest(f.Branch, room.RoomId, category.ReferenceId, null, null,
            Convert.ToBase64String(room.RowVersion), Guid.NewGuid(), "Vòi nước bị rò khi kiểm tra phòng",
            CleaningWorkId: cleaning.WorkId, GeneralIssue: true);

        var created = (ResourceDto)await f.Work.CreateRoomIssue(request, Ct);
        var id = Convert.ToInt64(created.Fields["workId"]);
        Assert.Equal("IN_PROGRESS", created.Fields["status"]);
        var replay = (ResourceDto)await f.Work.CreateRoomIssue(request, Ct);
        Assert.Equal(id, replay.Fields["workId"]);

        await f.Login("MAINTENANCE_SUPERVISOR");
        var detail = ABJson(await f.Work.RoomIssueDetail(id, Ct));
        Assert.True(detail.GetProperty("canReadWorkflow").GetBoolean());
        Assert.Equal(coversRoom ? "ROOM_ISSUE_REPAIR_CREATED" : "ROOM_ISSUE_REPAIR_REQUESTED",
            detail.GetProperty("stage").GetString());
        Assert.Equal(!coversRoom, detail.GetProperty("canCreateRepair").GetBoolean());
        var repairs = await f.Db.WorkItems.Where(w => w.ParentWorkId == id && w.Kind == "MAINTENANCE").ToArrayAsync(Ct);
        if (!coversRoom)
        {
            Assert.Empty(repairs);
            return;
        }
        var repair = Assert.Single(repairs);
        var assignment = await f.Db.WorkAssignments.SingleAsync(a => a.WorkId == repair.WorkId, Ct);
        Assert.Equal(technician, assignment.AssigneeUserId);
    }

    [V3DatabaseFact]
    public Task MaintenanceReviewNewCleaningRoundUsesIncomingFloorDuty()=>CheckPostRepairCleaning(true, true);

    [V3DatabaseFact]
    public Task MaintenanceReviewFreshCleaningBlocksPreviouslyReadyRoom()=>CheckPostRepairCleaning(false, true);

    [V3DatabaseFact]
    public Task MaintenanceReviewCleaningWithoutDutyNotifiesSupervisor()=>CheckPostRepairCleaning(true, false);

    private static async Task<long> IncomingWorker(Fixture f, string role, long previous)
    {
        var now = f.Clock.GetUtcNow().UtcDateTime;
        f.PreferredUsers[role] = await (from ur in f.Db.UserRoles join r in f.Db.Roles on ur.RoleId equals r.RoleId
            join u in f.Db.Users on ur.UserId equals u.UserId
            where ur.BranchId == f.Branch && r.Code == role && ur.UserId != previous && ur.RevokedAt == null
                && u.AccountStatus == "ACTIVE" && u.EmploymentStatus == "ACTIVE" && u.DeletedAt == null
                && !f.Db.WorkIntervals.Any(i=>i.UserId==u.UserId && (i.ClosedAt==null || i.ClosedAt>now))
            orderby u.UserId select u.UserId).FirstAsync(Ct);
        return await ResumedAttendance(f, role);
    }

    private static async Task CheckPostRepairCleaning(bool duringCleaning, bool hasDuty)
    {
        await using var f = await Open();
        using var storage = new ExecutionEvidence();
        var morning = new DateTime(2026,12,8,2,10,0,DateTimeKind.Utc);
        f.Clock = new Clock(morning);
        var technician = await ResumedAttendance(f,"MAINTENANCE_STAFF");
        var inspector = await ResumedAttendance(f,"HOUSEKEEPING_SUPERVISOR");
        var firstCleaner = await ResumedAttendance(f,"HK_STAFF");
        await ResumedAttendance(f,"RECEPTION");
        var duty = await f.Db.WorkdayAssignments.SingleAsync(a=>a.UserId==technician&&a.Status=="WORKING",Ct);
        var room = await f.Db.Rooms.FirstAsync(r=>r.BranchId==f.Branch&&r.IsActive&&r.OperationalStatus=="READY"
            && (r.LocationId==duty.FirstFloorLocationId||r.LocationId==duty.SecondFloorLocationId)
            && f.Db.VRoomReadinesses.Any(v=>v.RoomId==r.RoomId&&v.Readiness=="READY"),Ct);
        WorkItem? first = null;
        if (duringCleaning)
        {
            var rooms = new RoomService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Actor,f.Clock),f.Work);
            foreach (var action in new[] {"reserve","check-in","check-out"})
                await rooms.ActFromPms(room.RoomId,action,new(Convert.ToBase64String(room.RowVersion),Guid.NewGuid(),null),Ct);
            first = await f.Db.WorkItems.SingleAsync(w=>w.WorkId==room.CurrentCleaningWorkId,Ct);
            await f.Login("HK_STAFF");
            await f.Work.Act(first.WorkId,"start",ExecutionAction(first),Ct);
        }
        var category = await f.Db.ReferenceValues.SingleAsync(v=>v.Kind=="WORK_CATEGORY"&&v.IsActive&&v.Code=="ROOM_ISSUE_"+f.Branch+"_BROKEN",Ct);
        var report = (ResourceDto)await f.Work.CreateRoomIssue(new(f.Branch,room.RoomId,category.ReferenceId,null,null,
            Convert.ToBase64String(room.RowVersion),Guid.NewGuid(),"Leaking tap",CleaningWorkId:first?.WorkId,GeneralIssue:true),Ct);
        var id = Convert.ToInt64(report.Fields["workId"]);
        var issue = await f.Db.WorkItems.SingleAsync(w=>w.WorkId==id,Ct);
        if (first != null)
        {
            var services = storage.Services(f);
            var photo = await ExecutionPhoto(f,services.Evidence,first);
            await services.Work.Act(first.WorkId,"complete",await ExecutionCompletion(f,services.Work,first,[photo]),Ct);
            Assert.Equal("PENDING_INSPECTION",first.Status);
        }
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        await f.Work.ActRoomIssue(id,"approve",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid(),"Verified"),Ct);
        var repair = await f.Db.WorkItems.SingleAsync(w=>w.ParentWorkId==id&&w.Kind=="MAINTENANCE",Ct);
        await f.Login("MAINTENANCE_STAFF");
        var repairs = storage.Services(f);
        await repairs.Work.Act(repair.WorkId,"accept",ExecutionAction(repair),Ct);
        await repairs.Work.Act(repair.WorkId,"complete",ExecutionAction(repair,[await ExecutionPhoto(f,repairs.Evidence,repair)]),Ct);
        f.Clock = new Clock(morning.AddHours(7));
        var incoming = hasDuty ? await IncomingWorker(f,"HK_STAFF",firstCleaner) : (long?)null;
        await ResumedAttendance(f,"MAINTENANCE_SUPERVISOR");
        if (!duringCleaning)
        {
            var afternoonTech = await IncomingWorker(f,"MAINTENANCE_STAFF",technician);
            await f.Login("MAINTENANCE_SUPERVISOR");
            var rejection = new RoomIssueActionRequest(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid(),"Vòi vẫn rò nước");
            await f.Work.ActRoomIssue(id,"review-fail",rejection,Ct);
            await f.Work.ActRoomIssue(id,"review-fail",rejection,Ct);
            var active = await f.Db.WorkAssignments.SingleAsync(a=>a.WorkId==repair.WorkId && a.AssignmentStatus=="ACTIVE",Ct);
            Assert.Equal(afternoonTech,active.AssigneeUserId);
            Assert.Equal(afternoonTech,await f.Login("MAINTENANCE_STAFF"));
            var detail = ABJson(await f.Work.Detail(repair.WorkId,Ct));
            Assert.Equal(rejection.Note,detail.GetProperty("repairReworkReason").GetString());
            Assert.Equal(JsonValueKind.Null,detail.GetProperty("completionReport").ValueKind);
            Assert.Single(await f.Db.WorkEvents.Where(e=>e.WorkId==repair.WorkId&&e.EventType=="COMPLETE").ToListAsync(Ct));
            var redo = storage.Services(f);
            await redo.Work.Act(repair.WorkId,"accept",ExecutionAction(repair),Ct);
            var newPhoto = await ExecutionPhoto(f,redo.Evidence,repair);
            await redo.Work.Act(repair.WorkId,"complete",ExecutionAction(repair,[newPhoto]),Ct);
            await f.Login("MAINTENANCE_SUPERVISOR");
            var completed = ABJson(await f.Work.Detail(repair.WorkId, Ct));
            var technicianName = await f.Db.Users.Where(u => u.UserId == afternoonTech).Select(u => u.FullName).SingleAsync(Ct);
            Assert.Equal(technicianName, completed.GetProperty("work").GetProperty("fields").GetProperty("assigneeName").GetString());
            var latest = ABJson(await f.Work.RoomIssueDetail(id,Ct)).GetProperty("repairReport");
            Assert.Equal(newPhoto,Assert.Single(latest.GetProperty("attachmentIds").EnumerateArray()).GetInt64());
        }
        var decision = new RoomIssueActionRequest(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid(),
            RoomRowVersion:Convert.ToBase64String(room.RowVersion),RequiresCleaning:true);
        var invalid = await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActRoomIssue(id,"review-fail",decision,Ct));
        Assert.Equal("ROOM_ISSUE_WRONG_STAGE",invalid.Code);
        await f.Work.ActRoomIssue(id,"review-pass",decision,Ct);
        await f.Work.ActRoomIssue(id,"review-pass",decision,Ct);
        var reused = await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActRoomIssue(id,"review-pass",decision with { RequiresCleaning=false },Ct));
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",reused.Code);
        Assert.Equal("CLOSED",issue.Status);
        Assert.Equal("CLOSED",repair.Status);
        var next = await (from link in f.Db.WorkLinks join w in f.Db.WorkItems on link.SourceWorkId equals w.WorkId
            where link.TargetWorkId==id && link.Relation=="SOURCE" && (w.Kind=="REWORK" || w.Kind=="CLEANING")
            select w).SingleAsync(Ct);
        Assert.Equal(first?.WorkId,next.ParentWorkId);
        Assert.Equal(first?.WorkId??next.WorkId,room.CurrentCleaningWorkId);
        Assert.Equal(duringCleaning?"REWORK":"CLEANING",next.Kind);
        Assert.Equal(room.TurnoverNo,next.TurnoverNo);
        Assert.Equal(issue.VerifiedAt,next.CreatedAt);
        if (first != null)
        {
            Assert.Equal("REWORK_REQUIRED",first.Status);
            Assert.NotNull(first.CompletedAt);
            Assert.Single(await f.Db.WorkEvents.Where(e=>e.WorkId==first.WorkId&&e.EventType=="COMPLETE").ToListAsync(Ct));
        }
        Task<string> Readiness() => f.Db.VRoomReadinesses.Where(v=>v.RoomId==room.RoomId).Select(v=>v.Readiness).SingleAsync(Ct);
        Assert.Equal(duringCleaning?"REWORK_REQUIRED":"PENDING_CLEANING",await Readiness());
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var queue = ABJson(await f.Work.CleaningQueue(f.Branch,"rework",1,Ct,room.Code));
        Assert.Contains(queue.GetProperty("items").EnumerateArray(),r=>r.GetProperty("workId").GetInt64()==next.WorkId&&r.GetProperty("afterRepair").GetBoolean());
        if (!hasDuty)
        {
            var unassigned = ABJson(await f.Work.CleaningQueue(f.Branch,"unassigned",1,Ct,room.Code));
            Assert.Contains(unassigned.GetProperty("items").EnumerateArray(),r=>r.GetProperty("workId").GetInt64()==next.WorkId);
            var assigned = ABJson(await f.Work.CleaningQueue(f.Branch,"assigned",1,Ct,room.Code));
            Assert.DoesNotContain(assigned.GetProperty("items").EnumerateArray(),r=>r.GetProperty("workId").GetInt64()==next.WorkId);
            Assert.False(await f.Db.WorkAssignments.AnyAsync(a=>a.WorkId==next.WorkId,Ct));
            Assert.True(await f.Db.Notifications.AnyAsync(n=>n.WorkId==next.WorkId&&n.RecipientUserId==inspector
                &&n.NotificationType=="CLEANING_ASSIGNMENT_REQUIRED",Ct));
            return;
        }
        var assignment = await f.Db.WorkAssignments.SingleAsync(a=>a.WorkId==next.WorkId,Ct);
        Assert.Equal(incoming,assignment.AssigneeUserId);
        Assert.True(await f.Db.WorkdayAssignments.AnyAsync(a=>a.AssignmentId==assignment.WorkdayAssignmentId
            &&a.UserId==incoming&&a.StartedAt==next.CreatedAt,Ct));
        Assert.Single(await f.Db.Notifications.Where(n=>n.WorkId==next.WorkId&&n.RecipientUserId==incoming&&n.NotificationType=="WORK_ASSIGNED").ToListAsync(Ct));
        await f.Login("HK_STAFF");
        var mine = (PageDto<ResourceDto>)await f.Work.List(f.Branch,"CLEANING",null,1,25,Ct,assignedToMe:true,cleaningCurrent:true);
        Assert.Contains(mine.Items,w=>Equals(w.Fields["workId"],next.WorkId)&&Equals(w.Fields["afterRepair"],true));
        var cleaning = storage.Services(f);
        await cleaning.Work.Act(next.WorkId,"start",ExecutionAction(next),Ct);
        var evidence = await ExecutionPhoto(f,cleaning.Evidence,next);
        await cleaning.Work.Act(next.WorkId,"complete",await ExecutionCompletion(f,cleaning.Work,next,[evidence]),Ct);
        Assert.NotEqual("READY",await Readiness());
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var root = first ?? next;
        await f.Work.PaperInspection(root.WorkId,new(Convert.ToBase64String(root.RowVersion),Guid.NewGuid(),"PASS","Verified cleaning"),Ct);
        Assert.Equal("COMPLETED",next.Status);
        Assert.Equal("READY",await Readiness());
    }

    [V3DatabaseFact]
    public async Task MaintenanceFloorDispatchReleasesOnlyReviewedBlockAndRestoresReadiness()
    {
        await using var f=await Open();
        using var storage=new ExecutionEvidence();
        f.Clock=new Clock(new DateTime(2026,12,8,2,10,0,DateTimeKind.Utc));
        var worker=await ResumedAttendance(f,"MAINTENANCE_STAFF");
        await ResumedAttendance(f,"MAINTENANCE_SUPERVISOR");
        await ResumedAttendance(f,"HOUSEKEEPING_SUPERVISOR");
        await ResumedAttendance(f,"RECEPTION");
        var duty=await f.Db.WorkdayAssignments.SingleAsync(a=>a.UserId==worker&&a.Status=="WORKING",Ct);
        var room=await f.Db.Rooms.FirstAsync(r=>r.BranchId==f.Branch&&r.IsActive
            &&(r.LocationId==duty.FirstFloorLocationId||r.LocationId==duty.SecondFloorLocationId)
            &&f.Db.VRoomReadinesses.Any(v=>v.RoomId==r.RoomId&&v.Readiness=="READY"),Ct);
        var type=await f.Db.ReferenceValues.SingleAsync(r=>r.Kind=="WORK_CATEGORY"&&r.Code=="ROOM_ISSUE_"+f.Branch+"_BROKEN"&&r.IsActive,Ct);
        var reports=new List<long>();
        foreach(var note in new[]{"Leaking tap","Broken power socket"}){
            var issue=(ResourceDto)await f.Work.CreateRoomIssue(new(f.Branch,room.RoomId,type.ReferenceId,null,null,
                Convert.ToBase64String(room.RowVersion),Guid.NewGuid(),note,GeneralIssue:true),Ct);
            reports.Add(Convert.ToInt64(issue.Fields["workId"]));
        }
        foreach(var id in reports){
            var source=await f.Db.WorkItems.SingleAsync(w=>w.WorkId==id,Ct);
            await f.Login("HOUSEKEEPING_SUPERVISOR");
            await f.Work.ActRoomIssue(id,"approve",new(Convert.ToBase64String(source.RowVersion),Guid.NewGuid(),"Verified"),Ct);
            var repair=await f.Db.WorkItems.SingleAsync(w=>w.ParentWorkId==id&&w.Kind=="MAINTENANCE",Ct);
            await f.Login("MAINTENANCE_STAFF");
            var services=storage.Services(f);
            await services.Work.Act(repair.WorkId,"accept",ExecutionAction(repair),Ct);
            var photo=await ExecutionPhoto(f,services.Evidence,repair);
            await services.Work.Act(repair.WorkId,"complete",ExecutionAction(repair,[photo]),Ct);
            Assert.Equal("BLOCKED",await f.Db.VRoomReadinesses.Where(v=>v.RoomId==room.RoomId).Select(v=>v.Readiness).SingleAsync(Ct));
            await f.Login("MAINTENANCE_SUPERVISOR");
            await f.Work.ActRoomIssue(id,"review-pass",new(Convert.ToBase64String(source.RowVersion),Guid.NewGuid(),
                RoomRowVersion:Convert.ToBase64String(room.RowVersion)),Ct);
            var expected=id==reports.Last()?"READY":"BLOCKED";
            Assert.Equal(expected,await f.Db.VRoomReadinesses.Where(v=>v.RoomId==room.RoomId).Select(v=>v.Readiness).SingleAsync(Ct));
        }
    }

    private static async Task CheckRoomRepair(bool coversRoom)
    {
        await using var f=await Open();using var storage=new ExecutionEvidence();
        f.Clock=new Clock(new DateTime(2026,12,8,2,10,0,DateTimeKind.Utc));
        var worker=await ResumedAttendance(f,"MAINTENANCE_STAFF",coversRoom);
        var lead=await ResumedAttendance(f,"MAINTENANCE_SUPERVISOR");
        await ResumedAttendance(f,"HOUSEKEEPING_SUPERVISOR");
        await ResumedAttendance(f,"RECEPTION");
        // Use a new equipment type so the entire repair and review path also covers dynamic assets.
        await GlobalCatalogLogin(f);
        var createdType=(ResourceDto)await AssetCatalogFor(f).Save("references",null,null,new(JsonSerializer.SerializeToElement(new{
            kind="ASSET_TYPE",code="AB-"+Guid.NewGuid().ToString("N"),name="Synthetic dynamic maintenance equipment "+Guid.NewGuid().ToString("N")})),Ct);
        var assetTypeId=Convert.ToInt64(createdType.Fields["referenceId"]);
        await f.Login("OPERATION_MANAGER");var plan=(await AssetPlan(f)) with{AssetTypeId=assetTypeId};
        var assetService=AssetServiceFor(f);var preview=await assetService.PreviewRegistration(plan,Ct);
        var registered=JsonSerializer.SerializeToElement(await assetService.RegisterAutomatic(new(plan,preview.Version,Guid.NewGuid()),AssetCatalogFor(f),Ct));
        var newAssetId=registered.GetProperty("assetIds")[0].GetInt64();
        var asset=await f.Db.Assets.SingleAsync(a=>a.AssetId==newAssetId,Ct);
        await f.Login("RECEPTION");
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==asset.RoomId);
        var initialReadiness=await f.Db.VRoomReadinesses.Where(v=>v.RoomId==room.RoomId).Select(v=>v.Readiness).SingleAsync(Ct);
        var type=await f.Db.ReferenceValues.SingleAsync(r=>r.Kind=="WORK_CATEGORY"&&r.Code=="ROOM_ISSUE_"+f.Branch+"_BROKEN"&&r.IsActive);
        var severity=await f.Db.ReferenceValues.Where(v=>v.Kind=="SEVERITY"&&v.IsActive).Select(v=>v.ReferenceId).FirstAsync(Ct);
        var reporter=storage.Services(f);
        var photo=Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAQSURBVChTY/jPwPCfYRQAAAobAf8DJmCxAAAAAElFTkSuQmCC");
        var report=new RoomIssueCreateRequest(f.Branch,room.RoomId,type.ReferenceId,asset.AssetId,null,Convert.ToBase64String(room.RowVersion),
            Guid.NewGuid(),"Equipment fails operational check",SeverityId:severity,Title:"Equipment fault",Photo:photo);
        var created=(ResourceDto)await reporter.Work.CreateRoomIssue(report,Ct);
        await reporter.Work.CreateRoomIssue(report,Ct);
        var incident=await f.Db.WorkItems.SingleAsync(w=>w.WorkId==Convert.ToInt64(created.Fields["workId"]));
        Assert.Equal("Equipment fault · Phòng "+room.Code,incident.Title);
        var evidence=await f.Db.Attachments.SingleAsync(a=>a.WorkId==incident.WorkId,Ct);
        Assert.Equal(photo,(await reporter.Evidence.Download(evidence.AttachmentId,Ct)).Data);
        await f.Login("MAINTENANCE_SUPERVISOR");
        var reported = ABJson(await f.Work.RoomIssueDetail(incident.WorkId, Ct));
        Assert.Equal("ROOM_ISSUE_REPORTED", reported.GetProperty("stage").GetString());
        Assert.False(reported.GetProperty("canReadWorkflow").GetBoolean());
        Assert.Empty(reported.GetProperty("photos").EnumerateArray());
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        var approval=new RoomIssueActionRequest(Convert.ToBase64String(incident.RowVersion),Guid.NewGuid(),"Fault confirmed independently");
        await f.Work.ActRoomIssue(incident.WorkId,"approve",approval,Ct);
        await f.Work.ActRoomIssue(incident.WorkId,"approve",approval,Ct);
        await f.Login("MAINTENANCE_SUPERVISOR");
        if(!coversRoom){
            Assert.False(await f.Db.WorkItems.AnyAsync(w=>w.ParentWorkId==incident.WorkId&&w.Kind=="MAINTENANCE"));
            Assert.True(ABJson(await f.Work.RoomIssueDetail(incident.WorkId,Ct)).GetProperty("canCreateRepair").GetBoolean());
            var priority=await f.Db.ReferenceValues.Where(v=>v.Kind=="PRIORITY"&&v.IsActive).Select(v=>v.ReferenceId).FirstAsync(Ct);
            var due=f.Clock.GetUtcNow().AddHours(2);
            await f.Work.ActRoomIssue(incident.WorkId,"create-repair",new(Convert.ToBase64String(incident.RowVersion),Guid.NewGuid(),
                "Assign physical repair",UserId:worker,PriorityId:priority,DueAt:due),Ct);
            Assert.Equal(priority,incident.PriorityId);
            Assert.Equal(due.UtcDateTime,incident.DueAt);
        }
        var repair=await f.Db.WorkItems.SingleAsync(w=>w.ParentWorkId==incident.WorkId&&w.Kind=="MAINTENANCE");
        Assert.Equal(worker,(await f.Db.WorkAssignments.SingleAsync(a=>a.WorkId==repair.WorkId)).AssigneeUserId);
        Assert.Equal(incident.PriorityId,repair.PriorityId);
        Assert.Equal(severity,repair.SeverityId);
        Assert.Equal(incident.DueAt,repair.DueAt);
        async Task AssertRepairQueue(string queue)
        {
            var result = ABJson(await f.Work.MaintenanceInbox(f.Branch, queue, 1, incident.Title, Ct));
            var row = Assert.Single(result.GetProperty("items").EnumerateArray());
            Assert.Equal(incident.WorkId, row.GetProperty("workId").GetInt64());
            Assert.Equal("ROOM_ISSUE_REPAIR_CREATED", row.GetProperty("stage").GetString());
        }
        await AssertRepairQueue("waiting");
        await f.Login("MAINTENANCE_STAFF");var services=storage.Services(f);
        await services.Work.Act(repair.WorkId,"accept",ExecutionAction(repair),Ct);
        await f.Login("MAINTENANCE_SUPERVISOR");
        await AssertRepairQueue("doing");
        await f.Login("MAINTENANCE_STAFF");
        services=storage.Services(f);
        var item=await StockedMaintenanceItem(f);
        var requestJson=JsonSerializer.SerializeToElement(await f.Supplies.RequestWorkMaterials(repair.WorkId,new(Guid.NewGuid(),f.Warehouse,await f.Department(),item,5,"Materials for initial and remedial repair"),Ct));
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==requestJson.GetProperty("documentId").GetInt64());
        var requested=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        await f.Login("STOREKEEPER");
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(requested.LineId,5)]),Ct);
        var derived=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Physical handover",[new(requested.LineId,5)]),Ct);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(derived.Fields["documentId"]));
        issue.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync(Ct);
        await f.Documents.Act(issue.DocumentId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==issue.DocumentId);
        await f.Login("MAINTENANCE_STAFF");services=storage.Services(f);
        var receipt=JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,5)]),Ct));
        var balance=await f.Db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==receipt.GetProperty("allocationId").GetInt64());
        var stock=await f.Db.StockMovements.CountAsync();
        await f.Supplies.RecordUse(repair.WorkId,new(Guid.NewGuid(),[new(balance.BalanceId,2)],"Initial repair consumed two"),Ct);
        var firstPhoto=await ExecutionPhoto(f,services.Evidence,repair);
        await services.Work.Act(repair.WorkId,"complete",ExecutionAction(repair,[firstPhoto]),Ct);
        Assert.Equal("COMPLETED",repair.Status);
        Assert.Equal("IN_PROGRESS",incident.Status);
        Assert.False(await f.Db.WorkAssignments.AnyAsync(a=>a.WorkId==repair.WorkId&&a.AssignmentStatus=="ACTIVE"));
        Assert.True(await f.Db.RoomBlocks.AnyAsync(b=>b.SourceWorkId==incident.WorkId&&b.ReleasedAt==null));
        Assert.False(await f.Db.WorkEvents.AnyAsync(e=>e.WorkId==repair.WorkId&&e.EventType=="TECHNICAL_REVIEW_PASSED"));
        Assert.False(await f.Db.RequestWorkflows.AnyAsync(r=>r.ParentRequestWorkId==incident.WorkId&&r.RequestType=="ROOM_REINSPECTION"));
        var initialVersion=Convert.ToBase64String(incident.RowVersion);
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActRoomIssue(incident.WorkId,"review-pass",new(initialVersion,Guid.NewGuid(),RoomRowVersion:Convert.ToBase64String(room.RowVersion)),Ct));
        await f.Login("MAINTENANCE_SUPERVISOR");
        var pending=ABJson(await f.Work.RoomIssueDetail(incident.WorkId,Ct));
        Assert.True(pending.GetProperty("canReadWorkflow").GetBoolean());
        var inbox=ABJson(await f.Work.MaintenanceInbox(f.Branch,"inspection",1,incident.Title,Ct));
        Assert.Equal(incident.WorkId,Assert.Single(inbox.GetProperty("items").EnumerateArray()).GetProperty("workId").GetInt64());
        Assert.Equal("ROOM_ISSUE_REPAIR_REVIEW",pending.GetProperty("stage").GetString());
        Assert.True(pending.GetProperty("canReviewRepair").GetBoolean());
        Assert.Equal(firstPhoto,pending.GetProperty("repairReport").GetProperty("attachmentIds")[0].GetInt64());
        Assert.NotEmpty((await storage.Services(f).Evidence.Download(firstPhoto,Ct)).Data);
        await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActRoomIssue(incident.WorkId,"review-fail",new(initialVersion,Guid.NewGuid()," "),Ct));
        var rejection=new RoomIssueActionRequest(initialVersion,Guid.NewGuid(),"Independent functional check still fails");
        await f.Work.ActRoomIssue(incident.WorkId,"review-fail",rejection,Ct);
        await f.Work.ActRoomIssue(incident.WorkId,"review-fail",rejection,Ct);
        Assert.Equal("PENDING",repair.Status);
        Assert.Null(repair.CompletedAt);
        Assert.Equal("IN_PROGRESS",incident.Status);
        if(!coversRoom){
            Assert.False(await f.Db.WorkAssignments.AnyAsync(a=>a.WorkId==repair.WorkId&&a.AssignmentStatus=="ACTIVE",Ct));
            var unassigned=ABJson(await f.Work.RoomIssueDetail(incident.WorkId,Ct));
            Assert.Equal("ROOM_ISSUE_REPAIR_REQUESTED",unassigned.GetProperty("stage").GetString());
            Assert.True(unassigned.GetProperty("canCreateRepair").GetBoolean());
            await f.Work.ActRoomIssue(incident.WorkId,"create-repair",new(Convert.ToBase64String(incident.RowVersion),
                Guid.NewGuid(),"Manual coverage for rework",UserId:worker),Ct);
        }
        Assert.Equal(worker,(await f.Db.WorkAssignments.SingleAsync(a=>a.WorkId==repair.WorkId&&a.AssignmentStatus=="ACTIVE")).AssigneeUserId);
        Assert.True(await f.Db.WorkEvents.AnyAsync(e=>e.WorkId==repair.WorkId&&e.EventType=="REPAIR_REWORK_REQUIRED"&&e.ActorUserId==lead&&e.Reason==rejection.Note));
        await AssertRepairQueue("waiting");
        Assert.Equal(2,balance.Used);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());
        await f.Login("MAINTENANCE_STAFF");services=storage.Services(f);
        await services.Work.Act(repair.WorkId,"accept",ExecutionAction(repair),Ct);
        Assert.Equal("IN_PROGRESS",repair.Status);
        var additional=new RecordMaterialUseRequest(Guid.NewGuid(),[new(balance.BalanceId,1)],"One additional unit for correction",Additional:true);
        await f.Supplies.RecordUse(repair.WorkId,additional,Ct);await f.Supplies.RecordUse(repair.WorkId,additional,Ct);
        Assert.Equal(3,balance.Used);Assert.Equal(2,SupplyMath.Remaining(balance));
        var secondPhoto=await ExecutionPhoto(f,services.Evidence,repair);
        var completion=ExecutionAction(repair,[secondPhoto]);
        await services.Work.Act(repair.WorkId,"complete",completion,Ct);await services.Work.Act(repair.WorkId,"complete",completion,Ct);
        Assert.Equal("COMPLETED",repair.Status);
        await f.Login("MAINTENANCE_SUPERVISOR");
        var submitted=ABJson(await f.Work.RoomIssueDetail(incident.WorkId,Ct)).GetProperty("repairReport");
        Assert.Equal(secondPhoto,Assert.Single(submitted.GetProperty("attachmentIds").EnumerateArray()).GetInt64());
        Assert.Equal("PASS",submitted.GetProperty("result").GetString());
        Assert.Equal(3,Assert.Single(submitted.GetProperty("materials").EnumerateArray()).GetProperty("quantity").GetDecimal());
        var decision=new RoomIssueActionRequest(Convert.ToBase64String(incident.RowVersion),Guid.NewGuid(),RoomRowVersion:Convert.ToBase64String(room.RowVersion));
        await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActRoomIssue(incident.WorkId,"review-pass",decision with{RowVersion=initialVersion},Ct));
        await f.Work.ActRoomIssue(incident.WorkId,"review-pass",decision,Ct);
        await f.Work.ActRoomIssue(incident.WorkId,"review-pass",decision,Ct);
        Assert.Equal("CLOSED",repair.Status);
        Assert.Equal("CLOSED",incident.Status);
        Assert.Equal(lead,repair.VerifiedBy);
        Assert.Equal(lead,incident.VerifiedBy);
        Assert.Equal("GOOD",asset.ConditionCode);
        Assert.Equal(initialReadiness,await f.Db.VRoomReadinesses.Where(v=>v.RoomId==room.RoomId).Select(v=>v.Readiness).SingleAsync(Ct));
        Assert.False(await f.Db.WorkEvents.AnyAsync(e=>e.WorkId==incident.WorkId&&e.EventType=="ROOM_ISSUE_INSPECTION_REQUESTED"));
        Assert.False(await f.Db.RoomBlocks.AnyAsync(b=>b.SourceWorkId==incident.WorkId&&b.ReleasedAt==null));
        Assert.Equal(2,await f.Db.RequestWorkflows.CountAsync(r=>(r.WorkId==incident.WorkId||r.WorkId==repair.WorkId)&&r.Status=="COMPLETED"));
        Assert.False(await f.Db.RequestWorkflows.AnyAsync(r=>r.ParentRequestWorkId==incident.WorkId&&r.RequestType=="ROOM_REINSPECTION"));
        Assert.Equal(2,await f.Db.WorkEvents.CountAsync(e=>e.WorkId==repair.WorkId&&e.EventType=="COMPLETE"));
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(3,balance.Used);
        Assert.Equal(2,await f.Db.StaffBatchBalances.Where(b=>b.BalanceId==balance.BalanceId).SumAsync(b=>b.Quantity));
        Assert.Equal(assetTypeId,asset.AssetTypeId);
        await f.Login("OPERATION_MANAGER");var detail=ABJson(await ABRooms(f).OperationalDetail(room.RoomId,1,Ct));
        Assert.Contains(detail.GetProperty("assets").EnumerateArray(),a=>a.GetProperty("assetId").GetInt64()==asset.AssetId);
        Assert.Contains(detail.GetProperty("workHistory").EnumerateArray(),w=>w.GetProperty("workId").GetInt64()==repair.WorkId&&w.GetProperty("assetId").GetInt64()==asset.AssetId);
        Assert.Contains(detail.GetProperty("workHistory").EnumerateArray(),w=>w.GetProperty("workId").GetInt64()==incident.WorkId);
    }
}
