using System.Security.Cryptography;
using System.Text;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using Microsoft.EntityFrameworkCore;
namespace HotelOps.Api.Compact.Services;
public sealed class OperationsWorker(IServiceScopeFactory scopes,ILogger<OperationsWorker> logger,IConfiguration config):BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var scheduled=config.GetValue("Compact:WorkerEnabled",true);
        var cleaning=config.GetValue("Compact:CleaningOverdueEnabled",true);
        if(!scheduled&&!cleaning)return;
        using var timer=new PeriodicTimer(TimeSpan.FromSeconds(30));
        do{try{
            if(cleaning){await using var scope=scopes.CreateAsyncScope();await CleaningDeadline.Scan(scope.ServiceProvider.GetRequiredService<HotelOpsCompactDbContext>(),DateTime.UtcNow,stoppingToken);}
            if(scheduled)await Tick(stoppingToken);
        }catch(OperationCanceledException) when(stoppingToken.IsCancellationRequested){break;}catch(Exception e){logger.LogError(e,"Compact scheduled operations failed; transaction rolled back");}}
        while(await timer.WaitForNextTickAsync(stoppingToken));
    }
    public async Task Tick(CancellationToken ct)
    {
        await using var scope=scopes.CreateAsyncScope();var db=scope.ServiceProvider.GetRequiredService<HotelOpsCompactDbContext>();var notifications=scope.ServiceProvider.GetRequiredService<NotificationService>();var now=DateTime.UtcNow;
        await using var tx=await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable,ct);
        // Serialize workers across instances using an existing SQL application lock, not another table.
        await db.Database.ExecuteSqlRawAsync("DECLARE @r int; EXEC @r=sys.sp_getapplock @Resource=N'Compact.OperationsWorker',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=0; IF @r<0 THROW 51400,'Worker is already running.',1;",ct);
        // Operational scheduling was retired by NOTE-03. Keep its templates/history unchanged.
        var templates=await db.WorkTemplates.Where(t=>t.IsActive&&t.NextDueAt<=now&&t.Kind=="MAINTENANCE"&&db.Branches.Any(b=>b.BranchId==t.BranchId&&b.IsActive)).OrderBy(t=>t.NextDueAt).Take(50).ToArrayAsync(ct);
        foreach(var t in templates){
            var due=t.NextDueAt!.Value;
            if(!await db.WorkItems.AnyAsync(w=>w.WorkTemplateId==t.WorkTemplateId&&w.OccurrenceAt==due,ct)){
                var w=new WorkItem{BranchId=t.BranchId,Kind=t.Kind,Status=WorkRules.Initial(t.Kind),WorkNo=Guid.NewGuid().ToString("N"),Title=t.Title,Description=t.Instruction,DepartmentId=t.DepartmentId,RoomId=t.RoomId,AssetId=t.AssetId,
                    WorkTemplateId=t.WorkTemplateId,ChecklistTemplateId=t.ChecklistTemplateId,OccurrenceAt=due,DueAt=due,CreatedBy=t.CreatedBy};
                db.WorkItems.Add(w);await db.SaveChangesAsync(ct);
                if(t.ChecklistTemplateId!=null)foreach(var item in await db.ChecklistItems.Where(i=>i.ChecklistTemplateId==t.ChecklistTemplateId).ToArrayAsync(ct))
                    db.WorkChecklistItems.Add(new WorkChecklistItem{BranchId=w.BranchId,WorkId=w.WorkId,ChecklistTemplateId=t.ChecklistTemplateId.Value,ChecklistItemId=item.ChecklistItemId,DescriptionSnapshot=item.Description,RequiredSnapshot=item.IsRequired,WeightSnapshot=item.Weight});
                db.WorkEvents.Add(new WorkEvent{BranchId=w.BranchId,WorkId=w.WorkId,ActorUserId=t.CreatedBy,EventType="SCHEDULE_GENERATED",OperationKey=Guid.NewGuid(),ToStatus=w.Status});
                db.AuditLogs.Add(new AuditLog{BranchId=w.BranchId,ActorUserId=t.CreatedBy,EntityType="Work",EntityKey=w.WorkId.ToString(),Action="SCHEDULE_GENERATED",OperationKey=Guid.NewGuid()});
                await notifications.ForPermission(w.BranchId,WorkRules.Permission(w.Kind,"assign"),"SCHEDULE_GENERATED",w.Title,w.WorkId,null,Key($"schedule:{w.WorkId}"),ct);
            }
            t.NextDueAt=t.Frequency switch{"DAILY"=>due.AddDays(t.FrequencyInterval??1),"WEEKLY"=>due.AddDays(7*(t.FrequencyInterval??1)),"MONTHLY"=>due.AddMonths(t.FrequencyInterval??1),_=>throw new InvalidOperationException("Unsupported recurrence")};
        }
        foreach(var w in await WorkRules.Overdue(db.WorkItems,now).Where(w=>w.Kind!="OPERATIONAL").OrderBy(w=>w.DueAt).Take(500).ToArrayAsync(ct)){
            var key=Key($"overdue:{w.WorkId}:{w.DueAt:O}");
            if(!await db.Notifications.AnyAsync(n=>n.EventKey==key,ct))await notifications.ForPermission(w.BranchId,WorkRules.Permission(w.Kind,"assign"),"WORK_OVERDUE",w.Title,w.WorkId,null,key,ct);
        }
        await RemindManagers(db,notifications,now,ct);
        await scope.ServiceProvider.GetRequiredService<LowStockService>().Reconcile(ct);
        await db.SaveChangesAsync(ct);await tx.CommitAsync(ct);
    }
    private static async Task RemindManagers(HotelOpsCompactDbContext db, NotificationService notifications, DateTime now, CancellationToken ct)
    {
        foreach (var row in await PendingReminders(db, now).ToArrayAsync(ct))
        {
            notifications.Add(row.BranchId, row.UserId, MaterialApprovalDeadline.Reminder,
                $"Phiếu vật tư #{row.DocumentId} đã chờ duyệt từ {MaterialApprovalDeadline.Hours} giờ.",
                null, row.DocumentId, Key($"material-overdue:{row.DocumentId}:{row.DueAt.Ticks}"));
        }
    }

    private sealed record Reminder(long BranchId, long DocumentId, DateTime DueAt, long UserId);

    private static IQueryable<Reminder> PendingReminders(HotelOpsCompactDbContext db, DateTime now)
    {
        // Filter sent reminders before paging. A new submission starts its own waiting period.
        var reminders = from d in MaterialApprovalDeadline.Overdue(db, now)
                        join ur in db.UserRoles on (long?)d.BranchId equals ur.BranchId
                        join r in db.Roles on ur.RoleId equals r.RoleId
                        join u in db.Users on ur.UserId equals u.UserId
                        join grant in db.RolePermissions on r.RoleId equals grant.RoleId
                        join p in db.Permissions on grant.PermissionId equals p.PermissionId
                        where r.IsActive && r.Code == "OPERATION_MANAGER" && p.IsActive && p.Code == "MR_VIEW"
                            && (grant.DataScope == "BRANCH" || grant.DataScope == "ALL")
                            && ur.RevokedAt == null && ur.AssignedAt <= now && (ur.ExpiresAt == null || ur.ExpiresAt > now)
                            && u.DeletedAt == null && u.AccountStatus == "ACTIVE" && u.EmploymentStatus == "ACTIVE"
                            && db.Memberships.Any(m => m.UserId == u.UserId && m.BranchId == d.BranchId
                                && m.Kind == "BRANCH_ACCESS" && m.ValidFrom <= now && (m.ValidTo == null || m.ValidTo > now))
                            && !db.Notifications.Any(n => n.DocumentId == d.DocumentId && n.RecipientUserId == u.UserId
                                && n.NotificationType == MaterialApprovalDeadline.Reminder && n.AvailableAt >= d.DueAt)
                        select new { d.BranchId, d.DocumentId, d.DueAt, u.UserId };
        return reminders.Distinct().OrderBy(x => x.DueAt).ThenBy(x => x.DocumentId)
            .ThenBy(x => x.UserId).Take(500).Select(x => new Reminder(x.BranchId, x.DocumentId, x.DueAt, x.UserId));
    }

    private static Guid Key(string value)=>new(SHA256.HashData(Encoding.UTF8.GetBytes(value)).AsSpan(0,16));
}
