using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class PersonalKitDatabaseFactAttribute : FactAttribute
{
    public PersonalKitDatabaseFactAttribute()
    {
        if(string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_V3_KIT_TEST"))
            ||Environment.GetEnvironmentVariable("HOTELOPS_V3_KIT_TEST")!=Environment.GetEnvironmentVariable("HOTELOPS_V3_TEST"))
            Skip="Requires an explicitly isolated V3 + Dispatch + Cycle baseline; set both test connections to that fixture. No schema provisioning.";
    }
}

public sealed partial class V3IntegrationTests
{
    private static RequestWorkflowService PersonalRequests(Fixture f)=>new(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,f.Supplies,f.Documents,f.Notifications);

    [V3DatabaseFact]
    public async Task PersonalKitFixedNineTargetsWithoutNormsOrAssignmentsValidateAndReplay()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        Assert.False(await f.Db.SupplyConfigurations.AnyAsync(c=>c.BranchId==f.Branch&&c.IsActive&&c.IsCurrent));
        Assert.False(await f.Db.WorkAssignments.AnyAsync(a=>a.AssigneeUserId==f.Actor.Id&&a.AssignmentStatus=="ACTIVE"));
        var stock=await f.Db.StockMovements.CountAsync();var balances=await f.Db.StaffSupplyBalances.CountAsync();
        var mop=await f.Db.InventoryItems.SingleAsync(i=>i.Code=="CL-MOP");
        mop.IsActive=false;await f.Db.SaveChangesAsync();
        var missing=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct,true)).GetProperty("kit");
        Assert.Contains(missing.GetProperty("Warnings").EnumerateArray(),w=>w.GetString()!.Contains("CL-MOP"));
        Assert.Equal(8,missing.GetProperty("Lines").GetArrayLength());
        mop.IsActive=true;await f.Db.SaveChangesAsync();
        var preview=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct,true));
        var kit=preview.GetProperty("kit");Assert.Equal(0,kit.GetProperty("Warnings").GetArrayLength());
        var expected=new Dictionary<string,decimal>{{"CL-MOP",1},{"CL-CLOTH",3},{"DEMO-ITEM-5",4},{"DEMO-ITEM-2",10},
            {"P0-FILL-BODYWASH",10},{"P0-FILL-TOOTHBRUSH",10},{"P0-FILL-TOOTHPASTE",10},{"DEMO-ITEM-4",10},{"P0-FILL-TOILETPAPER",5}};
        var catalog=preview.GetProperty("items").EnumerateArray().ToDictionary(i=>i.GetProperty("ItemId").GetInt64(),i=>i.GetProperty("Code").GetString()!);
        var lines=kit.GetProperty("Lines").EnumerateArray().Select(l=>{
            var id=l.GetProperty("ItemId").GetInt64();Assert.Equal(expected[catalog[id]],l.GetProperty("Target").GetDecimal());
            return new SupplyIssueQuantity(id,l.GetProperty("Quantity").GetDecimal());}).ToArray();
        Assert.Equal(9,lines.Length);
        var input=new PersonalMaterialRequest(f.Branch,preview.GetProperty("warehouseId").GetInt64(),lines,"Client reason ignored",Guid.NewGuid(),true,kit.GetProperty("Version").GetString());
        Assert.Equal("INITIAL_KIT_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{KitVersion="old"},Ct))).Code);
        Assert.Equal("INITIAL_KIT_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{Items=lines.Select((l,n)=>n==0?l with{Quantity=l.Quantity+1}:l).ToArray()},Ct))).Code);
        var result=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct));
        Assert.True(JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal("INITIAL_MATERIAL_REQUEST_PENDING",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{OperationKey=Guid.NewGuid()},Ct))).Code);
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{Reason="Different payload"},Ct))).Code);
        var doc=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==result.GetProperty("documentId").GetInt64());
        Assert.Equal("PENDING_APPROVAL",doc.Status);Assert.Equal("Yêu cầu cấp vật tư phục vụ công việc buồng phòng đầu ca.",doc.Reason);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(balances,await f.Db.StaffSupplyBalances.CountAsync());
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsRoutingRejectsMaintenanceAndInvalidCoordinationWithoutDocuments()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct));
        var rows=options.GetProperty("items").EnumerateArray().ToArray();
        Assert.Equal(24,rows.Length);Assert.Equal(13,rows.Count(i=>i.GetProperty("purpose").GetString()=="PERSONAL"));
        Assert.Equal(6,rows.Count(i=>i.GetProperty("purpose").GetString()=="LINEN"));Assert.Equal(5,rows.Count(i=>i.GetProperty("purpose").GetString()=="ROOM"));
        var count=await f.Db.InventoryDocuments.CountAsync();var movements=await f.Db.StockMovements.CountAsync();
        var maintenance=await (from i in f.Db.InventoryItems join c in f.Db.ReferenceValues on i.CategoryId equals c.ReferenceId
            where c.Code=="MAINTENANCE"&&i.IsActive select i.ItemId).ToArrayAsync();Assert.Equal(6,maintenance.Length);
        foreach(var item in maintenance)
            Assert.Equal("MATERIAL_ITEM_NOT_ELIGIBLE",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(new(f.Branch,f.Warehouse,[new(item,1)],"Maintenance not housekeeping",Guid.NewGuid(),false),Ct))).Code);
        foreach(var row in rows.Where(i=>i.GetProperty("purpose").GetString()!="PERSONAL"))
            Assert.Equal(row.GetProperty("purpose").GetString()=="LINEN"?"MATERIAL_COORDINATION_RECIPIENT_REQUIRED":"ROOM_REPORT_REQUIRES_ASSIGNED_WORK",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(new(f.Branch,f.Warehouse,[new(row.GetProperty("ItemId").GetInt64(),1)],"No authorized recipient",Guid.NewGuid(),false),Ct,f.Work))).Code);
        Assert.Equal(count,await f.Db.InventoryDocuments.CountAsync());Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
        var slipper=rows.Single(i=>i.GetProperty("Code").GetString()=="RM-SLIPPER");
        Assert.Equal("PERSONAL",slipper.GetProperty("purpose").GetString());
        var created=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(new(f.Branch,f.Warehouse,
            [new(slipper.GetProperty("ItemId").GetInt64(),2)],"Disposable spare needed",Guid.NewGuid(),false),Ct));
        var doc=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==created.GetProperty("documentId").GetInt64());
        Assert.Null(doc.ReceivingRoomId);Assert.Equal("MATERIAL_REQUEST",doc.Kind);
        Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsGenericDocumentCannotBypassLifecycleRouting()
    {
        await using var f=await Open();await PersonalDuty(f);
        var created=(ResourceDto)await f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",await f.Department(),f.Warehouse,null,null,null,null,"Generic request routing check",null),Ct);
        var id=Convert.ToInt64(created.Fields["documentId"]);
        var document=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        var prohibited=await (from i in f.Db.InventoryItems join c in f.Db.ReferenceValues on i.CategoryId equals c.ReferenceId
            join p in f.Db.ItemLifecycleProfiles on i.ItemId equals p.ItemId
            where i.IsActive&&p.BranchId==f.Branch&&(c.Code=="MAINTENANCE"||c.Code=="LINEN"||c.Code=="ROOM_SPARE"&&p.Classification=="REUSABLE")
            select new{i.ItemId,i.BaseUnitId}).ToArrayAsync();
        Assert.Equal(17,prohibited.Length);
        foreach(var item in prohibited)
            Assert.Equal("MATERIAL_ITEM_NOT_ELIGIBLE",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Line(id,null,
                new(Convert.ToBase64String(document.RowVersion),item.ItemId,item.BaseUnitId,1,null,null),Ct))).Code);
        Assert.False(await f.Db.InventoryDocumentLines.AnyAsync(l=>l.DocumentId==id));
        // A pre-existing draft must also be revalidated when submitted.
        var old=prohibited[0];
        f.Db.InventoryDocumentLines.Add(new(){BranchId=f.Branch,DocumentId=id,LineNo=1,ItemId=old.ItemId,UnitId=old.BaseUnitId,
            ConversionFactor=1,ActualQty=1,RequestedQty=1});await f.Db.SaveChangesAsync();
        Assert.Equal("MATERIAL_ITEM_NOT_ELIGIBLE",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Act(id,"submit",
            new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid()),Ct))).Code);
        Assert.Equal("DRAFT",document.Status);
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalMaterialsMixedCoordinationPreservesInventoryAndReplaysAllGroups()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        Assert.Equal(1,await f.Db.Database.SqlQueryRaw<int>("SELECT COUNT(*) AS Value FROM sys.extended_properties WHERE class=0 AND name='HotelOpsHousekeepingCycle' AND CONVERT(nvarchar(20),value)='1.0.0'").SingleAsync());
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct));
        var rows=options.GetProperty("items").EnumerateArray().ToArray();
        var lines=new[]{"PERSONAL","LINEN","ROOM"}.Select(p=>new SupplyIssueQuantity(rows.First(i=>i.GetProperty("purpose").GetString()==p).GetProperty("ItemId").GetInt64(),1)).ToArray();
        var context=options.GetProperty("coordination");
        // This integrated fixture must supply a real assigned room and independent on-duty recipients.
        var room=JsonSerializer.SerializeToElement(await service.AssignedMaterialRooms(f.Branch,Ct)).EnumerateArray().First();
        var keeper=context.GetProperty("linenRecipients").EnumerateArray().First();
        var input=new PersonalMaterialRequest(f.Branch,options.GetProperty("warehouseId").GetInt64(),lines,"Mixed coordination integration",Guid.NewGuid(),false,
            RoomWorkId:room.GetProperty("WorkId").GetInt64(),LinenRecipientId:keeper.GetProperty("UserId").GetInt64());
        var movement=await f.Db.StockMovements.CountAsync();var positions=await f.Db.ReusablePositions.SumAsync(p=>p.Quantity);
        var balances=await f.Db.StaffSupplyBalances.CountAsync();var documents=await f.Db.InventoryDocuments.CountAsync();var works=await f.Db.WorkItems.CountAsync();
        Assert.Equal("ROOM_REPORT_REQUIRES_ASSIGNED_WORK",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{RoomWorkId=long.MaxValue},Ct,f.Work))).Code);
        Assert.Equal(documents,await f.Db.InventoryDocuments.CountAsync());Assert.Equal(works,await f.Db.WorkItems.CountAsync());
        var result=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct,f.Work));
        Assert.Equal(3,result.GetProperty("groups").GetArrayLength());
        var repeated=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct,f.Work));
        Assert.True(repeated.GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(result.GetProperty("groups").GetRawText(),repeated.GetProperty("groups").GetRawText());
        Assert.Equal(documents+2,await f.Db.InventoryDocuments.CountAsync());Assert.Equal(works+1,await f.Db.WorkItems.CountAsync());
        Assert.Equal(movement,await f.Db.StockMovements.CountAsync());Assert.Equal(positions,await f.Db.ReusablePositions.SumAsync(p=>p.Quantity));
        Assert.Equal(balances,await f.Db.StaffSupplyBalances.CountAsync());
    }

    [PersonalKitDatabaseFact]
    public async Task PersonalKitAuthoritativePreviewRejectsTamperingAndReplaysWithoutStock()
    {
        await using var f=await Open();
        Assert.Equal(1,await f.Db.Database.SqlQueryRaw<int>("SELECT COUNT(*) AS Value FROM sys.extended_properties WHERE class=0 AND name='HotelOpsHousekeepingCycle' AND CONVERT(nvarchar(20),value)='1.0.0'").SingleAsync());
        await PersonalDuty(f);var service=PersonalRequests(f);
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct,initial:true));
        var kit=options.GetProperty("kit");
        var lines=kit.GetProperty("Lines").EnumerateArray().Where(l=>l.GetProperty("Quantity").GetDecimal()>0)
            .Select(l=>new SupplyIssueQuantity(l.GetProperty("ItemId").GetInt64(),l.GetProperty("Quantity").GetDecimal())).ToArray();
        Assert.NotEmpty(lines);
        var input=new PersonalMaterialRequest(f.Branch,options.GetProperty("warehouseId").GetInt64(),lines,"Client reason is not authoritative",Guid.NewGuid(),true,kit.GetProperty("Version").GetString());
        var stock=await f.Db.StockMovements.CountAsync();var allocations=await f.Db.StaffSupplyAllocations.CountAsync();
        Assert.Equal("INITIAL_KIT_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{KitVersion="stale"},Ct))).Code);
        var tampered=lines.Select((l,index)=>index==0?l with{Quantity=l.Quantity+1}:l).ToArray();
        Assert.Equal("INITIAL_KIT_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{Items=tampered},Ct))).Code);
        var result=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct));
        var id=result.GetProperty("documentId").GetInt64();
        Assert.Equal("Yêu cầu cấp vật tư phục vụ công việc buồng phòng đầu ca.",(await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id)).Reason);
        Assert.True(JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal("INITIAL_MATERIAL_REQUEST_PENDING",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{OperationKey=Guid.NewGuid()},Ct))).Code);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(allocations,await f.Db.StaffSupplyAllocations.CountAsync());
    }

    private static Task<decimal> PersonalPipeline(RequestWorkflowService service,long branch,long item)=>(Task<decimal>)
        typeof(RequestWorkflowService).GetMethod("PersonalOutstanding",System.Reflection.BindingFlags.Instance|System.Reflection.BindingFlags.NonPublic)!
            .Invoke(service,[branch,item,Ct])!;

    [V3DatabaseFact]
    public async Task PersonalMaterialsOutstandingDoesNotDoubleCountPartialApprovalAndPostedIssue()
    {
        await using var f=await Open();await PersonalDuty(f);
        var service=PersonalRequests(f);
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct));
        var item=options.GetProperty("items").EnumerateArray().First(i=>i.GetProperty("Code").GetString()=="DEMO-ITEM-5");
        var itemId=item.GetProperty("ItemId").GetInt64();
        var before=await PersonalPipeline(service,f.Branch,itemId);
        var stock=await f.Db.StockMovements.CountAsync();
        var input=new PersonalMaterialRequest(f.Branch,item.GetProperty("WarehouseId").GetInt64(),[new(itemId,6)],"Need gloves for assigned work",Guid.NewGuid(),Initial:false);
        var created=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct));
        var id=created.GetProperty("documentId").GetInt64();
        var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==id);
        Assert.Equal(before+6,await PersonalPipeline(service,f.Branch,itemId));
        await f.Login("STOREKEEPER");
        await f.Documents.Act(id,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(line.LineId,4)]),Ct);
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());
        Assert.Equal(before+4,await PersonalPipeline(service,f.Branch,itemId));
        var derived=(ResourceDto)await f.Documents.Derive(id,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Partial physical issue",[new(line.LineId,2)]),Ct);
        var issueId=Convert.ToInt64(derived.Fields["documentId"]);
        var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==issueId);
        // Keep the persisted draft inside the fixture duty clock; issuance now credits that active duty.
        issue.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync();
        await f.Documents.Act(issueId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
        // Two approved/unissued remain outstanding; the two issued units are already held.
        Assert.Equal(before+2,await PersonalPipeline(service,f.Branch,itemId));
        Assert.Equal(stock+1,await f.Db.StockMovements.CountAsync());
    }

    // Reuse a baseline duty in the isolated V3 fixture, without migrations or permission seeding.
    // Only the selected service contract is exercised; this is not an integrated host/dispatch test.
    private static async Task PersonalDuty(Fixture f)
    {
        var user=await f.Login("HK_STAFF");
        var duty=await (from a in f.Db.WorkdayAssignments join s in f.Db.WorkdayShifts on a.ShiftId equals s.ShiftId
            where a.UserId==user&&s.BranchId==f.Branch&&a.Status=="WORKING"&&a.StartedAt!=null&&a.EndedAt==null
            orderby a.AssignmentId select new{a.StartedAt}).FirstAsync();
        f.Clock=new Clock(duty.StartedAt!.Value.AddMinutes(1));
        await f.Login("HK_STAFF");
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsZeroHoldingsCanRequestAdditionalAndRetryWithoutIssuance()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        Assert.False(await f.Db.StaffSupplyAllocations.AnyAsync(a=>a.UserId==f.Actor.Id));
        var stock=await f.Db.StockMovements.SumAsync(m=>m.SignedBaseQty);
        var count=await f.Db.InventoryDocuments.CountAsync();
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct));
        Assert.Equal(5,options.GetProperty("categories").GetArrayLength());
        Assert.Equal(24,options.GetProperty("items").GetArrayLength());
        Assert.DoesNotContain(options.GetProperty("items").EnumerateArray(),i=>i.GetProperty("CategoryCode").GetString()=="MAINTENANCE");
        Assert.Equal(count,await f.Db.InventoryDocuments.CountAsync());
        Assert.Equal(stock,await f.Db.StockMovements.SumAsync(m=>m.SignedBaseQty));
        var item=options.GetProperty("items").EnumerateArray().First(i=>i.GetProperty("purpose").GetString()=="PERSONAL");
        var input=new PersonalMaterialRequest(f.Branch,item.GetProperty("WarehouseId").GetInt64(),[new(item.GetProperty("ItemId").GetInt64(),2)],"Additional personal materials",Guid.NewGuid(),Initial:false);
        var result=JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct));
        var id=result.GetProperty("documentId").GetInt64();
        var doc=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id);
        Assert.Equal("MATERIAL_REQUEST",doc.Kind);Assert.Equal("PENDING_APPROVAL",doc.Status);Assert.Null(doc.ReceivingRoomId);
        Assert.Equal(f.Actor.Id,doc.CreatedBy);Assert.Null(doc.SourceWorkId);
        var notices=await f.Db.Notifications.Where(n=>n.DocumentId==id).ToArrayAsync();
        Assert.NotEmpty(notices);
        Assert.All(notices.GroupBy(n=>n.RecipientUserId),g=>Assert.Single(g));
        Assert.False(await f.Db.StaffSupplyAllocations.AnyAsync(a=>a.UserId==f.Actor.Id));
        Assert.Equal(stock,await f.Db.StockMovements.SumAsync(m=>m.SignedBaseQty));
        Assert.True(JsonSerializer.SerializeToElement(await service.RequestPersonalMaterials(input,Ct)).GetProperty("alreadyApplied").GetBoolean());
        Assert.Equal(count+1,await f.Db.InventoryDocuments.CountAsync());
        Assert.Equal("IDEMPOTENCY_KEY_REUSED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(input with{Reason="Changed uncertain payload"},Ct))).Code);
        await service.RequestPersonalMaterials(input with{Initial=false,OperationKey=Guid.NewGuid()},Ct);
        Assert.Equal(count+2,await f.Db.InventoryDocuments.CountAsync());
        var history=JsonSerializer.SerializeToElement(await service.PersonalMaterialHistory(f.Branch,1,Ct));
        Assert.Contains(history.GetProperty("items").EnumerateArray(),d=>d.GetProperty("DocumentId").GetInt64()==id);
        var historyLine=history.GetProperty("items").EnumerateArray().Single(d=>d.GetProperty("DocumentId").GetInt64()==id).GetProperty("lines")[0];
        Assert.False(string.IsNullOrWhiteSpace(historyLine.GetProperty("unit").GetString()));
        Assert.Equal(2,historyLine.GetProperty("requested").GetDecimal());Assert.Equal(0,historyLine.GetProperty("issued").GetDecimal());
        Assert.Equal(stock,await f.Db.StockMovements.SumAsync(m=>m.SignedBaseQty));
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsRejectRoleBranchAndInactiveAccountWithoutRelaxingAccess()
    {
        await using var f=await Open();await PersonalDuty(f);
        var other=await f.Db.Branches.Where(b=>b.BranchId!=f.Branch&&b.IsActive).Select(b=>b.BranchId).FirstAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RefillOptions(other,Ct))).Status);
        var otherEmployee=await f.Db.Users.Where(u=>u.UserId!=f.Actor.Id&&u.AccountStatus=="ACTIVE").Select(u=>u.UserId).FirstAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.List(f.Branch,otherEmployee,Ct))).Status);
        var user=await f.Db.Users.SingleAsync(u=>u.UserId==f.Actor.Id);user.AccountStatus="LOCKED";await f.Db.SaveChangesAsync();
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RefillOptions(f.Branch,Ct))).Status);
        await f.Login("MAINTENANCE_STAFF");
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RefillOptions(f.Branch,Ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RequestPersonalMaterials(new(f.Branch,f.Warehouse,[new(1,1)],"Denied housekeeping route",Guid.NewGuid()),Ct))).Status);
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsRequireCurrentDutyAndRejectRoomDestinationForOrdinaryStaff()
    {
        await using var f=await Open();await PersonalDuty(f);
        var now=f.Clock.GetUtcNow().UtcDateTime;f.Clock=new Clock(now.AddDays(2));await f.Login("HK_STAFF");
        Assert.Equal("ACTIVE_SHIFT_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>PersonalRequests(f).RefillOptions(f.Branch,Ct))).Code);
        f.Clock=new Clock(now);await f.Login("HK_STAFF");
        var department=await f.Department();var room=await f.Room();
        Assert.Equal("ROOM_ALLOCATION_CREATOR_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",department,f.Warehouse,null,null,null,null,"Not personal materials",null,ReceivingRoomId:room),Ct))).Code);
    }

    [V3DatabaseFact]
    public async Task PersonalMaterialsRejectForeignWarehouseAndFractionalReusableAndPreserveCatalog()
    {
        await using var f=await Open();await PersonalDuty(f);var service=PersonalRequests(f);
        var options=JsonSerializer.SerializeToElement(await service.RefillOptions(f.Branch,Ct));
        var reusable=options.GetProperty("items").EnumerateArray().First(i=>i.GetProperty("Classification").GetString()=="REUSABLE"&&i.GetProperty("purpose").GetString()=="PERSONAL");
        var count=await f.Db.InventoryDocuments.CountAsync();
        var foreign=await f.Db.Warehouses.Where(w=>w.BranchId!=f.Branch&&w.IsActive).Select(w=>w.WarehouseId).FirstAsync();
        var request=new PersonalMaterialRequest(f.Branch,foreign,[new(reusable.GetProperty("ItemId").GetInt64(),1)],"Invalid warehouse scope",Guid.NewGuid(),Initial:false);
        Assert.Equal("MATERIAL_WAREHOUSE_CHANGED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(request,Ct))).Code);
        request=request with{WarehouseId=reusable.GetProperty("WarehouseId").GetInt64(),Items=[new(reusable.GetProperty("ItemId").GetInt64(),1.5m)],OperationKey=Guid.NewGuid()};
        Assert.Equal("SUPPLY_WHOLE_QUANTITY_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(request,Ct))).Code);
        request=request with{Items=[],OperationKey=Guid.NewGuid()};
        Assert.Equal("INVALID_REQUEST_QUANTITIES",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(request,Ct))).Code);
        var rid=reusable.GetProperty("ItemId").GetInt64();
        foreach(var invalid in new IReadOnlyList<SupplyIssueQuantity>[] { [new(rid,0)], [new(rid,1),new(rid,1)], [new(rid,0.00001m)] })
            Assert.Equal("INVALID_REQUEST_QUANTITIES",(await Assert.ThrowsAsync<ApiException>(()=>service.RequestPersonalMaterials(request with{Items=invalid,OperationKey=Guid.NewGuid()},Ct))).Code);
        Assert.Equal(count,await f.Db.InventoryDocuments.CountAsync());
        await f.Login("STOREKEEPER");
        var stock=JsonSerializer.SerializeToElement(await new InsightService(f.Db,f.Access,f.Actor,f.Clock,f.Notifications).Stock(f.Branch,Ct));
        var rows=stock.EnumerateArray().ToArray();
        Assert.Equal(30,rows.Select(r=>r.GetProperty("ItemId").GetInt64()).Distinct().Count());
        Assert.Equal(5,rows.Select(r=>r.GetProperty("CategoryId").GetInt64()).Distinct().Count());
        Assert.All(rows,r=>Assert.False(string.IsNullOrWhiteSpace(r.GetProperty("CategoryCode").GetString())));
    }
}
