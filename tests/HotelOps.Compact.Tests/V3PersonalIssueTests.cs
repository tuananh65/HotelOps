using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private static async Task<InventoryDocument> PendingPersonalRequest(Fixture f,decimal quantity,bool reusable=false)
    {
        await PersonalDuty(f);
        var item=await f.Db.InventoryItems.SingleAsync(i=>i.Code==(reusable?"CL-MOP":"DEMO-ITEM-5"));
        var result=JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(
            new(f.Branch,f.Warehouse,[new(item.ItemId,quantity)],"Vật tư bổ sung kiểm thử",Guid.NewGuid(),false),Ct));
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==result.GetProperty("documentId").GetInt64());
        var receipt = Assert.Single(result.GetProperty("receipts").EnumerateArray());
        Assert.Equal(request.DocumentNo, receipt.GetProperty("DocumentNo").GetString());
        Assert.Equal("PENDING_APPROVAL", receipt.GetProperty("Status").GetString());
        await f.Login("STOREKEEPER");
        var inbox = Assert.IsType<PageDto<ResourceDto>>(await f.Documents.List(f.Branch, "MATERIAL_REQUEST", 1, 25, Ct,
            status: "PENDING_APPROVAL", search: request.DocumentNo, sort: "waiting"));
        var row = Assert.Single(inbox.Items);
        Assert.NotNull(row.Fields["requester"]);
        Assert.NotNull(row.Fields["shiftName"]);
        Assert.NotNull(row.Fields["submittedAt"]);
        var metrics = JsonSerializer.SerializeToElement(await f.Documents.MaterialCounts(f.Branch, Ct)).GetProperty("counts");
        foreach (var status in new[] { "PENDING_APPROVAL", "APPROVED", "PARTIALLY_ISSUED" })
        {
            var page = Assert.IsType<PageDto<ResourceDto>>(await f.Documents.List(f.Branch, "MATERIAL_REQUEST", 1, 1, Ct, status: status));
            Assert.Equal(page.Total, metrics.TryGetProperty(status, out var value) ? value.GetInt32() : 0);
        }
        return request;
    }

    private static async Task<InventoryDocument> ApprovedPersonalRequest(Fixture f,decimal quantity,bool reusable=false)
    {
        var request=await PendingPersonalRequest(f,quantity,reusable);
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        return request;
    }

    [PersonalKitDatabaseFact]
    public async Task KeeperApprovalIssuesOnceAndUpdatesRequestAndEmployeeBalance()
    {
        await using var f=await Open();
        var request=await PendingPersonalRequest(f,3);
        var id=request.DocumentId;
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==id);
        var stock=f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==line.ItemId);
        var before=await stock.SumAsync(m=>m.SignedBaseQty);
        var input=new ActionRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"Cấp đủ");
        var detail=JsonSerializer.SerializeToElement(await f.Documents.Detail(id,Ct));
        Assert.True(detail.GetProperty("canApproveAndIssue").GetBoolean());
        Assert.True(detail.GetProperty("canApprove").GetBoolean());

        await f.Work.ActDocument(id,"approve-and-issue",input,Ct);
        await f.Work.ActDocument(id,"approve-and-issue",input,Ct);
        Assert.Equal("FULLY_ISSUED",request.Status);
        Assert.Equal(f.Actor.Id,request.ApprovedBy);
        Assert.Equal(before-3*line.ConversionFactor,await stock.SumAsync(m=>m.SignedBaseQty));
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.SourceDocumentId==id&&d.Kind=="ISSUE");
        Assert.Equal("POSTED",issue.Status);
        Assert.Equal(f.Actor.Id,issue.PostedBy);
        var issuedLine=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==issue.DocumentId);
        Assert.Equal(line.LineId,issuedLine.SourceLineId);
        Assert.Equal(3,(await f.Db.StaffSupplyLedgers.SingleAsync(l=>l.DocumentLineId==issuedLine.LineId)).Quantity);
        Assert.Equal(1,await f.Db.Notifications.CountAsync(n=>n.DocumentId==id&&n.RecipientUserId==request.CreatedBy&&n.EventKey==input.OperationKey));
        Assert.False(JsonSerializer.SerializeToElement(await f.Documents.Detail(id,Ct)).GetProperty("canApproveAndIssue").GetBoolean());
        var repeated=new ActionRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid());
        Assert.Equal("INVALID_DOCUMENT_TRANSITION",(await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActDocument(id,"approve-and-issue",repeated,Ct))).Code);
    }

    [PersonalKitDatabaseFact]
    public async Task KeeperShortageLeavesPendingRequestRejectableWithoutPosting()
    {
        await using var f=await Open();
        var request=await PendingPersonalRequest(f,999999);
        var id=request.DocumentId;
        var input=new ActionRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid());
        var movements=await f.Db.StockMovements.CountAsync();
        await f.Login("HK_STAFF");
        Assert.False(JsonSerializer.SerializeToElement(await f.Documents.Detail(id,Ct)).GetProperty("canApproveAndIssue").GetBoolean());
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActDocument(id,"approve-and-issue",input,Ct))).Status);
        await f.Login("STOREKEEPER");
        var stale=input with { RowVersion=Convert.ToBase64String(new byte[8]) };
        Assert.Equal("STALE_ROW_VERSION",(await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActDocument(id,"approve-and-issue",stale,Ct))).Code);
        // The fixture owns the enclosing transaction, so use its savepoint as the HTTP rollback boundary.
        var transaction=f.Db.Database.CurrentTransaction!;
        await transaction.CreateSavepointAsync("before_approval",Ct);
        var shortage=await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActDocument(id,"approve-and-issue",input,Ct));
        Assert.Equal("STOCK_INSUFFICIENT",shortage.Code);
        await transaction.RollbackToSavepointAsync("before_approval",Ct);
        f.Db.ChangeTracker.Clear();
        var pending=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        Assert.Equal("PENDING_APPROVAL",pending.Status);
        Assert.Null(pending.ApprovedBy);
        Assert.False(await f.Db.InventoryDocuments.AnyAsync(d=>d.SourceDocumentId==id));
        Assert.False(await f.Db.DocumentEvents.AnyAsync(e=>e.DocumentId==id&&e.OperationKey==input.OperationKey));
        Assert.Equal(400,(await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActDocument(id,"reject",input,Ct))).Status);
        var rejection=input with { Reason="Không đủ vật tư" };
        await f.Work.ActDocument(id,"reject",rejection,Ct);
        await f.Work.ActDocument(id,"reject",rejection,Ct);
        Assert.Single(await f.Db.DocumentEvents.Where(e=>e.DocumentId==id&&e.EventType=="REJECT").ToListAsync());
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>
            f.Work.ActDocument(id,"reject",rejection with { Reason="Lý do khác" },Ct))).Code);
        Assert.Equal("REJECTED",pending.Status);
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueConfirmationCreditsBatchesImmediatelyAndReplaysWithoutAnotherMovement()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,3);var keeper=f.Actor.Id;
        var before=await f.Db.StockMovements.CountAsync();
        Assert.True(JsonSerializer.SerializeToElement(await f.Documents.Detail(request.DocumentId,Ct)).GetProperty("inventory").GetProperty("canConfirmIssue").GetBoolean());
        var input=new ActionRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid());
        await f.Documents.Act(request.DocumentId,"confirm-issue",input,Ct);
        await f.Documents.Act(request.DocumentId,"confirm-issue",input,Ct);
        Assert.Equal("FULLY_ISSUED",request.Status);Assert.Equal(before+1,await f.Db.StockMovements.CountAsync());
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.SourceDocumentId==request.DocumentId&&d.Kind=="ISSUE");
        Assert.Equal(keeper,issue.PostedBy);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==issue.DocumentId);
        var entry=await f.Db.StaffSupplyLedgers.SingleAsync(l=>l.DocumentLineId==line.LineId&&l.Kind=="ADDITIONAL");
        Assert.Equal(3,entry.Quantity);Assert.Equal(keeper,entry.ActorUserId);
        Assert.Equal(3,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==entry.BalanceId).SumAsync(h=>h.Quantity));
        Assert.True(await f.Db.Notifications.AnyAsync(n=>n.RecipientUserId==request.CreatedBy&&n.DocumentId==request.DocumentId&&n.EventKey==input.OperationKey));
        Assert.False(JsonSerializer.SerializeToElement(await f.Documents.Detail(request.DocumentId,Ct)).GetProperty("inventory").GetProperty("canConfirmIssue").GetBoolean());
        await f.Login("HK_STAFF");
        Assert.Equal("RECEIPT_EXCEEDS_OUTSTANDING",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.Receive(issue.DocumentId,
            new(Guid.NewGuid(),[new(line.LineId,3)]),Ct))).Code);
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueAdditionalConfirmationAddsToSameShiftHolding()
    {
        await using var f=await Open();var first=await ApprovedPersonalRequest(f,2);
        await f.Documents.Act(first.DocumentId,"confirm-issue",new(Convert.ToBase64String(first.RowVersion),Guid.NewGuid()),Ct);
        var second=await ApprovedPersonalRequest(f,3);
        await f.Documents.Act(second.DocumentId,"confirm-issue",new(Convert.ToBase64String(second.RowVersion),Guid.NewGuid()),Ct);
        var allocation=await f.Db.StaffSupplyAllocations.SingleAsync(a=>a.UserId==first.CreatedBy&&a.Status!="CLOSED");
        var balance=await f.Db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==allocation.AllocationId);
        Assert.Equal(5,balance.AdditionalIssued);
        Assert.Equal(5,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueReusableMovesDirectlyIntoEmployeeHoldingWithKeeperAudit()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,1,true);var keeper=f.Actor.Id;
        var item=await f.Db.InventoryDocumentLines.Where(l=>l.DocumentId==request.DocumentId).Select(l=>l.ItemId).SingleAsync();
        var before=await f.Db.ReusablePositions.Where(p=>p.BranchId==f.Branch&&p.UserId==request.CreatedBy&&p.ItemId==item&&p.Status=="STAFF_HOLDING").SumAsync(p=>(decimal?)p.Quantity)??0;
        await f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal(before+1,await f.Db.ReusablePositions.Where(p=>p.BranchId==f.Branch&&p.UserId==request.CreatedBy&&p.ItemId==item&&p.Status=="STAFF_HOLDING").SumAsync(p=>p.Quantity));
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.SourceDocumentId==request.DocumentId&&d.Kind=="ISSUE");
        var movement=await f.Db.ReusableMovements.SingleAsync(m=>m.Kind=="RECEIPT"&&f.Db.InventoryDocumentLines.Any(l=>l.LineId==m.DocumentLineId&&l.DocumentId==issue.DocumentId));
        Assert.Equal(keeper,movement.ActorUserId);
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueGenericPostCreditsImmediatelyAndRejectsOverIssue()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,4);
        var sourceLine=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        var derived=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Partial issue",[new(sourceLine.LineId,2)]),Ct);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(derived.Fields["documentId"]));
        issue.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync();
        var input=new ActionRequest(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid());
        await f.Documents.Act(issue.DocumentId,"post",input,Ct);await f.Documents.Act(issue.DocumentId,"post",input,Ct);
        Assert.Equal("PARTIALLY_ISSUED",request.Status);
        Assert.Equal(2,await f.Db.StaffSupplyLedgers.Where(l=>l.Kind=="ADDITIONAL"&&f.Db.InventoryDocumentLines.Any(s=>s.LineId==l.DocumentLineId&&s.DocumentId==issue.DocumentId)).SumAsync(l=>l.Quantity));
        await f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal("FULLY_ISSUED",request.Status);
        Assert.Equal(4,await f.Db.VMaterialFulfillments.Where(v=>v.DocumentId==request.DocumentId).Select(v=>v.IssuedBaseQty).SingleAsync());
        Assert.Equal("APPROVED_REQUEST_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct))).Code);
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueInsufficientStockRollsBackChildDocumentAndHolding()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,999999);
        var documents=await f.Db.InventoryDocuments.CountAsync();var movements=await f.Db.StockMovements.CountAsync();var allocations=await f.Db.StaffSupplyAllocations.CountAsync();
        // Fixture owns an outer transaction; emulate the HTTP command transaction rollback with a savepoint.
        await f.Db.Database.CurrentTransaction!.CreateSavepointAsync("issue_shortage",Ct);
        var error=await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct));
        Assert.Equal("STOCK_INSUFFICIENT",error.Code);
        await f.Db.Database.CurrentTransaction.RollbackToSavepointAsync("issue_shortage",Ct);f.Db.ChangeTracker.Clear();
        Assert.Equal(documents,await f.Db.InventoryDocuments.CountAsync());Assert.Equal(movements,await f.Db.StockMovements.CountAsync());Assert.Equal(allocations,await f.Db.StaffSupplyAllocations.CountAsync());
        Assert.Equal("APPROVED",(await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==request.DocumentId)).Status);
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueQuarantinedStockCannotCreditHoldingsAndRollsBackPosting()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,1);
        var item=await f.Db.InventoryDocumentLines.Where(l=>l.DocumentId==request.DocumentId).Select(l=>l.ItemId).SingleAsync();
        foreach(var batch in await f.Db.StockBatches.Where(b=>b.WarehouseId==f.Warehouse&&b.ItemId==item).ToArrayAsync())batch.Status="QUARANTINED";
        await f.Db.SaveChangesAsync();
        var documents=await f.Db.InventoryDocuments.CountAsync();var movements=await f.Db.StockMovements.CountAsync();var credits=await f.Db.StaffSupplyLedgers.CountAsync();
        await f.Db.Database.CurrentTransaction!.CreateSavepointAsync("issue_batch_shortage",Ct);
        Assert.Equal("BATCH_AVAILABLE_INSUFFICIENT",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct))).Code);
        await f.Db.Database.CurrentTransaction.RollbackToSavepointAsync("issue_batch_shortage",Ct);f.Db.ChangeTracker.Clear();
        Assert.Equal(documents,await f.Db.InventoryDocuments.CountAsync());Assert.Equal(movements,await f.Db.StockMovements.CountAsync());Assert.Equal(credits,await f.Db.StaffSupplyLedgers.CountAsync());
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueRequiresKeeperAndRejectsStaleRequestWithoutPosting()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,1);var movements=await f.Db.StockMovements.CountAsync();
        await f.Login("HK_STAFF");
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct))).Status);
        await f.Login("STOREKEEPER");
        Assert.Equal("STALE_ROW_VERSION",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(new byte[8]),Guid.NewGuid()),Ct))).Code);
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
    }

    [PersonalKitDatabaseFact]
    public Task PersonalInitialKitConfirmationCreditsEveryApprovedLineInOneIssue() => VerifyInitialKitIssue(false);

    [PersonalKitDatabaseFact]
    public Task KeeperApprovalCreditsEveryInitialKitLineInOneIssue() => VerifyInitialKitIssue(true);

    private static async Task VerifyInitialKitIssue(bool issueOnApproval)
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        var preview=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct,true,f.Work));
        var kit=preview.GetProperty("kit");
        var requested=kit.GetProperty("Lines").EnumerateArray().Where(l=>l.GetProperty("Quantity").GetDecimal()>0)
            .Select(l=>new SupplyIssueQuantity(l.GetProperty("ItemId").GetInt64(),l.GetProperty("Quantity").GetDecimal())).ToArray();
        Assert.Equal(12,requested.Length);
        var route=LinenFixtureRoute(preview);
        var created=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(new(f.Branch,f.Warehouse,requested,
            "Initial kit verification",Guid.NewGuid(),true,kit.GetProperty("Version").GetString(),
            LinenRecipientId:route.Recipient,LinenRequestTypeId:route.Type),Ct,f.Work));
        await AssertLinenSourceLink(f,created);
        var documents=created.GetProperty("groups").EnumerateArray().Select(g=>g.GetProperty("Resource").GetString()=="document"
            ?g.GetProperty("Id").GetInt64():g.GetProperty("DocumentId").GetInt64()).ToArray();
        Assert.Equal(2,documents.Length);
        var issuedLines=0;
        await f.Login("STOREKEEPER");
        foreach(var id in documents){
            var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
            if(issueOnApproval){
                await f.Work.ActDocument(id,"approve-and-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
            }else{
                await f.Documents.Act(id,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
                await f.Documents.Act(id,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
            }
            var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.SourceDocumentId==id&&d.Kind=="ISSUE");
            foreach(var line in await f.Db.InventoryDocumentLines.Where(l=>l.DocumentId==issue.DocumentId).ToArrayAsync()){
                var consumable=await f.Db.StaffSupplyLedgers.Where(l=>l.DocumentLineId==line.LineId&&l.Kind=="ADDITIONAL").SumAsync(l=>(decimal?)l.Quantity)??0;
                var reusable=await f.Db.ReusableMovements.Where(m=>m.DocumentLineId==line.LineId&&m.Kind=="RECEIPT").SumAsync(m=>(decimal?)m.Quantity)??0;
                Assert.Equal(line.BaseQty,consumable+reusable);issuedLines++;
            }
            Assert.Equal("FULLY_ISSUED",request.Status);
        }
        Assert.Equal(12,issuedLines);
        await f.Login("HK_STAFF");
        var holdings=await f.Supplies.List(f.Branch,f.Actor.Id,Ct);
        var current=holdings.Single(a=>a.Status!="CLOSED");
        Assert.All(current.Items,b=>{Assert.True(b.InitialIssued>0);Assert.Equal(0,b.AdditionalIssued);});
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueCannotCreditRequestWhoseOriginalDutyHasEnded()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,1);
        foreach(var duty in await f.Db.WorkdayAssignments.Where(a=>a.UserId==request.CreatedBy&&a.Status=="WORKING").ToArrayAsync()){
            duty.Status="ENDED";duty.EndedAt=f.Clock.GetUtcNow().UtcDateTime;
        }
        await f.Db.SaveChangesAsync();var movements=await f.Db.StockMovements.CountAsync();
        await f.Db.Database.CurrentTransaction!.CreateSavepointAsync("issue_ended_duty",Ct);
        Assert.Equal("ACTIVE_SHIFT_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct))).Code);
        await f.Db.Database.CurrentTransaction.RollbackToSavepointAsync("issue_ended_duty",Ct);f.Db.ChangeTracker.Clear();
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
    }
}
