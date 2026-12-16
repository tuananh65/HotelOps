using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.EntityFrameworkCore.Metadata;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private sealed class CompletionFailure(string stage):SaveChangesInterceptor
    {
        public bool Hit {get;private set;}
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData data,InterceptionResult<int> result,CancellationToken ct=default)
        {
            var db=data.Context!;
            var matches=stage switch{
                "USE"=>db.ChangeTracker.Entries<StaffSupplyLedger>().Any(e=>e.State==EntityState.Added&&e.Entity.Kind=="USE"),
                "RECOVERY"=>db.ChangeTracker.Entries<ReusableMovement>().Any(e=>e.State==EntityState.Added&&e.Entity.Kind=="RECOVERY"&&e.Entity.WorkId!=null),
                "PLACEMENT"=>db.ChangeTracker.Entries<ReusableMovement>().Any(e=>e.State==EntityState.Added&&e.Entity.Kind=="MOVE"&&e.Entity.WorkId!=null),
                "REPORT"=>db.ChangeTracker.Entries<AuditLog>().Any(e=>e.State==EntityState.Added&&e.Entity.Action=="CLEANING_MATERIAL_REPORT"),
                "TRANSITION"=>db.ChangeTracker.Entries<WorkItem>().Any(e=>e.State==EntityState.Modified&&e.Entity.Status=="PENDING_INSPECTION"),
                "NOTIFICATION"=>db.ChangeTracker.Entries<Notification>().Any(e=>e.State==EntityState.Added),
                "LINEN_LINK"=>db.ChangeTracker.Entries<AuditLog>().Any(e=>e.State==EntityState.Added&&e.Entity.EntityType=="LinenSupplyRequest"),
                "SUBMISSION"=>db.ChangeTracker.Entries<AuditLog>().Any(e=>e.State==EntityState.Added&&e.Entity.EntityType=="PersonalMaterialSubmission"),
                _=>throw new InvalidOperationException("Unknown fault stage")};
            if(matches){Hit=true;throw new InvalidOperationException("AA_INJECTED_"+stage);}
            return base.SavingChangesAsync(data,result,ct);
        }
    }

    private static HotelOpsCompactDbContext AACommittedDb(IInterceptor? interceptor=null)
    {
        var connection=Environment.GetEnvironmentVariable("HOTELOPS_V3_CONCURRENCY_TEST")!;
        var parsed=new SqlConnectionStringBuilder(connection);
        Assert.Equal("HotelOpsCompactV3Test2026121501",parsed.InitialCatalog);
        Assert.Equal("KienPC\\SQL2022",parsed.DataSource,ignoreCase:true);Assert.True(parsed.IntegratedSecurity);
        var options=new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection);
        if(interceptor!=null)options.AddInterceptors(interceptor);
        return new(options.Options);
    }

    private static Fixture AAWorker(HotelOpsCompactDbContext db,Fixture seed)=>new(db,null){Branch=seed.Branch,Warehouse=seed.Warehouse,Actor=seed.Actor,Clock=seed.Clock};

    // Hash every mapped table, including rowversions and source IDs. No credential,
    // personal data or raw row JSON is emitted to the evidence stream.
    private static async Task<string> AAState(HotelOpsCompactDbContext db)
    {
        await db.Database.OpenConnectionAsync(Ct);var hashes=new List<string>();
        foreach(var entity in db.Model.GetEntityTypes().Where(e=>e.GetTableName()!=null).OrderBy(e=>e.GetTableName())){
            var table=entity.GetTableName()!;var schema=entity.GetSchema()??"dbo";var store=StoreObjectIdentifier.Table(table,entity.GetSchema());
            string Quote(string s)=>"["+s.Replace("]","]]")+"]";
            var key=string.Join(",",entity.FindPrimaryKey()!.Properties.Select(p=>Quote(p.GetColumnName(store)!)));
            await using var command=db.Database.GetDbConnection().CreateCommand();
            command.CommandText=$"SELECT * FROM {Quote(schema)}.{Quote(table)} ORDER BY {key} FOR JSON PATH, INCLUDE_NULL_VALUES";
            var json=new StringBuilder();await using var reader=await command.ExecuteReaderAsync(Ct);
            while(await reader.ReadAsync(Ct))json.Append(reader.GetString(0));
            hashes.Add(table+":"+Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(json.ToString()))));
        }
        return Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(string.Join("\n",hashes))));
    }

    private static async Task<(Fixture Seed,WorkItem Work,ActionRequest Complete,long Balance)> AACommittedSetup(ExecutionEvidence storage,bool linen)
    {
        var db=AACommittedDb();
        Assert.Equal("KienPC\\SQL2022",await db.Database.SqlQueryRaw<string>("SELECT CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')) AS Value").SingleAsync(Ct),ignoreCase:true);
        await SchemaGate.Validate(db,Ct);
        await using var transaction=await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable,Ct);
        var f=new Fixture(db,null){Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId,Ct)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync(Ct);
        // Each committed scenario owns a distinct synthetic HK identity. It cannot
        // inherit old pooled custody, timers or unfinished work from another run.
        var templateUser=await f.Login("HK_STAFF");var tag=Guid.NewGuid().ToString("N")[..16];
        var created=new User{Username="aa-hk-"+tag,EmployeeCode="AA-"+tag,FullName="Synthetic AA housekeeping",
            AccountStatus="ACTIVE",EmploymentStatus="ACTIVE",SecurityStamp=Guid.NewGuid(),CreatedAt=DateTime.UtcNow.AddDays(-1)};
        db.Users.Add(created);await db.SaveChangesAsync(Ct);
        var templateRole=await db.UserRoles.FirstAsync(r=>r.UserId==templateUser&&r.BranchId==f.Branch&&r.RevokedAt==null
            &&db.Roles.Any(role=>role.RoleId==r.RoleId&&role.Code=="HK_STAFF"),Ct);
        db.UserRoles.Add(new UserRole{UserId=created.UserId,RoleId=templateRole.RoleId,BranchId=f.Branch,AssignedBy=templateUser,AssignedAt=templateRole.AssignedAt});
        foreach(var membership in await db.Memberships.AsNoTracking().Where(m=>m.UserId==templateUser&&m.BranchId==f.Branch&&m.ValidTo==null).ToArrayAsync(Ct))
            db.Memberships.Add(new Membership{UserId=created.UserId,BranchId=f.Branch,DepartmentId=membership.DepartmentId,Kind=membership.Kind,
                AccessLevel=membership.AccessLevel,IsPrimary=membership.IsPrimary,ValidFrom=membership.ValidFrom,RecordedBy=templateUser,Provenance="AA synthetic role fixture"});
        await db.SaveChangesAsync(Ct);f.PreferredUsers["HK_STAFF"]=created.UserId;
        await PersonalDuty(f);await RoundAAEmptyWarehouse(f);
        var soap=await db.InventoryItems.SingleAsync(i=>i.Code=="DEMO-ITEM-2",Ct);
        await RoundAAReceiveOpening(f,soap,100);var balance=await NormPersonalIssue(f,soap.Code,10);
        // A new synthetic room on the explicitly selected duty floor keeps
        // repeated committed runs independent without erasing prior evidence.
        var templateRoom=await db.Rooms.Where(r=>r.BranchId==f.Branch&&r.IsActive).OrderBy(r=>r.RoomId).FirstAsync(Ct);
        var syntheticRoom=new Room{BranchId=f.Branch,LocationId=templateRoom.LocationId,RoomTypeId=templateRoom.RoomTypeId,
            DepartmentId=templateRoom.DepartmentId,Code="AA-"+tag,OperationalStatus="DIRTY",TurnoverNo=1,IsActive=true,CreatedAt=DateTime.UtcNow};
        db.Rooms.Add(syntheticRoom);await db.SaveChangesAsync(Ct);var room=syntheticRoom.RoomId;
        if(linen){
            var sheet=await db.InventoryItems.SingleAsync(i=>i.Code=="LIN-SHEET",Ct);await RoundAAReceiveOpening(f,sheet,100);
            var options=JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch,Ct,work:f.Work));var route=LinenFixtureRoute(options);
            var response=JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(new(f.Branch,f.Warehouse,[new(sheet.ItemId,5)],
                "Synthetic rollback and race linen",Guid.NewGuid(),false,LinenRecipientId:route.Recipient,LinenRequestTypeId:route.Type),Ct,f.Work));
            var document=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==response.GetProperty("groups")[0].GetProperty("DocumentId").GetInt64(),Ct);
            await f.Login("STOREKEEPER");await f.Documents.Act(document.DocumentId,"approve",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct);
            await f.Documents.Act(document.DocumentId,"confirm-issue",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct);
            var first=await RoundAAStartCleaning(f,storage,room);
            var place=await RoundAACompletion(f,storage,first,r=>new(r.ItemId,r.ItemId==sheet.ItemId?1:0,true,null,LinenAction:r.ItemId==sheet.ItemId?"FIRST":null));
            await storage.Services(f).Work.Act(first.WorkId,"complete",place,Ct);
            await f.Login("HOUSEKEEPING_SUPERVISOR");await f.Work.PaperInspection(first.WorkId,new(Convert.ToBase64String(first.RowVersion),Guid.NewGuid(),"PASS","Synthetic inspected first placement"),Ct);
        }
        var work=await RoundAAStartCleaning(f,storage,room);
        var command=await RoundAACompletion(f,storage,work,r=>r.Code=="LIN-SHEET"&&linen?
            new(r.ItemId,1,true,null,RecoveredDirty:1,LinenAction:"REPLACE"):
            new(r.ItemId,r.ItemId==soap.ItemId?2:0,true,null));
        await transaction.CommitAsync(Ct);
        return(f,work,command,balance.BalanceId);
    }

    [V3ConcurrencyFact]
    public async Task RoundAACompletionFaultsRollbackEveryMappedTableAndReplayCommitsOnce()
    {
        using var storage=new ExecutionEvidence(retain:true);var setup=await AACommittedSetup(storage,true);await using var seed=setup.Seed;
        var before=await AAState(seed.Db);
        await using(var invalidDb=AACommittedDb()){
            var worker=AAWorker(invalidDb,seed);
            var tooMuch=setup.Complete with{OperationKey=Guid.NewGuid(),MaterialReport=setup.Complete.MaterialReport! with{
                Lines=setup.Complete.MaterialReport.Lines.Select(l=>l.Actual==2?l with{Actual=11}:l).ToArray()}};
            Assert.Equal("STAFF_SUPPLIES_INSUFFICIENT",(await Assert.ThrowsAsync<ApiException>(()=>storage.Services(worker).Work.Act(setup.Work.WorkId,"complete",tooMuch,Ct))).Code);
            Assert.Equal(before,await AAState(invalidDb));
            var invalidRecovery=setup.Complete with{OperationKey=Guid.NewGuid(),MaterialReport=setup.Complete.MaterialReport with{
                Lines=setup.Complete.MaterialReport.Lines.Select(l=>l.RecoveredDirty>0?l with{RecoveredDirty=2}:l).ToArray()}};
            Assert.Equal("LINEN_RECOVERY_EXCEEDED",(await Assert.ThrowsAsync<ApiException>(()=>storage.Services(worker).Work.Act(setup.Work.WorkId,"complete",invalidRecovery,Ct))).Code);
            Assert.Equal(before,await AAState(invalidDb));
        }
        foreach(var stage in new[]{"USE","RECOVERY","PLACEMENT","REPORT","TRANSITION","NOTIFICATION"}){
            var failure=new CompletionFailure(stage);await using var db=AACommittedDb(failure);var worker=AAWorker(db,seed);
            Assert.Null(db.Database.CurrentTransaction);
            var error=await Assert.ThrowsAsync<InvalidOperationException>(()=>storage.Services(worker).Work.Act(setup.Work.WorkId,"complete",setup.Complete,Ct));
            Assert.Equal("AA_INJECTED_"+stage,error.Message);Assert.True(failure.Hit);
            await using var verify=AACommittedDb();Assert.Equal(before,await AAState(verify));
            Console.WriteLine("SERVICE_OWNED_ROLLBACK "+stage+" "+before);
        }
        await using(var db=AACommittedDb()){
            var worker=AAWorker(db,seed);
            await storage.Services(worker).Work.Act(setup.Work.WorkId,"complete",setup.Complete,Ct);
        }
        // Simulates losing the response after commit: retry from an entirely new connection.
        await using(var db=AACommittedDb()){
            var worker=AAWorker(db,seed);var committed=await AAState(db);
            await storage.Services(worker).Work.Act(setup.Work.WorkId,"complete",setup.Complete,Ct);
            Assert.Equal(committed,await AAState(db));
            Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>storage.Services(worker).Work.Act(setup.Work.WorkId,"complete",
                setup.Complete with{MaterialReport=setup.Complete.MaterialReport! with{Lines=setup.Complete.MaterialReport.Lines.Select(l=>l.Actual>0?l with{Actual=l.Actual+1}:l).ToArray()}},Ct))).Code);
            Assert.Equal(committed,await AAState(db));
            Assert.Equal(2,await db.StaffSupplyLedgers.Where(l=>l.WorkId==setup.Work.WorkId&&l.Kind=="USE").SumAsync(l=>l.Quantity,Ct));
            Assert.Equal(2,await db.ReusableMovements.CountAsync(m=>m.WorkId==setup.Work.WorkId,Ct));
            Assert.Equal(1,await db.AuditLogs.CountAsync(a=>a.EntityKey==setup.Work.WorkId.ToString()&&a.Action=="CLEANING_MATERIAL_REPORT",Ct));
        }
    }

    [V3ConcurrencyFact]
    public async Task RoundAAMixedPersonalLinenFailureRollsBackAllGroupsAndRetryCommitsOnce()
    {
        using var storage=new ExecutionEvidence(retain:true);var setup=await AACommittedSetup(storage,false);await using var seed=setup.Seed;
        var options=JsonSerializer.SerializeToElement(await PersonalRequests(seed).RefillOptions(seed.Branch,Ct,work:seed.Work));
        var route=LinenFixtureRoute(options);
        var sheet=await seed.Db.InventoryItems.SingleAsync(i=>i.Code=="LIN-SHEET",Ct);
        var soap=await seed.Db.StaffSupplyBalances.Where(b=>b.BalanceId==setup.Balance).Select(b=>b.ItemId).SingleAsync(Ct);
        var request=new PersonalMaterialRequest(seed.Branch,seed.Warehouse,[new(soap,2),new(sheet.ItemId,1)],
            "Synthetic mixed transaction rollback",Guid.NewGuid(),false,LinenRecipientId:route.Recipient,LinenRequestTypeId:route.Type);
        var before=await AAState(seed.Db);
        foreach(var stage in new[]{"LINEN_LINK","SUBMISSION"}){
            var failure=new CompletionFailure(stage);await using var db=AACommittedDb(failure);var worker=AAWorker(db,seed);
            Assert.Null(db.Database.CurrentTransaction);
            var error=await Assert.ThrowsAsync<InvalidOperationException>(()=>PersonalRequests(worker).RequestPersonalMaterials(request,Ct,worker.Work));
            Assert.Equal("AA_INJECTED_"+stage,error.Message);Assert.True(failure.Hit);
            await using var check=AACommittedDb();Assert.Equal(before,await AAState(check));
        }
        await using var committed=AACommittedDb();var actor=AAWorker(committed,seed);
        var result=JsonSerializer.SerializeToElement(await PersonalRequests(actor).RequestPersonalMaterials(request,Ct,actor.Work));
        Assert.Equal(2,result.GetProperty("groups").GetArrayLength());await AssertLinenSourceLink(actor,result);
        var after=await AAState(committed);
        await using var retried=AACommittedDb();var retryActor=AAWorker(retried,seed);
        var replay=JsonSerializer.SerializeToElement(await PersonalRequests(retryActor).RequestPersonalMaterials(request,Ct,retryActor.Work));
        Assert.True(replay.GetProperty("alreadyApplied").GetBoolean());Assert.Equal(after,await AAState(retried));
        Assert.Equal(result.GetProperty("groups").GetRawText(),replay.GetProperty("groups").GetRawText());
    }

    [V3ConcurrencyFact]
    public async Task RoundAAConcurrentCompletionAndManualUseCannotDoubleChargeOrPlaceLinen()
    {
        using var storage=new ExecutionEvidence(retain:true);var setup=await AACommittedSetup(storage,true);await using var seed=setup.Seed;
        using var ready=new CountdownEvent(3);var release=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var tasks=Enumerable.Range(0,3).Select(async n=>{
            await using var db=AACommittedDb();await db.Database.OpenConnectionAsync(Ct);var worker=AAWorker(db,seed);
            var spid=((SqlConnection)db.Database.GetDbConnection()).ServerProcessId;ready.Signal();await release.Task;
            try{
                if(n==2)await worker.Supplies.RecordUse(setup.Work.WorkId,new(Guid.NewGuid(),[new(setup.Balance,2)]),Ct);
                else await storage.Services(worker).Work.Act(setup.Work.WorkId,"complete",setup.Complete,Ct);
                return(n,spid,result:"APPLIED");
            }catch(ApiException e){return(n,spid,result:e.Code);}
        }).ToArray();
        Assert.True(await Task.Run(()=>ready.Wait(TimeSpan.FromSeconds(30))));release.SetResult();
        var results=await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(120));Console.WriteLine(JsonSerializer.Serialize(results.Select(r=>new{r.n,r.spid,r.result})));
        Assert.Equal(3,results.Select(r=>r.spid).Distinct().Count());Assert.All(results.Where(r=>r.n<2),r=>Assert.Equal("APPLIED",r.result));
        Assert.Contains(results.Single(r=>r.n==2).result,new[]{"ROOM_AMENITY_CHECKLIST_REQUIRED","WORK_NOT_IN_PROGRESS"});
        await using var check=AACommittedDb();
        Assert.Equal(2,await check.StaffSupplyLedgers.Where(l=>l.WorkId==setup.Work.WorkId&&l.Kind=="USE").SumAsync(l=>l.Quantity,Ct));
        Assert.Equal(2,await check.ReusableMovements.CountAsync(m=>m.WorkId==setup.Work.WorkId,Ct));
        Assert.Equal(1,await check.AuditLogs.CountAsync(a=>a.EntityKey==setup.Work.WorkId.ToString()&&a.Action=="CLEANING_MATERIAL_REPORT",Ct));
        Assert.Equal(8,await check.StaffBatchBalances.Where(b=>b.BalanceId==setup.Balance).SumAsync(b=>b.Quantity,Ct));
    }

    [V3ConcurrencyFact]
    public async Task RoundAADistinctCompletionKeysCannotApplyLinenReplacementTwice()
    {
        using var storage=new ExecutionEvidence(retain:true);var setup=await AACommittedSetup(storage,true);await using var seed=setup.Seed;
        using var ready=new CountdownEvent(2);var release=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var tasks=Enumerable.Range(0,2).Select(async n=>{
            await using var db=AACommittedDb();await db.Database.OpenConnectionAsync(Ct);var worker=AAWorker(db,seed);
            var spid=((SqlConnection)db.Database.GetDbConnection()).ServerProcessId;ready.Signal();await release.Task;
            try{await storage.Services(worker).Work.Act(setup.Work.WorkId,"complete",setup.Complete with{OperationKey=Guid.NewGuid()},Ct);return(spid,result:"APPLIED");}
            catch(ApiException error){return(spid,result:error.Code);}
        }).ToArray();
        Assert.True(await Task.Run(()=>ready.Wait(TimeSpan.FromSeconds(30))));release.SetResult();
        var results=await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(120));
        Assert.Equal(2,results.Select(r=>r.spid).Distinct().Count());
        Assert.Single(results,r=>r.result=="APPLIED");Assert.Single(results,r=>r.result=="STALE_ROW_VERSION");
        await using var check=AACommittedDb();
        Assert.Equal(2,await check.ReusableMovements.CountAsync(m=>m.WorkId==setup.Work.WorkId,Ct));
        Assert.Equal(2,await check.StaffSupplyLedgers.Where(l=>l.WorkId==setup.Work.WorkId&&l.Kind=="USE").SumAsync(l=>l.Quantity,Ct));
        Assert.Equal(1,await check.AuditLogs.CountAsync(a=>a.EntityKey==setup.Work.WorkId.ToString()&&a.Action=="CLEANING_MATERIAL_REPORT",Ct));
        Assert.False(await check.ReusablePositions.AnyAsync(p=>p.Quantity<0,Ct));
        Console.WriteLine(JsonSerializer.Serialize(results.Select(r=>new{r.spid,r.result})));
    }

    [V3ConcurrencyFact]
    public async Task RoundAACompletionVersusShiftEndReturnsOnlyPersistedUnusedQuantity()
        => await ABCompletionVersusEnd(false);

    [V3ConcurrencyFact]
    public async Task RoundABLinenRecoveryVersusShiftEndPreservesConditionAndConservation()
        => await ABCompletionVersusEnd(true);

    private static async Task ABCompletionVersusEnd(bool linen)
    {
        using var storage=new ExecutionEvidence(retain:true);var setup=await AACommittedSetup(storage,linen);await using var seed=setup.Seed;
        var day=await seed.Db.WorkdayAssignments.SingleAsync(d=>d.UserId==seed.Actor.Id&&d.Status=="WORKING",Ct);
        var end=new ActionRequest(Convert.ToBase64String(day.RowVersion),Guid.NewGuid());
        using var ready=new CountdownEvent(2);var release=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var tasks=Enumerable.Range(0,2).Select(async n=>{
            await using var db=AACommittedDb();await db.Database.OpenConnectionAsync(Ct);var worker=AAWorker(db,seed);
            var spid=((SqlConnection)db.Database.GetDbConnection()).ServerProcessId;ready.Signal();await release.Task;
            try{
                if(n==0)await storage.Services(worker).Work.Act(setup.Work.WorkId,"complete",setup.Complete,Ct);
                else await new WorkdayService(db,worker.Access,worker.Actor,worker.Atomic,worker.Audit,worker.Clock,new(db,worker.Atomic,worker.Clock,worker.Supplies),worker.Supplies).Action(day.AssignmentId,"end",end,Ct);
                return(n,spid,result:"APPLIED");
            }catch(ApiException e){return(n,spid,result:e.Code);}
        }).ToArray();
        Assert.True(await Task.Run(()=>ready.Wait(TimeSpan.FromSeconds(30))));release.SetResult();
        var results=await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(120));Console.WriteLine(JsonSerializer.Serialize(results.Select(r=>new{r.n,r.spid,r.result})));
        Assert.Equal(2,results.Select(r=>r.spid).Distinct().Count());Assert.Equal("APPLIED",results.Single(r=>r.n==0).result);
        Assert.Contains(results.Single(r=>r.n==1).result,new[]{"APPLIED","SHIFT_WORK_OPEN"});
        await using var check=AACommittedDb();var finisher=AAWorker(check,seed);
        await new WorkdayService(check,finisher.Access,finisher.Actor,finisher.Atomic,finisher.Audit,finisher.Clock,new(check,finisher.Atomic,finisher.Clock,finisher.Supplies),finisher.Supplies).Action(day.AssignmentId,"end",end,Ct);
        var balance=await check.StaffSupplyBalances.SingleAsync(b=>b.BalanceId==setup.Balance,Ct);
        Assert.Equal(2,balance.Used);Assert.Equal(8,balance.Returned);Assert.Equal(0,SupplyMath.Remaining(balance));
        Assert.Equal(98,await check.StockMovements.Where(m=>m.WarehouseId==seed.Warehouse&&m.ItemId==balance.ItemId).SumAsync(m=>m.SignedBaseQty,Ct));
        if(linen){
            var sheet=await check.InventoryItems.SingleAsync(i=>i.Code=="LIN-SHEET",Ct);
            Assert.Equal(0,await check.ReusablePositions.Where(p=>p.UserId==seed.Actor.Id&&p.ItemId==sheet.ItemId).SumAsync(p=>p.Quantity,Ct));
            Assert.Equal(1,await check.ReusablePositions.Where(p=>p.RoomId==setup.Work.RoomId&&p.ItemId==sheet.ItemId&&p.Status=="IN_USE").SumAsync(p=>p.Quantity,Ct));
            Assert.Equal(98,await check.ReusablePositions.Where(p=>p.WarehouseId==seed.Warehouse&&p.ItemId==sheet.ItemId&&p.Status=="READY").SumAsync(p=>p.Quantity,Ct));
            Assert.Equal(1,await check.ReusablePositions.Where(p=>p.WarehouseId==seed.Warehouse&&p.ItemId==sheet.ItemId&&p.Status=="DIRTY").SumAsync(p=>p.Quantity,Ct));
            Assert.Equal(100,await check.ReusablePositions.Where(p=>p.ItemId==sheet.ItemId&&(p.WarehouseId==seed.Warehouse||p.RoomId==setup.Work.RoomId||p.UserId==seed.Actor.Id)).SumAsync(p=>p.Quantity,Ct));
        }
    }

    [V3ConcurrencyFact]
    public async Task RoundAAHandoverVersusShiftEndCannotLeaveUnownedCustody()
    {
        using var storage=new ExecutionEvidence(retain:true);var setup=await AACommittedSetup(storage,false);await using var seed=setup.Seed;
        var zero=setup.Complete with{MaterialReport=setup.Complete.MaterialReport! with{Lines=setup.Complete.MaterialReport.Lines.Select(l=>l with{Actual=0}).ToArray()}};
        await storage.Services(seed).Work.Act(setup.Work.WorkId,"complete",zero,Ct);
        var balance=await seed.Db.StaffSupplyBalances.SingleAsync(b=>b.BalanceId==setup.Balance,Ct);
        var hk=seed.Actor;
        var result=JsonSerializer.SerializeToElement(await PersonalRequests(seed).RequestPersonalMaterials(new(seed.Branch,seed.Warehouse,
            [new(balance.ItemId,3)],"Additional handover competing with explicit closure",Guid.NewGuid(),false),Ct,seed.Work));
        var mr=await seed.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==result.GetProperty("documentId").GetInt64(),Ct);
        await seed.Login("STOREKEEPER");var keeper=seed.Actor;
        await seed.Documents.Act(mr.DocumentId,"approve",new(Convert.ToBase64String(mr.RowVersion),Guid.NewGuid()),Ct);
        var issue=new ActionRequest(Convert.ToBase64String(mr.RowVersion),Guid.NewGuid());
        var day=await seed.Db.WorkdayAssignments.SingleAsync(d=>d.UserId==hk.Id&&d.Status=="WORKING",Ct);
        var end=new ActionRequest(Convert.ToBase64String(day.RowVersion),Guid.NewGuid());
        using var ready=new CountdownEvent(2);var release=new TaskCompletionSource(TaskCreationOptions.RunContinuationsAsynchronously);
        var tasks=Enumerable.Range(0,2).Select(async n=>{
            await using var db=AACommittedDb();await db.Database.OpenConnectionAsync(Ct);var worker=AAWorker(db,seed);worker.Actor=n==0?keeper:hk;
            var spid=((SqlConnection)db.Database.GetDbConnection()).ServerProcessId;ready.Signal();await release.Task;
            try{
                if(n==0)await worker.Documents.Act(mr.DocumentId,"confirm-issue",issue,Ct);
                else await new WorkdayService(db,worker.Access,worker.Actor,worker.Atomic,worker.Audit,worker.Clock,new(db,worker.Atomic,worker.Clock,worker.Supplies),worker.Supplies).Action(day.AssignmentId,"end",end,Ct);
                return(n,spid,result:"APPLIED");
            }catch(ApiException e){return(n,spid,result:e.Code);}
        }).ToArray();
        Assert.True(await Task.Run(()=>ready.Wait(TimeSpan.FromSeconds(30))));release.SetResult();
        var results=await Task.WhenAll(tasks).WaitAsync(TimeSpan.FromSeconds(120));Console.WriteLine(JsonSerializer.Serialize(results.Select(r=>new{r.n,r.spid,r.result})));
        Assert.Equal(2,results.Select(r=>r.spid).Distinct().Count());Assert.Equal("APPLIED",results.Single(r=>r.n==1).result);
        Assert.Contains(results.Single(r=>r.n==0).result,new[]{"APPLIED","ACTIVE_SHIFT_REQUIRED","SUPPLY_ALLOCATION_CLOSED","PERSONAL_MATERIAL_SHIFT_ENDED"});
        await using var check=AACommittedDb();var actual=await check.StaffSupplyBalances.SingleAsync(b=>b.BalanceId==setup.Balance,Ct);
        Assert.Equal(0,SupplyMath.Remaining(actual));Assert.Equal(actual.AdditionalIssued,actual.Returned);Assert.Equal(0,actual.Used);
        Assert.Equal(100,await check.StockMovements.Where(m=>m.WarehouseId==seed.Warehouse&&m.ItemId==actual.ItemId).SumAsync(m=>m.SignedBaseQty,Ct));
        Assert.Equal(0,await check.StaffBatchBalances.Where(b=>b.BalanceId==actual.BalanceId).SumAsync(b=>b.Quantity,Ct));
    }
}
