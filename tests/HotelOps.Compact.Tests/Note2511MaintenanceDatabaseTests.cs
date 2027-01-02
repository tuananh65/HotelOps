using System.Reflection;
using System.Security.Claims;
using System.Security.Cryptography;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using System.Text.Json;
using Xunit;

namespace HotelOps.Compact.Tests;

// Real SQL fixture restricted to the verified disposable clone; every scenario rolls back.
[Collection("Note2511 SQL")]
public sealed class Note2511MaintenanceDatabaseTests : IDisposable
{
    private readonly string evidenceRoot=Path.Combine(Path.GetTempPath(),"hotelops-maintenance-"+Guid.NewGuid().ToString("N"));
    private sealed class FixtureEnvironment(string root):IWebHostEnvironment
    {
        public string WebRootPath {get;set;}=root;
        public IFileProvider WebRootFileProvider {get;set;}=new NullFileProvider();
        public string ApplicationName {get;set;}="HotelOps.Api";
        public string EnvironmentName {get;set;}="Testing";
        public string ContentRootPath {get;set;}=root;
        public IFileProvider ContentRootFileProvider {get;set;}=new NullFileProvider();
    }
    public void Dispose(){if(Directory.Exists(evidenceRoot))Directory.Delete(evidenceRoot,true);}
    private sealed class FixtureContext: IHttpContextAccessor { public HttpContext? HttpContext {get;set;} }
    private sealed class Clock(DateTime now):TimeProvider { public override DateTimeOffset GetUtcNow()=>new(now,TimeSpan.Zero); }
    private static HotelOpsCompactDbContext Open()
    {
        var connection=Environment.GetEnvironmentVariable("HOTELOPS_V3_TEST")!;
        Assert.Matches(@"^(?:HotelOpsCompactV3Test[0-9]+|HotelOpsCompactDispatchTest202612062008)$",new SqlConnectionStringBuilder(connection).InitialCatalog);
        return new(new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection).Options);
    }
    private static async Task<(long User,long Branch,long Department,DateTime Now)> Attendance(HotelOpsCompactDbContext db,string role,long? branch,CancellationToken ct)
    {
        var candidate=await (from s in db.WorkdayShifts join r in db.Roles on s.RoleId equals r.RoleId
            join ur in db.UserRoles on r.RoleId equals ur.RoleId join u in db.Users on ur.UserId equals u.UserId
            where r.Code==role&&r.IsActive&&s.IsActive&&s.StartMinute<=550&&s.EndMinute>550&&(branch==null||s.BranchId==branch)
                &&ur.BranchId==s.BranchId&&ur.RevokedAt==null&&u.AccountStatus=="ACTIVE"&&u.EmploymentStatus=="ACTIVE"&&u.DeletedAt==null
                &&db.Memberships.Any(m=>m.UserId==u.UserId&&m.BranchId==s.BranchId&&m.DepartmentId==s.DepartmentId&&m.Kind=="EMPLOYMENT"&&m.ValidTo==null)
            orderby s.BranchId,u.UserId select new{s.ShiftId,s.BranchId,s.DepartmentId,u.UserId}).FirstAsync(ct);
        var date=new DateOnly(2026,12,8);
        var zone=await db.Branches.Where(b=>b.BranchId==candidate.BranchId).Select(b=>b.Timezone).SingleAsync(ct);
        var now=TimeZoneInfo.ConvertTimeToUtc(date.ToDateTime(new TimeOnly(9,10)),TimeZoneInfo.FindSystemTimeZoneById(zone));
        // The restored clone can contain an older active shift. End it only inside
        // this rollback fixture before creating attendance at the fixture clock.
        foreach(var old in await db.WorkdayAssignments.Where(a=>a.UserId==candidate.UserId&&a.Status=="WORKING").ToArrayAsync(ct)){
            old.Status="ENDED";old.EndedAt=old.StartedAt;
        }
        await db.SaveChangesAsync(ct);
        var day=new WorkdayAssignment{ShiftId=candidate.ShiftId,UserId=candidate.UserId,WorkDate=date,CreatedBy=candidate.UserId,CreatedAt=now,Status="WORKING",StartedAt=now};
        db.WorkdayAssignments.Add(await DispatchRegressionFixture.WithFloorDuty(db,day,ct));
        await db.SaveChangesAsync(ct);return(candidate.UserId,candidate.BranchId,candidate.DepartmentId,now);
    }
    private async Task<WorkService> Service(HotelOpsCompactDbContext db,long userId,DateTime now,CancellationToken ct)
        =>(await Services(db,userId,now,ct)).Work;
    private async Task<(WorkService Work,AssetService Assets,InsightService Insights)> Services(HotelOpsCompactDbContext db,long userId,DateTime now,CancellationToken ct)
    {
        var user=await db.Users.SingleAsync(u=>u.UserId==userId,ct);
        var session=new UserSession{UserId=userId,TokenHash=RandomNumberGenerator.GetBytes(32),SecurityStamp=user.SecurityStamp,CreatedAt=now,ExpiresAt=now.AddHours(2)};
        db.UserSessions.Add(session);await db.SaveChangesAsync(ct);
        var context=new DefaultHttpContext{User=new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier,userId.ToString()),new Claim("session_id",session.SessionId.ToString())],"fixture"))};
        context.Request.Method="POST";context.Request.Path="/api/v2/work";
        var actor=new Actor(new FixtureContext{HttpContext=context});var clock=new Clock(now);var access=new Access(db,actor,clock);var atomic=new Atomic(db);var audit=new Audit(db,actor,clock);
        var notify=new NotificationService(db,actor,access,atomic,clock);var documents=new DocumentService(db,access,actor,atomic,audit,clock,notify);
        var supplies=new StaffSupplyService(db,access,actor,atomic,audit,clock,documents);
        var requests=new RequestWorkflowService(db,access,actor,atomic,audit,clock,supplies,documents,notify);
        var work=new WorkService(db,access,actor,atomic,audit,clock,notify,documents,new RoomReadinessService(db,actor,clock),supplies,requests,
            new FixtureEnvironment(evidenceRoot),new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?>{{"Compact:EvidenceDirectory",evidenceRoot}}).Build());
        return (work,new AssetService(db,access,actor,atomic,audit,clock,work),new InsightService(db,access,actor,clock,notify));
    }
    private async Task<long> Photo(HotelOpsCompactDbContext db,WorkItem work,long user,DateTime now,CancellationToken ct)
    {
        var assignment=await db.WorkAssignments.SingleAsync(a=>a.WorkId==work.WorkId&&a.AssignmentStatus=="ACTIVE",ct);
        var start=await db.WorkEvents.Where(e=>e.WorkId==work.WorkId&&e.EventType=="START").OrderByDescending(e=>e.WorkEventId).FirstOrDefaultAsync(ct);
        if(start==null){
            start=new WorkEvent{WorkId=work.WorkId,BranchId=work.BranchId,ActorUserId=user,EventType="START",OperationKey=Guid.NewGuid(),OccurredAt=now};
            db.WorkEvents.Add(start);await db.SaveChangesAsync(ct);
        }
        var data=Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNomLAAAANEAbF61zYUAAAAAElFTkSuQmCC");
        var key=Guid.NewGuid().ToString("N");Directory.CreateDirectory(evidenceRoot);
        await File.WriteAllBytesAsync(Path.Combine(evidenceRoot,key),data,ct);
        var attachment=new Attachment{BranchId=work.BranchId,WorkId=work.WorkId,StorageKey=key,OriginalName="repair.png",MimeType="image/png",
            ByteLength=data.Length,Sha256=SHA256.HashData(data),UploadedBy=user,CreatedAt=now};
        db.Attachments.Add(attachment);await db.SaveChangesAsync(ct);
        db.AuditLogs.Add(new AuditLog{ActorUserId=user,BranchId=work.BranchId,EntityType="Attachment",EntityKey=attachment.AttachmentId.ToString(),Action="UPLOAD",
            OperationKey=Guid.NewGuid(),OccurredAt=now,AfterJson=JsonSerializer.Serialize(new{WorkId=work.WorkId,RoomId=work.RoomId,AssignmentId=assignment.AssignmentId,UserId=user,
                ExecutionEventId=start.WorkEventId,ExecutionStartedAt=start.OccurredAt})});
        await db.SaveChangesAsync(ct);return attachment.AttachmentId;
    }
    private static async Task<(WorkItem Work,WorkItem Incident,Asset Asset)> Work(HotelOpsCompactDbContext db,long user,long branch,long department,DateTime now,CancellationToken ct,bool started=true)
    {
        var asset=await db.Assets.FirstAsync(a=>a.BranchId==branch&&a.IsActive&&a.RoomId!=null,ct);
        var incident=new WorkItem{BranchId=branch,Kind="INCIDENT",Status="IN_PROGRESS",WorkNo=Guid.NewGuid().ToString("N"),Title="Isolated maintenance incident",AssetId=asset.AssetId,RoomId=asset.RoomId,DepartmentId=department,CreatedBy=user,CreatedAt=now};
        db.WorkItems.Add(incident);await db.SaveChangesAsync(ct);
        var work=new WorkItem{BranchId=branch,Kind="MAINTENANCE",Status=started?"IN_PROGRESS":"PENDING",WorkNo=Guid.NewGuid().ToString("N"),Title="Isolated maintenance attempt",AssetId=asset.AssetId,RoomId=asset.RoomId,ParentWorkId=incident.WorkId,DepartmentId=department,CreatedBy=user,CreatedAt=now,ActualStartAt=started?now:null};
        db.WorkItems.Add(work);await db.SaveChangesAsync(ct);
        db.WorkAssignments.Add(new WorkAssignment{BranchId=branch,WorkId=work.WorkId,AssigneeUserId=user,AssignedBy=user,AssignmentStatus="ACTIVE",AssignedAt=now,AcceptedAt=started?now:null});
        await db.SaveChangesAsync(ct);return(work,incident,asset);
    }
    [V3DatabaseFact]
    public async Task ManualMaintenanceCanBeDispatchedFromTheInboxAndAcceptedOnce()
    {
        await using var db = Open();
        using var timeout = new CancellationTokenSource(TimeSpan.FromMinutes(3));
        var ct = timeout.Token;
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable, ct);
        var staff = await Attendance(db, "MAINTENANCE_STAFF", null, ct);
        var lead = await Attendance(db, "MAINTENANCE_SUPERVISOR", staff.Branch, ct);
        var (worker, _, personal) = await Services(db, staff.User, staff.Now, ct);
        var (supervisor, _, overview) = await Services(db, lead.User, staff.Now, ct);
        async Task<JsonElement> Overview() => JsonSerializer.SerializeToElement(
            await overview.Maintenance(staff.Branch, ct), JsonSerializerOptions.Web).GetProperty("metrics");
        async Task<int> MyReviews() => JsonSerializer.SerializeToElement(
            await personal.Personal(staff.Branch, ct, maintenance: true), JsonSerializerOptions.Web)
            .GetProperty("metrics").GetProperty("pendingReview").GetInt32();
        var before = await Overview();
        var initialReviews = await MyReviews();
        var title = $"Bảo trì máy bơm {Guid.NewGuid():N}";
        var created = Assert.IsType<ResourceDto>(await supervisor.Create(new CreateWorkRequest(
            staff.Branch, "MAINTENANCE", title, null, staff.Department, null, null, null, null,
            null, null, null, null, null), ct));
        var workId = Assert.IsType<long>(created.Fields["workId"]);
        async Task<JsonElement> InboxRow(string queue)
        {
            var inbox = await supervisor.MaintenanceInbox(staff.Branch, queue, 1, title, ct);
            return Assert.Single(JsonSerializer.SerializeToElement(inbox, JsonSerializerOptions.Web)
                .GetProperty("items").EnumerateArray());
        }

        var waiting = await InboxRow("waiting");
        Assert.True(waiting.GetProperty("needsAssignment").GetBoolean());
        var version = waiting.GetProperty("rowVersion").GetString()!;
        await supervisor.Act(workId, "assign", new(version, Guid.NewGuid(), UserId: staff.User), ct);
        var stale = await Assert.ThrowsAsync<ApiException>(() =>
            supervisor.Act(workId, "assign", new(version, Guid.NewGuid(), UserId: staff.User), ct));
        Assert.Equal("STALE_ROW_VERSION", stale.Code);
        var assigned = await InboxRow("waiting");
        Assert.False(assigned.GetProperty("needsAssignment").GetBoolean());
        Assert.Equal(await db.Users.Where(u => u.UserId == staff.User).Select(u => u.FullName).SingleAsync(ct),
            assigned.GetProperty("assigneeName").GetString());
        var jobs = Assert.IsType<PageDto<ResourceDto>>(await worker.List(staff.Branch, "MAINTENANCE", null,
            1, 50, ct, search: title, assignedToMe: true, queue: "awaiting"));
        var job = Assert.Single(jobs.Items);
        Assert.Equal(workId, job.Fields["workId"]);
        var accept = new ActionRequest(Convert.ToBase64String(Assert.IsType<byte[]>(job.Fields["rowVersion"])), Guid.NewGuid());
        await worker.Act(workId, "accept", accept, ct);
        await worker.Act(workId, "accept", accept, ct);
        Assert.Equal("IN_PROGRESS", (await InboxRow("doing")).GetProperty("status").GetString());
        Assert.Equal(1, await db.WorkIntervals.CountAsync(t => t.WorkId == workId && t.UserId == staff.User && t.ClosedAt == null, ct));
        var work = await db.WorkItems.SingleAsync(w => w.WorkId == workId, ct);
        var photo = await Photo(db, work, staff.User, staff.Now, ct);
        await worker.Act(workId, "complete", new(Convert.ToBase64String(work.RowVersion), Guid.NewGuid(),
            "Đã bảo trì và chạy thử", AttachmentIds: [photo]), ct);
        var completed = await InboxRow("done");
        Assert.Equal("COMPLETED", completed.GetProperty("status").GetString());
        Assert.Equal("PASS", completed.GetProperty("result").GetString());
        Assert.Equal(assigned.GetProperty("assigneeName").GetString(), completed.GetProperty("assigneeName").GetString());
        var review = Assert.IsType<PageDto<ResourceDto>>(await worker.List(staff.Branch, "MAINTENANCE", null,
            1, 50, ct, search: title, assignedToMe: true, queue: "review"));
        Assert.Empty(review.Items);
        var after = await Overview();
        Assert.Equal(before.GetProperty("open").GetInt32(), after.GetProperty("open").GetInt32());
        Assert.Equal(before.GetProperty("pendingReview").GetInt32(), after.GetProperty("pendingReview").GetInt32());
        Assert.Equal(initialReviews, await MyReviews());
        await tx.RollbackAsync(ct);
    }

    [V3DatabaseFact]
    public async Task MaintenanceHandoverBlocksAcceptanceAndAssignmentRechecksCurrentShift()
    {
        await using var db=Open();using var timeout=new CancellationTokenSource(TimeSpan.FromMinutes(3));var ct=timeout.Token;
        await using var tx=await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable,ct);
        var staff=await Attendance(db,"MAINTENANCE_STAFF",null,ct);var lead=await Attendance(db,"MAINTENANCE_SUPERVISOR",staff.Branch,ct);
        var (work,_,_)=await Work(db,staff.User,staff.Branch,staff.Department,staff.Now,ct,started:false);
        var worker=await Service(db,staff.User,staff.Now,ct);var supervisor=await Service(db,lead.User,staff.Now,ct);
        var candidates=JsonSerializer.SerializeToElement(await supervisor.Candidates(staff.Branch,"MAINTENANCE",ct));
        Assert.Contains(candidates.EnumerateArray(),c=>c.GetProperty("UserId").GetInt64()==staff.User);
        var request=new ActionRequest(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"Đề nghị giám sát nhận bàn giao");
        await worker.Act(work.WorkId,"request-handover",request,ct);
        await worker.Act(work.WorkId,"request-handover",request,ct);
        foreach(var action in new[]{"accept","start"}){
            var error=await Assert.ThrowsAsync<ApiException>(()=>worker.Act(work.WorkId,action,new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid()),ct));
            Assert.Equal("HANDOVER_REQUEST_PENDING",error.Code);
        }
        var handover=new ActionRequest(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"Giám sát nhận bàn giao công việc");
        await supervisor.Act(work.WorkId,"accept-handover-request",handover,ct);
        await supervisor.Act(work.WorkId,"accept-handover-request",handover,ct);
        Assert.Equal("PENDING",work.Status);
        Assert.False(await db.WorkAssignments.AnyAsync(a=>a.WorkId==work.WorkId&&a.AssignmentStatus=="ACTIVE",ct));
        Assert.False(await db.WorkIntervals.AnyAsync(t=>t.WorkId==work.WorkId,ct));
        await supervisor.Act(work.WorkId,"assign",new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"Phân công lại sau bàn giao",UserId:staff.User),ct);
        await worker.Act(work.WorkId,"accept",new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid()),ct);
        var acceptedError=await Assert.ThrowsAsync<ApiException>(()=>worker.Act(work.WorkId,"request-handover",
            new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"Không được bàn giao sau khi nhận"),ct));
        Assert.Equal("MAINTENANCE_HANDOVER_BEFORE_ACCEPT_ONLY",acceptedError.Code);
        var day=await db.WorkdayAssignments.SingleAsync(a=>a.UserId==staff.User&&a.WorkDate==new DateOnly(2026,12,8)&&a.Status=="WORKING",ct);
        day.Status="ENDED";day.EndedAt=staff.Now;await db.SaveChangesAsync(ct);
        candidates=JsonSerializer.SerializeToElement(await supervisor.Candidates(staff.Branch,"MAINTENANCE",ct));
        Assert.DoesNotContain(candidates.EnumerateArray(),c=>c.GetProperty("UserId").GetInt64()==staff.User);
        var offShift=await Assert.ThrowsAsync<ApiException>(()=>supervisor.Act(work.WorkId,"assign",
            new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"Từ chối phân người đã hết ca",UserId:staff.User),ct));
        Assert.Equal("MAINTENANCE_ASSIGNEE_NOT_ON_SHIFT",offShift.Code);
        await tx.RollbackAsync(ct);
    }
    [V3DatabaseFact]
    public async Task SuccessfulRepairQueuesLeadReviewAndNewFaultBlocksApproval()
    {
        await using var db=Open();using var timeout=new CancellationTokenSource(TimeSpan.FromMinutes(3));var ct=timeout.Token;
        await using var tx=await db.Database.BeginTransactionAsync(ct);
        var staff=await Attendance(db,"MAINTENANCE_STAFF",null,ct);
        var (work,incident,asset)=await Work(db,staff.User,staff.Branch,staff.Department,staff.Now,ct);
        db.WorkEvents.Add(new WorkEvent{BranchId=staff.Branch,WorkId=incident.WorkId,ActorUserId=staff.User,OperationKey=Guid.NewGuid(),OccurredAt=staff.Now,
            EventType="ROOM_ISSUE_REPORTED",SnapshotJson="{\"Kind\":\"BROKEN\",\"ObjectName\":\"Fixture asset\"}"});
        await db.SaveChangesAsync(ct);
        db.WorkEvents.Add(new WorkEvent{BranchId=staff.Branch,WorkId=incident.WorkId,ActorUserId=staff.User,OperationKey=Guid.NewGuid(),OccurredAt=staff.Now,EventType="ROOM_ISSUE_REPAIR_CREATED"});
        await db.SaveChangesAsync(ct);
        var before=await db.Rooms.Where(r=>r.RoomId==work.RoomId).Select(r=>r.OperationalStatus).SingleAsync(ct);
        var service=await Service(db,staff.User,staff.Now,ct);
        await AttachIncompleteChecklist(db,service,work,ct);
        var missingPhoto=await Assert.ThrowsAsync<ApiException>(()=>service.Act(work.WorkId,"complete",new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"Đã sửa chữa và thử hoạt động"),ct));
        Assert.Equal("MAINTENANCE_PHOTO_REQUIRED",missingPhoto.Code);
        var photo=await Photo(db,work,staff.User,staff.Now,ct);
        var completion=new ActionRequest(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"Đã sửa chữa và thử hoạt động",AttachmentIds:[photo]);
        await service.Act(work.WorkId,"complete",completion,ct);
        await service.Act(work.WorkId,"complete",completion,ct);
        Assert.Equal(1,await db.WorkEvents.CountAsync(e=>e.WorkId==work.WorkId&&e.EventType=="COMPLETE",ct));
        Assert.Equal("COMPLETED",work.Status);Assert.Equal("PASS",work.Result);Assert.Equal("IN_PROGRESS",incident.Status);
        var review = Assert.IsType<PageDto<ResourceDto>>(await service.List(staff.Branch, "MAINTENANCE", null,
            1, 50, ct, search: work.WorkNo, assignedToMe: true, queue: "review"));
        Assert.True(Assert.IsType<bool>(Assert.Single(review.Items).Fields["pendingRepairReview"]));
        var flow=await db.RequestWorkflows.SingleAsync(r=>r.WorkId==incident.WorkId,ct);
        Assert.Equal("PENDING_MAINTENANCE_SUPERVISOR",flow.Status);
        Assert.Equal("MAINTENANCE_SUPERVISOR",await db.Roles.Where(r=>r.RoleId==flow.QueueRoleId).Select(r=>r.Code).SingleAsync(ct));
        Assert.Equal(before,await db.Rooms.Where(r=>r.RoomId==work.RoomId).Select(r=>r.OperationalStatus).SingleAsync(ct));
        Assert.True(await db.Notifications.AnyAsync(n=>n.WorkId==incident.WorkId&&n.BranchId==staff.Branch
            &&db.UserRoles.Any(ur=>ur.UserId==n.RecipientUserId&&ur.BranchId==staff.Branch&&db.Roles.Any(r=>r.RoleId==ur.RoleId&&r.Code=="MAINTENANCE_SUPERVISOR")),ct));
        Assert.False(await db.WorkAssignments.AnyAsync(a=>a.WorkId==work.WorkId&&a.AssignmentStatus=="ACTIVE",ct));
        await service.Detail(work.WorkId,ct);

        var managerId=await (from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.RoleId join u in db.Users on ur.UserId equals u.UserId
            where r.Code=="OPERATION_MANAGER"&&ur.BranchId==staff.Branch&&ur.RevokedAt==null&&u.AccountStatus=="ACTIVE" select u.UserId).FirstAsync(ct);
        var manager=(await Services(db,managerId,staff.Now,ct)).Assets;
        var fault=new AssetActionRequest(Convert.ToBase64String(asset.RowVersion),Guid.NewGuid(),
            "Thiết bị lại ngừng hoạt động",null,null,null,"FAULTY");
        await manager.Act(asset.AssetId,"condition",fault,ct);
        Assert.Equal(incident.WorkId,await db.AssetEvents.Where(e=>e.OperationKey==fault.OperationKey).Select(e=>e.SourceWorkId).SingleAsync(ct));
        var lead=await Attendance(db,"MAINTENANCE_SUPERVISOR",staff.Branch,ct);
        var reviewer=await Service(db,lead.User,staff.Now,ct);
        var room=await db.Rooms.SingleAsync(r=>r.RoomId==work.RoomId,ct);
        RoomIssueActionRequest Request()=>new(Convert.ToBase64String(incident.RowVersion),Guid.NewGuid(),
            "Thiết bị đã hỏng trở lại",RoomRowVersion:Convert.ToBase64String(room.RowVersion));
        var error=await Assert.ThrowsAsync<ApiException>(()=>reviewer.ActRoomIssue(incident.WorkId,"review-pass",Request(),ct));
        Assert.Equal("ROOM_ISSUE_ASSET_STILL_FAULTY",error.Code);
        Assert.Equal("IN_PROGRESS",incident.Status);
        Assert.Equal("COMPLETED",work.Status);
        await reviewer.ActRoomIssue(incident.WorkId,"review-fail",Request(),ct);
        Assert.Equal("IN_PROGRESS",incident.Status);
        Assert.Equal("PENDING",work.Status);
        Assert.Single(await db.RoomBlocks.Where(b=>b.SourceWorkId==incident.WorkId&&b.ReleasedAt==null).ToArrayAsync(ct));
        await tx.RollbackAsync(ct);
    }
    private static async Task AttachIncompleteChecklist(HotelOpsCompactDbContext db,WorkService service,WorkItem work,CancellationToken ct)
    {
        if(work.ChecklistTemplateId==null){
            var template=new ChecklistTemplate{BranchId=work.BranchId,Code="FIXTURE-"+Guid.NewGuid().ToString("N"),VersionNo=1,Name="Kiểm thử bảo trì",Kind="MAINTENANCE",IsActive=true,CreatedBy=work.CreatedBy,CreatedAt=work.CreatedAt};
            db.ChecklistTemplates.Add(template);await db.SaveChangesAsync(ct);
            db.ChecklistItems.Add(new ChecklistItem{ChecklistTemplateId=template.ChecklistTemplateId,LineNo=1,Description="Kiểm tra thiết bị hoạt động",IsRequired=true,Weight=1});
            await db.SaveChangesAsync(ct);template.PublishedAt=work.CreatedAt;await db.SaveChangesAsync(ct);
            await service.AttachExecutionChecklist(work.WorkId,new(Convert.ToBase64String(work.RowVersion),template.ChecklistTemplateId),ct);
        }
        Assert.True(await db.WorkChecklistItems.AnyAsync(i=>i.WorkId==work.WorkId&&i.RequiredSnapshot&&i.Outcome==null,ct));
    }
    [V3DatabaseFact]
    public Task FailedRepairStaysReadableAndManagerReplacementGoesToTheLeadForReview()=>VerifyReplacementClosure(false);

    [V3DatabaseFact]
    public Task AcceptedLegacyReplacementClosesOnlyLinkedFailedAttempts()=>VerifyReplacementClosure(true);

    [V3DatabaseFact]
    public Task VerifiedReplacementDoesNotAuthorizeRestoringTheFaultyOriginal()=>VerifyReplacementClosure(false,separateAsset:true);

    [V3DatabaseFact]
    public async Task SeveralBrokenAssetsShareOneTicketFromReportToReplacementApproval()
    {
        await using var db=Open();using var timeout=new CancellationTokenSource(TimeSpan.FromMinutes(3));var ct=timeout.Token;
        await using var tx=await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable,ct);
        var staff=await Attendance(db,"MAINTENANCE_STAFF",null,ct);
        var lead=await Attendance(db,"MAINTENANCE_SUPERVISOR",staff.Branch,ct);
        var desk=await Attendance(db,"RECEPTION",staff.Branch,ct);
        var room=await db.Rooms.FirstAsync(r=>r.BranchId==staff.Branch&&r.IsActive&&r.OperationalStatus=="READY"
            &&!db.RoomBlocks.Any(b=>b.RoomId==r.RoomId&&b.ReleasedAt==null),ct);
        var typeId=await db.Assets.Where(a=>a.BranchId==staff.Branch&&a.AssetTypeId!=null).Select(a=>a.AssetTypeId).FirstAsync(ct);
        var assets=new[]{"Tivi kiểm thử","Quạt kiểm thử","Tủ lạnh kiểm thử"}.Select(name=>new Asset{BranchId=staff.Branch,AssetCode=Guid.NewGuid().ToString("N"),
            Name=name,AssetTypeId=typeId,RoomId=room.RoomId,ConditionCode="GOOD",IsActive=true,CreatedAt=staff.Now.AddDays(-1)}).ToArray();
        db.Assets.AddRange(assets);await db.SaveChangesAsync(ct);
        var broken=await db.ReferenceValues.FirstAsync(r=>r.Kind=="WORK_CATEGORY"&&r.IsActive&&r.Code.StartsWith("ROOM_ISSUE_"+staff.Branch+"_")&&r.Code.EndsWith("_BROKEN"),ct);
        string RoomVersion()=>Convert.ToBase64String(room.RowVersion);
        var image=Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGNomLAAAANEAbF61zYUAAAAAElFTkSuQmCC");

        var reception=await Service(db,desk.User,staff.Now,ct);
        var report=new RoomIssueBatchRequest(staff.Branch,room.RoomId,broken.ReferenceId,RoomVersion(),Guid.NewGuid(),
            assets.Select(a=>new RoomIssueBatchLine(null,a.AssetId)).ToArray(),"Hỏng sau khi mất điện",Photo:image);
        var created=JsonSerializer.SerializeToElement(await reception.CreateRoomIssueBatch(report,ct));
        Assert.Equal(created.GetRawText(),JsonSerializer.SerializeToElement(await reception.CreateRoomIssueBatch(report,ct)).GetRawText());
        var issueId=Assert.Single(created.GetProperty("WorkIds").EnumerateArray()).GetInt64();
        var issue=await db.WorkItems.SingleAsync(w=>w.WorkId==issueId,ct);
        Assert.Equal($"Sự cố kỹ thuật · Phòng {room.Code}",issue.Title);
        Assert.Equal(1,await db.RoomBlocks.CountAsync(b=>b.SourceWorkId==issueId&&b.ReleasedAt==null,ct));
        Assert.Equal(1,await db.Attachments.CountAsync(a=>a.WorkId==issueId,ct));
        await db.Entry(room).ReloadAsync(ct);
        var options=JsonSerializer.SerializeToElement(await reception.RoomIssueObjects(staff.Branch,room.RoomId,ct),JsonSerializerOptions.Web).GetProperty("assets").EnumerateArray().ToArray();
        Assert.All(assets,a=>Assert.True(options.Single(o=>o.GetProperty("assetId").GetInt64()==a.AssetId).GetProperty("hasOpenIssue").GetBoolean()));
        Assert.Equal("ASSET_DAMAGE_ALREADY_REPORTED",(await Assert.ThrowsAsync<ApiException>(()=>reception.CreateRoomIssue(new(staff.Branch,room.RoomId,
            broken.ReferenceId,assets[2].AssetId,null,RoomVersion(),Guid.NewGuid(),null),ct))).Code);

        var supervisor=await Service(db,lead.User,staff.Now,ct);
        async Task<JsonElement> Detail()=>JsonSerializer.SerializeToElement(await supervisor.RoomIssueDetail(issueId,ct),JsonSerializerOptions.Web);
        Assert.Equal("Tivi kiểm thử, Quạt kiểm thử, Tủ lạnh kiểm thử",(await Detail()).GetProperty("info").GetProperty("objectName").GetString());
        await supervisor.ActRoomIssue(issueId,"create-repair",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid(),UserId:staff.User,DueAt:new DateTimeOffset(staff.Now.AddMinutes(30),TimeSpan.Zero)),ct);
        var repair=await db.WorkItems.SingleAsync(w=>w.ParentWorkId==issueId&&w.Kind=="MAINTENANCE",ct);
        var worker=await Service(db,staff.User,staff.Now,ct);
        await worker.Act(repair.WorkId,"accept",new(Convert.ToBase64String(repair.RowVersion),Guid.NewGuid()),ct);
        var context=JsonSerializer.SerializeToElement(await worker.Detail(repair.WorkId,ct),JsonSerializerOptions.Web).GetProperty("maintenance");
        Assert.Equal(3,context.GetProperty("repairAssets").GetArrayLength());
        var photo=await Photo(db,repair,staff.User,staff.Now,ct);
        long[] failedIds=[assets[1].AssetId,assets[2].AssetId];
        ActionRequest Failure(long[]? ids)=>new(Convert.ToBase64String(repair.RowVersion),Guid.NewGuid(),"Cháy bo mạch, không thể sửa",AttachmentIds:[photo],AssetIds:ids);
        Assert.Equal("UNREPAIRABLE_ASSET_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>worker.Act(repair.WorkId,"unrepairable",Failure(null),ct))).Code);
        var failure=Failure(failedIds);
        await worker.Act(repair.WorkId,"unrepairable",failure,ct);
        await worker.Act(repair.WorkId,"unrepairable",failure,ct);
        Assert.Equal(["GOOD","FAULTY","FAULTY"],assets.Select(a=>a.ConditionCode));

        await supervisor.ReplaceAsset(repair.WorkId,"propose",new(Convert.ToBase64String(repair.RowVersion),Guid.NewGuid(),"Không thể sửa","Mua mới cùng loại"),ct);
        var managerId=await (from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.RoleId join u in db.Users on ur.UserId equals u.UserId
            where r.Code=="OPERATION_MANAGER"&&ur.BranchId==staff.Branch&&ur.RevokedAt==null&&u.AccountStatus=="ACTIVE" select u.UserId).FirstAsync(ct);
        var (manager,managerAssets,_)=await Services(db,managerId,staff.Now,ct);
        await manager.ReplaceAsset(repair.WorkId,"approve",new(Convert.ToBase64String(repair.RowVersion),Guid.NewGuid()),ct);
        var offer=JsonSerializer.SerializeToElement(await manager.ReplacementDetail(repair.WorkId,ct),JsonSerializerOptions.Web);
        Assert.Equal(["Quạt kiểm thử","Tủ lạnh kiểm thử"],offer.GetProperty("assetNames").EnumerateArray().Select(n=>n.GetString()));
        var install=new ReplacementRequest(Convert.ToBase64String(repair.RowVersion),Guid.NewGuid(),AssetRowVersion:offer.GetProperty("assetRowVersion").GetString());
        await manager.ReplaceAsset(repair.WorkId,"install",install,ct);
        await manager.ReplaceAsset(repair.WorkId,"install",install,ct);
        Assert.Equal(2,await db.AssetEvents.CountAsync(e=>e.OperationKey==install.OperationKey&&e.EventType=="REPLACEMENT_IN",ct));
        var assetDetail=JsonSerializer.SerializeToElement(await managerAssets.Detail(assets[2].AssetId,ct),JsonSerializerOptions.Web);
        Assert.Equal(issueId,assetDetail.GetProperty("damageReportId").GetInt64());

        var review=await Detail();
        Assert.Equal("ROOM_ISSUE_REPAIR_REVIEW",review.GetProperty("stage").GetString());
        Assert.True(review.GetProperty("canReviewRepair").GetBoolean());
        await db.Entry(room).ReloadAsync(ct);
        await supervisor.ActRoomIssue(issueId,"review-pass",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid(),RoomRowVersion:RoomVersion()),ct);
        Assert.Equal("CLOSED",issue.Status);
        Assert.All(assets,a=>Assert.Equal("GOOD",a.ConditionCode));
        Assert.False(await db.RoomBlocks.AnyAsync(b=>b.RoomId==room.RoomId&&b.ReleasedAt==null,ct));
        await db.Entry(room).ReloadAsync(ct);
        Assert.Equal("READY",room.OperationalStatus);
        await tx.RollbackAsync(ct);
    }

    private async Task VerifyReplacementClosure(bool historical,bool separateAsset=false)
    {
        await using var db=Open();using var timeout=new CancellationTokenSource(TimeSpan.FromMinutes(3));var ct=timeout.Token;
        await using var tx=await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlRawAsync("EXEC sys.sp_getapplock @Resource=N'Note2511MaintenanceFixtures', @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=60000",ct);
        var staff=await Attendance(db,"MAINTENANCE_STAFF",null,ct);var lead=await Attendance(db,"MAINTENANCE_SUPERVISOR",staff.Branch,ct);
        var (work,incident,asset)=await Work(db,staff.User,staff.Branch,staff.Department,staff.Now,ct);
        if(separateAsset){
            // Isolate the original from any successful maintenance in the seed data.
            asset=new Asset{BranchId=staff.Branch,AssetCode=Guid.NewGuid().ToString("N"),Name="Thiết bị cũ kiểm thử",
                AssetTypeId=asset.AssetTypeId,RoomId=work.RoomId,ConditionCode="GOOD",IsActive=true,CreatedAt=staff.Now.AddDays(-2)};
            db.Assets.Add(asset);await db.SaveChangesAsync(ct);
            work.AssetId=incident.AssetId=asset.AssetId;
        }
        work.CreatedBy=lead.User;
        var correlation=Guid.NewGuid();
        var leadRole=await db.Roles.Where(r=>r.Code=="MAINTENANCE_SUPERVISOR").Select(r=>r.RoleId).SingleAsync(ct);
        db.RequestWorkflows.AddRange(
            new RequestWorkflow{WorkId=incident.WorkId,BranchId=staff.Branch,RequestType="ROOM_EQUIPMENT_DAMAGE",Status="IN_PROGRESS",QueueRoleId=leadRole,CorrelationId=correlation,UpdatedAt=staff.Now},
            new RequestWorkflow{WorkId=work.WorkId,BranchId=staff.Branch,RequestType="MAINTENANCE_REMEDIATION",Status="IN_PROGRESS",QueueRoleId=leadRole,ParentRequestWorkId=incident.WorkId,CorrelationId=correlation,UpdatedAt=staff.Now});
        db.WorkEvents.Add(new WorkEvent{WorkId=incident.WorkId,BranchId=staff.Branch,EventType="ROOM_ISSUE_REPORTED",ActorUserId=lead.User,OperationKey=Guid.NewGuid(),OccurredAt=staff.Now,
            SnapshotJson=JsonSerializer.Serialize(new{Kind="BROKEN",ItemId=(long?)null,ObjectName=asset.Name,Quantity=1,Impact="READINESS"})});
        await db.SaveChangesAsync(ct);
        db.WorkEvents.Add(new WorkEvent{WorkId=incident.WorkId,BranchId=staff.Branch,EventType="ROOM_ISSUE_REPAIR_CREATED",ActorUserId=lead.User,OperationKey=Guid.NewGuid(),OccurredAt=staff.Now});
        await db.SaveChangesAsync(ct);
        var roomStatus=await db.Rooms.Where(r=>r.RoomId==work.RoomId).Select(r=>r.OperationalStatus).SingleAsync(ct);
        var worker=await Service(db,staff.User,staff.Now,ct);
        var photo=await Photo(db,work,staff.User,staff.Now,ct);
        var outcome=new ActionRequest(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"Không thể sửa chữa trong kiểm thử SQL",AttachmentIds:[photo]);
        await worker.Act(work.WorkId,"unrepairable",outcome,ct);
        Assert.Equal("COMPLETED",work.Status);Assert.Equal("FAIL",work.Result);Assert.Equal("FAULTY",asset.ConditionCode);Assert.Equal("IN_PROGRESS",incident.Status);
        await worker.Detail(work.WorkId,ct);
        await worker.ReplacementDetail(work.WorkId,ct);
        await worker.Act(work.WorkId,"unrepairable",outcome,ct);
        Assert.Equal(1,await db.WorkEvents.CountAsync(e=>e.WorkId==work.WorkId&&e.EventType=="MAINTENANCE_UNREPAIRABLE",ct));
        var supervisor=await Service(db,lead.User,staff.Now,ct);
        await supervisor.ReplaceAsset(work.WorkId,"propose",new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"Hỏng không thể khắc phục","Thay thiết bị cùng loại"),ct);
        var managerId=await (from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.RoleId join u in db.Users on ur.UserId equals u.UserId
            where r.Code=="OPERATION_MANAGER"&&ur.BranchId==staff.Branch&&ur.RevokedAt==null&&u.AccountStatus=="ACTIVE" select u.UserId).FirstAsync(ct);
        var (manager,managerAssets,_)=await Services(db,managerId,staff.Now,ct);
        await manager.ReplaceAsset(work.WorkId,"approve",new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid()),ct);
        Assert.False(await db.WorkLinks.AnyAsync(l=>l.TargetWorkId==work.WorkId&&l.Relation=="SOURCE",ct));
        Assert.Equal("COMPLETED",work.Status);Assert.Equal("FAIL",work.Result);
        var replacement=new Asset{BranchId=staff.Branch,AssetCode="FIXTURE-"+Guid.NewGuid().ToString("N"),Name="Thiết bị thay thế kiểm thử",
            AssetTypeId=asset.AssetTypeId,ConditionCode="GOOD",IsActive=true,CreatedAt=staff.Now};
        if(historical){
            asset.SerialNumber="OLD-"+Guid.NewGuid().ToString("N");
            asset.WarrantyUntil=(asset.PurchasedOn??DateOnly.FromDateTime(staff.Now)).AddYears(1);
        }
        db.Assets.Add(replacement);await db.SaveChangesAsync(ct);
        var previousSerial=asset.SerialNumber;
        var previousWarranty=asset.WarrantyUntil;
        var serial="TEST-"+Guid.NewGuid().ToString("N");
        var warranty=DateOnly.FromDateTime(staff.Now.AddYears(2));
        var install=new ReplacementRequest(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),
            ReplacementAssetId:separateAsset?replacement.AssetId:null,
            SerialNumber:separateAsset||historical?null:serial,WarrantyUntil:separateAsset||historical?null:warranty,
            AssetRowVersion:separateAsset?null:Convert.ToBase64String(asset.RowVersion),
            SupplierName:separateAsset?null:"  Điện máy An  ",PurchaseCostVnd:separateAsset?null:5700000,
            PurchaseDocumentNumber:separateAsset?null:"  HD-104  ");
        if(!separateAsset){
            async Task CheckRejected(ReplacementRequest invalid,string code)
            {
                var error=await Assert.ThrowsAsync<ApiException>(()=>manager.ReplaceAsset(work.WorkId,"install",invalid,ct));
                Assert.Equal(code,error.Code);
            }
            await CheckRejected(install with{SupplierName=" "},"REPLACEMENT_SUPPLIER_REQUIRED");
            await CheckRejected(install with{PurchaseDocumentNumber=" "},"REPLACEMENT_DOCUMENT_REQUIRED");
            await CheckRejected(install with{PurchaseCostVnd=0},"INVALID_REPLACEMENT_COST");
            Assert.False(await db.WorkLinks.AnyAsync(l=>l.TargetWorkId==work.WorkId&&l.Relation=="SOURCE",ct));
        }
        await manager.ReplaceAsset(work.WorkId,"install",install,ct);
        await manager.ReplaceAsset(work.WorkId,"install",install,ct);
        var link=await db.WorkLinks.SingleAsync(l=>l.TargetWorkId==work.WorkId&&l.Relation=="SOURCE",ct);
        var followup=await db.WorkItems.SingleAsync(w=>w.WorkId==link.SourceWorkId,ct);
        if(separateAsset){
            Assert.Null(asset.RoomId);Assert.Equal("FAULTY",asset.ConditionCode);
            Assert.Equal(work.RoomId,replacement.RoomId);Assert.Equal(replacement.AssetId,followup.AssetId);
        }else{
            Assert.Equal(work.RoomId,asset.RoomId);Assert.Equal("FAULTY",asset.ConditionCode);Assert.Null(replacement.RoomId);
            var saved=await db.Assets.AsNoTracking().SingleAsync(a=>a.AssetId==asset.AssetId,ct);
            Assert.Equal(historical?previousSerial:serial,saved.SerialNumber);
            Assert.Equal(historical?previousWarranty:warranty,saved.WarrantyUntil);
            var details=JsonSerializer.SerializeToElement(await manager.ReplacementDetail(work.WorkId,ct));
            var json=details.GetProperty("history").EnumerateArray().Last().GetProperty("SnapshotJson").GetString();
            var recorded=JsonSerializer.Deserialize<ReplacementSnapshot>(json!)!;
            Assert.Equal(previousSerial,recorded.PreviousSerialNumber);
            Assert.Equal(previousWarranty,recorded.PreviousWarrantyUntil);
            Assert.Equal(saved.SerialNumber,recorded.SerialNumber);
            Assert.Equal(saved.WarrantyUntil,recorded.WarrantyUntil);
            Assert.Equal("Điện máy An",recorded.SupplierName);
            Assert.Equal("HD-104",recorded.PurchaseDocumentNumber);
            Assert.Equal(5700000L,recorded.PurchaseCostVnd);
            Assert.DoesNotContain("HD-104",JsonSerializer.Serialize(await worker.ReplacementDetail(work.WorkId,ct)));
            Assert.DoesNotContain("HD-104",JsonSerializer.Serialize(await worker.Detail(work.WorkId,ct)));
            foreach(var edited in new[]{install with{SerialNumber="different"},install with{PurchaseCostVnd=123},
                install with{SupplierName="Other"},install with{PurchaseDocumentNumber="HD-105"}}){
                var mismatch=await Assert.ThrowsAsync<ApiException>(()=>manager.ReplaceAsset(work.WorkId,"install",edited,ct));
                Assert.Equal("IDEMPOTENCY_KEY_REUSED",mismatch.Code);
            }
        }
        Assert.False(await db.RequestWorkflows.AnyAsync(f=>f.ParentRequestWorkId==incident.WorkId&&f.RequestType=="ROOM_REINSPECTION",ct));
        Assert.Equal(leadRole,(await db.RequestWorkflows.SingleAsync(f=>f.WorkId==incident.WorkId&&f.Status=="PENDING_MAINTENANCE_SUPERVISOR",ct)).QueueRoleId);
        Assert.True(await db.Notifications.AnyAsync(n=>n.WorkId==incident.WorkId&&n.RecipientUserId==lead.User&&n.Title.Contains("chờ trưởng đội kiểm tra"),ct));
        Assert.Equal("COMPLETED",followup.Status);Assert.Equal("PASS",followup.Result);Assert.Equal("FAIL",work.Result);Assert.Equal("IN_PROGRESS",incident.Status);
        Assert.Equal(roomStatus,await db.Rooms.Where(r=>r.RoomId==work.RoomId).Select(r=>r.OperationalStatus).SingleAsync(ct));
        var inspector=await Attendance(db,"HOUSEKEEPING_SUPERVISOR",staff.Branch,ct);
        var housekeeping=await Service(db,inspector.User,staff.Now,ct);
        var room=await db.Rooms.SingleAsync(r=>r.RoomId==work.RoomId,ct);
        RoomIssueActionRequest Request()=>new(Convert.ToBase64String(incident.RowVersion),Guid.NewGuid(),
            "Đã kiểm tra thiết bị sau thay thế",RoomRowVersion:Convert.ToBase64String(room.RowVersion));
        async Task<bool> CanReconcile()=>JsonSerializer.SerializeToElement(await housekeeping.RoomIssueDetail(incident.WorkId,ct))
            .GetProperty("canReconcileRepair").GetBoolean();
        Assert.False(await CanReconcile());
        Assert.Equal("ROOM_ISSUE_WRONG_STAGE",(await Assert.ThrowsAsync<ApiException>(()=>
            housekeeping.ActRoomIssue(incident.WorkId,"reconcile-repair",Request(),ct))).Code);
        var completedAt=work.CompletedAt;
        WorkItem? unrelated=null;
        if(historical){
            // The previous version recorded one inspection with matching VERIFY
            // and PASS keys but left the old repair and its request open.
            var accepted=Guid.NewGuid();
            foreach(var record in new[]{followup,incident}){
                var previous=record.Status;
                record.Status="CLOSED";record.VerifiedBy=inspector.User;record.VerifiedAt=record.ClosedAt=staff.Now;
                db.WorkEvents.Add(new WorkEvent{WorkId=record.WorkId,BranchId=record.BranchId,ActorUserId=inspector.User,
                    OperationKey=accepted,OccurredAt=staff.Now,FromStatus=previous,ToStatus="CLOSED",
                    EventType=record==incident?"ROOM_ISSUE_INSPECTION_PASSED":"VERIFY"});
            }
            foreach(var flow in await db.RequestWorkflows.Where(f=>f.WorkId==incident.WorkId||f.WorkId==followup.WorkId).ToArrayAsync(ct)){
                flow.Status="COMPLETED";flow.QueueRoleId=null;flow.HandlerUserId=null;
            }
            unrelated=new WorkItem{WorkNo=Guid.NewGuid().ToString("N"),Kind="MAINTENANCE",Title="Independent failed attempt",
                Status="COMPLETED",Result="FAIL",ParentWorkId=incident.WorkId,BranchId=staff.Branch,RoomId=work.RoomId,
                CreatedAt=staff.Now,CreatedBy=lead.User,CompletedAt=staff.Now};
            db.WorkItems.Add(unrelated);
            await db.SaveChangesAsync(ct);
            db.WorkEvents.Add(new WorkEvent{WorkId=unrelated.WorkId,BranchId=staff.Branch,ActorUserId=staff.User,
                OperationKey=Guid.NewGuid(),OccurredAt=staff.Now,EventType="MAINTENANCE_UNREPAIRABLE"});
            await db.SaveChangesAsync(ct);
            Assert.True(await CanReconcile());
        }
        var command=historical?"reconcile-repair":"review-pass";
        var reviewer=historical?inspector.User:lead.User;
        var review=historical?housekeeping:supervisor;
        if(!historical){
            var detail=JsonSerializer.SerializeToElement(await supervisor.RoomIssueDetail(incident.WorkId,ct),JsonSerializerOptions.Web);
            Assert.True(detail.GetProperty("canReviewRepair").GetBoolean());
            Assert.True(detail.GetProperty("repairReport").GetProperty("replaced").GetBoolean());
        }
        var pass=Request();
        await review.ActRoomIssue(incident.WorkId,command,pass,ct);
        await review.ActRoomIssue(incident.WorkId,command,pass,ct);
        if(!historical){
            Assert.Equal("GOOD",await db.Assets.Where(a=>a.AssetId==followup.AssetId).Select(a=>a.ConditionCode).SingleAsync(ct));
            Assert.False(await db.RoomBlocks.AnyAsync(b=>b.SourceWorkId==incident.WorkId&&b.ReleasedAt==null,ct));
        }
        Assert.Equal("CLOSED",incident.Status);Assert.Equal("CLOSED",followup.Status);Assert.Equal("PASS",followup.Result);
        Assert.Equal("CLOSED",work.Status);Assert.Equal("FAIL",work.Result);Assert.Equal(reviewer,work.VerifiedBy);
        Assert.Equal(completedAt,work.CompletedAt);Assert.Equal(outcome.Reason,work.CompletionNote);
        Assert.Equal(1,await db.WorkEvents.CountAsync(e=>e.WorkId==work.WorkId&&e.EventType=="VERIFY"&&e.OperationKey==pass.OperationKey,ct));
        Assert.Equal(1,await db.WorkEvents.CountAsync(e=>e.WorkId==incident.WorkId&&e.EventType==(historical?"ROOM_ISSUE_INSPECTION_PASSED":"ROOM_ISSUE_REPAIR_APPROVED"),ct));
        Assert.True(await db.AuditLogs.AnyAsync(a=>a.EntityType=="Work"&&a.EntityKey==work.WorkId.ToString()
            &&a.OperationKey==pass.OperationKey&&a.Action=="VERIFY"&&a.ActorUserId==reviewer,ct));
        Assert.True(await db.RequestWorkflows.AnyAsync(f=>f.WorkId==work.WorkId&&f.Status=="COMPLETED"&&f.QueueRoleId==null,ct));
        Assert.False(await CanReconcile());
        if(separateAsset){
            var restore=new AssetActionRequest(Convert.ToBase64String(asset.RowVersion),Guid.NewGuid(),
                "Kiểm tra đưa thiết bị cũ vào sử dụng",null,null,null,"GOOD");
            var error=await Assert.ThrowsAsync<ApiException>(()=>managerAssets.Act(asset.AssetId,"condition",restore,ct));
            Assert.Equal("VERIFIED_REPAIR_REQUIRED",error.Code);
            Assert.Equal("FAULTY",asset.ConditionCode);
            Assert.False(await db.AssetEvents.AnyAsync(e=>e.OperationKey==restore.OperationKey,ct));

            // A verified repair from before result tracking still counts for this asset.
            var previous=staff.Now.AddDays(-1);
            db.WorkItems.Add(new WorkItem{WorkNo=Guid.NewGuid().ToString("N"),BranchId=staff.Branch,AssetId=asset.AssetId,
                Kind="MAINTENANCE",Title="Verified legacy repair",Status="CLOSED",CreatedBy=lead.User,CreatedAt=previous,
                ProgressPercent=100,CompletedAt=previous,VerifiedBy=inspector.User,VerifiedAt=previous,ClosedAt=previous});
            await db.SaveChangesAsync(ct);
            await managerAssets.Act(asset.AssetId,"condition",restore with{OperationKey=Guid.NewGuid()},ct);
            Assert.Equal("GOOD",asset.ConditionCode);
        }
        if(unrelated!=null){
            Assert.Equal("COMPLETED",unrelated.Status);Assert.Null(unrelated.VerifiedBy);
            Assert.Equal("BLOCKED",await db.VRoomReadinesses.Where(r=>r.RoomId==room.RoomId).Select(r=>r.Readiness).SingleAsync(ct));
        }
        await tx.RollbackAsync(ct);
    }
}
