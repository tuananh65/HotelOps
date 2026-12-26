using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.FileProviders;
using System.Text.Json;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed partial class V3IntegrationTests
{
    private sealed class ExecutionEnvironment(string root) : IWebHostEnvironment
    {
        public string ApplicationName { get; set; } = "HotelOps.Api";
        public string EnvironmentName { get; set; } = "Test";
        public string ContentRootPath { get; set; } = root;
        public string WebRootPath { get; set; } = root;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
        public IFileProvider WebRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class ExecutionEvidence(bool retain=false) : IDisposable
    {
        public string Root { get; } = Path.Combine(Path.GetTempPath(),retain?"hotelops-round-aa/sql-evidence":"HotelOps-V3-execution",Guid.NewGuid().ToString("N"));
        public (WorkService Work, EvidenceService Evidence) Services(Fixture f)
        {
            var environment = new ExecutionEnvironment(Root);
            var config = new ConfigurationBuilder().AddInMemoryCollection(new Dictionary<string,string?> { ["Compact:EvidenceDirectory"] = Root }).Build();
            var requests = new RequestWorkflowService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,f.Supplies,f.Documents,f.Notifications);
            var work = new WorkService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,f.Notifications,f.Documents,new(f.Db,f.Actor,f.Clock),f.Supplies,requests,environment,config);
            return (work,new(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,work,f.Documents,environment,config,f.Clock));
        }
        public void Dispose()
        {
            if(retain){Console.WriteLine("RETAINED_SYNTHETIC_EVIDENCE="+Root);return;}
            var expected = Path.GetFullPath(Path.Combine(Path.GetTempPath(), "HotelOps-V3-execution")) + Path.DirectorySeparatorChar;
            if (!Path.GetFullPath(Root).StartsWith(expected,StringComparison.OrdinalIgnoreCase)) throw new InvalidOperationException("Unexpected evidence path");
            if (Directory.Exists(Root)) Directory.Delete(Root,true);
        }
    }

    private static ActionRequest ExecutionAction(WorkItem work,long[]? photos=null) =>
        new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),AttachmentIds:photos);

    private static async Task<ActionRequest> ExecutionCompletion(Fixture f,WorkService service,WorkItem work,long[] photos)
    {
        var preview=await service.CleaningMaterialChecklist(work.WorkId,Ct);
        // These legacy scenarios record chemical use separately. Required room
        // checklist evidence explicitly records zero additional amenities/linen.
        return ExecutionAction(work,photos) with {MaterialReport=new(preview.Version,
            preview.Lines.Select(l=>new CleaningMaterialAnswer(l.ItemId,0,true,null)).ToArray())};
    }

    private static async Task<long> ExecutionPhoto(Fixture f, EvidenceService evidence, WorkItem work)
    {
        var bytes=Convert.FromBase64String("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAQSURBVChTY/jPwPCfYRQAAAobAf8DJmCxAAAAAElFTkSuQmCC");
        using var stream=new MemoryStream(bytes);
        var result=(ResourceDto)await evidence.Upload(f.Branch,work.WorkId,null,null,new FormFile(stream,0,bytes.Length,"file","actual-execution.png") { Headers=new HeaderDictionary(),ContentType="image/png" },Ct);
        var id=Convert.ToInt64(result.Fields["attachmentId"]);
        // SQL defaults use the server wall clock; this rollback fixture runs a future shift.
        // Align only the uploaded row timestamp with its real service execution/audit clock.
        var uploaded=await f.Db.Attachments.SingleAsync(a=>a.AttachmentId==id);
        uploaded.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync();
        return id;
    }

    [V3DatabaseFact]
    public async Task ExecutionCleaningActualMaterialsPhotoAndIndependentInspection()
    {
        await using var f=await Open();using var storage=new ExecutionEvidence();
        var user=await ManualShift(f);var balance=await ReceiveFive(f);var work=await ManualCleaning(f,user,"ASSIGNED");
        var room=await f.Db.Rooms.SingleAsync(r=>r.RoomId==work.RoomId);
        room.CurrentCleaningWorkId=work.WorkId;await f.Db.SaveChangesAsync();
        var stock=await f.Db.StockMovements.CountAsync();var allocations=await f.Db.StaffSupplyAllocations.CountAsync();
        var services=storage.Services(f);
        await services.Work.Act(work.WorkId,"accept",ExecutionAction(work),Ct);
        await services.Work.Act(work.WorkId,"start",ExecutionAction(work),Ct);
        Assert.Equal("IN_PROGRESS",work.Status);
        Assert.Equal(0,balance.Used);Assert.Equal(allocations,await f.Db.StaffSupplyAllocations.CountAsync());
        await f.Supplies.RecordUse(work.WorkId,new(Guid.NewGuid(),[new(balance.BalanceId,2)],"Actual replenishment"),Ct);
        Assert.Equal("CLEANING_PHOTO_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>services.Work.Act(work.WorkId,"complete",ExecutionAction(work),Ct))).Code);
        var photo=await ExecutionPhoto(f,services.Evidence,work);var completion=await ExecutionCompletion(f,services.Work,work,[photo]);
        await services.Work.Act(work.WorkId,"complete",completion,Ct);
        await services.Work.Act(work.WorkId,"complete",completion,Ct);
        Assert.Equal("PENDING_INSPECTION",work.Status);Assert.Equal(2,balance.Used);
        Assert.False(await f.Db.WorkIntervals.AnyAsync(i=>i.WorkId==work.WorkId&&i.ClosedAt==null));
        var inspector=await f.Login("HOUSEKEEPING_SUPERVISOR");Assert.NotEqual(user,inspector);
        await f.Work.PaperInspection(work.WorkId,new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),"PASS","Independent physical inspection"),Ct);
        Assert.Equal("COMPLETED",work.Status);
        Assert.True(await f.Db.WorkItems.AnyAsync(w=>w.ParentWorkId==work.WorkId&&w.Kind=="INSPECTION"&&w.Status=="PASSED"&&w.VerifiedBy==inspector));
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(2,balance.Used);
        await f.Login("HK_STAFF");
        var returned=System.Text.Json.JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(new(Guid.NewGuid(),balance.BalanceId,2,"GOOD","Unused cleaning material"),Ct));
        Assert.Equal(stock,await f.Db.StockMovements.CountAsync());
        await f.Login("STOREKEEPER");await f.Supplies.ConfirmReturn(returned.GetProperty("returnId").GetInt64(),new(Guid.NewGuid(),2,"GOOD"),Ct);
        await f.Login("HK_STAFF");
        var day=await f.Db.WorkdayAssignments.SingleAsync(a=>a.UserId==user&&a.Status=="WORKING");
        var expiry=new ShiftExpiryService(f.Db,f.Atomic,f.Clock,f.Supplies);
        var workday=new WorkdayService(f.Db,f.Access,f.Actor,f.Atomic,f.Audit,f.Clock,expiry,f.Supplies);
        await workday.Action(day.AssignmentId,"end",new(Convert.ToBase64String(day.RowVersion),Guid.NewGuid()),Ct);
        Assert.Equal("ENDED",day.Status);
        Assert.Equal(stock+1,await f.Db.StockMovements.CountAsync());
        Assert.Equal(1,SupplyMath.Remaining(balance));
        await f.Login("STOREKEEPER");
        var returns=ABJson(await f.Supplies.Returns(f.Branch,Ct));
        var remainder=Assert.Single(returns.EnumerateArray(),r=>r.GetProperty("canConfirm").GetBoolean()
            &&r.GetProperty("balanceId").GetInt64()==balance.BalanceId);
        Assert.Equal(day.AssignmentId,remainder.GetProperty("assignmentId").GetInt64());
        var shift = await f.Db.WorkdayShifts.SingleAsync(s => s.ShiftId == day.ShiftId, Ct);
        Assert.Equal(shift.Name, remainder.GetProperty("shiftName").GetString());
        Assert.Equal(day.WorkDate.ToString("yyyy-MM-dd"), remainder.GetProperty("workDate").GetString());
        Assert.Equal(1,remainder.GetProperty("quantity").GetDecimal());
        await f.Supplies.ConfirmReturn(remainder.GetProperty("returnId").GetInt64(),new(Guid.NewGuid(),1,"GOOD"),Ct);
        Assert.Equal(2,balance.Used);
        Assert.Equal(3,balance.Returned);
        Assert.Equal(stock+2,await f.Db.StockMovements.CountAsync());
        Assert.Equal(0,SupplyMath.Remaining(balance));Assert.Equal(0,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
    }

    private static async Task<long> ExecutionMaintenanceShift(Fixture f)
    {
        var user=await f.Login("MAINTENANCE_STAFF");
        var shift=await (from s in f.Db.WorkdayShifts join r in f.Db.Roles on s.RoleId equals r.RoleId
            where s.BranchId==f.Branch&&s.IsActive&&r.Code=="MAINTENANCE_STAFF" orderby s.StartMinute select s).FirstAsync();
        var date=new DateOnly(2026,12,8);var now=ShiftExpiryService.Boundary(date,shift.StartMinute,"Asia/Ho_Chi_Minh").AddMinutes(1);f.Clock=new Clock(now);
        foreach(var day in await f.Db.WorkdayAssignments.Where(a=>a.UserId==user&&a.Status=="WORKING").ToArrayAsync()){day.Status="ENDED";day.EndedAt=day.StartedAt;}
        var pair=(await HousekeepingFloorPairs.Load(f.Db,f.Branch,Ct)).First();
        f.Db.WorkdayAssignments.Add(new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=user,WorkDate=date,Status="WORKING",StartedAt=now,CreatedAt=now,CreatedBy=user,
            FirstFloorLocationId=pair.FirstFloorLocationId,SecondFloorLocationId=pair.SecondFloorLocationId});
        await f.Db.SaveChangesAsync();await f.Login("MAINTENANCE_STAFF");return user;
    }

    [V3DatabaseFact]
    public Task ExecutionMaintenanceWithoutMaterialsRequiresPhotoAndMovesNoStock()=>ExecutionMaintenance(false);

    [V3DatabaseFact]
    public Task ExecutionMaintenanceReceivedMaterialsUsedOnceAndRemainderReturned()=>ExecutionMaintenance(true);

    private static Task<long> StockedMaintenanceItem(Fixture f) =>
        (from batch in f.Db.StockBatches
         join profile in f.Db.ItemLifecycleProfiles on new { batch.BranchId, batch.ItemId } equals new { profile.BranchId, profile.ItemId }
         join item in f.Db.InventoryItems on batch.ItemId equals item.ItemId
         join category in f.Db.ReferenceValues on item.CategoryId equals category.ReferenceId
         where batch.WarehouseId == f.Warehouse && batch.Status == "READY" && batch.WarehouseQuantity >= 5
             && profile.Classification == "CONSUMABLE" && profile.ExpiryPolicy == "NONE"
             && item.IsActive && category.Code == "MAINTENANCE" && category.IsActive
         orderby batch.ItemId
         select batch.ItemId).FirstAsync();

    [V3DatabaseFact]
    public async Task MaintenanceMaterialsSubmitOneRequestForIndependentStorekeeperApproval()
    {
        await using var f = await Open();
        var technician = await ExecutionMaintenanceShift(f);
        var work = new WorkItem
        {
            BranchId = f.Branch, DepartmentId = await f.Department(), Kind = "MAINTENANCE",
            Status = "PENDING", WorkNo = "V3EXEC-" + Guid.NewGuid().ToString("N"),
            Title = "Repair requiring multiple materials", CreatedBy = technician,
            CreatedAt = f.Clock.GetUtcNow().UtcDateTime,
            AssetId = await f.Db.Assets.Where(a => a.BranchId == f.Branch && a.IsActive).Select(a => a.AssetId).FirstAsync()
        };
        f.Db.WorkItems.Add(work);
        await f.Db.SaveChangesAsync();
        await f.Login("MAINTENANCE_SUPERVISOR");
        await f.Work.Act(work.WorkId, "assign", new(Convert.ToBase64String(work.RowVersion), Guid.NewGuid(), UserId: technician), Ct);
        await f.Login("MAINTENANCE_STAFF");
        await f.Work.Act(work.WorkId, "accept", ExecutionAction(work), Ct);
        var catalog = JsonSerializer.SerializeToElement(await f.Supplies.WorkMaterials(work.WorkId, Ct), JsonSerializerOptions.Web);
        var items = catalog.GetProperty("items").EnumerateArray().ToArray();
        Assert.All(items, row =>
        {
            Assert.Equal("MAINTENANCE", row.GetProperty("categoryCode").GetString());
            Assert.False(string.IsNullOrWhiteSpace(row.GetProperty("unit").GetString()));
        });
        var ids = items.Select(row => row.GetProperty("itemId").GetInt64()).ToArray();
        var consumable = await StockedMaintenanceItem(f);
        Assert.Contains(consumable, ids);
        var reusable = await f.Db.ItemLifecycleProfiles.Where(p => p.BranchId == f.Branch &&
            p.Classification == "REUSABLE" && ids.Contains(p.ItemId)).Select(p => p.ItemId).FirstAsync();
        var other = await (from item in f.Db.InventoryItems
                           join category in f.Db.ReferenceValues on item.CategoryId equals category.ReferenceId
                           where item.IsActive && category.Code != "MAINTENANCE"
                           select item.ItemId).FirstAsync();
        Assert.DoesNotContain(other, ids);
        async Task Reject(string code, params SupplyIssueQuantity[] lines)
        {
            var error = await Assert.ThrowsAsync<ApiException>(() =>
                f.Supplies.RequestWorkMaterials(work.WorkId, new(Guid.NewGuid(), Lines: lines), Ct));
            Assert.Equal(code, error.Code);
        }
        await Reject("INVALID_QUANTITY");
        await Reject("INVALID_QUANTITY", new SupplyIssueQuantity(consumable, 0));
        await Reject("INVALID_QUANTITY", new(consumable, 1), new(consumable, 2));
        await Reject("INTEGER_QUANTITY_REQUIRED", new SupplyIssueQuantity(reusable, 0.5m));
        await Reject("MATERIAL_ITEM_NOT_ELIGIBLE", new(consumable, 1), new(other, 1));
        var stock = await f.Db.StockMovements.CountAsync();
        var input = new WorkMaterialRequest(Guid.NewGuid(), Lines: [new(consumable, 2), new(reusable, 1)]);
        await f.Supplies.RequestWorkMaterials(work.WorkId, input, Ct);
        await f.Supplies.RequestWorkMaterials(work.WorkId, input, Ct);
        var request = await f.Db.InventoryDocuments.SingleAsync(d => d.SourceWorkId == work.WorkId);
        Assert.Equal("PENDING_APPROVAL", request.Status);
        Assert.Null(request.ApprovedBy);
        Assert.Equal(f.Warehouse, request.SourceWarehouseId);
        Assert.Equal(work.DepartmentId, request.DepartmentId);
        var saved = await f.Db.InventoryDocumentLines.Where(l => l.DocumentId == request.DocumentId).ToArrayAsync();
        Assert.Equal(2, saved.Length);
        Assert.Equal(2m, saved.Single(l => l.ItemId == consumable).RequestedQty);
        Assert.Equal(1m, saved.Single(l => l.ItemId == reusable).RequestedQty);
        var response = JsonSerializer.SerializeToElement(await f.Supplies.WorkMaterials(work.WorkId, Ct), JsonSerializerOptions.Web);
        var submitted = Assert.Single(response.GetProperty("requests").EnumerateArray());
        Assert.Equal(request.Reason, submitted.GetProperty("reason").GetString());
        var requested = submitted.GetProperty("lines").EnumerateArray().ToArray();
        Assert.Equal(2, requested.Length);
        foreach (var line in saved)
        {
            var entry = requested.Single(row => row.GetProperty("lineId").GetInt64() == line.LineId);
            var item = items.Single(row => row.GetProperty("itemId").GetInt64() == line.ItemId);
            Assert.Equal(item.GetProperty("name").GetString(), entry.GetProperty("name").GetString());
            Assert.Equal(line.RequestedQty, entry.GetProperty("quantity").GetDecimal());
        }
        var version = Convert.ToBase64String(request.RowVersion);
        var denied = await Assert.ThrowsAsync<ApiException>(() => f.Documents.Act(request.DocumentId, "approve", new(version, Guid.NewGuid()), Ct));
        Assert.Equal(403, denied.Status);
        var keeper = await f.Login("STOREKEEPER");
        Assert.True(await f.Db.Notifications.AnyAsync(n => n.DocumentId == request.DocumentId && n.RecipientUserId == keeper));
        await f.Documents.Act(request.DocumentId, "approve", new(version, Guid.NewGuid()), Ct);
        Assert.Equal("APPROVED", request.Status);
        Assert.Equal(keeper, request.ApprovedBy);
        Assert.Equal(stock, await f.Db.StockMovements.CountAsync());
    }

    private static async Task ExecutionMaintenance(bool materials)
    {
        await using var f=await Open();using var storage=new ExecutionEvidence();var user=await ExecutionMaintenanceShift(f);
        var now=f.Clock.GetUtcNow().UtcDateTime;var asset=await f.Db.Assets.FirstAsync(a=>a.BranchId==f.Branch&&a.IsActive&&a.RoomId!=null);
        var work=new WorkItem{BranchId=f.Branch,Kind="MAINTENANCE",Status="PENDING",WorkNo="V3EXEC-"+Guid.NewGuid().ToString("N"),Title="Maintenance without material",AssetId=asset.AssetId,RoomId=asset.RoomId,DepartmentId=await f.Department(),CreatedBy=user,CreatedAt=now};
        f.Db.WorkItems.Add(work);await f.Db.SaveChangesAsync();
        var supervisor=await f.Login("MAINTENANCE_SUPERVISOR");
        await f.Work.Act(work.WorkId,"assign",new(Convert.ToBase64String(work.RowVersion),Guid.NewGuid(),UserId:user),Ct);
        await f.Login("MAINTENANCE_STAFF");var services=storage.Services(f);var stock=await f.Db.StockMovements.CountAsync();var ledger=await f.Db.StaffSupplyLedgers.CountAsync();
        await services.Work.Act(work.WorkId,"accept",ExecutionAction(work),Ct);
        StaffSupplyBalance? balance=null;
        if(materials)
        {
            var item=await StockedMaintenanceItem(f);
            await Assert.ThrowsAsync<ApiException>(()=>f.Documents.Create(new(f.Branch,"MATERIAL_REQUEST",work.DepartmentId,f.Warehouse,null,null,null,null,"Unscoped request",null),Ct));
            var materialRequest=new WorkMaterialRequest(Guid.NewGuid(),f.Warehouse,await f.Department(),item,5,"Materials for repair");
            var created=System.Text.Json.JsonSerializer.SerializeToElement(await f.Supplies.RequestWorkMaterials(work.WorkId,materialRequest,Ct));
            var retry=System.Text.Json.JsonSerializer.SerializeToElement(await f.Supplies.RequestWorkMaterials(work.WorkId,materialRequest,Ct));
            Assert.True(retry.GetProperty("alreadyApplied").GetBoolean());
            var request=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==created.GetProperty("documentId").GetInt64());
            await f.Documents.Detail(request.DocumentId,Ct);
            var requested=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==request.DocumentId);
            await f.Login("STOREKEEPER");await f.Documents.Act(request.DocumentId,"approve",new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),ApprovedLines:[new(requested.LineId,5)]),Ct);
            var result=(ResourceDto)await f.Documents.Derive(request.DocumentId,new(Convert.ToBase64String(request.RowVersion),Guid.NewGuid(),"ISSUE",f.Warehouse,"Physical handover",[new(requested.LineId,5)]),Ct);
            var issue=await f.Db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(result.Fields["documentId"]));
            issue.CreatedAt=f.Clock.GetUtcNow().UtcDateTime;await f.Db.SaveChangesAsync(Ct);
            await f.Documents.Act(issue.DocumentId,"post",new(Convert.ToBase64String(issue.RowVersion),Guid.NewGuid()),Ct);
            var line=await f.Db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==issue.DocumentId);
            await f.Login("MAINTENANCE_STAFF");services=storage.Services(f);
            Assert.Equal("MATERIAL_CONSUMPTION_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>services.Work.Act(work.WorkId,"complete",ExecutionAction(work),Ct))).Code);
            await f.Supplies.RecordUse(work.WorkId,new(Guid.NewGuid(),[],"No materials received yet"),Ct);
            var received=System.Text.Json.JsonSerializer.SerializeToElement(await f.Supplies.Receive(issue.DocumentId,new(Guid.NewGuid(),[new(line.LineId,5)]),Ct));
            var allocation=received.GetProperty("allocationId").GetInt64();balance=await f.Db.StaffSupplyBalances.SingleAsync(b=>b.AllocationId==allocation);
            Assert.Contains(await f.Supplies.List(f.Branch,null,Ct),a=>a.AllocationId==allocation);
            await Assert.ThrowsAsync<ApiException>(()=>f.Supplies.List(f.Branch,supervisor,Ct));
            Assert.Equal("MATERIAL_CONSUMPTION_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>services.Work.Act(work.WorkId,"complete",ExecutionAction(work),Ct))).Code);
            var usage=new RecordMaterialUseRequest(Guid.NewGuid(),[new(balance.BalanceId,2)],"Two used in repair",Additional:true);
            await f.Supplies.RecordUse(work.WorkId,usage,Ct);await f.Supplies.RecordUse(work.WorkId,usage,Ct);
            Assert.Equal(2,balance.Used);Assert.Equal(stock+1,await f.Db.StockMovements.CountAsync());
        }
        Assert.Equal("MAINTENANCE_PHOTO_REQUIRED",(await Assert.ThrowsAsync<ApiException>(()=>services.Work.Act(work.WorkId,"complete",ExecutionAction(work),Ct))).Code);
        var photo=await ExecutionPhoto(f,services.Evidence,work);var complete=ExecutionAction(work,[photo]);
        await services.Work.Act(work.WorkId,"complete",complete,Ct);await services.Work.Act(work.WorkId,"complete",complete,Ct);
        Assert.Equal("COMPLETED",work.Status);Assert.Equal("PASS",work.Result);
        Assert.False(await f.Db.WorkAssignments.AnyAsync(a=>a.WorkId==work.WorkId&&a.AssignmentStatus=="ACTIVE"));
        if(balance==null){Assert.Equal(stock,await f.Db.StockMovements.CountAsync());Assert.Equal(ledger,await f.Db.StaffSupplyLedgers.CountAsync());}
        else
        {
            Assert.Equal(stock+1,await f.Db.StockMovements.CountAsync());Assert.Equal(2,balance.Used);
            var returned=System.Text.Json.JsonSerializer.SerializeToElement(await f.Supplies.RequestReturn(new(Guid.NewGuid(),balance.BalanceId,1,"GOOD","Unused remainder"),Ct));
            await f.Login("STOREKEEPER");await f.Supplies.ConfirmReturn(returned.GetProperty("returnId").GetInt64(),new(Guid.NewGuid(),1,"GOOD"),Ct);
            Assert.Equal(1,balance.Returned);Assert.Equal(2,await f.Db.StaffBatchBalances.Where(h=>h.BalanceId==balance.BalanceId).SumAsync(h=>h.Quantity));
            Assert.Equal(stock+2,await f.Db.StockMovements.CountAsync());
        }
    }
}
