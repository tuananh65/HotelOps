using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private sealed class Bf04Failure(string stage):SaveChangesInterceptor
    {
        public bool Hit {get;private set;}
        public override ValueTask<InterceptionResult<int>> SavingChangesAsync(DbContextEventData data,InterceptionResult<int> result,CancellationToken ct=default)
        {
            var db=data.Context!;
            var hit=stage switch{
                "LINES"=>db.ChangeTracker.Entries<InventoryDocumentLine>().Any(e=>e.State==EntityState.Added),
                "DECISION"=>db.ChangeTracker.Entries<DocumentEvent>().Any(e=>e.State==EntityState.Added&&e.Entity.EventType=="BF04_DELIVERY"),
                "MOVEMENT"=>db.ChangeTracker.Entries<StockMovement>().Any(e=>e.State==EntityState.Added),
                "BATCH"=>db.ChangeTracker.Entries<StockBatch>().Any(e=>e.State==EntityState.Added),
                "BATCH_ENTRY"=>db.ChangeTracker.Entries<StockBatchEntry>().Any(e=>e.State==EntityState.Added),
                "REUSABLE"=>db.ChangeTracker.Entries<ReusableMovement>().Any(e=>e.State==EntityState.Added),
                "AUDIT"=>db.ChangeTracker.Entries<AuditLog>().Any(e=>e.State==EntityState.Added&&e.Entity.EntityType=="RequestWorkflow"&&e.Entity.Action=="receive"),
                "NOTIFICATION"=>db.ChangeTracker.Entries<Notification>().Any(e=>e.State==EntityState.Added),
                _=>throw new InvalidOperationException("Unknown BF04 fault stage")};
            if(hit){Hit=true;throw new InvalidOperationException("BF04_INJECTED_"+stage);}return base.SavingChangesAsync(data,result,ct);
        }
    }

    private static async Task<Fixture> Bf04CommittedFixture()
    {
        var db=AACommittedDb();await IsolatedFixtureTarget.Verify(db,"C",Ct);
        var f=new Fixture(db,null){Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId,Ct)};
        f.Warehouse=await db.Warehouses.Where(w=>w.BranchId==f.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync(Ct);
        await using(var tx=await db.Database.BeginTransactionAsync(Ct)){
            await AAHttpUser(f,"STOREKEEPER");await AAHttpDuty(f,"STOREKEEPER");await tx.CommitAsync(Ct);
        }
        return f;
    }

    [V3ConcurrencyFact]
    public async Task Bf04ReceiptFaultsRollbackAllTablesBeforeSuccessfulRetry()
    {
        await using var seed=await Bf04CommittedFixture();
        foreach(var code in new[]{"DEMO-ITEM-5","CL-MOP"}){
            var request=await Bf04Request(seed,code) with{IndependentReason="Dedicated atomic failure fixture"};
            var detail=await Bf04Plan(seed,await PersonalRequests(seed).CreateReplenishment(request,Ct));
            var receive=Bf04Delivery(detail,10,10);var before=await AAState(seed.Db);
            var stages=code=="CL-MOP"?new[]{"REUSABLE"}:new[]{"LINES","DECISION","MOVEMENT","BATCH","BATCH_ENTRY","AUDIT","NOTIFICATION"};
            foreach(var stage in stages){
                var fault=new Bf04Failure(stage);await using var db=AACommittedDb(fault);await IsolatedFixtureTarget.Verify(db,"C",Ct);
                var worker=AAWorker(db,seed);Assert.Null(db.Database.CurrentTransaction);
                var error=await Assert.ThrowsAsync<InvalidOperationException>(()=>PersonalRequests(worker).Receive(detail.Request.WorkId,receive,Ct));
                Assert.Equal("BF04_INJECTED_"+stage,error.Message);Assert.True(fault.Hit);
                await using var verify=AACommittedDb();Assert.Equal(before,await AAState(verify));
                Console.WriteLine("BF04_ROLLBACK_STAGE="+stage+" FRESH_CONNECTION_ALL_TABLE_HASH_MATCH");
            }
            await using var success=AACommittedDb();await IsolatedFixtureTarget.Verify(success,"C",Ct);
            var result=await PersonalRequests(AAWorker(success,seed)).Receive(detail.Request.WorkId,receive,Ct);Assert.Equal("FULFILLED",result.Request.Status);
        }
    }

    [V3ConcurrencyFact]
    public async Task Bf04PhysicalDeliveryRaceAndChangedActorCannotPostTwice()
    {
        await using var seed=await Bf04CommittedFixture();var request=await Bf04Request(seed) with{IndependentReason="Dedicated physical delivery race"};
        var plan=await Bf04Plan(seed,await PersonalRequests(seed).CreateReplenishment(request,Ct));var receive=Bf04Delivery(plan,3,3);
        async Task Receive(Guid key){await using var db=AACommittedDb();await IsolatedFixtureTarget.Verify(db,"C",Ct);await PersonalRequests(AAWorker(db,seed)).Receive(plan.Request.WorkId,receive with{OperationKey=key},Ct);}
        await Task.WhenAll(Receive(receive.OperationKey),Receive(Guid.NewGuid()));
        await using(var tx=await seed.Db.Database.BeginTransactionAsync(Ct)){await AAHttpUser(seed,"STOREKEEPER");await AAHttpDuty(seed,"STOREKEEPER");await tx.CommitAsync(Ct);}
        // Another active keeper can read the still-open queue, but a changed HTTP key/actor
        // must return the existing physical decision without crediting another receipt.
        await Receive(Guid.NewGuid());
        await using var verify=AACommittedDb();
        Assert.Equal(1,await verify.InventoryDocuments.CountAsync(d=>d.SourceDocumentId==plan.DocumentId&&d.Kind=="RECEIPT",Ct));
        Assert.Equal(1,await verify.DocumentEvents.CountAsync(e=>e.DocumentId==plan.DocumentId&&e.EventType=="BF04_DELIVERY",Ct));
        Assert.Equal(3,await (from m in verify.StockMovements join l in verify.InventoryDocumentLines on m.LineId equals l.LineId join d in verify.InventoryDocuments on l.DocumentId equals d.DocumentId where d.SourceDocumentId==plan.DocumentId select m.SignedBaseQty).SumAsync(Ct));
        Assert.Equal("BF04_DELIVERY_ALREADY_RECORDED",(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(AAWorker(verify,seed)).Receive(plan.Request.WorkId,receive with{OperationKey=Guid.NewGuid(),Note="Different decision"},Ct))).Code);
    }

    [V3ConcurrencyFact]
    public async Task Bf04ConcurrentDemandCreationAndLinkingRecordOneRequirement()
    {
        await using var seed=await Bf04CommittedFixture();var input=await Bf04Request(seed) with{IndependentReason="Concurrent demand fixture"};
        async Task<(long? Id,string? Error)> Create(HotelOps.Api.Compact.Contracts.CreateReplenishmentWorkflowRequest command){
            await using var db=AACommittedDb();await IsolatedFixtureTarget.Verify(db,"C",Ct);
            try{return((await PersonalRequests(AAWorker(db,seed)).CreateReplenishment(command,Ct)).Request.WorkId,null);}catch(ApiException e){return(null,e.Code);}
        }
        var created=await Task.WhenAll(Create(input),Create(input with{OperationKey=Guid.NewGuid()}));
        Assert.Single(created,r=>r.Id!=null);Assert.Equal("BF04_REQUIREMENT_ALREADY_LINKED",created.Single(r=>r.Error!=null).Error);
        var id=created.Single(r=>r.Id!=null).Id!.Value;seed.Db.ChangeTracker.Clear();var detail=await PersonalRequests(seed).Detail(id,Ct);
        var linked=await Bf04Request(seed,quantity:3) with{LinkToWorkId=id,LinkRowVersion=detail.Request.RowVersion};
        var results=await Task.WhenAll(Create(linked),Create(linked with{OperationKey=Guid.NewGuid()}));
        Assert.Single(results,r=>r.Id!=null);Assert.Equal("BF04_REQUIREMENT_ALREADY_LINKED",results.Single(r=>r.Error!=null).Error);
        Assert.Equal(2,await seed.Db.DocumentEvents.CountAsync(e=>e.DocumentId==detail.DocumentId&&e.EventType=="BF04_REQUIREMENT",Ct));
    }

    [V3ConcurrencyFact]
    public async Task Bf04ConcurrentPlanAndReceiptUseVersionAndKeepOutstanding()
    {
        await using var seed=await Bf04CommittedFixture();var input=await Bf04Request(seed) with{IndependentReason="Plan and receipt race"};
        var plan=await Bf04Plan(seed,await PersonalRequests(seed).CreateReplenishment(input,Ct));
        async Task<string> Execute(bool receiving){await using var db=AACommittedDb();await IsolatedFixtureTarget.Verify(db,"C",Ct);var service=PersonalRequests(AAWorker(db,seed));
            try{if(receiving)await service.Receive(plan.Request.WorkId,Bf04Delivery(plan,3,3),Ct);
                else await service.PlanReplenishment(plan.Request.WorkId,new(plan.Request.RowVersion,Guid.NewGuid(),"Fixture supplier",DateOnly.FromDateTime(DateTime.UtcNow).AddDays(3),input.Items),Ct);
                return "PASS";}catch(ApiException e){return e.Code;}}
        var results=await Task.WhenAll(Execute(true),Execute(false));Assert.Single(results,r=>r=="PASS");Assert.Contains("STALE_ROW_VERSION",results);
        seed.Db.ChangeTracker.Clear();var current=await PersonalRequests(seed).Detail(plan.Request.WorkId,Ct);Assert.Equal("PENDING_RECEIPT",current.Request.Status);Assert.True(current.Items[0].ReceivedQuantity is 0 or 3);
    }

    [V3ConcurrencyFact]
    public async Task Bf04SqlCannotRewriteRequestsForgeApprovalOrPostWithoutInspection()
    {
        await using var seed=await Bf04CommittedFixture();var input=await Bf04Request(seed) with{IndependentReason="Direct SQL boundary fixture"};
        var plan=await Bf04Plan(seed,await PersonalRequests(seed).CreateReplenishment(input,Ct));
        var before=await AAState(seed.Db);
        var source=plan.DocumentId!.Value;var actor=seed.Actor.Id;
        var sqls=new[]{
            $"UPDATE dbo.inventory_document_lines SET requested_qty=requested_qty+1,actual_qty=actual_qty+1 WHERE document_id={source}",
            $"UPDATE dbo.inventory_documents SET approved_by={actor},approved_at=SYSUTCDATETIME() WHERE document_id={source}",
            $"UPDATE dbo.request_workflows SET status='FULFILLED',queue_role_id=NULL,handler_user_id=NULL WHERE work_id={plan.Request.WorkId}",
            $"UPDATE dbo.request_workflows SET status='PENDING_OPERATIONS_MANAGER',queue_role_id=(SELECT role_id FROM dbo.roles WHERE code='OPERATION_MANAGER'),handler_user_id=NULL WHERE work_id={plan.Request.WorkId}",
            $"DELETE FROM dbo.document_events WHERE document_id={source} AND event_type='BF04_CREATED'",
            $"DECLARE @receipt bigint; INSERT dbo.inventory_documents(branch_id,document_no,kind,status,source_document_id,source_work_id,destination_warehouse_id,destination_branch_id,created_by,created_at) VALUES({seed.Branch},CONVERT(varchar(40),NEWID()),'RECEIPT','DRAFT',{source},{plan.Request.WorkId},{seed.Warehouse},{seed.Branch},{actor},SYSUTCDATETIME()); SET @receipt=SCOPE_IDENTITY(); INSERT dbo.inventory_document_lines(branch_id,document_id,line_no,item_id,unit_id,unit_kind,conversion_factor,actual_qty,source_line_id) SELECT branch_id,@receipt,1,item_id,unit_id,unit_kind,1,12,line_id FROM dbo.inventory_document_lines WHERE document_id={source}; UPDATE dbo.inventory_documents SET status='POSTED',posted_at=SYSUTCDATETIME(),posted_by={actor} WHERE document_id=@receipt;"
        };
        foreach(var sql in sqls){await using var db=AACommittedDb();await IsolatedFixtureTarget.Verify(db,"C",Ct);
            // Statements contain fixed SQL and fixture-owned Int64 IDs only; no user text is interpolated.
            var command="SET XACT_ABORT ON; BEGIN TRY BEGIN TRANSACTION; "+sql+"; ROLLBACK; END TRY BEGIN CATCH IF @@TRANCOUNT>0 ROLLBACK; THROW; END CATCH;";
            var error=await Assert.ThrowsAsync<SqlException>(()=>db.Database.ExecuteSqlRawAsync(command,Ct));
            if(error.Number==547)Assert.Contains("CK_inventory_documents_approval",error.Message);
            else Assert.InRange(error.Number,51000,51999);
            await using var verify=AACommittedDb();Assert.Equal(before,await AAState(verify));
        }
    }
}
