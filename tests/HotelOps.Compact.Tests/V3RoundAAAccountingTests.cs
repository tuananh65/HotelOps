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
    private static async Task RoundAAEmptyWarehouse(Fixture f)
    {
        // Synthetic fixture configuration, inside the caller's rollback transaction.
        // Opening quantities are subsequently received through the real document service.
        var old=await f.Db.Warehouses.SingleAsync(w=>w.WarehouseId==f.Warehouse,Ct);
        old.IsActive=false;await f.Db.SaveChangesAsync(Ct);
        var warehouse=new Warehouse{BranchId=f.Branch,Code="AA-"+Guid.NewGuid().ToString("N")[..16],
            Name="Synthetic accounting warehouse",DepartmentId=old.DepartmentId,IsActive=true};
        f.Db.Warehouses.Add(warehouse);await f.Db.SaveChangesAsync(Ct);
        foreach(var policy in await f.Db.InventoryPolicies.Where(p=>p.WarehouseId==old.WarehouseId).ToArrayAsync(Ct))
            policy.WarehouseId=warehouse.WarehouseId;
        f.Warehouse=warehouse.WarehouseId;await f.Db.SaveChangesAsync(Ct);
    }

    private static async Task RoundAAReceiveOpening(Fixture f,InventoryItem item,decimal quantity)
    {
        await f.Login("STOREKEEPER");
        var resource=(ResourceDto)await f.Documents.Create(new(f.Branch,"RECEIPT",null,null,f.Warehouse,null,null,
            "Synthetic fixture supplier","Verified synthetic opening receipt",null),Ct);
        var document=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(resource.Fields["documentId"]),Ct);
        document.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync(Ct);
        await f.Documents.Line(document.DocumentId,null,new(Convert.ToBase64String(document.RowVersion),item.ItemId,item.BaseUnitId,quantity,null,null),Ct);
        await f.Documents.Act(document.DocumentId,"post",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct);
        var batch=await f.Db.StockBatches.SingleOrDefaultAsync(b=>b.WarehouseId==f.Warehouse&&b.ItemId==item.ItemId,Ct);
        if(batch!=null){
            var lifecycle=new InventoryLifecycleService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Notifications,f.Clock));
            await lifecycle.VerifyBatch(batch.BatchId,new(Convert.ToBase64String(batch.RowVersion),"AA-OPENING",
                f.Clock.GetUtcNow().UtcDateTime,DateOnly.FromDateTime(f.Clock.GetUtcNow().UtcDateTime).AddYears(2),"READY","Synthetic verified supplier evidence"),Ct);
        }
        await f.Login("HK_STAFF");
    }

    private static async Task<WorkItem> RoundAAStartCleaning(Fixture f,ExecutionEvidence storage,long roomId,WorkItem? parent=null)
    {
        if(parent!=null)f.Clock=new Clock(f.Clock.GetUtcNow().UtcDateTime.AddMinutes(1));
        await f.Login("HK_STAFF");
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==roomId,Ct);
        var now=f.Clock.GetUtcNow().UtcDateTime;
        var work=new WorkItem{BranchId=f.Branch,RoomId=roomId,TurnoverNo=room.TurnoverNo,
            ParentWorkId=parent?.WorkId,Kind=parent==null?"CLEANING":"REWORK",Status=parent==null?"ASSIGNED":"PENDING_ACCEPTANCE",
            WorkNo="AA-"+Guid.NewGuid().ToString("N"),Title="Synthetic actual room accounting",CreatedBy=f.Actor.Id,CreatedAt=now};
        f.Db.WorkItems.Add(work);await f.Db.SaveChangesAsync(Ct);
        f.Db.WorkAssignments.Add(await DispatchRegressionFixture.WithCleaningProvenance(f.Db,new WorkAssignment{
            BranchId=f.Branch,WorkId=work.WorkId,AssigneeUserId=f.Actor.Id,AssignedBy=f.Actor.Id,
            AssignmentStatus="ACTIVE",AssignedAt=now},Ct));
        if(parent==null)room.CurrentCleaningWorkId=work.WorkId;
        await f.Db.SaveChangesAsync(Ct);
        var services=storage.Services(f);
        await services.Work.Act(work.WorkId,"accept",ExecutionAction(work),Ct);
        await services.Work.Act(work.WorkId,"start",ExecutionAction(work),Ct);
        return work;
    }

    private static async Task<ActionRequest> RoundAACompletion(Fixture f,ExecutionEvidence storage,WorkItem work,
        Func<CleaningMaterialRow,CleaningMaterialAnswer> answer)
    {
        var services=storage.Services(f);
        var preview=await services.Work.CleaningMaterialChecklist(work.WorkId,Ct);
        var photo=await ExecutionPhoto(f,services.Evidence,work);
        return ExecutionAction(work,[photo]) with {MaterialReport=new(preview.Version,preview.Lines.Select(answer).ToArray())};
    }

    [PersonalKitDatabaseFact]
    public async Task RoundAAConsumable100Issue10TwoRoomsUse3ReworkZeroEndReturns7()
    {
        RoundAAConnection();await using var f=await Open();using var storage=new ExecutionEvidence(retain:true);
        await PersonalDuty(f);var user=f.Actor.Id;await RoundAAEmptyWarehouse(f);
        var item=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="DEMO-ITEM-2",Ct);
        await RoundAAReceiveOpening(f,item,100);
        Task<decimal> Stock()=>f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item.ItemId).SumAsync(m=>m.SignedBaseQty,Ct);
        Assert.Equal(100,await Stock());
        var result=JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(
            new(f.Branch,f.Warehouse,[new(item.ItemId,10)],"Actual room consumables",Guid.NewGuid(),false),Ct,f.Work));
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==result.GetProperty("documentId").GetInt64(),Ct);
        Assert.Equal(100,await Stock());await f.Login("STOREKEEPER");
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal(100,await Stock());
        await f.Documents.Act(request.DocumentId,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        await f.Login("HK_STAFF");
        var balance=await f.Db.StaffSupplyBalances.SingleAsync(b=>b.WarehouseId==f.Warehouse&&b.ItemId==item.ItemId,Ct);
        Assert.Equal(90,await Stock());Assert.Equal(10,SupplyMath.Remaining(balance));
        var rooms=await f.Db.Rooms.Where(r=>r.BranchId==f.Branch&&r.IsActive).OrderBy(r=>r.RoomId).Take(2).ToArrayAsync(Ct);
        Assert.Equal(2,rooms.Length);var uses=new[]{2m,1m};var workIds=new List<long>();WorkItem? failed=null;
        for(var n=0;n<2;n++){
            var work=await RoundAAStartCleaning(f,storage,rooms[n].RoomId);workIds.Add(work.WorkId);
            var command=await RoundAACompletion(f,storage,work,row=>new(row.ItemId,row.ItemId==item.ItemId?uses[n]:0,true,null));
            await storage.Services(f).Work.Act(work.WorkId,"complete",command,Ct);
            await storage.Services(f).Work.Act(work.WorkId,"complete",command,Ct);
            Assert.Equal(n==0?8:7,SupplyMath.Remaining(balance));Assert.Equal(90,await Stock());
            Assert.Equal(uses[n],await f.Db.StaffSupplyLedgers.Where(l=>l.WorkId==work.WorkId&&l.Kind=="USE").SumAsync(l=>l.Quantity,Ct));
            Assert.Single(await f.Db.AuditLogs.Where(a=>a.EntityType=="WorkItem"&&a.EntityKey==work.WorkId.ToString()&&a.Action=="CLEANING_MATERIAL_REPORT").ToArrayAsync(Ct));
            await ABAssertRecordedRoomReport(f,work,command);
            await f.Login("HOUSEKEEPING_SUPERVISOR");
            await f.Work.PaperInspection(work.WorkId,new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),n==0?"PASS":"FAIL","Independent physical inspection"),Ct);
            if(n==1)failed=work;
        }
        var rework=await RoundAAStartCleaning(f,storage,rooms[1].RoomId,failed!);
        var zero=await RoundAACompletion(f,storage,rework,row=>new(row.ItemId,0,true,null));
        await storage.Services(f).Work.Act(rework.WorkId,"complete",zero,Ct);
        Assert.False(await f.Db.StaffSupplyLedgers.AnyAsync(l=>l.WorkId==rework.WorkId&&l.Kind=="USE",Ct));
        await ABAssertRecordedRoomReport(f,rework,zero);
        Assert.Equal(3,balance.Used);Assert.Equal(90,await Stock());
        await f.Login("HOUSEKEEPING_SUPERVISOR");
        await f.Work.PaperInspection(failed!.WorkId,new(Convert.ToBase64String(failed.RowVersion),Guid.NewGuid(),"PASS","Reinspection after zero additional usage"),Ct);
        await f.Login("HK_STAFF");
        var day=await f.Db.WorkdayAssignments.SingleAsync(d=>d.UserId==user&&d.Status=="WORKING",Ct);
        var workday=new WorkdayService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Atomic,f.Clock,f.Supplies),f.Supplies);
        var end=new ActionRequest(Convert.ToBase64String(day.RowVersion),Guid.NewGuid());
        await workday.Action(day.AssignmentId,"end",end,Ct);await workday.Action(day.AssignmentId,"end",end,Ct);
        Assert.Equal(97,await Stock());Assert.Equal(0,SupplyMath.Remaining(balance));Assert.Equal(3,balance.Used);Assert.Equal(7,balance.Returned);
        Assert.Equal(97,await f.Db.StockBatches.Where(b=>b.WarehouseId==f.Warehouse&&b.ItemId==item.ItemId).SumAsync(b=>b.WarehouseQuantity,Ct));
        Assert.Equal(0,await f.Db.StaffBatchBalances.Where(b=>b.BalanceId==balance.BalanceId).SumAsync(b=>b.Quantity,Ct));
        Assert.Equal(-3,await f.Db.StockBatchEntries.Where(e=>e.Kind=="STAFF_USE"&&f.Db.StaffSupplyLedgers.Any(l=>l.LedgerId==e.LedgerId&&l.BalanceId==balance.BalanceId)).SumAsync(e=>e.Quantity,Ct));
        var movements=await f.Db.StockMovements.Where(m=>m.WarehouseId==f.Warehouse&&m.ItemId==item.ItemId).OrderBy(m=>m.MovementId).ToArrayAsync(Ct);
        Assert.Equal(new[]{100m,-10m,7m},movements.Select(m=>m.SignedBaseQty));
        Assert.All(await f.Db.StaffSupplyLedgers.Where(l=>l.BalanceId==balance.BalanceId&&l.Kind=="USE").ToArrayAsync(Ct),l=>Assert.Contains(l.WorkId!.Value,workIds));
    }
    [PersonalKitDatabaseFact]
    public async Task RoundAALinenFirstRepeatedPartialAdditionalRecoveryAndConditionReturnsConserveQuantity()
    {
        RoundAAConnection();await using var f=await Open();using var storage=new ExecutionEvidence(retain:true);
        await PersonalDuty(f);var user=f.Actor.Id;await RoundAAEmptyWarehouse(f);
        var targets=new Dictionary<string,decimal>{{"LIN-SHEET",5},{"LIN-PILLOWCASE",10},{"DEMO-ITEM-3",10}};
        var codes=targets.Keys.ToArray();var items=await f.Db.InventoryItems.Where(i=>codes.Contains(i.Code)).OrderBy(i=>i.ItemId).ToArrayAsync(Ct);
        foreach(var item in items)await RoundAAReceiveOpening(f,item,100);
        var options=JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch,Ct,work:f.Work));
        var route=LinenFixtureRoute(options);
        var submitted=JsonSerializer.SerializeToElement(await PersonalRequests(f).RequestPersonalMaterials(
            new(f.Branch,f.Warehouse,items.Select(i=>new SupplyIssueQuantity(i.ItemId,targets[i.Code])).ToArray(),
                "Synthetic linen conservation",Guid.NewGuid(),false,LinenRecipientId:route.Recipient,LinenRequestTypeId:route.Type),Ct,f.Work));
        var id=submitted.GetProperty("groups")[0].GetProperty("DocumentId").GetInt64();
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id,Ct);
        await f.Login("STOREKEEPER");await f.Documents.Act(id,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        await f.Documents.Act(id,"confirm-issue",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct);
        await f.Login("HK_STAFF");var room=await f.Room();
        var warehouseMovements=await f.Db.StockMovements.CountAsync(Ct);
        var expectedRoom=items.ToDictionary(i=>i.ItemId,_=>0m);
        var sheet=items.Single(i=>i.Code=="LIN-SHEET").ItemId;
        foreach(var mode in new[]{"FIRST","REPLACE","PARTIAL","ADD","RECOVER"}){
            var work=await RoundAAStartCleaning(f,storage,room);
            CleaningMaterialAnswer Answer(CleaningMaterialRow row){
                if(row.Purpose!="LINEN")return new(row.ItemId,0,true,null);
                var combo=row.ItemId==sheet?1m:2m;
                return mode switch{
                    "FIRST"=>new(row.ItemId,combo,true,null,LinenAction:"FIRST"),
                    "REPLACE"=>new(row.ItemId,combo,true,null,RecoveredDirty:combo,LinenAction:"REPLACE"),
                    "PARTIAL" when row.ItemId==sheet=>new(row.ItemId,1,true,null,RecoveredDamaged:1,LinenAction:"REPLACE"),
                    "ADD" when row.ItemId==sheet=>new(row.ItemId,1,true,"Actual additional clean sheet",LinenAction:"ADD"),
                    "RECOVER"=>new(row.ItemId,0,true,null,RecoveredDirty:expectedRoom[row.ItemId],LinenAction:"RECOVER"),
                    _=>new(row.ItemId,0,true,null)};
            }
            var command=await RoundAACompletion(f,storage,work,Answer);
            var before=await f.Db.ReusableMovements.CountAsync(Ct);
            if(mode=="FIRST"){
                var invalid=command with {OperationKey=Guid.NewGuid(),MaterialReport=command.MaterialReport! with {
                    Lines=command.MaterialReport.Lines.Select(l=>l.ItemId==sheet?l with {LinenAction="LEGACY"}:l).ToArray()}};
                Assert.Equal("LINEN_LEGACY_RECONCILIATION_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>storage.Services(f).Work.Act(work.WorkId,"complete",invalid,Ct))).Code);
                Assert.Equal(before,await f.Db.ReusableMovements.CountAsync(Ct));Assert.Equal("IN_PROGRESS",work.Status);
                var absent=command with {OperationKey=Guid.NewGuid(),MaterialReport=command.MaterialReport with {
                    Lines=command.MaterialReport.Lines.Select(l=>l.ItemId==sheet?l with {RecoveredDirty=1,LinenAction="REPLACE"}:l).ToArray()}};
                Assert.Equal("LINEN_RECOVERY_EXCEEDED",(await Assert.ThrowsAsync<ApiException>(()=>storage.Services(f).Work.Act(work.WorkId,"complete",absent,Ct))).Code);
                Assert.Equal(before,await f.Db.ReusableMovements.CountAsync(Ct));
            }
            await storage.Services(f).Work.Act(work.WorkId,"complete",command,Ct);
            var applied=await f.Db.ReusableMovements.CountAsync(Ct);
            await storage.Services(f).Work.Act(work.WorkId,"complete",command,Ct);
            Assert.Equal(applied,await f.Db.ReusableMovements.CountAsync(Ct));
            foreach(var line in command.MaterialReport!.Lines.Where(l=>expectedRoom.ContainsKey(l.ItemId))){
                expectedRoom[line.ItemId]+=line.Actual-line.RecoveredDirty-line.RecoveredDamaged;
                Assert.Equal(expectedRoom[line.ItemId],await f.Db.ReusablePositions.Where(p=>p.RoomId==room&&p.ItemId==line.ItemId&&p.Status=="IN_USE").SumAsync(p=>p.Quantity,Ct));
                Assert.Equal(100,await f.Db.ReusablePositions.Where(p=>p.ItemId==line.ItemId&&(p.WarehouseId==f.Warehouse||p.UserId==user||p.RoomId==room)).SumAsync(p=>p.Quantity,Ct));
                Assert.False(await f.Db.StaffSupplyLedgers.AnyAsync(l=>l.Kind=="USE"&&f.Db.StaffSupplyBalances.Any(b=>b.BalanceId==l.BalanceId&&b.ItemId==line.ItemId),Ct));
            }
            Assert.Equal(warehouseMovements,await f.Db.StockMovements.CountAsync(Ct));
            var report=await f.Db.AuditLogs.SingleAsync(a=>a.EntityType=="WorkItem"&&a.EntityKey==work.WorkId.ToString()&&a.Action=="CLEANING_MATERIAL_REPORT",Ct);
            var reportIds=JsonDocument.Parse(report.AfterJson!).RootElement.GetProperty("movementIds").EnumerateArray().Select(i=>i.GetInt64()).ToArray();
            Assert.NotEmpty(reportIds);Assert.Equal(applied-before,reportIds.Length);
            Assert.Equal(reportIds.Length,await f.Db.ReusableMovements.CountAsync(m=>reportIds.Contains(m.ReusableMovementId)&&m.WorkId==work.WorkId&&m.ActorUserId==user,Ct));
            await ABAssertRecordedRoomReport(f,work,command);
            await f.Login("HOUSEKEEPING_SUPERVISOR");await f.Work.PaperInspection(work.WorkId,new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"PASS","Verified linen physical report"),Ct);
        }
        await f.Login("HK_STAFF");var day=await f.Db.WorkdayAssignments.SingleAsync(d=>d.UserId==user&&d.Status=="WORKING",Ct);
        var custody=JsonSerializer.SerializeToElement(await f.Supplies.LinenCustody(f.Branch,day.AssignmentId,Ct));
        foreach(var row in custody.GetProperty("items").EnumerateArray()){
            var custodyItem=row.GetProperty("ItemId").GetInt64();
            Assert.Equal(custodyItem==sheet?1m:items.Any(i=>i.ItemId==custodyItem)?6m:0m,row.GetProperty("Remaining").GetDecimal());
        }
        var workday=new WorkdayService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Atomic,f.Clock,f.Supplies),f.Supplies);
        await workday.Action(day.AssignmentId,"end",new(Convert.ToBase64String(day.RowVersion),Guid.NewGuid()),Ct);
        foreach(var item in items){
            Assert.Equal(0,await f.Db.ReusablePositions.Where(p=>p.UserId==user&&p.ItemId==item.ItemId).SumAsync(p=>p.Quantity,Ct));
            Assert.Equal(100,await f.Db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==item.ItemId).SumAsync(p=>p.Quantity,Ct));
            Assert.Equal(96,await f.Db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==item.ItemId&&p.Status=="READY").SumAsync(p=>p.Quantity,Ct));
            Assert.Equal(item.ItemId==sheet?3m:4m,await f.Db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==item.ItemId&&p.Status=="DIRTY").SumAsync(p=>p.Quantity,Ct));
            Assert.Equal(item.ItemId==sheet?1m:0m,await f.Db.ReusablePositions.Where(p=>p.WarehouseId==f.Warehouse&&p.ItemId==item.ItemId&&p.Status=="DAMAGED").SumAsync(p=>p.Quantity,Ct));
        }
    }
}
