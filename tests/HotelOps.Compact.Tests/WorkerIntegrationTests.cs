using System.Text.RegularExpressions;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;
namespace HotelOps.Compact.Tests;
public sealed class WorkerDatabaseFactAttribute:FactAttribute
{
    public WorkerDatabaseFactAttribute(){if(string.IsNullOrEmpty(Environment.GetEnvironmentVariable("HOTELOPS_COMPACT_WORKER_TEST")))Skip="Run Test-Worker.ps1 against an isolated API fixture database.";}
}
public sealed class WorkerIntegrationTests
{
    [WorkerDatabaseFact]
    public async Task RecurrenceAndLowStockAreCommittedOnceAcrossRepeatedTicks()
    {
        var connection=Environment.GetEnvironmentVariable("HOTELOPS_COMPACT_WORKER_TEST")!;
        Assert.Matches(new Regex("^HotelOpsCompactApiTest[a-f0-9]{12}$"),new SqlConnectionStringBuilder(connection).InitialCatalog);
        var config=new ConfigurationBuilder().Build();var services=new ServiceCollection();
        services.AddDbContext<HotelOpsCompactDbContext>(o=>o.UseSqlServer(connection));services.AddHttpContextAccessor();
        services.AddSingleton<TimeProvider>(TimeProvider.System);services.AddScoped<Actor>();services.AddScoped<Access>();services.AddScoped<Atomic>();services.AddScoped<NotificationService>();services.AddScoped<LowStockService>();
        await using var provider=services.BuildServiceProvider();
        var worker=new OperationsWorker(provider.GetRequiredService<IServiceScopeFactory>(),NullLogger<OperationsWorker>.Instance,config);
        long templateId,policyId,retiredTemplateId;
        await using(var scope=provider.CreateAsyncScope()){
            var db=scope.ServiceProvider.GetRequiredService<HotelOpsCompactDbContext>();
            var seed=await RoundAAWorkerFixture.Create(db,CancellationToken.None);
            templateId=seed.TemplateId;policyId=seed.PolicyId;retiredTemplateId=seed.RetiredTemplateId;
        }
        await worker.Tick(CancellationToken.None);
        Guid episode;int alerts;long[] alertIds;DateTime readAt;
        await using(var scope=provider.CreateAsyncScope()){
            var db=scope.ServiceProvider.GetRequiredService<HotelOpsCompactDbContext>();
            Assert.Equal(1,await db.WorkItems.CountAsync(w=>w.WorkTemplateId==templateId));
            Assert.Equal("MAINTENANCE",(await db.WorkItems.SingleAsync(w=>w.WorkTemplateId==templateId)).Kind);
            Assert.False(await db.WorkItems.AnyAsync(w=>w.WorkTemplateId==retiredTemplateId));
            Assert.True((await db.WorkTemplates.SingleAsync(t=>t.WorkTemplateId==templateId)).NextDueAt>DateTime.UtcNow);
            var policy=await db.InventoryPolicies.SingleAsync(p=>p.InventoryPolicyId==policyId);
            Assert.NotNull(policy.LowStockEpisode);Assert.NotNull(policy.AlertedAt);episode=policy.LowStockEpisode!.Value;
            alerts=await db.Notifications.CountAsync(n=>n.EventKey==episode);Assert.True(alerts>0);
            var rows=await db.Notifications.Where(n=>n.EventKey==episode).OrderBy(n=>n.NotificationId).ToArrayAsync();
            alertIds=rows.Select(n=>n.NotificationId).ToArray();readAt=DateTime.UtcNow;
            var branchName=await db.Branches.Where(b=>b.BranchId==policy.BranchId).Select(b=>b.Name).SingleAsync();
            Assert.All(rows,n=>{Assert.Contains(branchName,n.Message);Assert.Contains("khả dụng",n.Message);Assert.Contains("mức tối thiểu 100",n.Message);n.ReadAt=readAt;});
            await db.SaveChangesAsync();
            readAt=(await db.Notifications.AsNoTracking().Where(n=>n.NotificationId==alertIds[0]).Select(n=>n.ReadAt).SingleAsync())!.Value;
        }
        await worker.Tick(CancellationToken.None);
        await using(var scope=provider.CreateAsyncScope()){
            var db=scope.ServiceProvider.GetRequiredService<HotelOpsCompactDbContext>();
            Assert.Equal(1,await db.WorkItems.CountAsync(w=>w.WorkTemplateId==templateId));
            Assert.False(await db.WorkItems.AnyAsync(w=>w.WorkTemplateId==retiredTemplateId));
            Assert.Equal(alerts,await db.Notifications.CountAsync(n=>n.EventKey==episode));
            Assert.Equal(episode,(await db.InventoryPolicies.SingleAsync(p=>p.InventoryPolicyId==policyId)).LowStockEpisode);
            var policy=await db.InventoryPolicies.SingleAsync(p=>p.InventoryPolicyId==policyId);
            policy.MinimumQty=120;policy.TargetQty=120;
            await db.SaveChangesAsync();
        }
        await worker.Tick(CancellationToken.None);
        await using(var scope=provider.CreateAsyncScope()){
            var db=scope.ServiceProvider.GetRequiredService<HotelOpsCompactDbContext>();
            var rows=await db.Notifications.Where(n=>n.EventKey==episode).OrderBy(n=>n.NotificationId).ToArrayAsync();
            Assert.Equal(alertIds,rows.Select(n=>n.NotificationId).ToArray());
            Assert.All(rows,n=>{Assert.Contains("mức tối thiểu 120",n.Message);Assert.Equal(readAt,n.ReadAt);Assert.Null(n.ExpiresAt);});
            var policy=await db.InventoryPolicies.SingleAsync(p=>p.InventoryPolicyId==policyId);
            Assert.Equal(episode,policy.LowStockEpisode);policy.MinimumQty=0;
            await db.SaveChangesAsync();
        }
        await worker.Tick(CancellationToken.None);
        await using(var scope=provider.CreateAsyncScope()){
            var db=scope.ServiceProvider.GetRequiredService<HotelOpsCompactDbContext>();
            var policy=await db.InventoryPolicies.SingleAsync(p=>p.InventoryPolicyId==policyId);
            Assert.Null(policy.LowStockEpisode);Assert.Null(policy.AlertedAt);
            Assert.Equal(alerts,await db.Notifications.CountAsync(n=>n.EventKey==episode&&n.ExpiresAt!=null));
            policy.MinimumQty=100;
            await db.SaveChangesAsync();
        }
        await worker.Tick(CancellationToken.None);
        await worker.Tick(CancellationToken.None);
        await using(var scope=provider.CreateAsyncScope()){
            var db=scope.ServiceProvider.GetRequiredService<HotelOpsCompactDbContext>();
            var policy=await db.InventoryPolicies.SingleAsync(p=>p.InventoryPolicyId==policyId);
            Assert.NotNull(policy.LowStockEpisode);Assert.NotEqual(episode,policy.LowStockEpisode);
            Assert.Equal(alerts,await db.Notifications.CountAsync(n=>n.EventKey==policy.LowStockEpisode&&n.ExpiresAt==null));
            Assert.Equal(alerts,await db.Notifications.CountAsync(n=>n.EventKey==episode&&n.ExpiresAt!=null));
            Assert.Equal(1,await db.WorkItems.CountAsync(w=>w.WorkTemplateId==templateId));
        }
    }
}
