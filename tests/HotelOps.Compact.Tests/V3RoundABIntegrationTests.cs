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
    private static JsonElement ABJson(object value) => JsonSerializer.SerializeToElement(value,new JsonSerializerOptions(JsonSerializerDefaults.Web));
    private static RoomService ABRooms(Fixture f) => new(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,new(f.Db,f.Actor,f.Clock),f.Work);

    [PersonalKitDatabaseFact]
    public async Task RoundABInitialKitCoveredCustodyAndAssignmentIndependence()
    {
        RoundAAConnection();await using var f=await Open();await PersonalDuty(f);await RoundAAEmptyWarehouse(f);
        var user=f.Actor.Id;
        async Task<JsonElement> Options()=>ABJson(await PersonalRequests(f).RefillOptions(f.Branch,Ct,true,f.Work));
        var first=await Options();var kit=first.GetProperty("kit");
        var ids=kit.GetProperty("lines").EnumerateArray().Select(l=>l.GetProperty("itemId").GetInt64()).ToArray();
        foreach(var item in await f.Db.InventoryItems.Where(i=>ids.Contains(i.ItemId)).ToArrayAsync(Ct))await RoundAAReceiveOpening(f,item,100);
        first=await Options();kit=first.GetProperty("kit");var version=kit.GetProperty("version").GetString();
        await ManualCleaning(f,user,"ASSIGNED");
        var type=await f.Db.RoomTypes.FirstAsync(t=>t.BranchId==f.Branch,Ct);type.Capacity+=1;await f.Db.SaveChangesAsync(Ct);
        Assert.Equal(version,(await Options()).GetProperty("kit").GetProperty("version").GetString());
        var route=LinenFixtureRoute(JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch,Ct,true,f.Work)));
        var result=ABJson(await PersonalRequests(f).RequestPersonalMaterials(new(f.Branch,f.Warehouse,
            kit.GetProperty("lines").EnumerateArray().Select(l=>new SupplyIssueQuantity(l.GetProperty("itemId").GetInt64(),l.GetProperty("quantity").GetDecimal())).ToArray(),
            "Initial covered custody test",Guid.NewGuid(),true,version,LinenRecipientId:route.Recipient,LinenRequestTypeId:route.Type),Ct,f.Work));
        await f.Login("STOREKEEPER");
        foreach(var group in result.GetProperty("groups").EnumerateArray()){
            var id=group.GetProperty("documentId").ValueKind==JsonValueKind.Number?group.GetProperty("documentId").GetInt64():group.GetProperty("id").GetInt64();var document=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id,Ct);
            await f.Documents.Act(id,"approve",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct);
            await f.Documents.Act(id,"confirm-issue",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct);
        }
        await f.Login("HK_STAFF");var covered=(await Options()).GetProperty("kit");
        Assert.All(covered.GetProperty("lines").EnumerateArray(),l=>{
            Assert.Equal(l.GetProperty("target").GetDecimal(),l.GetProperty("held").GetDecimal());
            Assert.Equal(0,l.GetProperty("outstanding").GetDecimal());Assert.Equal(0,l.GetProperty("quantity").GetDecimal());});
        var sheet=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="LIN-SHEET",Ct);
        var position=await f.Db.ReusablePositions.SingleAsync(p=>p.UserId==user&&p.ItemId==sheet.ItemId&&p.Status=="STAFF_HOLDING",Ct);
        // Deliberate legacy/unverified fixture data, inside the rollback transaction.
        // It must never be interpreted as an additional verified handover.
        position.Quantity+=1;
        foreach(var condition in new[]{"DIRTY","DAMAGED"})f.Db.ReusablePositions.Add(new(){BranchId=f.Branch,ItemId=sheet.ItemId,UserId=user,
            LocationKey=$"U:{user}",Status=condition,Quantity=3});
        await f.Db.SaveChangesAsync(Ct);
        var duty=await f.Db.WorkdayAssignments.SingleAsync(d=>d.UserId==user&&d.Status=="WORKING",Ct);
        var custody=ABJson(await f.Supplies.LinenCustody(f.Branch,duty.AssignmentId,Ct));
        var row=Assert.Single(custody.GetProperty("items").EnumerateArray(),r=>r.GetProperty("itemId").GetInt64()==sheet.ItemId);
        Assert.Equal(0,row.GetProperty("remaining").GetDecimal());Assert.Equal(1,row.GetProperty("unverifiedQuantity").GetDecimal());
        var unverified=(await Options()).GetProperty("kit");Assert.NotEmpty(unverified.GetProperty("warnings").EnumerateArray());
        Assert.Equal(0,Assert.Single(unverified.GetProperty("lines").EnumerateArray(),l=>l.GetProperty("itemId").GetInt64()==sheet.ItemId).GetProperty("held").GetDecimal());
    }

    [PersonalKitDatabaseFact]
    public async Task RoundABOrdinaryRequestCompletesWithoutAnyInventoryMutation()
    {
        RoundAAConnection();await using var f=await Open();await PersonalDuty(f);var sender=f.Actor.Id;
        var keeper=await f.Login("STOREKEEPER");var recipientDepartment=await f.Department();await f.Login("HK_STAFF");
        var before=await AssetInventorySnapshot(f);
        var created=(ResourceDto)await f.Work.Create(new(f.Branch,"INTERNAL_REQUEST","Synthetic ordinary coordination","Arrange a meeting, no materials",
            recipientDepartment,null,null,null,null,null,null,null,null,null,await f.Department(),AssigneeUserId:keeper),Ct);
        var work=await f.Db.WorkItems.SingleAsync(w=>w.WorkId==Convert.ToInt64(created.Fields["workId"]),Ct);
        await f.Work.Act(work.WorkId,"submit",ExecutionAction(work),Ct);
        await f.Login("STOREKEEPER");
        foreach(var action in new[]{"accept","start","complete"})await f.Work.Act(work.WorkId,action,ExecutionAction(work),Ct);
        await f.Login("HK_STAFF");Assert.Equal(sender,f.Actor.Id);
        await f.Work.Act(work.WorkId,"verify",ExecutionAction(work),Ct);
        Assert.Equal("CLOSED",work.Status);Assert.Equal(before,await AssetInventorySnapshot(f));
        Assert.False(await f.Db.InventoryDocuments.AnyAsync(d=>d.SourceWorkId==work.WorkId,Ct));
        Assert.False(await f.Db.AuditLogs.AnyAsync(a=>a.EntityType=="LinenSupplyRequest"&&a.EntityKey==work.WorkId.ToString(),Ct));
    }

    [PersonalKitDatabaseFact]
    public async Task RoundABChecklistDeniesUnstartedOtherActorAndReusableUseAndUsedGloveReturn()
    {
        RoundAAConnection();await using var f=await Open();using var storage=new ExecutionEvidence(retain:true);
        await PersonalDuty(f);await RoundAAEmptyWarehouse(f);
        var glove=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="DEMO-ITEM-5",Ct);await RoundAAReceiveOpening(f,glove,100);
        var balance=await NormPersonalIssue(f,glove.Code,4);
        await ManualCleaning(f,f.Actor.Id,"ASSIGNED");var pending=await f.Db.WorkItems.Where(w=>w.Kind=="CLEANING"&&w.Status=="ASSIGNED"&&w.CreatedBy==f.Actor.Id).OrderByDescending(w=>w.WorkId).FirstAsync(Ct);
        await Assert.ThrowsAsync<ApiException>(()=>f.Work.CleaningMaterialChecklist(pending.WorkId,Ct));
        var work=await RoundAAStartCleaning(f,storage,await f.Room());
        var preview=await storage.Services(f).Work.CleaningMaterialChecklist(work.WorkId,Ct);
        var mop=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="CL-MOP",Ct);
        var command=await RoundAACompletion(f,storage,work,l=>new(l.ItemId,0,true,null));
        await Assert.ThrowsAsync<ApiException>(()=>storage.Services(f).Work.Act(work.WorkId,"complete",command with{MaterialReport=new(preview.Version,
            [..command.MaterialReport!.Lines,new(mop.ItemId,1,true,null)])},Ct));
        // Reusable tools have custody positions, never consumable balance IDs.
        // Prove both request and completion boundaries reject treating tools as consumables.
        var department=await f.Department();
        foreach(var code in new[]{"CL-MOP","CL-CLOTH"}){
            var item=await f.Db.InventoryItems.SingleAsync(i=>i.Code==code,Ct);
            Assert.Equal("CONSUMABLE_CLASSIFICATION_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RequestWorkMaterials(work.WorkId,
                new(Guid.NewGuid(),f.Warehouse,department,item.ItemId,1,"Tools remain reusable"),Ct))).Code);
        }
        await f.Supplies.RecordUse(work.WorkId,new(Guid.NewGuid(),[new(balance.BalanceId,2)],"Actual glove use"),Ct);
        Assert.Equal(2,balance.Used);
        await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.RequestReturn(new(Guid.NewGuid(),balance.BalanceId,3,"GOOD","Cannot return used gloves"),Ct));
        Assert.Equal(2,SupplyMath.Remaining(balance));Assert.Equal(0,balance.Returned);
        await f.Login("STOREKEEPER");await Assert.ThrowsAsync<ApiException>(()=>f.Work.CleaningMaterialChecklist(work.WorkId,Ct));
    }

    [PersonalKitDatabaseFact]
    public async Task RoundABLegacyLinenIntentDoesNotCreditCustodyAndIncidentReservationBlocksRecovery()
    {
        RoundAAConnection();await using var f=await Open();using var storage=new ExecutionEvidence(retain:true);
        await PersonalDuty(f);var user=f.Actor.Id;await RoundAAEmptyWarehouse(f);
        var day=await f.Db.WorkdayAssignments.SingleAsync(d=>d.UserId==user&&d.Status=="WORKING",Ct);
        var before=ABJson(await f.Supplies.LinenCustody(f.Branch,day.AssignmentId,Ct)).GetRawText();
        var now=f.Clock.GetUtcNow().UtcDateTime;
        var legacy=new WorkItem{BranchId=f.Branch,Kind="INTERNAL_REQUEST",Status="CLOSED",WorkNo="AB-LEGACY-"+Guid.NewGuid().ToString("N"),
            Title="Legacy LINEN coordination",Description="Historical intent only, no physical handover",CreatedBy=user,CreatedAt=now,CompletedAt=now};
        f.Db.WorkItems.Add(legacy);await f.Db.SaveChangesAsync(Ct);
        Assert.Equal(before,ABJson(await f.Supplies.LinenCustody(f.Branch,day.AssignmentId,Ct)).GetRawText());
        Assert.False(await f.Db.InventoryDocuments.AnyAsync(d=>d.SourceWorkId==legacy.WorkId,Ct));
        var sheet=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="LIN-SHEET",Ct);await RoundAAReceiveOpening(f,sheet,100);
        var route=LinenFixtureRoute(JsonSerializer.SerializeToElement(await PersonalRequests(f).RefillOptions(f.Branch,Ct,work:f.Work)));
        var result=ABJson(await PersonalRequests(f).RequestPersonalMaterials(new(f.Branch,f.Warehouse,[new(sheet.ItemId,5)],"Actual linen",
            Guid.NewGuid(),false,LinenRecipientId:route.Recipient,LinenRequestTypeId:route.Type),Ct,f.Work));
        var id=result.GetProperty("groups")[0].GetProperty("documentId").GetInt64();await f.Login("STOREKEEPER");
        var mr=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id,Ct);
        foreach(var action in new[]{"approve","confirm-issue"})await f.Documents.Act(id,action,new(Convert.ToBase64String(mr.RowVersion),Guid.NewGuid()),Ct);
        var first=await RoundAAStartCleaning(f,storage,await f.Room());
        await storage.Services(f).Work.Act(first.WorkId,"complete",await RoundAACompletion(f,storage,first,l=>new(l.ItemId,l.ItemId==sheet.ItemId?2:0,true,null,LinenAction:l.ItemId==sheet.ItemId?"FIRST":null)),Ct);
        await f.Login("HOUSEKEEPING_SUPERVISOR");await f.Work.PaperInspection(first.WorkId,new(Convert.ToBase64String(first.RowVersion),Guid.NewGuid(),"PASS","Confirmed first placement"),Ct);
        var work=await RoundAAStartCleaning(f,storage,first.RoomId!.Value);var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==work.RoomId,Ct);
        var broken=await f.Db.ReferenceValues.SingleAsync(r=>r.Kind=="WORK_CATEGORY"&&r.Code=="ROOM_ISSUE_"+f.Branch+"_BROKEN"&&r.IsActive,Ct);
        await f.Work.CreateRoomIssue(new(f.Branch,room.RoomId,broken.ReferenceId,null,sheet.ItemId,Convert.ToBase64String(room.RowVersion),Guid.NewGuid(),"Actual damaged sheet reserved for incident",CleaningWorkId:work.WorkId),Ct);
        var preview=await storage.Services(f).Work.CleaningMaterialChecklist(work.WorkId,Ct);var line=Assert.Single(preview.Lines,l=>l.ItemId==sheet.ItemId);
        Assert.Equal(2,line.RoomQuantity);Assert.Equal(1,line.Recoverable);
        var invalid=await RoundAACompletion(f,storage,work,l=>new(l.ItemId,0,true,null,RecoveredDirty:l.ItemId==sheet.ItemId?2:0,LinenAction:l.ItemId==sheet.ItemId?"RECOVER":null));
        var state=await AssetInventorySnapshot(f);
        Assert.Equal("LINEN_RECOVERY_EXCEEDED",(await Assert.ThrowsAsync<ApiException>(()=>storage.Services(f).Work.Act(work.WorkId,"complete",invalid,Ct))).Code);
        Assert.Equal(state,await AssetInventorySnapshot(f));
    }

    [PersonalKitDatabaseFact]
    public async Task RoundABCompositeHistoryPagesTurnoversAndExcludesUnrelatedPayloads()
    {
        RoundAAConnection();await using var f=await Open();using var storage=new ExecutionEvidence(retain:true);await PersonalDuty(f);
        var work=await RoundAAStartCleaning(f,storage,await f.Room());
        await storage.Services(f).Work.Act(work.WorkId,"complete",await RoundAACompletion(f,storage,work,l=>new(l.ItemId,0,true,null)),Ct);
        var source=await f.Db.WorkEvents.SingleAsync(e=>e.WorkId==work.WorkId&&e.EventType=="COMPLETE",Ct);
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==work.RoomId,Ct);room.CurrentCleaningWorkId=null;room.TurnoverNo+=1;
        // Synthetic historical rows exercise paging/projection only; not additional lifecycle executions.
        for(var n=0;n<24;n++){
            var historical=new WorkItem{BranchId=f.Branch,RoomId=room.RoomId,TurnoverNo=n<12?work.TurnoverNo:room.TurnoverNo,Kind="CLEANING",Status="COMPLETED",
                WorkNo="AB-HISTORY-"+Guid.NewGuid().ToString("N"),Title="Synthetic historical cleaning",Description="PRIVATE_DESCRIPTION_SENTINEL",CreatedBy=f.Actor.Id,CreatedAt=source.OccurredAt.AddMinutes(n+1),CompletedAt=source.OccurredAt.AddMinutes(n+1)};
            f.Db.WorkItems.Add(historical);await f.Db.SaveChangesAsync(Ct);
            f.Db.WorkEvents.Add(new(){BranchId=f.Branch,WorkId=historical.WorkId,EventType="COMPLETE",ActorUserId=f.Actor.Id,OccurredAt=historical.CompletedAt!.Value,OperationKey=Guid.NewGuid(),SnapshotJson=source.SnapshotJson});
        }
        await f.Db.SaveChangesAsync(Ct);await f.Login("OPERATION_MANAGER");
        var first=ABJson(await ABRooms(f).OperationalDetail(room.RoomId,1,Ct));var second=ABJson(await ABRooms(f).OperationalDetail(room.RoomId,2,Ct));
        Assert.True(first.GetProperty("reportTotal").GetInt32()>=25);Assert.Equal(20,first.GetProperty("reports").GetArrayLength());
        var a=first.GetProperty("reports").EnumerateArray().Select(r=>r.GetProperty("workEventId").GetInt64()).ToArray();
        Assert.DoesNotContain(second.GetProperty("reports").EnumerateArray(),r=>a.Contains(r.GetProperty("workEventId").GetInt64()));
        Assert.Contains(first.GetProperty("reports").EnumerateArray(),r=>r.GetProperty("turnoverNo").GetInt32()==room.TurnoverNo);
        Assert.Contains(second.GetProperty("reports").EnumerateArray(),r=>r.GetProperty("turnoverNo").GetInt32()==work.TurnoverNo);
        Assert.DoesNotContain("PRIVATE_DESCRIPTION_SENTINEL",first.GetRawText()+second.GetRawText());
        Assert.DoesNotContain("snapshotJson",first.GetRawText(),StringComparison.OrdinalIgnoreCase);
        Assert.Equal(400,(await Assert.ThrowsAsync<ApiException>(()=>ABRooms(f).OperationalDetail(room.RoomId,0,Ct))).Status);
    }

    private static async Task ABAssertRecordedRoomReport(Fixture f,WorkItem work,ActionRequest command)
    {
        await f.Db.SaveChangesAsync(Ct);await f.Login("OPERATION_MANAGER");
        var detail=ABJson(await ABRooms(f).OperationalDetail(work.RoomId!.Value,1,Ct));
        var report=Assert.Single(detail.GetProperty("reports").EnumerateArray(),r=>r.GetProperty("workId").GetInt64()==work.WorkId);
        Assert.Equal(work.TurnoverNo,report.GetProperty("turnoverNo").GetInt32());
        foreach(var answer in command.MaterialReport!.Lines){
            var line=Assert.Single(report.GetProperty("materials").GetProperty("lines").EnumerateArray(),l=>l.GetProperty("itemId").GetInt64()==answer.ItemId);
            Assert.Equal(answer.Actual,line.GetProperty("actual").GetDecimal());Assert.Equal(answer.RecoveredDirty,line.GetProperty("recoveredDirty").GetDecimal());
            Assert.Equal(answer.RecoveredDamaged,line.GetProperty("recoveredDamaged").GetDecimal());
        }
        var actual=await f.Db.ReusablePositions.AsNoTracking().Where(p=>p.RoomId==work.RoomId&&p.Quantity>0).OrderBy(p=>p.PositionId).ToArrayAsync(Ct);
        Assert.Equal(actual.Length,detail.GetProperty("positions").GetArrayLength());
        foreach(var p in actual)Assert.Equal(p.Quantity,Assert.Single(detail.GetProperty("positions").EnumerateArray(),r=>r.GetProperty("positionId").GetInt64()==p.PositionId).GetProperty("quantity").GetDecimal());
        Assert.Contains(detail.GetProperty("workHistory").EnumerateArray(),w=>w.GetProperty("workId").GetInt64()==work.WorkId);
        Assert.False(detail.GetProperty("roomConsumableInventoryAvailable").GetBoolean());
        var json=detail.GetRawText();foreach(var field in new[]{"passwordHash","tokenHash","securityStamp","snapshotJson","guestName","guestPhone"})Assert.DoesNotContain('"'+field+'"',json,StringComparison.OrdinalIgnoreCase);
        await f.Login("HK_STAFF");
    }
}
