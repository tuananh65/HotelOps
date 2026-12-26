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
    private static async Task<long> ManualShift(Fixture f)
    {
        var user=await f.Login("HK_STAFF");
        var shift=await (from s in f.Db.WorkdayShifts join r in f.Db.Roles on s.RoleId equals r.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&r.Code=="HK_STAFF" orderby s.StartMinute select s).FirstAsync();
        var date=new DateOnly(2026,12,8);var now=ShiftExpiryService.Boundary(date,shift.StartMinute,"Asia/Ho_Chi_Minh").AddMinutes(1);
        f.Clock=new Clock(now);
        foreach(var old in await f.Db.WorkdayAssignments.Where(a=>a.UserId==user&&a.Status=="WORKING").ToArrayAsync()){old.Status="ENDED";old.EndedAt=old.StartedAt;}
        await f.Db.SaveChangesAsync();
        f.Db.WorkdayAssignments.Add(await DispatchRegressionFixture.WithFloorDuty(f.Db,new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=user,WorkDate=date,Status="WORKING",StartedAt=now,CreatedBy=user,CreatedAt=now}));
        await f.Db.SaveChangesAsync();await f.Login("HK_STAFF");return user;
    }

    private static async Task<(InventoryDocument Issue,InventoryDocumentLine Line)> ManualIssue(Fixture f,decimal quantity,bool reusable=false)
    {
        // Personal reusable custody uses a cleaning tool, not the first warehouse
        // reusable (which can be room equipment or linen with another workflow).
        var item=reusable?await f.Db.InventoryItems.Where(i=>i.Code=="CL-MOP"&&i.IsActive).Select(i=>i.ItemId).SingleAsync(Ct):await (from b in f.Db.StockBatches join p in f.Db.ItemLifecycleProfiles on new{b.BranchId,b.ItemId} equals new{p.BranchId,p.ItemId}
            where b.WarehouseId==f.Warehouse&&b.Status=="READY"&&b.WarehouseQuantity>=quantity&&p.Classification=="CONSUMABLE"&&p.ExpiryPolicy=="NONE"
            orderby b.ItemId select b.ItemId).FirstAsync();
        var unit=await f.Db.InventoryItems.Where(i=>i.ItemId==item).Select(i=>i.BaseUnitId).SingleAsync();
        var created=(ResourceDto)await f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",await f.Department(),f.Warehouse,null,null,null,null,"Manual receipt test",null),Ct);
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(created.Fields["documentId"]));
        await f.Documents.Line(request.DocumentId,null,new(Convert.ToBase64String(request.RowVersion),item,unit,quantity,null,null),Ct);
        await f.Documents.Act(request.DocumentId,"submit",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        await f.Login("STOREKEEPER");
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,quantity)]),Ct);
        var issued=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Physical handover",[new(line.LineId,quantity)]),Ct);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(issued.Fields["documentId"]));
        // The fixture clock is fixed; align DB-default creation time before posting under that clock.
        issue.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync();
        await f.Documents.Act(issue.DocumentId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        return(issue,await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==issue.DocumentId));
    }

    [V3DatabaseFact]
    public async Task ManualPartialReceiptCreditsOnlyAcceptedBatchesAndRetryDoesNotMoveStock()
    {
        await using var f=await Open();var user=await ManualShift(f);var (issue,line)=await ManualIssue(f,5);
        Assert.False(await f.Db.StaffSupplyAllocations.AnyAsync(a=>a.UserId==user&&a.CreatedAt==f.Clock.GetUtcNow().UtcDateTime));
        var stock=await f.Db.StockMovements.CountAsync();await f.Login("HK_STAFF");
        var input=new ConfirmMaterialReceiptRequest(Guid.NewGuid(),[new(line.LineId,2)],"Only two physically received; three remain outstanding");
        var result=JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,input,Ct));
        var saved = await f.Db.AuditLogs.SingleAsync(a => a.EntityType == "MaterialReceipt" && a.OperationKey == input.OperationKey, Ct);
        using var snapshot = JsonDocument.Parse(saved.AfterJson!);
        var legacyPayload = JsonSerializer.Serialize(new { documentId = issue.DocumentId,
            lines = new[] { new { line.LineId, Quantity = 2m } }, input.DiscrepancyReason });
        Assert.Equal(legacyPayload, snapshot.RootElement.GetProperty("Payload").GetString());
        var id=result.GetProperty("allocationId").GetInt64();var balance=await f.Db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==id);
        Assert.Null(balance.ConfigurationId);Assert.Equal(0,balance.InitialIssued);Assert.Equal(0,balance.InitialTarget);Assert.Equal(2,balance.AdditionalIssued);
        Assert.Equal(2,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
        Assert.True(JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,input,Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.Receive(issue.DocumentId,input with{Lines=[new(line.LineId,1)]},Ct))).Code);
        await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,3)]),Ct);
        Assert.Equal(5,balance.AdditionalIssued);Assert.Equal(stock,await f.Db.StockMovements.CountAsync());
        Assert.Equal(5,await f.Db.StockBatchEntries.Where(e=>e.Kind=="STAFF_RECEIPT"&&f.Db.StaffSupplyLedgers.Any(l=>l.LedgerId==e.LedgerId&&l.BalanceId==balance.BalanceId)).SumAsync(e=>e.Quantity));
        Assert.Equal("RECEIPT_EXCEEDS_OUTSTANDING",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,1)]),Ct))).Code);
    }

    [V3DatabaseFact]
    public async Task ManualPartialReturnRequiresStorekeeperAndPreservesRemainingHoldings()
    {
        await using var f=await Open();await ManualShift(f);var (issue,line)=await ManualIssue(f,5);await f.Login("HK_STAFF");
        var receipt=JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,5)]),Ct));
        var allocation=receipt.GetProperty("allocationId").GetInt64();var balance=await f.Db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==allocation);
        var before=await f.Db.StockMovements.CountAsync();
        var request=new RequestMaterialReturnRequest(Guid.NewGuid(),balance.BalanceId,3,"GOOD","Unused material");
        var result=JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(request,Ct));var id=result.GetProperty("returnId").GetInt64();
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        var input=new ConfirmMaterialReturnRequest(Guid.NewGuid(),2,"GOOD");
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.ConfirmReturn(id,input,Ct))).Status);
        await f.Login("STOREKEEPER");await f.Supplies.ConfirmReturn(id,input,Ct);
        Assert.Equal(2,balance.Returned);Assert.Equal(3,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
        Assert.Equal("OPEN",(await f.Db.StaffSupplyAllocations.SingleAsync(a=>a.AllocationId==allocation)).Status);
        await f.Supplies.ConfirmReturn(id,input,Ct);Assert.Equal(before+1,await f.Db.StockMovements.CountAsync());
        await f.Supplies.ConfirmReturn(id,new(Guid.NewGuid(),1,"GOOD"),Ct);Assert.Equal(3,balance.Returned);
        Assert.Equal("RETURN_EXCEEDS_REQUEST",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.ConfirmReturn(id,new(Guid.NewGuid(),1,"GOOD"),Ct))).Code);
    }

    [V3DatabaseFact]
    public async Task ManualReusableReceiptKeepsOutstandingInTransit()
    {
        await using var f=await Open();var user=await ManualShift(f);var (issue,line)=await ManualIssue(f,4,true);
        var transit=await f.Db.ReusablePositions.SingleAsync(p=>p.BranchId==f.Branch&&p.UserId==user&&p.ItemId==line.ItemId&&p.Status=="IN_TRANSIT");
        Assert.Equal(4,transit.Quantity);var count=await f.Db.StockMovements.CountAsync();await f.Login("HK_STAFF");
        var input=new ConfirmMaterialReceiptRequest(Guid.NewGuid(),[new(line.LineId,2)],"Two pieces outstanding");
        await f.Supplies.Receive(issue.DocumentId,input,Ct);await f.Supplies.Receive(issue.DocumentId,input,Ct);
        Assert.Equal(2,transit.Quantity);Assert.Equal(count,await f.Db.StockMovements.CountAsync());
        Assert.Equal(2,await f.Db.ReusableMovements.Where(m=>m.DocumentLineId==line.LineId&&m.Kind=="RECEIPT").SumAsync(m=>m.Quantity));
        var mop=Assert.Single((await f.Supplies.List(f.Branch,user,Ct)).SelectMany(a=>a.ReusableItems!),p=>p.ItemId==line.ItemId&&p.Status=="STAFF_HOLDING");
        Assert.Equal(2,mop.AdditionalIssued);
        Assert.Equal(0,mop.InitialIssued);
    }

    [PersonalKitDatabaseFact]
    public async Task ReusableReceiptKeepsSeparateReasonsForPartialAndZeroLinesOnRetry()
    {
        await using var f = await Open();
        var (request, _) = await InitialApprovalFixture(f);
        await f.Work.ActDocument(request.DocumentId, "approve-and-issue",
            new(Convert.ToBase64String(request.RowVersion), Guid.NewGuid()), Ct);
        var issue = await f.Db.InventoryDocuments.SingleAsync(d => d.SourceDocumentId == request.DocumentId && d.Kind == "ISSUE", Ct);
        var lines = await (from line in f.Db.InventoryDocumentLines
            join item in f.Db.InventoryItems on line.ItemId equals item.ItemId
            where line.DocumentId == issue.DocumentId select new { line.LineId, line.BaseQty, item.Code }).ToArrayAsync(Ct);
        await f.Login("HK_STAFF");
        const string cloth = "Thiếu một khăn lau";
        const string sheet = "Ga đang chờ giao thêm";
        const string mop = "Chưa giao cây lau";
        var counts = lines.Select(line => line.Code switch
        {
            "CL-CLOTH" => new MaterialReceiptLine(line.LineId, line.BaseQty!.Value - 1, cloth),
            "LIN-SHEET" => new MaterialReceiptLine(line.LineId, line.BaseQty!.Value - 1, sheet),
            "CL-MOP" => new MaterialReceiptLine(line.LineId, 0, mop),
            _ => new MaterialReceiptLine(line.LineId, line.BaseQty!.Value)
        }).ToArray();
        var input = new ConfirmMaterialReceiptRequest(Guid.NewGuid(), counts);
        var mopId = lines.Single(l => l.Code == "CL-MOP").LineId;
        var incomplete = input with
        {
            Lines = counts.Select(l => l.LineId == mopId ? l with { DiscrepancyReason = null } : l).ToArray(),
            DiscrepancyReason = "Lý do chung"
        };
        Assert.Equal(400, (await Assert.ThrowsAsync<ApiException>(() => f.Supplies.Receive(issue.DocumentId, incomplete, Ct))).Status);
        Assert.False(await f.Db.ReusableMovements.AnyAsync(m => m.OperationKey == input.OperationKey, Ct));

        await f.Supplies.Receive(issue.DocumentId, input, Ct);
        var replay = await f.Supplies.Receive(issue.DocumentId, input with { Lines = counts.Reverse().ToArray() }, Ct);
        Assert.True(JsonSerializer.SerializeToElement(replay).GetProperty("alreadyApplied").GetBoolean());
        var changed = input with { Lines = counts.Select(l => l.LineId == mopId ? l with { DiscrepancyReason = cloth } : l).ToArray() };
        Assert.Equal("IDEMPOTENCY_KEY_REUSED", (await Assert.ThrowsAsync<ApiException>(() => f.Supplies.Receive(issue.DocumentId, changed, Ct))).Code);

        var movements = await f.Db.ReusableMovements.Where(m => m.OperationKey == input.OperationKey && m.Kind == "RECEIPT").ToArrayAsync(Ct);
        var clothId = lines.Single(l => l.Code == "CL-CLOTH").LineId;
        var sheetId = lines.Single(l => l.Code == "LIN-SHEET").LineId;
        Assert.Equal(cloth, movements.Single(m => m.DocumentLineId == clothId).Reason);
        Assert.Equal(sheet, movements.Single(m => m.DocumentLineId == sheetId).Reason);
        Assert.DoesNotContain(movements, m => m.DocumentLineId == mopId);
        var audit = await f.Db.AuditLogs.SingleAsync(a => a.EntityType == "MaterialReceipt" && a.OperationKey == input.OperationKey, Ct);
        using var snapshot = JsonDocument.Parse(audit.AfterJson!);
        var shortages = snapshot.RootElement.GetProperty("Shortages").Deserialize<Dictionary<long, string>>()!;
        Assert.Equal(3, shortages.Count);
        Assert.Equal(cloth, shortages[clothId]);
        Assert.Equal(sheet, shortages[sheetId]);
        Assert.Equal(mop, shortages[mopId]);
    }

    [PersonalKitDatabaseFact]
    public async Task ReusableReceiptOnlyRecordsDiscrepancyForShortLines()
    {
        await using var f = await Open();
        var (request, _) = await InitialApprovalFixture(f);
        await f.Work.ActDocument(request.DocumentId, "approve-and-issue",
            new(Convert.ToBase64String(request.RowVersion), Guid.NewGuid()), Ct);
        var issue = await f.Db.InventoryDocuments.SingleAsync(d => d.SourceDocumentId == request.DocumentId && d.Kind == "ISSUE", Ct);
        var lines = await (from line in f.Db.InventoryDocumentLines
            join item in f.Db.InventoryItems on line.ItemId equals item.ItemId
            where line.DocumentId == issue.DocumentId select new { line.LineId, line.BaseQty, item.Code }).ToArrayAsync(Ct);
        var cloth = lines.Single(l => l.Code == "CL-CLOTH");
        var mop = lines.Single(l => l.Code == "CL-MOP");
        Assert.True(cloth.BaseQty > 1);
        await f.Login("HK_STAFF");
        const string shortage = "Thiếu một khăn lau";
        var input = new ConfirmMaterialReceiptRequest(Guid.NewGuid(), lines.Select(l =>
            new MaterialReceiptLine(l.LineId, l.BaseQty!.Value - (l.LineId == cloth.LineId ? 1 : 0))).ToArray(), shortage);
        await f.Supplies.Receive(issue.DocumentId, input, Ct);
        var movements = await f.Db.ReusableMovements.Where(m => m.OperationKey == input.OperationKey && m.Kind == "RECEIPT").ToArrayAsync(Ct);
        var shortLine = movements.Single(m => m.DocumentLineId == cloth.LineId);
        var fullLine = movements.Single(m => m.DocumentLineId == mop.LineId);
        Assert.Equal(shortage, shortLine.Reason);
        Assert.DoesNotContain(movements, m => m.DocumentLineId != cloth.LineId && m.Reason == shortage);

        var remainder = lines.Select(l => new MaterialReceiptLine(l.LineId, l.LineId == cloth.LineId ? 1 : 0)).ToArray();
        await f.Supplies.Receive(issue.DocumentId, new(Guid.NewGuid(), remainder), Ct);
        await f.Login("STOREKEEPER");
        var history = ABJson(await WriteOffService(f).History(f.Branch, Ct)).EnumerateArray().ToArray();
        Assert.Equal(shortage, history.Single(r => r.GetProperty("reusableMovementId").GetInt64() == shortLine.ReusableMovementId)
            .GetProperty("reason").GetString());
        Assert.Equal(fullLine.Reason, history.Single(r => r.GetProperty("reusableMovementId").GetInt64() == fullLine.ReusableMovementId)
            .GetProperty("reason").GetString());
    }

    [V3DatabaseFact]
    public async Task PartialReusableReturnRequiresPhysicalStorekeeperConfirmationAndKeepsDirtySeparate()
    {
        await using var f=await Open();var user=await ManualShift(f);var(issue,line)=await ManualIssue(f,4,true);
        await f.Login("HK_STAFF");await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,4)]),Ct);
        var holding=await f.Db.ReusablePositions.SingleAsync(p=>p.UserId==user&&p.BranchId==f.Branch&&p.ItemId==line.ItemId&&p.Status=="STAFF_HOLDING");
        var before=await f.Db.StockMovements.CountAsync();
        var ready=await f.Db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==line.ItemId&&p.Status=="READY").SumAsync(p=>p.Quantity);
        var request=new RequestMaterialReturnRequest(Guid.NewGuid(),0,3,"DIRTY","Three used reusable items",holding.PositionId,f.Warehouse);
        var receipt=JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(request,Ct));var id=receipt.GetProperty("returnId").GetInt64();
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.ConfirmReturn(id,new(Guid.NewGuid(),2,"DIRTY"),Ct))).Status);
        await f.Login("STOREKEEPER");
        Assert.Equal("RETURN_CONDITION_REQUIRES_REVIEW",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.ConfirmReturn(id,new(Guid.NewGuid(),2,"GOOD"),Ct))).Code);
        var confirmation=new ConfirmMaterialReturnRequest(Guid.NewGuid(),2,"DIRTY");
        await f.Supplies.ConfirmReturn(id,confirmation,Ct);await f.Supplies.ConfirmReturn(id,confirmation,Ct);
        Assert.Equal(2,holding.Quantity);Assert.Equal(before+1,await f.Db.StockMovements.CountAsync());
        Assert.Equal(ready,await f.Db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==line.ItemId&&p.Status=="READY").SumAsync(p=>p.Quantity));
        await f.Supplies.ConfirmReturn(id,new(Guid.NewGuid(),1,"DIRTY"),Ct);Assert.Equal(1,holding.Quantity);
        Assert.Equal("RETURN_EXCEEDS_REQUEST",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.ConfirmReturn(id,new(Guid.NewGuid(),1,"DIRTY"),Ct))).Code);
        await f.Login("HK_STAFF");
        var mop=Assert.Single((await f.Supplies.List(f.Branch,user,Ct)).SelectMany(a=>a.ReusableItems!),p=>p.PositionId==holding.PositionId);
        Assert.Equal(4,mop.AdditionalIssued);
        Assert.Equal(3,mop.Returned);
        Assert.Equal(0,mop.Used);
        Assert.Equal(1,mop.Quantity);
    }
}
