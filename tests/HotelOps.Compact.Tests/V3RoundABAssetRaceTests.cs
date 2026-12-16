using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [V3ConcurrencyFact]
    public async Task RoundABConcurrentAssetTargetRegistrationPreservesIndividualIdentities()
    {
        using var storage=new ExecutionEvidence(retain:true);var setup=await AACommittedSetup(storage,false);await using var seed=setup.Seed;
        await seed.Login("OPERATION_MANAGER");
        var plan=(await AssetPlan(seed,2,true)) with{RoomIds=[setup.Work.RoomId!.Value]};
        var preview=await AssetServiceFor(seed).PreviewRegistration(plan,Ct);Assert.Equal(2,preview.Total);
        using var ready=new CountdownEvent(2);var release=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var tasks=Enumerable.Range(0,2).Select(async _=>{
            await using var db=AACommittedDb();await db.Database.OpenConnectionAsync(Ct);var f=AAWorker(db,seed);
            var spid=((SqlConnection)db.Database.GetDbConnection()).ServerProcessId;ready.Signal();await release.Task;
            try{await AssetServiceFor(f).RegisterAutomatic(new(plan,preview.Version,Guid.NewGuid()),AssetCatalogFor(f),Ct);return(spid,result:"APPLIED");}
            catch(ApiException e){return(spid,result:e.Code);}
        }).ToArray();
        Assert.True(await Task.Run(()=>ready.Wait(TimeSpan.FromSeconds(30))));release.SetResult();
        var results=await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(120));
        Assert.Equal(2,results.Select(r=>r.spid).Distinct().Count());Assert.Single(results,r=>r.result=="APPLIED");
        Assert.Single(results,r=>r.result=="ASSET_PREVIEW_CHANGED");
        await using var check=AACommittedDb();var assets=await check.Assets.Where(a=>a.RoomId==setup.Work.RoomId&&a.AssetTypeId==plan.AssetTypeId).ToArrayAsync(Ct);
        Assert.Equal(2,assets.Length);Assert.Equal(2,assets.Select(a=>a.AssetCode).Distinct().Count());
        var ids=assets.Select(a=>a.AssetId).ToArray();Assert.Equal(2,await check.AssetEvents.CountAsync(e=>ids.Contains(e.AssetId)&&e.EventType=="REGISTER",Ct));
        Console.WriteLine(JsonSerializer.Serialize(results.Select(r=>new{r.spid,r.result})));
    }
}
