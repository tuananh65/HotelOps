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
        Assert.Empty(detail.GetProperty("events").EnumerateArray());
        Assert.Empty(detail.GetProperty("history").GetProperty("events").EnumerateArray());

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
        Assert.False(await f.Db.StaffSupplyLedgers.AnyAsync(l=>l.DocumentLineId==issuedLine.LineId,Ct));
        Assert.Equal(1,await f.Db.Notifications.CountAsync(n=>n.DocumentId==id&&n.RecipientUserId==request.CreatedBy&&n.EventKey==input.OperationKey));
        Assert.False(JsonSerializer.SerializeToElement(await f.Documents.Detail(id,Ct)).GetProperty("canApproveAndIssue").GetBoolean());
        var repeated=new ActionRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid());
        Assert.Equal("INVALID_DOCUMENT_TRANSITION",(await Assert.ThrowsAsync<ApiException>(()=>f.Work.ActDocument(id,"approve-and-issue",repeated,Ct))).Code);

        await f.Login("HK_STAFF");
        await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(issuedLine.LineId,3)]),Ct);
        Assert.Equal(3,(await f.Db.StaffSupplyLedgers.SingleAsync(l=>l.DocumentLineId==issuedLine.LineId,Ct)).Quantity);
        var received=ABJson(await f.Documents.Detail(id,Ct));
        Assert.Empty(received.GetProperty("events").EnumerateArray());
        Assert.Empty(received.GetProperty("history").GetProperty("events").EnumerateArray());
        Assert.Equal(3,received.GetProperty("history").GetProperty("lines")[0].GetProperty("received").GetDecimal());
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

    private static async Task<(InventoryDocumentLine Line, StaffSupplyLedger Entry)> ReceivePersonalConsumable(
        Fixture f, InventoryDocument request, decimal quantity)
    {
        var issue = await f.Db.InventoryDocuments.SingleAsync(d => d.SourceDocumentId == request.DocumentId && d.Kind == "ISSUE", Ct);
        Assert.Equal(f.Actor.Id, issue.PostedBy);
        var line = await f.Db.InventoryDocumentLines.SingleAsync(l => l.DocumentId == issue.DocumentId, Ct);
        Assert.Equal(quantity, line.BaseQty);
        Assert.False(await f.Db.StaffSupplyLedgers.AnyAsync(l => l.DocumentLineId == line.LineId, Ct));

        await f.Login("HK_STAFF");
        await f.Supplies.Receive(issue.DocumentId, new(Guid.NewGuid(), [new(line.LineId, quantity)]), Ct);
        var entry = await f.Db.StaffSupplyLedgers.SingleAsync(l => l.DocumentLineId == line.LineId && l.Kind == "ADDITIONAL", Ct);
        Assert.Equal(request.CreatedBy, entry.ActorUserId);
        Assert.Equal(quantity, entry.Quantity);
        return (line, entry);
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueConfirmationReplaysOnceAndCreditsBatchesOnlyOnEmployeeReceipt()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,3);
        var before=await f.Db.StockMovements.CountAsync();
        Assert.True(JsonSerializer.SerializeToElement(await f.Documents.Detail(request.DocumentId,Ct)).GetProperty("inventory").GetProperty("canConfirmIssue").GetBoolean());
        var input=new ActionRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid());
        await f.Documents.Act(request.DocumentId,"confirm-issue",input,Ct);
        await f.Documents.Act(request.DocumentId,"confirm-issue",input,Ct);
        Assert.Equal("FULLY_ISSUED",request.Status);Assert.Equal(before+1,await f.Db.StockMovements.CountAsync());
        Assert.True(await f.Db.Notifications.AnyAsync(n=>n.RecipientUserId==request.CreatedBy&&n.DocumentId==request.DocumentId&&n.EventKey==input.OperationKey));
        Assert.False(JsonSerializer.SerializeToElement(await f.Documents.Detail(request.DocumentId,Ct)).GetProperty("inventory").GetProperty("canConfirmIssue").GetBoolean());
        var (line, entry) = await ReceivePersonalConsumable(f, request, 3);
        Assert.Equal(3,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==entry.BalanceId).SumAsync(h=>h.Quantity));
        Assert.Equal(before + 1, await f.Db.StockMovements.CountAsync(Ct));
        Assert.Equal("RECEIPT_EXCEEDS_OUTSTANDING",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.Receive(line.DocumentId,
            new(Guid.NewGuid(),[new(line.LineId,3)]),Ct))).Code);
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueAdditionalConfirmationAddsToSameShiftHolding()
    {
        await using var f=await Open();var first=await ApprovedPersonalRequest(f,2);
        await f.Documents.Act(first.DocumentId,"confirm-issue",new(Convert.ToBase64String(first.RowVersion),Guid.NewGuid()),Ct);
        var firstReceipt = await ReceivePersonalConsumable(f, first, 2);
        var second=await ApprovedPersonalRequest(f,3);
        await f.Documents.Act(second.DocumentId,"confirm-issue",new(Convert.ToBase64String(second.RowVersion),Guid.NewGuid()),Ct);
        var secondReceipt = await ReceivePersonalConsumable(f, second, 3);
        Assert.Equal(firstReceipt.Entry.BalanceId, secondReceipt.Entry.BalanceId);
        var allocation=await f.Db.StaffSupplyAllocations.SingleAsync(a=>a.UserId==first.CreatedBy&&a.Status!="CLOSED");
        var balance=await f.Db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==allocation.AllocationId);
        Assert.Equal(firstReceipt.Entry.BalanceId, balance.BalanceId);
        Assert.Equal(5,balance.AdditionalIssued);
        Assert.Equal(5,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueReusableTracksKeeperHandoverAndEmployeeReceipt()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,1,true);var keeper=f.Actor.Id;
        var item=await f.Db.InventoryDocumentLines.Where(l=>l.DocumentId==request.DocumentId).Select(l=>l.ItemId).SingleAsync();
        var holdings = f.Db.ReusablePositions.Where(p => p.BranchId == f.Branch && p.UserId == request.CreatedBy
            && p.ItemId == item && p.Status == "STAFF_HOLDING");
        var before = await holdings.SumAsync(p => p.Quantity, Ct);
        await f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal(before, await holdings.SumAsync(p => p.Quantity, Ct));
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.SourceDocumentId==request.DocumentId&&d.Kind=="ISSUE");
        var line = await f.Db.InventoryDocumentLines.SingleAsync(l => l.DocumentId == issue.DocumentId, Ct);
        var movements = f.Db.ReusableMovements.Where(m => m.DocumentLineId == line.LineId);
        var handover = await movements.SingleAsync(m => m.Kind == "HANDOVER", Ct);
        Assert.Equal(keeper, handover.ActorUserId);
        Assert.Equal(1, handover.Quantity);
        Assert.False(await movements.AnyAsync(m => m.Kind == "RECEIPT", Ct));

        await f.Login("HK_STAFF");
        await f.Supplies.Receive(issue.DocumentId, new(Guid.NewGuid(), [new(line.LineId, 1)]), Ct);
        Assert.Equal(before + 1, await holdings.SumAsync(p => p.Quantity, Ct));
        var receipt = await movements.SingleAsync(m => m.Kind == "RECEIPT", Ct);
        Assert.Equal(request.CreatedBy, receipt.ActorUserId);
        Assert.Equal(handover.DestinationPositionId, receipt.SourcePositionId);
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalIssueGenericPostCreditsOnEmployeeReceiptAndRejectsOverIssue()
    {
        await using var f=await Open();var request=await ApprovedPersonalRequest(f,4);
        var sourceLine=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        var derived=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Partial issue",[new(sourceLine.LineId,2)]),Ct);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(derived.Fields["documentId"]));
        issue.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync();
        var input=new ActionRequest(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid());
        await f.Documents.Act(issue.DocumentId,"post",input,Ct);await f.Documents.Act(issue.DocumentId,"post",input,Ct);
        Assert.Equal("PARTIALLY_ISSUED",request.Status);
        var receipt = await ReceivePersonalConsumable(f, request, 2);
        Assert.Equal(issue.DocumentId, receipt.Line.DocumentId);
        await f.Login("STOREKEEPER");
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

    private static async Task<(InventoryDocument Request, SupplyIssueQuantity[] Items)> InitialApprovalFixture(Fixture f)
    {
        await PersonalDuty(f);var service=PersonalRequests(f);
        var preview=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct,true,f.Work));
        var kit=preview.GetProperty("kit");
        var requested=kit.GetProperty("Lines").EnumerateArray().Where(l=>l.GetProperty("Quantity").GetDecimal()>0)
            .Select(l=>new SupplyIssueQuantity(l.GetProperty("ItemId").GetInt64(),l.GetProperty("Quantity").GetDecimal())).ToArray();
        Assert.Equal(12,requested.Length);
        var created=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(new(f.Branch,f.Warehouse,requested,
            "Initial kit verification",Guid.NewGuid(),true,kit.GetProperty("Version").GetString()),Ct));
        var id=await AssertSingleKit(f,created,requested);
        await f.Login("STOREKEEPER");
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        return (request,requested);
    }

    [PersonalKitDatabaseFact]
    public async Task InitialIssueWaitAddsOneItemAndKeepsRemainingAvailableForLater()
    {
        await using var f = await Open();
        var (request, items) = await InitialApprovalFixture(f);
        var id = request.DocumentId;
        var detail = JsonSerializer.SerializeToElement(await f.Documents.Detail(id,Ct),JsonSerializerOptions.Web);
        var inventory = detail.GetProperty("inventory");
        Assert.True(inventory.GetProperty("isInitial").GetBoolean());
        var option = inventory.GetProperty("extraItems").EnumerateArray().First(x => x.GetProperty("availableQty").GetDecimal() >= 1);
        var extra = new SupplyIssueQuantity(option.GetProperty("itemId").GetInt64(),1);
        var wait = new InitialIssueRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),true,[],[extra]);
        await f.Documents.DecideInitialIssue(id,wait,Ct);
        await f.Documents.DecideInitialIssue(id,wait,Ct);
        Assert.Equal("APPROVED",request.Status);
        Assert.False(await f.Db.InventoryDocuments.AnyAsync(d => d.SourceDocumentId == id,Ct));
        Assert.Equal(items.Length+1,await f.Db.InventoryDocumentLines.CountAsync(l=>l.DocumentId==id,Ct));
        var mismatch = await Assert.ThrowsAsync<ApiException>(() => f.Documents.DecideInitialIssue(id,wait with {ExtraItems = []},Ct));
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",mismatch.Code);

        var first = items.First(l=>l.Quantity>1);
        var partial = new InitialIssueRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),false,
            items.Select(l=>l with {Quantity=l==first?1:0}).Append(extra).ToArray(),[]);
        await f.Documents.DecideInitialIssue(id,partial,Ct);
        await f.Documents.DecideInitialIssue(id,partial,Ct);
        Assert.Equal("PARTIALLY_ISSUED",request.Status);
        Assert.Equal(1,await f.Db.InventoryDocuments.CountAsync(d=>d.SourceDocumentId==id&&d.PostedAt!=null,Ct));
        var finish = new InitialIssueRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),false,
            items.Select(l=>l==first?l with {Quantity=l.Quantity-1}:l).Append(extra with {Quantity=0}).ToArray(),[]);
        await f.Documents.DecideInitialIssue(id,finish,Ct);
        Assert.Equal("FULLY_ISSUED",request.Status);
        Assert.Equal(2,await f.Db.InventoryDocuments.CountAsync(d=>d.SourceDocumentId==id&&d.PostedAt!=null,Ct));
        Assert.False(await f.Db.VMaterialFulfillments.AnyAsync(m=>m.DocumentId==id&&m.MissingBaseQty>0,Ct));
    }

    [PersonalKitDatabaseFact]
    public async Task InitialIssueChecksItemEligibilityAndApprovesSelectedQuantitiesOnlyOnce()
    {
        await using var f=await Open();
        var (request, items) = await InitialApprovalFixture(f);
        var id = request.DocumentId;
        var input = new InitialIssueRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),false,items,[]);
        var invalid = new SupplyIssueQuantity(long.MaxValue,1);
        var error = await Assert.ThrowsAsync<ApiException>(() => f.Documents.DecideInitialIssue(id,
            input with {Lines=[..items,invalid],ExtraItems=[invalid]},Ct));
        Assert.Equal("MATERIAL_ITEM_NOT_ELIGIBLE",error.Code);
        Assert.Equal("PENDING_APPROVAL",request.Status);
        await f.Documents.DecideInitialIssue(id,input,Ct);
        await f.Documents.DecideInitialIssue(id,input,Ct);
        Assert.Equal("FULLY_ISSUED",request.Status);
        Assert.Equal(1,await f.Db.InventoryDocuments.CountAsync(d=>d.SourceDocumentId==id&&d.PostedAt!=null,Ct));
    }

    private static async Task VerifyInitialKitIssue(bool issueOnApproval)
    {
        await using var f=await Open();
        var (request,requested)=await InitialApprovalFixture(f);
        var id=request.DocumentId;
        if(issueOnApproval){
            await f.Work.ActDocument(id,"approve-and-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        }else{
            await f.Documents.Act(id,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
            await f.Documents.Act(id,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        }
        Assert.Equal("FULLY_ISSUED",request.Status);
        await f.Login("HK_STAFF");
        await ReceiveSingleKit(f,id);
        Assert.Equal("COMPLETED",request.Status);
        Assert.Equal(1,await f.Db.DocumentEvents.CountAsync(e=>e.DocumentId==id&&e.EventType=="RECEIVED",Ct));
        var covered=JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch,Ct,true)).GetProperty("kit");
        Assert.Empty(covered.GetProperty("Warnings").EnumerateArray());
        Assert.Equal(requested.Length,covered.GetProperty("Lines").GetArrayLength());
        Assert.All(covered.GetProperty("Lines").EnumerateArray(),line=>{
            Assert.Equal(line.GetProperty("Target").GetDecimal(),line.GetProperty("Held").GetDecimal());
            Assert.Equal(0,line.GetProperty("Outstanding").GetDecimal());
            Assert.Equal(0,line.GetProperty("Quantity").GetDecimal());
        });
        var holdings=await f.Supplies.List(f.Branch,f.Actor.Id,Ct);
        var current=holdings.Single(a=>a.Status!="CLOSED");
        Assert.NotEmpty(current.Items);
        Assert.All(current.Items,b=>{Assert.True(b.InitialIssued>0);Assert.Equal(0,b.AdditionalIssued);});
        var gloves=Assert.Single(current.Items,b=>b.Code=="DEMO-ITEM-5");
        Assert.Equal(4,gloves.InitialIssued);
        Assert.Equal(4,gloves.Remaining);
        foreach(var (code,quantity) in new[]{("CL-MOP",1),("CL-CLOTH",3)}){
            var tool=Assert.Single(current.ReusableItems!,b=>b.Code==code&&b.Status=="STAFF_HOLDING");
            Assert.Equal(quantity,tool.InitialIssued);
            Assert.Equal(0,tool.AdditionalIssued);
            Assert.Equal(0,tool.Used);
            Assert.Equal(0,tool.Returned);
            Assert.Equal(quantity,tool.Quantity);
        }
        await f.Supplies.RecordPersonalUse(gloves.BalanceId,new(gloves.RowVersion,Guid.NewGuid(),4),Ct);
        var refreshed=Assert.Single(await f.Supplies.List(f.Branch,f.Actor.Id,Ct,current.AssignmentId));
        var usedGloves=Assert.Single(refreshed.Items,b=>b.BalanceId==gloves.BalanceId);
        Assert.Equal(4,usedGloves.InitialIssued);
        Assert.Equal(4,usedGloves.Used);
        Assert.Equal(0,usedGloves.Remaining);
    }

    private static async Task ReceiveSingleKit(Fixture f,long id)
    {
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.SourceDocumentId==id&&d.Kind=="ISSUE",Ct);
        var lines=await f.Db.InventoryDocumentLines.Where(l=>l.DocumentId==issue.DocumentId).ToArrayAsync(Ct);
        Assert.Equal(12,lines.Length);
        var handovers=JsonSerializer.SerializeToElement(await f.Supplies.Handovers(f.Branch,Ct));
        var handover=Assert.Single(handovers.EnumerateArray(),h=>h.GetProperty("SourceDocumentId").GetInt64()==id);
        Assert.All(handover.GetProperty("lines").EnumerateArray(),l=>Assert.Equal(0,l.GetProperty("received").GetDecimal()));
        var receipt=new ConfirmMaterialReceiptRequest(Guid.NewGuid(),lines.Select(l=>new MaterialReceiptLine(l.LineId,l.BaseQty!.Value)).ToArray());
        await f.Supplies.Receive(issue.DocumentId,receipt,Ct);
        Assert.True(JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,receipt,Ct)).GetProperty("alreadyApplied").GetBoolean());
        foreach(var line in lines){
            var consumable=await f.Db.StaffSupplyLedgers.Where(l=>l.DocumentLineId==line.LineId&&l.Kind=="ADDITIONAL").SumAsync(l=>(decimal?)l.Quantity)??0;
            var reusable=await f.Db.ReusableMovements.Where(m=>m.DocumentLineId==line.LineId&&m.Kind=="RECEIPT").SumAsync(m=>(decimal?)m.Quantity)??0;
            Assert.Equal(line.BaseQty,consumable+reusable);
        }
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
