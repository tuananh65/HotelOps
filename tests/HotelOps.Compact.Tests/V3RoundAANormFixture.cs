using System.Data;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    // Exact owner-authorized rollback target. This does not widen Open(), Dispatch,
    // Cycle, or concurrency guards, and never substitutes another environment variable.
    private static async Task<Fixture> OpenNorm(string variable)
    {
        var connection=Environment.GetEnvironmentVariable(variable)!;
        var parsed=new SqlConnectionStringBuilder(connection);
        Assert.Equal("HotelOpsCompactWorkdayTestNormSql20261127",parsed.InitialCatalog);
        Assert.True(parsed.IntegratedSecurity);
        var db=new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection).Options);
        var identity=await db.Database.SqlQueryRaw<string>("SELECT CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')) AS Value").SingleAsync(Ct);
        Assert.Equal("KienPC\\SQL2022",identity,ignoreCase:true);
        var transaction=await db.Database.BeginTransactionAsync(IsolationLevel.Serializable,Ct);
        var fixture=new Fixture(db,transaction){Branch=await db.Branches.Where(b=>b.IsActive).MinAsync(b=>b.BranchId,Ct)};
        fixture.Warehouse=await db.Warehouses.Where(w=>w.BranchId==fixture.Branch&&w.IsActive).Select(w=>w.WarehouseId).SingleAsync(Ct);
        return fixture;
    }

    private static async Task<StaffSupplyBalance> NormPersonalIssue(Fixture f,string code,decimal quantity)
    {
        await PersonalDuty(f);
        var item=await f.Db.InventoryItems.SingleAsync(i=>i.Code==code,Ct);
        var result=JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(
            new(f.Branch,f.Warehouse,[new(item.ItemId,quantity)],"Synthetic current-contract regression",Guid.NewGuid(),false),Ct,f.Work));
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==result.GetProperty("documentId").GetInt64(),Ct);
        await f.Login("STOREKEEPER");
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        await f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        await f.Login("HK_STAFF");
        return await f.Db.StaffSupplyBalances.SingleAsync(b=>b.ItemId==item.ItemId&&f.Db.StaffSupplyAllocations.Any(a=>a.AllocationId==b.AllocationId&&a.UserId==f.Actor.Id&&a.Status=="OPEN"),Ct);
    }

    private static async Task NormEnd(Fixture f)
    {
        await f.Login("HK_STAFF");
        var day=await f.Db.WorkdayAssignments.SingleAsync(d=>d.UserId==f.Actor.Id&&d.Status=="WORKING",Ct);
        var workday=new WorkdayService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Atomic,f.Clock,f.Supplies),f.Supplies);
        var end=new ActionRequest(Convert.ToBase64String(day.RowVersion),Guid.NewGuid());
        await workday.Action(day.AssignmentId,"end",end,Ct);
        var movements=await f.Db.StockMovements.CountAsync(Ct);var ledgers=await f.Db.StaffSupplyLedgers.CountAsync(Ct);
        await workday.Action(day.AssignmentId,"end",end,Ct);
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync(Ct));Assert.Equal(ledgers,await f.Db.StaffSupplyLedgers.CountAsync(Ct));
    }

    internal static async Task NormInitialShortage()
    {
        await using var f=await OpenNorm("HOTELOPS_AUTO_SHIFT_TEST");await PersonalDuty(f);await RoundAAEmptyWarehouse(f);
        var day=await f.Db.WorkdayAssignments.SingleAsync(d=>d.UserId==f.Actor.Id&&d.Status=="WORKING",Ct);
        var lifecycle=new ShiftExpiryService(f.Db,f.Atomic,f.Clock,f.Supplies);
        await lifecycle.Synchronize(Ct);
        Assert.False(await f.Db.StaffSupplyAllocations.AnyAsync(a=>a.AssignmentId==day.AssignmentId,Ct));
        var preview=JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch,Ct,true,f.Work));
        var kit=preview.GetProperty("kit");Assert.Equal(12,kit.GetProperty("Lines").GetArrayLength());
        var route=LinenFixtureRoute(preview);
        var submitted=JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(new(f.Branch,f.Warehouse,
            kit.GetProperty("Lines").EnumerateArray().Select(l=>new SupplyIssueQuantity(l.GetProperty("ItemId").GetInt64(),l.GetProperty("Quantity").GetDecimal())).ToArray(),
            "Initial request with no physical stock",Guid.NewGuid(),true,kit.GetProperty("Version").GetString(),LinenRecipientId:route.Recipient,LinenRequestTypeId:route.Type),Ct,f.Work));
        var doc=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==submitted.GetProperty("documentId").GetInt64(),Ct);
        await f.Login("STOREKEEPER");await f.Documents.Act(doc.DocumentId,"approve",new(Convert.ToBase64String(doc.RowVersion),Guid.NewGuid()),Ct);
        var stock=await f.Db.StockMovements.CountAsync(Ct);
        var error=await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(doc.DocumentId,"confirm-issue",new(Convert.ToBase64String(doc.RowVersion),Guid.NewGuid()),Ct));
        Assert.Equal(409,error.Status);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync(Ct));
        Assert.False(await f.Db.StaffSupplyBalances.AnyAsync(b=>b.WarehouseId==f.Warehouse,Ct));
        Assert.Equal("APPROVED",(await f.Db.InventoryDocuments.AsNoTracking().SingleAsync(d=>d.DocumentId==doc.DocumentId,Ct)).Status);
        Assert.Equal(12,await f.Db.InventoryDocumentLines.CountAsync(l=>f.Db.InventoryDocuments.Any(d=>d.CreatedBy==day.UserId&&d.Kind=="MATERIAL_REQUEST"&&d.SourceWarehouseId==f.Warehouse&&d.DocumentId==l.DocumentId),Ct));
    }

    internal static async Task NormStaleUnit()
    {
        await using var f=await OpenNorm("HOTELOPS_AUTO_SHIFT_TEST");await PersonalDuty(f);
        var before=JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch,Ct,true,f.Work));
        var legacy=await f.Db.SupplyConfigurations.FirstAsync(c=>c.BranchId==f.Branch&&c.ItemId!=null&&c.UnitId!=null,Ct);
        var staleUnit=await f.Db.ReferenceValues.Where(r=>r.Kind=="UOM"&&r.IsActive&&r.ReferenceId!=legacy.UnitId).Select(r=>r.ReferenceId).FirstAsync(Ct);
        // Immutable revisions remain intact. Create a separate inactive synthetic revision.
        f.Db.SupplyConfigurations.Add(new SupplyConfiguration{BranchId=legacy.BranchId,ItemId=legacy.ItemId,AssetId=legacy.AssetId,
            SupplyGroup=legacy.SupplyGroup,WarehouseId=legacy.WarehouseId,UnitId=staleUnit,InitialQuantity=legacy.InitialQuantity,
            MinimumStock=legacy.MinimumStock,PerGuestQuantity=legacy.PerGuestQuantity,IsActive=false,IsCurrent=false,
            Revision=await f.Db.SupplyConfigurations.Where(c=>c.BranchId==legacy.BranchId&&c.ItemId==legacy.ItemId).MaxAsync(c=>c.Revision,Ct)+1,
            UpdatedBy=f.Actor.Id,UpdatedAt=f.Clock.GetUtcNow().UtcDateTime});
        await f.Db.SaveChangesAsync(Ct);
        var counts=(await f.Db.StockMovements.CountAsync(Ct),await f.Db.StaffSupplyAllocations.CountAsync(Ct),await f.Db.StaffSupplyLedgers.CountAsync(Ct));
        await new ShiftExpiryService(f.Db,f.Atomic,f.Clock,f.Supplies).Synchronize(Ct);
        var after=JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch,Ct,true,f.Work));
        Assert.Equal(before.GetProperty("kit").GetProperty("Version").GetString(),after.GetProperty("kit").GetProperty("Version").GetString());
        Assert.Empty(after.GetProperty("kit").GetProperty("Warnings").EnumerateArray());
        Assert.Equal(12,after.GetProperty("kit").GetProperty("Lines").GetArrayLength());
        Assert.Equal(counts,(await f.Db.StockMovements.CountAsync(Ct),await f.Db.StaffSupplyAllocations.CountAsync(Ct),await f.Db.StaffSupplyLedgers.CountAsync(Ct)));
        Assert.True(await ShiftCommandAccess.CanOperate(f.Db,f.Actor.Id,f.Branch,f.Clock.GetUtcNow().UtcDateTime,Ct));
    }

    internal static async Task NormScheduledStaff()
    {
        await using var f=await OpenNorm("HOTELOPS_AUTO_SHIFT_TEST");await PersonalDuty(f);var user=f.Actor.Id;
        var day=await f.Db.WorkdayAssignments.SingleAsync(d=>d.UserId==user&&d.Status=="WORKING",Ct);
        day.Status="PLANNED";day.StartedAt=null;await f.Db.SaveChangesAsync(Ct);
        var counts=(await f.Db.StockMovements.CountAsync(Ct),await f.Db.StaffSupplyAllocations.CountAsync(Ct));
        var lifecycle=new ShiftExpiryService(f.Db,f.Atomic,f.Clock,f.Supplies);await lifecycle.Synchronize(Ct);
        Assert.Equal("WORKING",day.Status);Assert.NotNull(day.StartedAt);
        Assert.True(await ShiftCommandAccess.CanOperate(f.Db,user,f.Branch,f.Clock.GetUtcNow().UtcDateTime,Ct));
        await lifecycle.Synchronize(Ct);
        Assert.Equal(1,await f.Db.AuditLogs.CountAsync(a=>a.EntityType=="Workday"&&a.EntityKey==day.AssignmentId.ToString()&&a.Action=="AUTO_START",Ct));
        Assert.Equal(counts,(await f.Db.StockMovements.CountAsync(Ct),await f.Db.StaffSupplyAllocations.CountAsync(Ct)));
        var template=await f.Db.WorkdayShifts.SingleAsync(s=>s.ShiftId==day.ShiftId,Ct);
        f.Clock=new Clock(ShiftExpiryService.Boundary(day.WorkDate,template.EndMinute,"Asia/Ho_Chi_Minh").AddMinutes(6));
        await new ShiftExpiryService(f.Db,f.Atomic,f.Clock,f.Supplies).Synchronize(Ct);
        Assert.Equal("WORKING",day.Status);Assert.Null(day.EndedAt);
        Assert.False(await ShiftCommandAccess.CanOperate(f.Db,user,f.Branch,f.Clock.GetUtcNow().UtcDateTime,Ct));
        var keeper=await f.Login("STOREKEEPER");
        Assert.DoesNotContain(await f.Db.WorkdayAssignments.Where(d=>d.UserId==keeper&&d.WorkDate==day.WorkDate).ToArrayAsync(Ct),d=>d.Status=="WORKING");
    }

    internal static async Task NormCanonicalReturn()
    {
        await using var f=await OpenNorm("HOTELOPS_AUTO_SHIFT_TEST");
        var balance=await NormPersonalIssue(f,"DEMO-ITEM-5",5);
        var before=await f.Db.StockMovements.Where(m=>m.WarehouseId==balance.WarehouseId&&m.ItemId==balance.ItemId).SumAsync(m=>m.SignedBaseQty,Ct);
        await NormEnd(f);
        Assert.Equal(5,balance.Returned);Assert.Equal(0,SupplyMath.Remaining(balance));Assert.Equal(0,balance.Used);
        Assert.Equal(before+5,await f.Db.StockMovements.Where(m=>m.WarehouseId==balance.WarehouseId&&m.ItemId==balance.ItemId).SumAsync(m=>m.SignedBaseQty,Ct));
        Assert.Equal(0,await f.Db.StaffBatchBalances.Where(b=>b.BalanceId==balance.BalanceId).SumAsync(b=>b.Quantity,Ct));
        Assert.Equal(5,await f.Db.StaffSupplyLedgers.Where(l=>l.BalanceId==balance.BalanceId&&l.Kind=="RETURN").SumAsync(l=>l.Quantity,Ct));
    }

    internal static async Task NormAcceptedRecovery(bool afterShift)
    {
        await using var f=await OpenNorm(afterShift?"HOTELOPS_TASK_SUPPLY_TEST":"HOTELOPS_AUTO_SHIFT_TEST");using var storage=new ExecutionEvidence();
        var balance=await NormPersonalIssue(f,"DEMO-ITEM-2",5);var user=f.Actor.Id;
        var work=await RoundAAStartCleaning(f,storage,await f.Room());
        Assert.Equal(0,balance.Used);Assert.False(await f.Db.StaffSupplyLedgers.AnyAsync(l=>l.WorkId==work.WorkId&&l.Kind=="USE",Ct));
        var movements=await f.Db.StockMovements.CountAsync(Ct);
        await new ShiftExpiryService(f.Db,f.Atomic,f.Clock,f.Supplies).Synchronize(Ct);
        Assert.Equal(0,balance.Used);Assert.Equal(movements,await f.Db.StockMovements.CountAsync(Ct));
        if(afterShift){
            var day=await f.Db.WorkdayAssignments.SingleAsync(d=>d.UserId==user&&d.Status=="WORKING",Ct);
            var shift=await f.Db.WorkdayShifts.SingleAsync(s=>s.ShiftId==day.ShiftId,Ct);
            f.Clock=new Clock(ShiftExpiryService.Boundary(day.WorkDate,shift.EndMinute,"Asia/Ho_Chi_Minh").AddMinutes(1));await f.Login("HK_STAFF");
        }
        var completion=await RoundAACompletion(f,storage,work,r=>new(r.ItemId,r.ItemId==balance.ItemId?2:0,true,null));
        await storage.Services(f).Work.Act(work.WorkId,"complete",completion,Ct);
        await storage.Services(f).Work.Act(work.WorkId,"complete",completion,Ct);
        var history=JsonSerializer.Serialize(await f.Db.StaffSupplyLedgers.AsNoTracking().Where(l=>l.WorkId==work.WorkId).OrderBy(l=>l.LedgerId).ToArrayAsync(Ct));
        Assert.Equal(2,balance.Used);Assert.Equal(movements,await f.Db.StockMovements.CountAsync(Ct));
        await new ShiftExpiryService(f.Db,f.Atomic,f.Clock,f.Supplies).Synchronize(Ct);
        Assert.Equal(history,JsonSerializer.Serialize(await f.Db.StaffSupplyLedgers.AsNoTracking().Where(l=>l.WorkId==work.WorkId).OrderBy(l=>l.LedgerId).ToArrayAsync(Ct)));
        await NormEnd(f);Assert.Equal(3,balance.Returned);Assert.Equal(2,balance.Used);
    }

    internal static async Task NormHistorical(bool synchronize)
    {
        await using var f=await OpenNorm(synchronize?"HOTELOPS_AUTO_SHIFT_TEST":"HOTELOPS_TASK_SUPPLY_TEST");
        await AssertLegacySnapshot(f);
        if(!synchronize)return;
        var history=JsonSerializer.Serialize(await f.Db.StaffSupplyLedgers.AsNoTracking().OrderBy(l=>l.LedgerId).ToArrayAsync(Ct));
        var movements=await f.Db.StockMovements.CountAsync(Ct);
        await new ShiftExpiryService(f.Db,f.Atomic,f.Clock,f.Supplies).Synchronize(Ct);
        Assert.Equal(history,JsonSerializer.Serialize(await f.Db.StaffSupplyLedgers.AsNoTracking().OrderBy(l=>l.LedgerId).ToArrayAsync(Ct)));
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync(Ct));
    }

    internal static async Task NormConditionedReturns()
    {
        await using var f=await OpenNorm("HOTELOPS_AUTO_SHIFT_TEST");await AssertConditionedManualReturn(f);
    }

    internal static async Task NormMissingCustody()
    {
        await using var f=await OpenNorm("HOTELOPS_TASK_SUPPLY_TEST");await AssertMissingCustody(f);
    }

    internal static async Task NormRefill()
    {
        await using var f=await OpenNorm("HOTELOPS_TASK_SUPPLY_TEST");
        var balance=await NormPersonalIssue(f,"DEMO-ITEM-5",3);
        var legacy=PersonalRequests(f);
        Assert.Equal("SUPPLY_WHOLE_QUANTITY_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>legacy.CreateRefill(
            new(balance.AllocationId,[new(balance.ItemId,0.5m)],"Fractional legacy request denied",Guid.NewGuid()),Ct))).Code);
        var created=await legacy.CreateRefill(new(balance.AllocationId,[new(balance.ItemId,2)],"Legacy request retained for history",Guid.NewGuid()),Ct);
        var movements=await f.Db.StockMovements.CountAsync(Ct);
        await f.Login("OPERATION_MANAGER");
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).Act(created.Request.WorkId,"approve",new(created.Request.RowVersion,Guid.NewGuid()),Ct))).Status);
        await f.Login("STOREKEEPER");
        Assert.Equal("APPROVED_LINES_MISMATCH",(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).Act(created.Request.WorkId,"issue",
            new(created.Request.RowVersion,Guid.NewGuid(),ApprovedItems:[new(balance.ItemId,1)]),Ct))).Code);
        Assert.Equal("USE_APPROVED_MATERIAL_REQUEST",(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).Act(created.Request.WorkId,"issue",
            new(created.Request.RowVersion,Guid.NewGuid(),ApprovedItems:[new(balance.ItemId,2)]),Ct))).Code);
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync(Ct));Assert.Equal(3,balance.AdditionalIssued);
        await f.Login("HK_STAFF");
        var response=JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(new(f.Branch,f.Warehouse,
            [new(balance.ItemId,2)],"Current approved material request",Guid.NewGuid(),false),Ct,f.Work));
        var mr=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==response.GetProperty("documentId").GetInt64(),Ct);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==mr.DocumentId,Ct);
        await f.Login("STOREKEEPER");
        await f.Documents.Act(mr.DocumentId,"approve",new(Convert.ToBase64String(mr.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,1)]),Ct);
        var issue=new ActionRequest(Convert.ToBase64String(mr.RowVersion),Guid.NewGuid());
        await f.Documents.Act(mr.DocumentId,"confirm-issue",issue,Ct);await f.Documents.Act(mr.DocumentId,"confirm-issue",issue,Ct);
        Assert.Equal(4,balance.AdditionalIssued);Assert.Equal(movements+1,await f.Db.StockMovements.CountAsync(Ct));
    }

    internal static async Task NormReplenishment()
    {
        await using var f=await OpenNorm("HOTELOPS_TASK_SUPPLY_TEST");await PersonalDuty(f);
        var items=await f.Db.InventoryItems.Where(i=>i.Code=="CL-MOP"||i.Code=="DEMO-ITEM-5").OrderBy(i=>i.ItemId).ToArrayAsync(Ct);
        Assert.Equal(2,items.Length);var quantities=items.Select(i=>new SupplyIssueQuantity(i.ItemId,2)).ToArray();
        var assets=JsonSerializer.Serialize(await f.Db.Assets.AsNoTracking().OrderBy(a=>a.AssetId).ToArrayAsync(Ct));
        await f.Login("STOREKEEPER");var keeper=PersonalRequests(f);
        // Round AC keeps this method as historical approval compatibility. Seed a genuine
        // pre-BF04 aggregate in rollback; the public create endpoint now always uses BF04/1.
        var now=f.Clock.GetUtcNow().UtcDateTime;
        var root=new WorkItem{BranchId=f.Branch,WorkNo=Guid.NewGuid().ToString("N"),Kind="INTERNAL_REQUEST",Status="SUBMITTED",Title="Historical replenishment",Description="Historical approved mixed delivery",CreatedBy=f.Actor.Id,CreatedAt=now,CategoryKind="WORK_CATEGORY",PriorityKind="PRIORITY",SeverityKind="SEVERITY"};
        f.Db.WorkItems.Add(root);await f.Db.SaveChangesAsync(Ct);
        var flow=new RequestWorkflow{WorkId=root.WorkId,BranchId=f.Branch,RequestType="WAREHOUSE_REPLENISHMENT_REQUEST",Status="PENDING_OPERATIONS_MANAGER",WarehouseId=f.Warehouse,CorrelationId=Guid.NewGuid(),UpdatedAt=now,
            QueueRoleId=await f.Db.Roles.Where(r=>r.Code=="OPERATION_MANAGER").Select(r=>r.RoleId).SingleAsync(Ct)};
        f.Db.RequestWorkflows.Add(flow);await f.Db.SaveChangesAsync(Ct);
        var legacyLines=items.Select(i=>new RequestWorkflowLine{WorkId=root.WorkId,ItemId=i.ItemId,UnitId=i.BaseUnitId,RequestedQuantity=2}).ToArray();
        f.Db.RequestWorkflowLines.AddRange(legacyLines);await f.Db.SaveChangesAsync(Ct);
        var legacyDocument=new InventoryDocument{BranchId=f.Branch,DocumentNo=Guid.NewGuid().ToString("N"),Kind="REPLENISHMENT",Status="REQUESTED",DestinationWarehouseId=f.Warehouse,DestinationBranchId=f.Branch,SourceWorkId=root.WorkId,CreatedBy=f.Actor.Id,CreatedAt=now,Reason=root.Description};
        f.Db.InventoryDocuments.Add(legacyDocument);await f.Db.SaveChangesAsync(Ct);var lineNo=0;
        foreach(var item in legacyLines){
            var line=new InventoryDocumentLine{BranchId=f.Branch,DocumentId=legacyDocument.DocumentId,LineNo=++lineNo,ItemId=item.ItemId,UnitId=item.UnitId,UnitKind="UOM",ConversionFactor=1,RequestedQty=2,ActualQty=2};
            f.Db.InventoryDocumentLines.Add(line);await f.Db.SaveChangesAsync(Ct);item.DocumentLineId=line.LineId;
        }
        flow.DocumentId=legacyDocument.DocumentId;await f.Db.SaveChangesAsync(Ct);
        var request=await keeper.Detail(root.WorkId,Ct);Assert.Null(request.Replenishment);
        await f.Login("OPERATION_MANAGER");var manager=PersonalRequests(f);
        Assert.False(await f.Access.Allows("REPLENISHMENT_APPROVE",f.Branch,ct:Ct));
        Assert.Equal("PERMISSION_DENIED",(await Assert.ThrowsAsync<ApiException>(()=>manager.Act(request.Request.WorkId,"approve",
            new(request.Request.RowVersion,Guid.NewGuid(),ApprovedItems:quantities),Ct))).Code);
        // Model an already-approved historical record whose approver no longer has a grant.
        // No permission is added: new BF04 never needs OM, while old approved receipts remain valid.
        legacyDocument.ApprovedBy=f.Actor.Id;legacyDocument.ApprovedAt=now;
        foreach(var line in legacyLines){line.ApprovedQuantity=2;var original=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.LineId==line.DocumentLineId,Ct);original.ApprovedQty=2;}
        flow.Status="PENDING_RECEIPT";flow.QueueRoleId=await f.Db.Roles.Where(r=>r.Code=="STOREKEEPER").Select(r=>r.RoleId).SingleAsync(Ct);
        flow.HandlerUserId=null;root.Status="IN_PROGRESS";root.ActualStartAt=now;await f.Db.SaveChangesAsync(Ct);
        var approved=await manager.Detail(root.WorkId,Ct);Assert.Equal("PENDING_RECEIPT",approved.Request.Status);
        await f.Login("STOREKEEPER");keeper=PersonalRequests(f);
        var partial=new ReceiveReplenishmentWorkflowRequest(approved.Request.RowVersion,Guid.NewGuid(),quantities.Select(i=>i with{Quantity=1}).ToArray(),"Synthetic supplier");
        var received=await keeper.Receive(request.Request.WorkId,partial,Ct);Assert.Equal("PENDING_RECEIPT",received.Request.Status);
        var count=await f.Db.StockMovements.CountAsync(Ct);await keeper.Receive(request.Request.WorkId,partial,Ct);Assert.Equal(count,await f.Db.StockMovements.CountAsync(Ct));
        var full=await keeper.Receive(request.Request.WorkId,new(received.Request.RowVersion,Guid.NewGuid(),quantities.Select(i=>i with{Quantity=1}).ToArray(),"Synthetic supplier"),Ct);
        Assert.Equal("FULFILLED",full.Request.Status);Assert.All(full.Items,i=>Assert.Equal(2,i.ReceivedQuantity));
        Assert.Equal(assets,JsonSerializer.Serialize(await f.Db.Assets.AsNoTracking().OrderBy(a=>a.AssetId).ToArrayAsync(Ct)));
        Assert.False(await f.Db.ItemLifecycleProfiles.AnyAsync(p=>p.Classification=="ASSET",Ct));
    }
}
