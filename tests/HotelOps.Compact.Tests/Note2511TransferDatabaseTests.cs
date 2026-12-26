using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class Note2511TransferDatabaseTests
{
    private sealed class Context:IHttpContextAccessor { public HttpContext? HttpContext {get;set;} }
    private sealed class Clock(DateTime instant):TimeProvider { public override DateTimeOffset GetUtcNow()=>new(instant,TimeSpan.Zero); }
    [V3DatabaseFact]
    public async Task SourceManagerApprovesAndPartialReceiptKeepsShortageInTransit()
    {
        var connection=Environment.GetEnvironmentVariable("HOTELOPS_V3_TEST")??Environment.GetEnvironmentVariable("HOTELOPS_NOTE2511_TEST")!;
        Assert.Matches("^(?:HotelOpsCompactV3Test[0-9]+|HotelOpsCompactDispatchTest202612062008|HotelOpsCompactWorkdayTestNote2511260145)$",new SqlConnectionStringBuilder(connection).InitialCatalog);
        await using var db=new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>().UseSqlServer(connection).Options);
        using var limit=new CancellationTokenSource(TimeSpan.FromMinutes(4));var ct=limit.Token;
        await using var tx=await db.Database.BeginTransactionAsync(ct);
        var warehouses=await db.Warehouses.Where(w=>w.IsActive).OrderBy(w=>w.BranchId).ToArrayAsync(ct);
        var source=warehouses[0];var target=warehouses.First(w=>w.BranchId!=source.BranchId);
        var now=new DateTime(2026,12,9,2,10,0,DateTimeKind.Utc);
        async Task<(DocumentService Documents, HttpContext Http)> Service(string role,long branch)
        {
            var user=await (from ur in db.UserRoles join r in db.Roles on ur.RoleId equals r.RoleId join u in db.Users on ur.UserId equals u.UserId
                where r.Code==role&&r.IsActive&&ur.BranchId==branch&&ur.RevokedAt==null&&u.AccountStatus=="ACTIVE"&&u.EmploymentStatus=="ACTIVE"&&u.DeletedAt==null
                select u).FirstAsync(ct);
            if(role=="STOREKEEPER"){
                var shift=await (from s in db.WorkdayShifts join r in db.Roles on s.RoleId equals r.RoleId
                    where s.BranchId==branch&&s.IsActive&&r.Code==role&&s.StartMinute<=550&&s.EndMinute>550
                      &&db.Memberships.Any(m=>m.UserId==user.UserId&&m.BranchId==branch&&m.DepartmentId==s.DepartmentId&&m.Kind=="EMPLOYMENT"&&m.ValidTo==null)
                    select s).FirstAsync(ct);
                foreach(var old in await db.WorkdayAssignments.Where(a=>a.UserId==user.UserId&&a.Status=="WORKING").ToArrayAsync(ct)){
                    old.Status="ENDED";old.EndedAt=old.StartedAt;
                }
                await db.SaveChangesAsync(ct);
                db.WorkdayAssignments.Add(new WorkdayAssignment{ShiftId=shift.ShiftId,UserId=user.UserId,WorkDate=new(2026,12,9),Status="WORKING",StartedAt=now,CreatedAt=now,CreatedBy=user.UserId});
            }
            var session=new UserSession{UserId=user.UserId,TokenHash=RandomNumberGenerator.GetBytes(32),SecurityStamp=user.SecurityStamp,CreatedAt=now,ExpiresAt=now.AddHours(2)};
            db.UserSessions.Add(session);await db.SaveChangesAsync(ct);
            var http=new DefaultHttpContext{User=new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier,user.UserId.ToString()),new Claim("session_id",session.SessionId.ToString())],"fixture"))};
            http.Request.Method="POST";http.Request.Path="/api/v2/documents";
            var actor=new Actor(new Context{HttpContext=http});var clock=new Clock(now);var access=new Access(db,actor,clock);var atomic=new Atomic(db);var audit=new Audit(db,actor,clock);
            return (new DocumentService(db,access,actor,atomic,audit,clock,new NotificationService(db,actor,access,atomic,clock)),http);
        }
        var (sender,senderHttp)=await Service("STOREKEEPER",source.BranchId);
        var (receiver,receiverHttp)=await Service("STOREKEEPER",target.BranchId);
        var (sourceManager,_)=await Service("OPERATION_MANAGER",source.BranchId);
        var (destinationManager,_)=await Service("OPERATION_MANAGER",target.BranchId);
        var batch=await db.StockBatches.FirstAsync(b=>b.WarehouseId==source.WarehouseId&&b.Status=="READY"&&b.WarehouseQuantity-b.ReservedQuantity>=4
            &&(b.ExpiresOn==null||b.ExpiresOn>new DateOnly(2026,12,9))
            &&db.ItemLifecycleProfiles.Any(p=>p.BranchId==source.BranchId&&p.ItemId==b.ItemId&&p.Classification=="CONSUMABLE"&&p.ExpiryPolicy!="UNKNOWN"),ct);
        var item=await db.InventoryItems.SingleAsync(i=>i.ItemId==batch.ItemId,ct);
        async Task<decimal> Stock(long warehouse)=>await db.StockMovements.Where(m=>m.WarehouseId==warehouse&&m.ItemId==item.ItemId).SumAsync(m=>m.SignedBaseQty,ct);
        var sourceBefore=await Stock(source.WarehouseId);var destinationBefore=await Stock(target.WarehouseId);
        var resource=(ResourceDto)await destinationManager.Create(new(source.BranchId,"TRANSFER_REQUEST",null,source.WarehouseId,target.WarehouseId,null,null,null,"Đèn ngủ bổ sung",null,DestinationBranchId:target.BranchId),ct);
        var root=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==Convert.ToInt64(resource.Fields["documentId"]),ct);
        foreach(var search in new[]{"den ngu"," Đèn ngủ ","DEn NGU","đèn ngủ".Normalize(System.Text.NormalizationForm.FormD)}){
            var matches=(PageDto<ResourceDto>)await sender.List(source.BranchId,"TRANSFER_REQUEST",1,1,ct,search:search);
            Assert.Equal(root.DocumentId,Convert.ToInt64(matches.Items.Single().Fields["documentId"]));
        }
        async Task<JsonElement> Choices(DocumentService keeper, long branchId) =>
            JsonSerializer.SerializeToElement(await keeper.TransferDestinations(branchId,ct), JsonSerializerOptions.Web);
        bool Offered(JsonElement choices) => choices.GetProperty("requests").EnumerateArray()
            .Any(r=>r.GetProperty("documentId").GetInt64()==root.DocumentId);
        await destinationManager.Line(root.DocumentId,null,new(Convert.ToBase64String(root.RowVersion),item.ItemId,item.BaseUnitId,6,null,null),ct);
        ActionRequest Action(InventoryDocument document)=>new(Convert.ToBase64String(document.RowVersion),Guid.NewGuid(),"Isolated transfer verification");
        await destinationManager.Act(root.DocumentId,"submit",Action(root),ct);
        var pending=await Choices(sender,source.BranchId);
        var remote=pending.GetProperty("warehouses").EnumerateArray().Single(w=>w.GetProperty("warehouseId").GetInt64()==target.WarehouseId);
        Assert.Equal(target.Name,remote.GetProperty("name").GetString());
        Assert.Equal(3,remote.EnumerateObject().Count());
        Assert.False(Offered(pending));
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>sender.TransferDestinations(target.BranchId,ct))).Status);
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>destinationManager.Act(root.DocumentId,"approve",Action(root),ct))).Status);
        var pendingDecision = await TransferDetail(sourceManager,root,"PENDING_APPROVAL");
        Assert.True(pendingDecision.GetProperty("transfer").GetProperty("canApprove").GetBoolean());
        Assert.False(pendingDecision.GetProperty("transfer").GetProperty("canCancel").GetBoolean());
        var requestedLine = await db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==root.DocumentId,ct);
        await sourceManager.Act(root.DocumentId,"approve",Action(root) with { ApprovedLines = [new(requestedLine.LineId, 4)] },ct);
        var approvedDetail = await TransferDetail(destinationManager,root,"APPROVED");
        var approvedLine = approvedDetail.GetProperty("transfer").GetProperty("progress")[0];
        Assert.Equal(6,approvedLine.GetProperty("requestedQuantity").GetDecimal());
        Assert.Equal(4,approvedLine.GetProperty("approvedQuantity").GetDecimal());
        Assert.True(approvedDetail.GetProperty("transfer").GetProperty("canCancel").GetBoolean());
        Assert.True(await db.Notifications.AnyAsync(n=>n.DocumentId==root.DocumentId &&
            n.Title.Contains("#"+root.DocumentId) && n.Title.Contains("Đã duyệt"),ct));
        Assert.True(Offered(await Choices(sender,source.BranchId)));
        Assert.False(Offered(await Choices(receiver,target.BranchId)));
        async Task CheckShift(HttpContext http, long id, DeriveDocumentRequest request, bool allowed)
        {
            http.Request.Path = $"/api/v2/documents/{id}/derive";
            var action = new ActionContext(http, new RouteData(), new ActionDescriptor());
            var args = new Dictionary<string, object?> { ["id"] = id, ["request"] = request };
            var context = new ActionExecutingContext(action, [], args, new object());
            var actor = new Actor(new Context { HttpContext = http });
            var clock = new Clock(now);
            var filter = new ShiftCommandFilter(db, actor, clock, new ShiftExpiryService(db, new Atomic(db), clock));
            var called = false;
            Task Invoke() => filter.OnActionExecutionAsync(context, () =>
            {
                called = true;
                return Task.FromResult(new ActionExecutedContext(action, context.Filters, context.Controller));
            });
            if (allowed)
                await Invoke();
            else
            {
                var error = await Assert.ThrowsAsync<ApiException>(Invoke);
                Assert.Equal(403, error.Status);
                Assert.Equal("ACTIVE_SHIFT_REQUIRED", error.Code);
            }
            Assert.Equal(allowed, called);
        }
        async Task<InventoryDocument> Derive(DocumentService service,InventoryDocument parent,string kind,decimal quantity){
            var line=await db.InventoryDocumentLines.SingleAsync(l=>l.DocumentId==parent.DocumentId,ct);
            var request = new DeriveDocumentRequest(Convert.ToBase64String(parent.RowVersion),Guid.NewGuid(),kind,null,"Isolated transfer verification",[new(line.LineId,quantity)]);
            await CheckShift(senderHttp, parent.DocumentId, request, allowed: kind == "TRANSFER");
            await CheckShift(receiverHttp, parent.DocumentId, request, allowed: kind == "TRANSFER_RECEIPT");
            var result=(ResourceDto)await service.Derive(parent.DocumentId,request,ct);
            var id=Convert.ToInt64(result.Fields["documentId"]);var draft=await db.InventoryDocuments.SingleAsync(d=>d.DocumentId==id,ct);draft.CreatedAt=now;await db.SaveChangesAsync(ct);return draft;
        }
        async Task<JsonElement> TransferDetail(DocumentService service, InventoryDocument document, string expected)
        {
            var result = JsonSerializer.SerializeToElement(await service.Detail(document.DocumentId,ct), JsonSerializerOptions.Web);
            Assert.Equal(expected,result.GetProperty("transfer").GetProperty("workflowStatus").GetString());
            Assert.Equal(expected,result.GetProperty("document").GetProperty("fields").GetProperty("workflowStatus").GetString());
            return result;
        }
        async Task<ResourceDto> History(InventoryDocument document, string expected)
        {
            var page = (PageDto<ResourceDto>)await sender.List(source.BranchId,document.Kind,1,25,ct,search:document.DocumentNo);
            var row = page.Items.Single(r=>Convert.ToInt64(r.Fields["documentId"])==document.DocumentId);
            Assert.Equal(expected,row.Fields["workflowStatus"]);
            Assert.Equal(source.Name,row.Fields["sourceWarehouse"]);
            Assert.Equal(target.Name,row.Fields["destinationWarehouse"]);
            var creator = await db.Users.Where(u=>u.UserId==document.CreatedBy).Select(u=>u.FullName).SingleAsync(ct);
            Assert.Equal(creator,row.Fields["creator"]);
            return row;
        }
        static string[] Derivations(JsonElement detail) =>
            detail.GetProperty("inventory").GetProperty("derivations").Deserialize<string[]>()!;

        var competingDraft=await Derive(sender,root,"TRANSFER",4);
        var shipment=await Derive(sender,root,"TRANSFER",4);
        await History(root,"PREPARING");
        Assert.True((await TransferDetail(sender,shipment,"DRAFT")).GetProperty("inventory").GetProperty("canPost").GetBoolean());
        Assert.False((await TransferDetail(receiver,shipment,"DRAFT")).GetProperty("inventory").GetProperty("canPost").GetBoolean());
        Assert.Equal(403,(await Assert.ThrowsAsync<ApiException>(()=>receiver.Act(shipment.DocumentId,"post",Action(shipment),ct))).Status);
        await sender.Act(shipment.DocumentId,"post",Action(shipment),ct);
        Assert.False((await TransferDetail(sender,competingDraft,"DRAFT")).GetProperty("inventory").GetProperty("canPost").GetBoolean());
        Assert.False((await TransferDetail(destinationManager,root,"IN_TRANSIT")).GetProperty("transfer").GetProperty("canCancel").GetBoolean());
        Assert.False(Offered(await Choices(sender,source.BranchId)));
        Assert.DoesNotContain("TRANSFER",Derivations(await TransferDetail(sender,root,"IN_TRANSIT")));
        var receipt=await Derive(receiver,shipment,"TRANSFER_RECEIPT",2);var post=Action(receipt);
        await History(shipment,"IN_TRANSIT");
        await receiver.Act(receipt.DocumentId,"post",post,ct);
        Assert.Equal(sourceBefore-4,await Stock(source.WarehouseId));Assert.Equal(destinationBefore+2,await Stock(target.WarehouseId));
        var movements=await db.StockMovements.CountAsync(ct);
        Assert.Equal(409,(await Assert.ThrowsAsync<ApiException>(()=>receiver.Act(receipt.DocumentId,"post",post,ct))).Status);
        Assert.Equal(movements,await db.StockMovements.CountAsync(ct));
        await History(receipt,"POSTED");
        await History(root,"IN_TRANSIT");
        var partial = await History(shipment,"PARTIALLY_RECEIVED");
        Assert.Equal("IN_TRANSIT",partial.Fields["recordedStatus"]);
        Assert.Equal("PARTIALLY_RECEIVED",partial.Fields["status"]);
        var detail=await TransferDetail(receiver,shipment,"PARTIALLY_RECEIVED");
        Assert.Contains("TRANSFER_RECEIPT",Derivations(detail));
        var progress=detail.GetProperty("transfer").GetProperty("progress")[0];
        Assert.Equal(4,progress.GetProperty("shippedQuantity").GetDecimal());Assert.Equal(2,progress.GetProperty("receivedQuantity").GetDecimal());
        Assert.Equal(2,progress.GetProperty("pendingReconciliationQuantity").GetDecimal());
        var finalReceipt=await Derive(receiver,shipment,"TRANSFER_RECEIPT",2);
        await receiver.Act(finalReceipt.DocumentId,"post",Action(finalReceipt),ct);
        var received=await TransferDetail(receiver,shipment,"RECEIVED");
        Assert.DoesNotContain("TRANSFER_RECEIPT",Derivations(received));
        Assert.Equal("RECEIVED",(await History(shipment,"RECEIVED")).Fields["status"]);
        Assert.Equal("APPROVED",(await History(root,"COMPLETED")).Fields["status"]);
        var completePage=(PageDto<ResourceDto>)await sender.List(source.BranchId,root.Kind,1,1,ct,status:"COMPLETED",search:root.DocumentNo);
        Assert.Equal(root.DocumentId,completePage.Items.Single().Fields["documentId"]);
        var transitPage=(PageDto<ResourceDto>)await sender.List(source.BranchId,root.Kind,1,1,ct,status:"IN_TRANSIT",search:root.DocumentNo);
        Assert.Empty(transitPage.Items);
        var completed=await TransferDetail(sender,root,"COMPLETED");
        Assert.DoesNotContain("TRANSFER",Derivations(completed));
        Assert.Equal(0,completed.GetProperty("transfer").GetProperty("progress")[0].GetProperty("pendingReconciliationQuantity").GetDecimal());
        Assert.Equal(sourceBefore-4,await Stock(source.WarehouseId));
        Assert.Equal(destinationBefore+4,await Stock(target.WarehouseId));
        await tx.RollbackAsync(ct);
    }
}
