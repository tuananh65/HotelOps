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
    private static async Task<Fixture> Bf04Fixture()
    {
        var f=await OpenNorm("HOTELOPS_TASK_SUPPLY_TEST");await PersonalDuty(f);await f.Login("STOREKEEPER");return f;
    }
    private static async Task<CreateReplenishmentWorkflowRequest> Bf04Request(Fixture f,string code="DEMO-ITEM-5",decimal quantity=10)=>
        new(f.Branch,f.Warehouse,[new(await f.Db.InventoryItems.Where(i=>i.Code==code).Select(i=>i.ItemId).SingleAsync(Ct),quantity)],"BF04 fixture genuine demand",Guid.NewGuid(),
            SupplierName:"Fixture supplier",RequirementKey:Guid.NewGuid());
    private static Task<RequestWorkflowDetail> Bf04Plan(Fixture f,RequestWorkflowDetail detail)=>PersonalRequests(f).PlanReplenishment(detail.Request.WorkId,
        new(detail.Request.RowVersion,Guid.NewGuid(),"Fixture supplier",DateOnly.FromDateTime(f.Clock.GetUtcNow().UtcDateTime).AddDays(1),detail.Items.Select(i=>new SupplyIssueQuantity(i.ItemId,Math.Max(0,i.RequestedQuantity-i.ReceivedQuantity))).Where(i=>i.Quantity>0).ToArray()),Ct);
    private static ReceiveReplenishmentWorkflowRequest Bf04Delivery(RequestWorkflowDetail detail,decimal delivered,decimal accepted,string? reference=null,string condition="GOOD",bool excess=false,long? actualItem=null)=>
        new(detail.Request.RowVersion,Guid.NewGuid(),[],"Fixture supplier","Physical inspection fixture",reference??Guid.NewGuid().ToString("N"),
            [new(detail.Items[0].ItemId,actualItem??detail.Items[0].ItemId,delivered,accepted,delivered-accepted,condition,excess,delivered!=accepted||excess?"Inspection decision":null)]);

    [TaskSupplyDatabaseFact]
    public async Task Bf04CreatePlanAndThreeDeliveriesPreserveRequestedAndEveryReceipt()
    {
        await using var f=await Bf04Fixture();var service=PersonalRequests(f);var input=await Bf04Request(f);
        var stock=await f.Db.StockMovements.CountAsync(Ct);var assets=await f.Db.Assets.CountAsync(Ct);
        var created=await service.CreateReplenishment(input,Ct);
        Assert.Equal("PENDING_STOREKEEPER",created.Request.Status);Assert.Equal("BF04/1",created.Replenishment!.Version);
        Assert.DoesNotContain("approve",created.Actions);Assert.Null(created.Items[0].ApprovedQuantity);
        Assert.Equal(created.Request.WorkId,(await service.CreateReplenishment(input,Ct)).Request.WorkId);
        var planned=await Bf04Plan(f,created);Assert.Equal("PENDING_RECEIPT",planned.Request.Status);
        Assert.Equal("Fixture supplier",planned.Replenishment!.Plan!.SupplierName);Assert.Equal(stock,await f.Db.StockMovements.CountAsync(Ct));
        var received=0m;var detail=planned;
        foreach(var quantity in new[]{3m,4m,3m}){
            var request=Bf04Delivery(detail,quantity,quantity);detail=await service.Receive(detail.Request.WorkId,request,Ct);received+=quantity;
            Assert.Equal(received,detail.Items[0].ReceivedQuantity);Assert.Equal(10,detail.Items[0].RequestedQuantity);
            Assert.Equal(received==10?"FULFILLED":"PENDING_RECEIPT",detail.Request.Status);
            var record=detail.Replenishment!.Deliveries.Last();Assert.NotNull(record.ReceiptId);
            var receipt=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==record.ReceiptId,Ct);Assert.Equal("POSTED",receipt.Status);
            var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==receipt.DocumentId,Ct);
            var movement=await f.Db.StockMovements.SingleAsync(m=>m.LineId==line.LineId,Ct);Assert.Equal(quantity,movement.SignedBaseQty);
            var batch=await f.Db.StockBatches.SingleAsync(b=>b.ReceiptLineId==line.LineId,Ct);Assert.Equal("QUARANTINED",batch.Status);Assert.Equal(quantity,batch.WarehouseQuantity);
            var before=await f.Db.StockMovements.CountAsync(Ct);await service.Receive(detail.Request.WorkId,request,Ct);
            await service.Receive(detail.Request.WorkId,request with{OperationKey=Guid.NewGuid()},Ct);Assert.Equal(before,await f.Db.StockMovements.CountAsync(Ct));
        }
        Assert.Equal(0,Math.Max(0,detail.Items[0].RequestedQuantity-detail.Items[0].ReceivedQuantity));
        var source=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==detail.DocumentId,Ct);
        Assert.Equal("FULLY_RECEIVED",source.Status);Assert.Null(source.ApprovedBy);Assert.Null(source.ApprovedAt);
        Assert.Equal("CLOSED",(await f.Db.WorkItems.SingleAsync(w=>w.WorkId==detail.Request.WorkId,Ct)).Status);
        Assert.Equal(stock+3,await f.Db.StockMovements.CountAsync(Ct));Assert.Equal(assets,await f.Db.Assets.CountAsync(Ct));
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04ExcessRequiresDecisionAndPostsOnlyAcceptedQuantity()
    {
        await using var f=await Bf04Fixture();var service=PersonalRequests(f);
        foreach(var accepted in new[]{10m,12m}){
            var created=await service.CreateReplenishment(await Bf04Request(f),Ct);var plan=await Bf04Plan(f,created);
            if(accepted==12){var missing=Bf04Delivery(plan,12,12);Assert.Equal("BF04_EXCESS_DECISION_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>service.Receive(plan.Request.WorkId,missing,Ct))).Code);}
            var detail=await service.Receive(plan.Request.WorkId,Bf04Delivery(plan,12,accepted,excess:accepted>10),Ct);
            Assert.Equal(10,detail.Items[0].RequestedQuantity);Assert.Null(detail.Items[0].ApprovedQuantity);Assert.Equal(accepted,detail.Items[0].ReceivedQuantity);
            Assert.Equal("FULFILLED",detail.Request.Status);Assert.Equal(12-accepted,detail.Replenishment!.Deliveries.Single().Lines.Single().RejectedQuantity);
        }
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04WrongDamagedExpiredAndUnverifiedDeliveriesPersistWithoutStock()
    {
        await using var f=await Bf04Fixture();var service=PersonalRequests(f);var plan=await Bf04Plan(f,await service.CreateReplenishment(await Bf04Request(f),Ct));
        var wrong=await f.Db.InventoryItems.Where(i=>i.Code=="CL-MOP").Select(i=>i.ItemId).SingleAsync(Ct);var stock=await f.Db.StockMovements.CountAsync(Ct);
        foreach(var condition in new[]{"GOOD","DAMAGED","EXPIRED","DIRTY","UNVERIFIED"}){
            var request=Bf04Delivery(plan,2,0,condition:condition,actualItem:condition=="GOOD"?wrong:null);
            plan=await service.Receive(plan.Request.WorkId,request,Ct);
            Assert.Equal("PENDING_RECEIPT",plan.Request.Status);Assert.Equal(0,plan.Items[0].ReceivedQuantity);Assert.Null(plan.Replenishment!.Deliveries.Last().ReceiptId);
        }
        Assert.Equal(5,plan.Replenishment!.Deliveries.Count);Assert.Equal(stock,await f.Db.StockMovements.CountAsync(Ct));
        Assert.Equal("BF04_UNUSABLE_ACCEPTANCE_DENIED",(await Assert.ThrowsAsync<ApiException>(()=>service.Receive(plan.Request.WorkId,Bf04Delivery(plan,1,1,condition:"DAMAGED"),Ct))).Code);
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04SimilarDemandExplicitLinkAndIndependentDemandRemainDistinct()
    {
        await using var f=await Bf04Fixture();var service=PersonalRequests(f);var first=await Bf04Request(f);var created=await service.CreateReplenishment(first,Ct);
        var candidates=await service.SimilarReplenishments(f.Branch,f.Warehouse,[first.Items[0].ItemId],Ct);Assert.Single(candidates);
        var second=await Bf04Request(f,quantity:4);
        Assert.Equal("BF04_SIMILAR_REQUEST_REVIEW_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>service.CreateReplenishment(second,Ct))).Code);
        var linked=second with{LinkToWorkId=created.Request.WorkId,LinkRowVersion=created.Request.RowVersion};
        var result=await service.CreateReplenishment(linked,Ct);Assert.Equal(created.Request.WorkId,result.Request.WorkId);Assert.Equal(10,result.Items[0].RequestedQuantity);
        Assert.Equal("BF04_REQUIREMENT_ALREADY_LINKED",(await Assert.ThrowsAsync<ApiException>(()=>service.CreateReplenishment(linked with{OperationKey=Guid.NewGuid()},Ct))).Code);
        var independent=await service.CreateReplenishment(await Bf04Request(f) with{IndependentReason="Separate requirement for another delivery"},Ct);
        Assert.NotEqual(result.Request.WorkId,independent.Request.WorkId);
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04OmCanReadButCannotCreatePlanApproveOrReceive()
    {
        await using var f=await Bf04Fixture();var input=await Bf04Request(f);var created=await PersonalRequests(f).CreateReplenishment(input,Ct);
        await f.Login("OPERATION_MANAGER");var service=PersonalRequests(f);
        Assert.Equal(created.Request.WorkId,(await service.Detail(created.Request.WorkId,Ct)).Request.WorkId);Assert.Empty((await service.Detail(created.Request.WorkId,Ct)).Actions);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>service.CreateReplenishment(input with{OperationKey=Guid.NewGuid()},Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>service.PlanReplenishment(created.Request.WorkId,new(created.Request.RowVersion,Guid.NewGuid(),"Fixture supplier",DateOnly.FromDateTime(DateTime.UtcNow),input.Items),Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>service.Act(created.Request.WorkId,"approve",new(created.Request.RowVersion,Guid.NewGuid()),Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>service.Receive(created.Request.WorkId,Bf04Delivery(created,10,10),Ct))).Status);
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04ReusableReceiptHasReadyCustodyOnlyForInspectedGoodQuantity()
    {
        await using var f=await Bf04Fixture();var service=PersonalRequests(f);var input=await Bf04Request(f,"CL-MOP");
        var before=await f.Db.ReusablePositions.Where(p=>p.ItemId==input.Items[0].ItemId&&p.WarehouseId==f.Warehouse&&p.Status=="READY").SumAsync(p=>p.Quantity,Ct);
        var planned=await Bf04Plan(f,await service.CreateReplenishment(input,Ct));
        var done=await service.Receive(planned.Request.WorkId,Bf04Delivery(planned,12,10),Ct);
        Assert.Equal(before+10,await f.Db.ReusablePositions.Where(p=>p.ItemId==input.Items[0].ItemId&&p.WarehouseId==f.Warehouse&&p.Status=="READY").SumAsync(p=>p.Quantity,Ct));
        Assert.Equal(2,done.Replenishment!.Deliveries.Single().Lines.Single().RejectedQuantity);
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04MissingPermissionExpiredSessionDutyAndForeignBranchAreDenied()
    {
        await using var f=await Bf04Fixture();var input=await Bf04Request(f);var service=PersonalRequests(f);
        var foreign=await f.Db.Branches.Where(b=>b.BranchId!=f.Branch&&b.IsActive).Select(b=>b.BranchId).FirstAsync(Ct);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>service.CreateReplenishment(input with{BranchId=foreign},Ct))).Status);
        var grant=await (from rp in f.Db.RolePermissions join role in f.Db.Roles on rp.RoleId equals role.RoleId join p in f.Db.Permissions on rp.PermissionId equals p.PermissionId
            where role.Code=="STOREKEEPER"&&p.Code=="REPLENISHMENT_CREATE" select rp).SingleAsync(Ct);
        f.Db.RolePermissions.Remove(grant);await f.Db.SaveChangesAsync(Ct);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>service.CreateReplenishment(input,Ct))).Status);
        f.Db.RolePermissions.Add(new RolePermission{RoleId=grant.RoleId,PermissionId=grant.PermissionId,DataScope=grant.DataScope});await f.Db.SaveChangesAsync(Ct);
        var sessionId=long.Parse(f.Context!.User.FindFirst("session_id")!.Value);var session=await f.Db.UserSessions.SingleAsync(s=>s.SessionId==sessionId,Ct);
        session.RevokedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync(Ct);
        // Direct service permission evaluation returns 403; HTTP middleware rejects a revoked token with 401.
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>service.CreateReplenishment(input,Ct))).Status);
        await f.Login("STOREKEEPER");service=PersonalRequests(f);
        var duty=await f.Db.WorkdayAssignments.SingleAsync(a=>a.UserId==f.Actor.Id&&a.Status=="WORKING",Ct);
        duty.Status="ENDED";duty.EndedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync(Ct);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>service.CreateReplenishment(input,Ct))).Status);
        Assert.False(await f.Db.DocumentEvents.AnyAsync(e=>e.EventType=="BF04_CREATED",Ct));
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04PlanUpdatesStaleVersionsAndChangedReplayDoNotMoveStock()
    {
        await using var f=await Bf04Fixture();var service=PersonalRequests(f);var created=await service.CreateReplenishment(await Bf04Request(f),Ct);
        var plan=await Bf04Plan(f,created);var stock=await f.Db.StockMovements.CountAsync(Ct);
        var update=new ReplenishmentPlanRequest(plan.Request.RowVersion,Guid.NewGuid(),"Changed supplier",DateOnly.FromDateTime(DateTime.UtcNow).AddDays(3),[new(plan.Items[0].ItemId,7)],"Changed delivery schedule");
        var changed=await service.PlanReplenishment(plan.Request.WorkId,update,Ct);
        Assert.Equal("Changed supplier",changed.Replenishment!.SupplierName);Assert.Equal(7,changed.Replenishment.Plan!.Items[0].Quantity);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync(Ct));Assert.Equal(10,changed.Items[0].RequestedQuantity);
        Assert.Equal("STALE_ROW_VERSION",(await Assert.ThrowsAsync<ApiException>(()=>service.PlanReplenishment(plan.Request.WorkId,update with{OperationKey=Guid.NewGuid()},Ct))).Code);
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>service.PlanReplenishment(plan.Request.WorkId,update with{SupplierName="Altered retry"},Ct))).Code);
        Assert.Equal(2,await f.Db.DocumentEvents.CountAsync(e=>e.DocumentId==plan.DocumentId&&e.EventType=="BF04_PLAN",Ct));
        Assert.True(await f.Db.Notifications.AnyAsync(n=>n.WorkId==plan.Request.WorkId,Ct));
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04ReceiptRequiresBothKeeperPermissionsAndActiveAccount()
    {
        await using var f=await Bf04Fixture();var service=PersonalRequests(f);
        var plan=await Bf04Plan(f,await service.CreateReplenishment(await Bf04Request(f),Ct));
        var before=await f.Db.StockMovements.CountAsync(Ct);
        foreach(var code in new[]{"REPLENISHMENT_RECEIVE","STOCK_RECEIPT_POST"}){
            var grant=await (from rp in f.Db.RolePermissions join r in f.Db.Roles on rp.RoleId equals r.RoleId
                join p in f.Db.Permissions on rp.PermissionId equals p.PermissionId where r.Code=="STOREKEEPER"&&p.Code==code select rp).SingleAsync(Ct);
            f.Db.RolePermissions.Remove(grant);await f.Db.SaveChangesAsync(Ct);
            Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>service.Receive(plan.Request.WorkId,Bf04Delivery(plan,3,3),Ct))).Status);
            f.Db.RolePermissions.Add(new RolePermission{RoleId=grant.RoleId,PermissionId=grant.PermissionId,DataScope=grant.DataScope});await f.Db.SaveChangesAsync(Ct);
        }
        var user=await f.Db.Users.SingleAsync(u=>u.UserId==f.Actor.Id,Ct);user.AccountStatus="LOCKED";await f.Db.SaveChangesAsync(Ct);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>service.Receive(plan.Request.WorkId,Bf04Delivery(plan,3,3),Ct))).Status);
        Assert.Equal(before,await f.Db.StockMovements.CountAsync(Ct));
        Assert.False(await f.Db.DocumentEvents.AnyAsync(e=>e.DocumentId==plan.DocumentId&&e.EventType=="BF04_DELIVERY",Ct));
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04HistoricalRefillPendingOmKeepsAuthorityAndNewRefillUsesKeeper()
    {
        await using var f=await OpenNorm("HOTELOPS_TASK_SUPPLY_TEST");var balance=await NormPersonalIssue(f,"DEMO-ITEM-5",2);
        var created=await PersonalRequests(f).CreateRefill(new(balance.AllocationId,[new(balance.ItemId,1)],"Current direct keeper refill",Guid.NewGuid()),Ct);
        Assert.Equal("PENDING_STOREKEEPER",created.Request.Status);Assert.Null(created.Replenishment);
        // Historical fixture state only: no new approval permission is granted.
        var flow=await f.Db.RequestWorkflows.SingleAsync(r=>r.WorkId==created.Request.WorkId,Ct);
        flow.Status="PENDING_OPERATIONS_MANAGER";flow.QueueRoleId=await f.Db.Roles.Where(r=>r.Code=="OPERATION_MANAGER").Select(r=>r.RoleId).SingleAsync(Ct);flow.HandlerUserId=null;
        await f.Db.SaveChangesAsync(Ct);var before=await f.Db.StockMovements.CountAsync(Ct);
        await f.Login("OPERATION_MANAGER");var manager=PersonalRequests(f);var legacy=await manager.Detail(flow.WorkId,Ct);
        Assert.Equal("PENDING_OPERATIONS_MANAGER",legacy.Request.Status);Assert.Null(legacy.Replenishment);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>manager.Act(flow.WorkId,"approve",new(legacy.Request.RowVersion,Guid.NewGuid()),Ct))).Status);
        Assert.Equal(before,await f.Db.StockMovements.CountAsync(Ct));Assert.Equal("PENDING_OPERATIONS_MANAGER",flow.Status);
        Assert.Equal(1,(await f.Db.RequestWorkflowLines.SingleAsync(l=>l.WorkId==flow.WorkId,Ct)).RequestedQuantity);
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04GenericLegacyReplenishmentKeepsReceiptAndReadCompatibility()
    {
        await using var f=await Bf04Fixture();var item=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="DEMO-ITEM-5",Ct);
        // An existing non-workflow document remains on the legacy generic path.
        // Seed only the isolated rollback fixture; do not recreate it through the new endpoint.
        var source=new InventoryDocument{BranchId=f.Branch,DocumentNo=Guid.NewGuid().ToString("N"),Kind="REPLENISHMENT",Status="REQUESTED",
            DestinationWarehouseId=f.Warehouse,DestinationBranchId=f.Branch,CreatedBy=f.Actor.Id,CreatedAt=f.Clock.GetUtcNow().UtcDateTime,
            SupplierName="Historical generic supplier",Reason="Existing legacy replenishment"};
        f.Db.InventoryDocuments.Add(source);await f.Db.SaveChangesAsync(Ct);
        var line=new InventoryDocumentLine{BranchId=f.Branch,DocumentId=source.DocumentId,LineNo=1,ItemId=item.ItemId,UnitId=item.BaseUnitId,
            UnitKind="UOM",ConversionFactor=1,RequestedQty=2,ActualQty=2};
        f.Db.InventoryDocumentLines.Add(line);await f.Db.SaveChangesAsync(Ct);
        Assert.Equal(source.DocumentId,(await f.Documents.Load(source.DocumentId,"read",Ct)).DocumentId);
        var count=await f.Db.StockMovements.CountAsync(Ct);
        var receipt=(ResourceDto)await f.Documents.Derive(source.DocumentId,new(Convert.ToBase64String(source.RowVersion),Guid.NewGuid(),"RECEIPT",
            null,"Historical physical delivery",[new(line.LineId,2)]),Ct);
        var receiptId=Convert.ToInt64(receipt.Fields["documentId"]);
        var draft=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==receiptId,Ct);
        // Generic headers use SQL's clock; align this synthetic header with the fixture's fixed clock.
        draft.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync(Ct);
        await f.Documents.Act(receiptId,"post",new(Convert.ToBase64String(draft.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal(count+1,await f.Db.StockMovements.CountAsync(Ct));
        Assert.Equal("FULLY_RECEIVED",source.Status);Assert.Equal("POSTED",draft.Status);
        Assert.False(await f.Db.RequestWorkflows.AnyAsync(r=>r.DocumentId==source.DocumentId,Ct));
        Assert.False(await f.Db.DocumentEvents.AnyAsync(e=>e.DocumentId==source.DocumentId&&e.EventType=="BF04_CREATED",Ct));
        await f.Login("OPERATION_MANAGER");
        Assert.Equal(source.DocumentId,(await f.Documents.Load(source.DocumentId,"read",Ct)).DocumentId);
    }

    [TaskSupplyDatabaseFact]
    public async Task Bf04ApprovedDemandUsesRealSourceAndCannotRelinkWithNewManualKey()
    {
        await using var f=await Bf04Fixture();var request=await Bf04Request(f,quantity:4);
        await f.Login("HK_STAFF");
        var created=JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(new(f.Branch,f.Warehouse,request.Items,"Real approved fixture demand",Guid.NewGuid(),false),Ct,f.Work));
        var document=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==created.GetProperty("documentId").GetInt64(),Ct);
        await f.Login("STOREKEEPER");var service=PersonalRequests(f);
        var input=request with{SourceDemandDocumentId=document.DocumentId};
        Assert.Equal("BF04_APPROVED_DEMAND_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>service.CreateReplenishment(input,Ct))).Code);
        await f.Documents.Act(document.DocumentId,"approve",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct);
        var result=await service.CreateReplenishment(input,Ct);
        Assert.Equal(4,result.Items.Single().RequestedQuantity);
        Assert.Equal("BF04_REQUIREMENT_ALREADY_LINKED",(await Assert.ThrowsAsync<ApiException>(()=>service.CreateReplenishment(input with{OperationKey=Guid.NewGuid(),RequirementKey=Guid.NewGuid()},Ct))).Code);
        var evidence=await f.Db.DocumentEvents.SingleAsync(e=>e.DocumentId==result.DocumentId&&e.EventType=="BF04_REQUIREMENT",Ct);
        Assert.Equal(document.DocumentId,JsonDocument.Parse(evidence.SnapshotJson!).RootElement.GetProperty("SourceDemandDocumentId").GetInt64());
        Assert.False(await f.Db.InventoryDocuments.AnyAsync(d=>d.SourceDocumentId==result.DocumentId&&d.Kind=="RECEIPT",Ct));
    }
}
