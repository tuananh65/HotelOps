using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    [PersonalKitDatabaseFact]
    public async Task RoomSupplyAssignedHkCreatesSeparateRoomDocumentDirectKeeperAndReplays()
    {
        await using var f=await Open();await PersonalDuty(f);
        await ManualCleaning(f,f.Actor.Id,"ASSIGNED");
        Assert.Equal(1,await f.Db.Database.SqlQueryRaw<int>("SELECT COUNT(*) AS Value FROM sys.extended_properties WHERE class=0 AND name='HotelOpsHousekeepingCycle' AND CONVERT(nvarchar(20),value)='1.0.0'").SingleAsync());
        var service=PersonalRequests(f);
        var context=JsonSerializer.SerializeToElement(await service.AssignedMaterialRooms(f.Branch,Ct)).EnumerateArray().First();
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct,work:f.Work));
        var itemId=options.GetProperty("items").EnumerateArray().First(i=>i.GetProperty("purpose").GetString()=="ROOM").GetProperty("ItemId").GetInt64();
        var item=await f.Db.InventoryItems.SingleAsync(i=>i.ItemId==itemId);
        var input=new PersonalMaterialRequest(f.Branch,f.Warehouse,[new(item.ItemId,2)],"Room equipment required for assigned work",Guid.NewGuid(),false,RoomWorkId:context.GetProperty("WorkId").GetInt64());
        var stock=await f.Db.StockMovements.CountAsync();var holdings=await f.Db.StaffSupplyBalances.CountAsync();
        var result=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct,f.Work));
        var group=result.GetProperty("groups")[0];Assert.Equal("ROOM",group.GetProperty("Purpose").GetString());Assert.Equal("document",group.GetProperty("Resource").GetString());
        var document=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==group.GetProperty("Id").GetInt64());
        Assert.Equal(context.GetProperty("RoomId").GetInt64(),document.ReceivingRoomId);Assert.Equal("PENDING_APPROVAL",document.Status);Assert.Null(document.ApprovedBy);
        Assert.True(JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct,f.Work)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(holdings,await f.Db.StaffSupplyBalances.CountAsync());
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(document.DocumentId,"approve",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct))).Status);
        await f.Login("STOREKEEPER");await f.Documents.Act(document.DocumentId,"approve",new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal("APPROVED",document.Status);
        var roomBefore=await f.Db.ReusablePositions.Where(p=>p.RoomId==document.ReceivingRoomId&&p.ItemId==itemId&&p.Status=="IN_USE").SumAsync(p=>p.Quantity,Ct);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==document.DocumentId,Ct);
        var derived=(ResourceDto)await f.Documents.Derive(document.DocumentId,new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Assigned room physical delivery",[new(line.LineId,2)]),Ct);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(derived.Fields["documentId"]),Ct);
        issue.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync(Ct);
        await f.Documents.Act(issue.DocumentId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal(roomBefore+2,await f.Db.ReusablePositions.Where(p=>p.RoomId==document.ReceivingRoomId&&p.ItemId==itemId&&p.Status=="IN_USE").SumAsync(p=>p.Quantity,Ct));
        Assert.Equal(holdings,await f.Db.StaffSupplyBalances.CountAsync(Ct));
    }

    [V3DatabaseFact]
    public async Task RoomSupplyCatalogSqlDiagnosticAndRepeatedOptions()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        var query=(IQueryable<PersonalMaterialOption>)typeof(HotelOps.Api.Compact.Services.RequestWorkflowService)
            .GetMethod("PersonalMaterialItems",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic)!.Invoke(service,[f.Branch,null])!;
        var sql=query.ToQueryString();Console.WriteLine(sql);Assert.DoesNotContain("IN ()",sql);
        Assert.Equal(30,await query.CountAsync());
        for(var attempt=0;attempt<3;attempt++){
            var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct));
            Assert.Equal(24,options.GetProperty("items").GetArrayLength());
        }
    }
    private static async Task<InventoryDocument> ManagedRoomRequest(Fixture f,decimal quantity=3)
    {
        var options=JsonSerializer.SerializeToElement(await f.Documents.RoomSupplyOptions(f.Branch,Ct));
        var room=options.GetProperty("rooms").EnumerateArray().First().GetProperty("RoomId").GetInt64();
        var item=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="TEST-DURABLE-KETTLE");
        var created=(ResourceDto)await f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",await f.Department(),f.Warehouse,null,null,null,null,"Room supply direct keeper",null,ReceivingRoomId:room),Ct);
        var id=Convert.ToInt64(created.Fields["documentId"]);var d=await f.Db.InventoryDocuments.SingleAsync(x=>x.DocumentId==id);
        await f.Documents.Line(id,null,new(Convert.ToBase64String(d.RowVersion),item.ItemId,item.BaseUnitId,quantity,null,null),Ct);
        await f.Documents.Act(id,"submit",new(Convert.ToBase64String(d.RowVersion),Guid.NewGuid()),Ct);return d;
    }

    [V3DatabaseFact]
    public async Task RoomSupplyManagersCreateSingleAndMultipleWithoutGeneralGrants()
    {
        await using var f=await Open();
        foreach(var role in new[]{"HOUSEKEEPING_SUPERVISOR","OPERATION_MANAGER"}){
            await f.Login(role);Assert.False(await f.Access.Allows("MR_CREATE",f.Branch,true,ct:Ct));
            if(role=="HOUSEKEEPING_SUPERVISOR")Assert.False(await f.Access.Allows("ROOM_VIEW",f.Branch,ct:Ct));
            var options=JsonSerializer.SerializeToElement(await f.Documents.RoomSupplyOptions(f.Branch,Ct));
            Assert.DoesNotContain(options.GetProperty("items").EnumerateArray(),i=>i.GetProperty("Code").GetString()=="MT-REMOTE");
            var rooms=options.GetProperty("rooms").EnumerateArray().Take(2).Select(r=>r.GetProperty("RoomId").GetInt64()).ToArray();Assert.Equal(2,rooms.Length);
            var before=await f.Db.StockMovements.CountAsync();var single=await ManagedRoomRequest(f);
            Assert.Equal("PENDING_APPROVAL",single.Status);Assert.Null(single.ApprovedBy);
            var inbox=JsonSerializer.SerializeToElement(await f.Notifications.Inbox(1,100,Ct,f.Branch));
            Assert.Contains(inbox.GetProperty("items").EnumerateArray(),n=>n.GetProperty("Fields").GetProperty("documentId").GetInt64()==single.DocumentId);
            var item=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="TEST-DURABLE-KETTLE");
            var input=new RoomAllocationRequest(f.Branch,f.Warehouse,await f.Department(),item.ItemId,rooms,1,false,Guid.NewGuid());
            var first=JsonSerializer.SerializeToElement(await f.Documents.RequestRoomAllocation(input,Ct));
            var retry=JsonSerializer.SerializeToElement(await f.Documents.RequestRoomAllocation(input,Ct));
            Assert.Equal(2,first.GetProperty("documentIds").GetArrayLength());Assert.True(retry.GetProperty("alreadyApplied").GetBoolean());
            Assert.Equal(first.GetProperty("documentIds").GetRawText(),retry.GetProperty("documentIds").GetRawText());Assert.Equal(before,await f.Db.StockMovements.CountAsync());
            Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.RequestRoomAllocation(input with{Quantity=2},Ct))).Code);
        }
    }

    [V3DatabaseFact]
    public async Task KeeperApprovalDeliversRoomItemsOnceWithoutCreditToStaff()
    {
        await using var f=await Open();
        await f.Login("OPERATION_MANAGER");
        var request=await ManagedRoomRequest(f,1);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        var room=f.Db.ReusablePositions.Where(p=>p.RoomId==request.ReceivingRoomId&&p.ItemId==line.ItemId&&p.Status=="IN_USE");
        var before=await room.SumAsync(p=>p.Quantity);
        var holdings=await f.Db.StaffSupplyBalances.CountAsync();
        await f.Login("STOREKEEPER");
        var input=new ActionRequest(Convert.ToBase64String(request.RowVersion),Guid.NewGuid());
        await f.Work.ActDocument(request.DocumentId,"approve-and-issue",input,Ct);
        await f.Work.ActDocument(request.DocumentId,"approve-and-issue",input,Ct);
        Assert.Equal("FULLY_ISSUED",request.Status);
        Assert.Equal(before+1,await room.SumAsync(p=>p.Quantity));
        Assert.Equal(holdings,await f.Db.StaffSupplyBalances.CountAsync());
        Assert.Equal(1,await f.Db.Notifications.CountAsync(n=>n.DocumentId==request.DocumentId&&n.EventKey==input.OperationKey));
    }

    [V3DatabaseFact]
    public async Task DetailHistoryIsRestrictedToBranchOperationsManager()
    {
        await using var f = await Open();
        await PersonalDuty(f);
        var staff = f.Actor.Id;
        var work = await ManualCleaning(f, staff);
        var key = Guid.NewGuid();
        f.Db.WorkEvents.Add(new WorkEvent
        {
            BranchId = f.Branch, WorkId = work.WorkId, ActorUserId = staff,
            EventType = "START", OccurredAt = f.Clock.GetUtcNow().UtcDateTime, OperationKey = key
        });
        await f.Db.SaveChangesAsync(Ct);
        var staffDetail = ABJson(await f.Work.Detail(work.WorkId, Ct));
        Assert.Empty(staffDetail.GetProperty("events").EnumerateArray());
        Assert.DoesNotContain(key.ToString(), staffDetail.GetRawText());

        var completion = new WorkEvent
        {
            BranchId = f.Branch, WorkId = work.WorkId, ActorUserId = staff,
            EventType = "COMPLETE", OccurredAt = f.Clock.GetUtcNow().UtcDateTime, OperationKey = Guid.NewGuid(),
            SnapshotJson = JsonSerializer.Serialize(new {
                operationKey = key, attachmentIds = new[] { 81 },
                materials = new {
                    preview = new { Lines = new[] { new { ItemId = 3, Name = "Khăn tắm", Unit = "Cái", Purpose = "LINEN" } } },
                    answers = new[] { new { ItemId = 3, Actual = 1, Checked = true } },
                    ledgerIds = new[] { 42 }
                }
            })
        };
        f.Db.WorkEvents.Add(completion);
        await f.Db.SaveChangesAsync(Ct);
        var reportDetail = ABJson(await f.Work.Detail(work.WorkId, Ct));
        Assert.Empty(reportDetail.GetProperty("events").EnumerateArray());
        var report = reportDetail.GetProperty("completionReport").GetProperty("content");
        Assert.Equal(81, report.GetProperty("attachmentIds")[0].GetInt32());
        Assert.Equal("Khăn tắm", report.GetProperty("materials").GetProperty("preview").GetProperty("lines")[0].GetProperty("name").GetString());
        Assert.DoesNotContain("ledgerIds", report.GetRawText());
        Assert.DoesNotContain(key.ToString(), reportDetail.GetRawText());

        await f.Login("OPERATION_MANAGER");
        var managerDetail = ABJson(await f.Work.Detail(work.WorkId, Ct));
        Assert.Contains(managerDetail.GetProperty("events").EnumerateArray(),
            e => e.GetProperty("fields").GetProperty("operationKey").GetGuid() == key);
        var document = await ManagedRoomRequest(f);
        var managerDocument = ABJson(await f.Documents.Detail(document.DocumentId, Ct));
        Assert.NotEmpty(managerDocument.GetProperty("events").EnumerateArray());
        Assert.NotEmpty(managerDocument.GetProperty("history").GetProperty("events").EnumerateArray());

        await f.Login("STOREKEEPER");
        var keeper = ABJson(await f.Documents.Detail(document.DocumentId, Ct));
        Assert.Empty(keeper.GetProperty("events").EnumerateArray());
        Assert.Empty(keeper.GetProperty("history").GetProperty("events").EnumerateArray());
        var history = ABJson(await f.Documents.MaterialHistory(f.Branch, 1, Ct));
        Assert.NotEmpty(history.GetProperty("items").EnumerateArray());
        Assert.All(history.GetProperty("items").EnumerateArray(), row => Assert.Empty(row.GetProperty("events").EnumerateArray()));
        Assert.True(await f.Db.DocumentEvents.AnyAsync(e => e.DocumentId == document.DocumentId, Ct));
    }

    [V3DatabaseFact]
    public async Task RoomSupplyKeeperFullPartialRejectPhysicalRoomAndHistory()
    {
        await using var f=await Open();await f.Login("OPERATION_MANAGER");
        var request=await ManagedRoomRequest(f);var full=await ManagedRoomRequest(f,1);var rejected=await ManagedRoomRequest(f,1);
        var requester=f.Actor.Id;var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
        var before=await f.Db.StockMovements.CountAsync();var holdings=await f.Db.StaffSupplyBalances.CountAsync();
        var roomBefore=await f.Db.ReusablePositions.Where(p=>p.RoomId==request.ReceivingRoomId&&p.ItemId==line.ItemId&&p.Status=="IN_USE").SumAsync(p=>(decimal?)p.Quantity)??0;
        var keeper=await f.Login("STOREKEEPER");
        Assert.Equal(1,await f.Db.Notifications.CountAsync(n=>n.DocumentId==request.DocumentId&&n.RecipientUserId==keeper&&n.NotificationType=="PENDING_APPROVAL"));
        await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,2)]),Ct);
        await f.Documents.Act(full.DocumentId,"approve",new(Convert.ToBase64String(full.RowVersion),Guid.NewGuid()),Ct);
        await f.Documents.Act(rejected.DocumentId,"reject",new(Convert.ToBase64String(rejected.RowVersion),Guid.NewGuid(),"Actual rejection for unnecessary equipment"),Ct);
        Assert.Equal(before,await f.Db.StockMovements.CountAsync());Assert.Equal(keeper,request.ApprovedBy);Assert.NotNull(request.ApprovedAt);
        var issue=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Actual room delivery",[new(line.LineId,1)]),Ct);
        var issued=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(issue.Fields["documentId"]));
        var post=new ActionRequest(Convert.ToBase64String(issued.RowVersion),Guid.NewGuid());await f.Documents.Act(issued.DocumentId,"post",post,Ct);
        Assert.Equal(before+1,await f.Db.StockMovements.CountAsync());Assert.Equal(holdings,await f.Db.StaffSupplyBalances.CountAsync());
        Assert.Equal(roomBefore+1,await f.Db.ReusablePositions.Where(p=>p.RoomId==request.ReceivingRoomId&&p.ItemId==line.ItemId&&p.Status=="IN_USE").SumAsync(p=>p.Quantity));
        await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(issued.DocumentId,"post",post,Ct));Assert.Equal(before+1,await f.Db.StockMovements.CountAsync());
        var history=JsonSerializer.SerializeToElement(await f.Documents.Detail(request.DocumentId,Ct)).GetProperty("history");
        Assert.Equal(requester,history.GetProperty("CreatedBy").GetInt64());Assert.Equal(keeper,history.GetProperty("ApprovedBy").GetInt64());
        var row=history.GetProperty("lines")[0];Assert.Equal(3,row.GetProperty("requested").GetDecimal());Assert.Equal(2,row.GetProperty("approved").GetDecimal());Assert.Equal(1,row.GetProperty("issued").GetDecimal());Assert.Equal(JsonValueKind.Null,row.GetProperty("received").ValueKind);
        Assert.Equal(keeper,history.GetProperty("issues")[0].GetProperty("PostedBy").GetInt64());
        var rejectHistory=JsonSerializer.SerializeToElement(await f.Documents.Detail(rejected.DocumentId,Ct)).GetProperty("history");
        Assert.Empty(rejectHistory.GetProperty("events").EnumerateArray());
        Assert.Equal("Actual rejection for unnecessary equipment",rejectHistory.GetProperty("rejection").GetProperty("Reason").GetString());
    }

    [V3DatabaseFact]
    public async Task RoomSupplyHkCannotGenericBulkInheritApproveOrIssueAndOnlyReadsOwn()
    {
        await using var f=await Open();await f.Login("OPERATION_MANAGER");var request=await ManagedRoomRequest(f);
        await PersonalDuty(f);var item=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="TEST-DURABLE-KETTLE");
        var department=await f.Department();var count=await f.Db.InventoryDocuments.CountAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",department,f.Warehouse,null,null,null,null,"Unauthorized direct room",null,ReceivingRoomId:request.ReceivingRoomId),Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",department,f.Warehouse,null,request.DocumentId,null,null,"Unauthorized inherited room",null),Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.RequestRoomAllocation(new(f.Branch,f.Warehouse,department,item.ItemId,[request.ReceivingRoomId!.Value],1,false,Guid.NewGuid()),Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Detail(request.DocumentId,Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Create(new(f.Branch,"ISSUE",department,f.Warehouse,null,request.DocumentId,null,null,"Unauthorized warehouse issue",null),Ct))).Status);
        Assert.Equal("ROOM_REPORT_REQUIRES_ASSIGNED_WORK",(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RequestPersonalMaterials(new(f.Branch,f.Warehouse,[new(item.ItemId,1)],"Unrelated assigned work",Guid.NewGuid(),false,RoomWorkId:long.MaxValue),Ct,f.Work))).Code);
        Assert.Equal(count,await f.Db.InventoryDocuments.CountAsync());
        var rows=JsonSerializer.SerializeToElement(await f.Documents.MaterialHistory(f.Branch,1,Ct)).GetProperty("items");
        Assert.DoesNotContain(rows.EnumerateArray(),d=>d.GetProperty("DocumentId").GetInt64()==request.DocumentId);
    }

    [V3DatabaseFact]
    public async Task RoomSupplySupervisorScopeAndGenericLinesAreRevalidated()
    {
        await using var f=await Open();await f.Login("HOUSEKEEPING_SUPERVISOR");var request=await ManagedRoomRequest(f);
        var otherBranch=await f.Db.Branches.Where(b=>b.BranchId!=f.Branch&&b.IsActive).Select(b=>b.BranchId).FirstAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.RoomSupplyOptions(otherBranch,Ct))).Status);
        // A null department is outside supervisor authority, including an already-created draft.
        var department=await f.Department();var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==request.ReceivingRoomId);room.DepartmentId=null;await f.Db.SaveChangesAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Detail(request.DocumentId,Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",department,f.Warehouse,null,null,null,null,"Room outside department",null,ReceivingRoomId:room.RoomId),Ct))).Status);
        await f.Login("OPERATION_MANAGER");
        var created=(ResourceDto)await f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",await f.Department(),f.Warehouse,null,null,null,null,"Reusable only room request",null,ReceivingRoomId:room.RoomId),Ct);
        var d=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(created.Fields["documentId"]));
        var shampoo=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="DEMO-ITEM-2");
        var remote=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="MT-REMOTE");
        Assert.Equal("REUSABLE_ITEM_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Line(d.DocumentId,null,new(Convert.ToBase64String(d.RowVersion),remote.ItemId,remote.BaseUnitId,1,null,null),Ct))).Code);
        Assert.Equal("REUSABLE_ITEM_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Line(d.DocumentId,null,new(Convert.ToBase64String(d.RowVersion),shampoo.ItemId,shampoo.BaseUnitId,1,null,null),Ct))).Code);
        f.Db.InventoryDocumentLines.Add(new(){BranchId=f.Branch,DocumentId=d.DocumentId,LineNo=1,ItemId=shampoo.ItemId,UnitId=shampoo.BaseUnitId,ActualQty=1,RequestedQty=1,ConversionFactor=1});await f.Db.SaveChangesAsync();
        Assert.Equal("REUSABLE_ITEM_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(d.DocumentId,"submit",new(Convert.ToBase64String(d.RowVersion),Guid.NewGuid()),Ct))).Code);
    }

    [V3DatabaseFact]
    public async Task RoomSupplyKeeperCannotSelfApproveAndExpiredSessionCannotUseCapability()
    {
        await using var f=await Open();await f.Login("OPERATION_MANAGER");var request=await ManagedRoomRequest(f);
        await f.Login("STOREKEEPER");
        // Model a historical keeper-owned request without granting creation rights.
        request.CreatedBy=f.Actor.Id;await f.Db.SaveChangesAsync();
        Assert.Equal("INDEPENDENT_APPROVER_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid()),Ct))).Code);
        await f.Login("OPERATION_MANAGER");var session=await f.Db.UserSessions.SingleAsync(s=>s.SessionId==f.Actor.SessionId);session.RevokedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.RoomSupplyOptions(f.Branch,Ct))).Status);
    }
}
