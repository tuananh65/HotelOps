using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    private static bool TransferKind(string kind) => kind is "TRANSFER_REQUEST" or "TRANSFER" or "TRANSFER_RECEIPT";
    private static bool CrossBranch(InventoryDocument d) => d.DestinationBranchId is long destination && destination != d.BranchId;

    // The only cross-branch read exception: related transfer documents, never arbitrary stock ledgers.
    // NotificationService can call this static helper without a circular DI dependency.
    public static async Task<bool> CanReadTransfer(HotelOpsCompactDbContext db,Access access,InventoryDocument d,CancellationToken ct,
        Func<string,long,CancellationToken,Task<bool>>? allows=null,
        Func<string,long,CancellationToken,Task<bool>>? hasRole=null,
        Func<long,CancellationToken,Task<InventoryDocument?>>? document=null)
    {
        if(!TransferKind(d.Kind))return false;
        allows??=(code,branch,token)=>access.Allows(code,branch,ct:token);
        hasRole??=access.HasRole;
        document??=(id,token)=>db.InventoryDocuments.AsNoTracking().SingleOrDefaultAsync(x=>x.DocumentId==id,token);
        var source=d.Kind=="TRANSFER_RECEIPT"&&d.SourceDocumentId!=null
            ? await document(d.SourceDocumentId.Value,ct):d;
        if(source==null||(d.Kind=="TRANSFER_RECEIPT"&&d.SourceDocumentId!=null&&source.Kind!="TRANSFER"))return false;
        foreach(var branch in new[]{source.BranchId,source.DestinationBranchId??source.BranchId}.Distinct())
            if(await allows("INVENTORY_VIEW",branch,ct)
                &&(await hasRole("OPERATION_MANAGER",branch,ct)||await hasRole("STOREKEEPER",branch,ct)))return true;
        return false;
    }

    private async Task TransferAuthority(InventoryDocument d,string action,CancellationToken ct)
    {
        if(action=="read") { Output.Require(await CanReadTransfer(db,access,d,ct),"PERMISSION_DENIED",403);return; }
        if(d.Kind=="TRANSFER_REQUEST"){
            var approval=action is "approve" or "reject";
            var branch=approval?d.BranchId:d.DestinationBranchId??d.BranchId;
            await access.RequireRolePermission("OPERATION_MANAGER",approval?"TRANSFER_REQUEST_APPROVE":"TRANSFER_REQUEST_CREATE",branch,ct);
            Output.Require(approval?d.CreatedBy!=actor.Id:d.CreatedBy==actor.Id,approval?"INDEPENDENT_APPROVER_REQUIRED":"DOCUMENT_OWNER_REQUIRED",403);
            Output.Require(action is "create" or "submit" or "cancel" or "approve" or "reject","INVALID_DOCUMENT_TRANSITION",400);
        }else await access.RequireRolePermission("STOREKEEPER","STOCK_TRANSFER_POST",d.BranchId,ct);
    }

    public async Task<object> TransferCatalog(long branchId,CancellationToken ct)
    {
        await access.RequireRolePermission("OPERATION_MANAGER","TRANSFER_REQUEST_CREATE",branchId,ct);
        // Catalog deliberately exposes only names, item units and available quantities needed to request a transfer.
        var warehouses=await (from w in db.Warehouses.AsNoTracking() join b in db.Branches on w.BranchId equals b.BranchId
            where w.IsActive&&b.IsActive select new{w.WarehouseId,w.BranchId,w.Name,branchName=b.Name}).ToArrayAsync(ct);
        var ids=warehouses.Select(w=>w.WarehouseId).ToArray();
        var items=await db.InventoryItems.AsNoTracking().Where(i=>i.IsActive).Select(i=>new{i.ItemId,i.Code,i.Name,i.BaseUnitId}).ToArrayAsync(ct);
        var itemIds=items.Select(i=>i.ItemId).ToArray();
        var positions=await db.StockMovements.AsNoTracking().Where(m=>ids.Contains(m.WarehouseId)&&itemIds.Contains(m.ItemId))
            .Select(m=>new{m.WarehouseId,m.ItemId}).Union(db.InventoryPolicies.Where(p=>ids.Contains(p.WarehouseId)&&itemIds.Contains(p.ItemId)).Select(p=>new{p.WarehouseId,p.ItemId})).ToArrayAsync(ct);
        var balances=new List<object>();
        foreach(var position in positions)balances.Add(new{position.WarehouseId,position.ItemId,
            baseQty=await db.StockMovements.Where(m=>m.WarehouseId==position.WarehouseId&&m.ItemId==position.ItemId).SumAsync(m=>(decimal?)m.SignedBaseQty,ct)??0,
            minimumQty=await db.InventoryPolicies.Where(p=>p.WarehouseId==position.WarehouseId&&p.ItemId==position.ItemId).Select(p=>(decimal?)p.MinimumQty).SingleOrDefaultAsync(ct),
            availableBaseQty=await StockBatchAccounting.Available(db,position.WarehouseId,position.ItemId,clock.GetUtcNow().UtcDateTime,ct)});
        var units=await db.ReferenceValues.AsNoTracking().Where(u=>u.Kind=="UOM"&&u.IsActive)
            .Select(u=>new{u.ReferenceId,u.Name,u.BaseUnitId,u.ConversionFactor}).ToArrayAsync(ct);
        return new{warehouses,items,units,balances};
    }

    public async Task<object> TransferDestinations(long branchId, CancellationToken ct)
    {
        await access.RequireRolePermission("STOREKEEPER", "STOCK_TRANSFER_POST", branchId, ct);
        await access.Require("INVENTORY_VIEW", branchId, ct: ct);
        // Only expose destination names. Source stock and permissions stay local.
        var destinations = from w in db.Warehouses.AsNoTracking()
                           join b in db.Branches on w.BranchId equals b.BranchId
                           where w.IsActive && b.IsActive && w.BranchId != branchId
                           select new { w.WarehouseId, w.BranchId, w.Name };
        var warehouses = await destinations.OrderBy(w => w.Name).ToArrayAsync(ct);
        var dispatched = TransferMovements();
        var requests = await (
            from d in db.InventoryDocuments.AsNoTracking()
            join source in db.Warehouses on d.SourceWarehouseId equals source.WarehouseId
            join destination in destinations on d.DestinationWarehouseId equals destination.WarehouseId
            where d.Kind == "TRANSFER_REQUEST" && d.BranchId == branchId && d.DestinationBranchId == destination.BranchId
                && source.BranchId == branchId && source.IsActive
                && d.Status == "APPROVED" && d.ApprovedBy != null && d.ClosedAt == null
                && db.InventoryDocumentLines.Any(line => line.DocumentId == d.DocumentId && line.ApprovedQty > 0
                    && line.ApprovedQty * line.ConversionFactor >
                       -(dispatched.Where(m => m.SourceLineId == line.LineId).Sum(m => (decimal?)m.SignedBaseQty) ?? 0))
            orderby d.DocumentId descending
            select new { d.DocumentId, d.SourceWarehouseId, d.DestinationWarehouseId, d.DestinationBranchId, d.Reason }
        ).ToArrayAsync(ct);
        return new { warehouses, requests };
    }

    private async Task ValidateTransferCreate(CreateDocumentRequest r,CancellationToken ct)
    {
        var destination=r.DestinationBranchId??r.BranchId;
        if(r.Kind=="TRANSFER_REQUEST"){
            await access.RequireRolePermission("OPERATION_MANAGER","TRANSFER_REQUEST_CREATE",destination,ct);
            Output.Require(destination!=r.BranchId&&r.SourceWarehouseId!=null&&r.DestinationWarehouseId!=null,"CROSS_BRANCH_WAREHOUSES_REQUIRED",400);
            Output.Require(r.DepartmentId==null&&r.SourceWorkId==null&&r.SourceDocumentId==null,"TRANSFER_REQUEST_LINKS_INVALID",400);
        }else{
            await access.RequireRolePermission("STOREKEEPER","STOCK_TRANSFER_POST",r.BranchId,ct);
            if(r.Kind=="TRANSFER")
                Output.Require(r.SourceWarehouseId!=null&&r.DestinationWarehouseId!=null&&r.SourceWarehouseId!=r.DestinationWarehouseId,"WAREHOUSE_UNAVAILABLE",400);
            if(r.Kind=="TRANSFER"&&destination!=r.BranchId){
                var source=await db.InventoryDocuments.SingleOrDefaultAsync(x=>x.DocumentId==r.SourceDocumentId,ct);
                Output.Require(source!=null&&source.Kind=="TRANSFER_REQUEST"&&source.Status=="APPROVED"&&source.ApprovedBy!=null&&source.ClosedAt==null
                    &&source.BranchId==r.BranchId&&source.DestinationBranchId==destination&&source.SourceWarehouseId==r.SourceWarehouseId&&source.DestinationWarehouseId==r.DestinationWarehouseId,"APPROVED_TRANSFER_REQUEST_REQUIRED");
            }
            if(r.Kind=="TRANSFER_RECEIPT"){
                var source=await db.InventoryDocuments.SingleOrDefaultAsync(x=>x.DocumentId==r.SourceDocumentId,ct);
                Output.Require(source!=null&&source.Kind=="TRANSFER"&&source.PostedAt!=null&&source.DestinationBranchId==r.BranchId&&source.DestinationWarehouseId==r.DestinationWarehouseId
                    &&r.SourceWarehouseId==null&&destination==r.BranchId,"TRANSFER_DESTINATION_MISMATCH");
            }
        }
        Output.Require(await db.Branches.AnyAsync(b=>b.BranchId==r.BranchId&&b.IsActive,ct)
            &&await db.Branches.AnyAsync(b=>b.BranchId==destination&&b.IsActive,ct),"BRANCH_UNAVAILABLE");
    }

    private async Task ValidateTransferLines(InventoryDocument d,InventoryDocumentLine[] lines,CancellationToken ct)
    {
        Output.Require(await db.Branches.AnyAsync(b=>b.BranchId==d.BranchId&&b.IsActive,ct)
            &&await db.Branches.AnyAsync(b=>b.BranchId==d.DestinationBranchId&&b.IsActive,ct),"BRANCH_UNAVAILABLE");
        Output.Require(d.SourceWarehouseId!=null&&d.DestinationWarehouseId!=null
            &&await db.Warehouses.AnyAsync(w=>w.WarehouseId==d.SourceWarehouseId&&w.BranchId==d.BranchId&&w.IsActive,ct)
            &&await db.Warehouses.AnyAsync(w=>w.WarehouseId==d.DestinationWarehouseId&&w.BranchId==d.DestinationBranchId&&w.IsActive,ct),"WAREHOUSE_UNAVAILABLE");
        foreach(var line in lines)await ValidateTransferUnit(line,ct);
    }

    private async Task ValidateTransferApprovalStock(InventoryDocument d,InventoryDocumentLine[] lines,CancellationToken ct)
    {
        foreach(var group in lines.GroupBy(l=>l.ItemId)){
            var available=await StockBatchAccounting.Available(db,d.SourceWarehouseId!.Value,group.Key,clock.GetUtcNow().UtcDateTime,ct);
            Output.Require(group.Sum(l=>(l.ApprovedQty??0)*l.ConversionFactor)<=available,"STOCK_INSUFFICIENT");
        }
    }

    private async Task<bool> CrossBranchTransfer(InventoryDocument d,CancellationToken ct)
        => TransferKind(d.Kind)&&(CrossBranch(d)||d.Kind=="TRANSFER_RECEIPT"&&await db.InventoryDocuments.AnyAsync(x=>x.DocumentId==d.SourceDocumentId&&x.DestinationBranchId!=x.BranchId,ct));

    private async Task ValidateTransferUnit(InventoryDocumentLine line,CancellationToken ct)
    {
        var item=await db.InventoryItems.AsNoTracking().SingleOrDefaultAsync(i=>i.ItemId==line.ItemId&&i.IsActive,ct);
        var unit=await db.ReferenceValues.AsNoTracking().SingleOrDefaultAsync(u=>u.ReferenceId==line.UnitId&&u.Kind=="UOM"&&u.IsActive,ct);
        Output.Require(item!=null,"ITEM_INACTIVE");
        Output.Require(unit!=null&&(unit.ReferenceId==item!.BaseUnitId||unit.BaseUnitId==item.BaseUnitId)
            &&line.ConversionFactor==(unit.ReferenceId==item!.BaseUnitId?1:unit.ConversionFactor)&&line.ConversionFactor>0,"UNIT_MISMATCH");
    }

    private sealed class TransferMovement
    {
        public long? SourceLineId { get; init; }
        public decimal SignedBaseQty { get; init; }
    }

    private IQueryable<TransferMovement> TransferMovements() =>
        from m in db.StockMovements.AsNoTracking()
        join l in db.InventoryDocumentLines on m.LineId equals l.LineId
        join d in db.InventoryDocuments on l.DocumentId equals d.DocumentId
        where d.Kind == "TRANSFER" && d.PostedAt != null
            && !db.StockMovements.Any(r => r.ReversalOfMovementId == m.MovementId)
        select new TransferMovement { SourceLineId = l.SourceLineId, SignedBaseQty = m.SignedBaseQty };

    private async Task<decimal> TransferRemaining(InventoryDocumentLine line,CancellationToken ct)
    {
        var dispatched = await TransferMovements().Where(m => m.SourceLineId == line.LineId)
            .SumAsync(m => (decimal?)m.SignedBaseQty, ct) ?? 0;
        return Math.Max(0,(line.ApprovedQty??0)+dispatched/line.ConversionFactor);
    }

    // An unposted draft can outlive a cancelled request or another posting of the same quantities.
    private async Task<bool> CanPostLinkedTransfer(long parentId, string kind, InventoryDocumentLine[] lines, CancellationToken ct)
    {
        var parent = await db.InventoryDocuments.AsNoTracking().SingleAsync(d => d.DocumentId == parentId, ct);
        if (!(await Derivations(parent, ct)).Contains(kind)) return false;
        var originals = await db.InventoryDocumentLines.AsNoTracking()
            .Where(l => l.DocumentId == parentId).ToDictionaryAsync(l => l.LineId, ct);
        foreach (var group in lines.GroupBy(l => l.SourceLineId))
        {
            if (group.Key is not long id || !originals.TryGetValue(id, out var original)) return false;
            var remaining = await Remaining(parent, original, kind, ct);
            if (group.Sum(l => l.ActualQty * l.ConversionFactor) > remaining * original.ConversionFactor) return false;
        }
        return lines.Length > 0;
    }

    private async Task ValidateTransferPost(InventoryDocument d,InventoryDocument? source,InventoryDocumentLine[] lines,CancellationToken ct)
    {
        await access.RequireRolePermission("STOREKEEPER","STOCK_TRANSFER_POST",d.BranchId,ct);
        foreach(var line in lines)await ValidateTransferUnit(line,ct);
        if(d.Kind=="TRANSFER"){
            await ValidateTransferLines(d,lines,ct);
            if(CrossBranch(d)){
                Output.Require(source!=null&&source.Kind=="TRANSFER_REQUEST"&&source.Status=="APPROVED"&&source.ClosedAt==null&&source.ApprovedBy!=null
                    &&source.BranchId==d.BranchId&&source.DestinationBranchId==d.DestinationBranchId&&source.SourceWarehouseId==d.SourceWarehouseId&&source.DestinationWarehouseId==d.DestinationWarehouseId,"APPROVED_TRANSFER_REQUEST_REQUIRED");
                foreach(var group in lines.GroupBy(l=>l.SourceLineId)){
                    var original=await db.InventoryDocumentLines.SingleOrDefaultAsync(l=>l.LineId==group.Key&&l.DocumentId==source!.DocumentId,ct);
                    Output.Require(original!=null&&group.All(l=>l.ItemId==original.ItemId),"SOURCE_LINE_REQUIRED");
                    Output.Require(group.Sum(l=>l.ActualQty*l.ConversionFactor)<=await TransferRemaining(original!,ct)*original!.ConversionFactor,"SOURCE_QUANTITY_EXCEEDED");
                }
            }
        }else{
            Output.Require(source!=null&&source.Kind=="TRANSFER"&&source.PostedAt!=null&&source.DestinationBranchId==d.BranchId
                &&source.DestinationWarehouseId==d.DestinationWarehouseId,"TRANSFER_DESTINATION_MISMATCH");
            Output.Require(!await db.InventoryDocuments.AnyAsync(x=>x.SourceDocumentId==source!.DocumentId&&x.Kind=="REVERSAL"&&x.PostedAt!=null,ct),"TRANSFER_REVERSED");
        }
    }

    private async Task NotifyTransfer(InventoryDocument d,string action,Guid key,CancellationToken ct)
    {
        var root=d;
        if(d.Kind=="TRANSFER_RECEIPT")root=await db.InventoryDocuments.SingleAsync(x=>x.DocumentId==d.SourceDocumentId,ct);
        var sourceBranch=root.BranchId;var destination=root.DestinationBranchId??sourceBranch;
        var now=clock.GetUtcNow().UtcDateTime;
        // Keep notifications.branch_id equal to the linked document's branch: composite FK is preserved.
        // Receiver visibility is checked against either transfer participant, not the notification branch.
        var recipients=await (from ur in db.UserRoles join role in db.Roles on ur.RoleId equals role.RoleId
            join user in db.Users on ur.UserId equals user.UserId
            where (ur.BranchId==sourceBranch||ur.BranchId==destination)&&ur.AssignedAt<=now&&ur.RevokedAt==null&&(ur.ExpiresAt==null||ur.ExpiresAt>now)
                &&role.IsActive&&(role.Code=="OPERATION_MANAGER"||role.Code=="STOREKEEPER")&&user.AccountStatus=="ACTIVE"&&user.EmploymentStatus=="ACTIVE"&&user.DeletedAt==null
                &&db.Memberships.Any(m=>m.UserId==ur.UserId&&m.BranchId==ur.BranchId&&m.Kind=="BRANCH_ACCESS"&&m.ValidFrom<=now&&(m.ValidTo==null||m.ValidTo>now))
            select ur.UserId).Distinct().ToArrayAsync(ct);
        notifications.AddTransfer(d, "TRANSFER_" + action.ToUpperInvariant(), recipients, key);
    }

    private async Task<IReadOnlyDictionary<long, string>> TransferWorkflows(InventoryDocument[] rows, CancellationToken ct)
    {
        var requestIds = rows.Where(d => d.Kind == "TRANSFER_REQUEST" && d.Status == "APPROVED")
            .Select(d => d.DocumentId).ToArray();
        if (requestIds.Length > 0) return await RequestWorkflows(requestIds, ct);
        return await TransferStatusProjection.Read(db, rows.Where(d => d.Kind == "TRANSFER")
            .Select(d => d.DocumentId).ToArray(), ct);
    }

    private async Task<IReadOnlyDictionary<long, string>> RequestWorkflows(long[] requestIds, CancellationToken ct)
    {
        if (requestIds.Length == 0) return new Dictionary<long, string>();
        var children = await db.InventoryDocuments.AsNoTracking()
            .Where(d => d.Kind == "TRANSFER" && d.SourceDocumentId != null && requestIds.Contains(d.SourceDocumentId.Value))
            .Select(d => new { RequestId = d.SourceDocumentId!.Value, d.DocumentId, d.Status, d.PostedAt })
            .ToArrayAsync(ct);
        var posted = children.Where(d => d.PostedAt != null).Select(d => d.DocumentId).ToArray();
        var shipments = await TransferStatusProjection.Read(db, posted, ct);
        var workflows = new Dictionary<long, string>(shipments);
        var dispatched = TransferMovements();
        var approved = await db.InventoryDocumentLines.AsNoTracking()
            .Where(line => requestIds.Contains(line.DocumentId) && line.ApprovedQty > 0)
            .Select(line => new
            {
                line.DocumentId,
                Approved = line.ApprovedQty * line.ConversionFactor,
                Shipped = -(dispatched.Where(m => m.SourceLineId == line.LineId)
                    .Sum(m => (decimal?)m.SignedBaseQty) ?? 0)
            }).ToArrayAsync(ct);
        var limits = approved.ToLookup(line => line.DocumentId);
        foreach (var group in children.GroupBy(d => d.RequestId))
        {
            var sent = group.Where(d => d.PostedAt != null)
                .Select(d => shipments.GetValueOrDefault(d.DocumentId, d.Status))
                .Where(status => status != "REVERSED").ToArray();
            if (sent.Length == 0)
            {
                if (group.Any(d => d.Status == "DRAFT")) workflows[group.Key] = "PREPARING";
                continue;
            }

            // A fully received shipment can still leave approved quantities waiting to be sent.
            var lines = limits[group.Key];
            var complete = lines.Any() && lines.All(line => line.Shipped >= line.Approved)
                && sent.All(status => status == "RECEIVED");
            workflows[group.Key] = complete ? "COMPLETED" : "IN_TRANSIT";
        }
        return workflows;
    }

    private async Task<ResourceDto[]> TransferRows(InventoryDocument[] rows, CancellationToken ct)
    {
        if (rows.Length == 0) return [];
        var workflows = await TransferWorkflows(rows, ct);
        var ids = rows.Select(d => d.DocumentId).ToArray();
        var metadata = await (from d in db.InventoryDocuments.AsNoTracking()
            where ids.Contains(d.DocumentId)
            let sourceId = d.Kind == "TRANSFER_RECEIPT"
                ? db.InventoryDocuments.Where(s => s.DocumentId == d.SourceDocumentId && s.Kind == "TRANSFER")
                    .Select(s => s.SourceWarehouseId).FirstOrDefault() ?? d.SourceWarehouseId
                : d.SourceWarehouseId
            select new
            {
                d.DocumentId,
                Source = db.Warehouses.Where(w => w.WarehouseId == sourceId).Select(w => w.Name).FirstOrDefault(),
                Destination = db.Warehouses.Where(w => w.WarehouseId == d.DestinationWarehouseId).Select(w => w.Name).FirstOrDefault(),
                Creator = db.Users.Where(u => u.UserId == d.CreatedBy).Select(u => u.FullName).FirstOrDefault()
            }).ToDictionaryAsync(d => d.DocumentId, ct);
        return rows.Select(d =>
        {
            var row = TransferStatusProjection.Document(d, workflows);
            var info = metadata.GetValueOrDefault(d.DocumentId);
            return new ResourceDto(row.Type, new Dictionary<string, object?>(row.Fields)
            {
                ["sourceWarehouse"] = info?.Source,
                ["destinationWarehouse"] = info?.Destination,
                ["creator"] = info?.Creator
            });
        }).ToArray();
    }

    private async Task<object> TransferContext(InventoryDocument d,IReadOnlyDictionary<long, string> workflows,CancellationToken ct)
    {
        var read=await CanReadTransfer(db,access,d,ct);Output.Require(read,"PERMISSION_DENIED",403);
        var source=d.Kind=="TRANSFER_RECEIPT"&&d.SourceDocumentId!=null?await db.InventoryDocuments.AsNoTracking().SingleAsync(x=>x.DocumentId==d.SourceDocumentId,ct):d;
        var canCreate=d.Kind=="TRANSFER_REQUEST"&&d.CreatedBy==actor.Id&&await access.HasRole("OPERATION_MANAGER",d.DestinationBranchId??d.BranchId,ct)
            &&await access.Allows("TRANSFER_REQUEST_CREATE",d.DestinationBranchId,ct:ct);
        var approve=d.Kind=="TRANSFER_REQUEST"&&d.Status=="PENDING_APPROVAL"&&d.CreatedBy!=actor.Id
            &&await access.HasRole("OPERATION_MANAGER",d.BranchId,ct)&&await access.Allows("TRANSFER_REQUEST_APPROVE",d.BranchId,ct:ct);
        var children=await db.InventoryDocuments.AsNoTracking().Where(x=>x.SourceDocumentId==d.DocumentId).OrderBy(x=>x.DocumentId).ToArrayAsync(ct);
        var postedChild=children.Any(x=>x.PostedAt!=null);
        return new{sourceBranchId=source.BranchId,destinationBranchId=source.DestinationBranchId,workflowStatus=workflows.GetValueOrDefault(d.DocumentId,d.Status),
            progress=await TransferProgress(source,ct),
            canApprove=approve,canReject=approve,canSubmit=canCreate&&d.Status=="DRAFT",canEdit=canCreate&&d.Status=="DRAFT",
            canCancel=canCreate&&!postedChild&&d.Status is "DRAFT" or "PENDING_APPROVAL" or "APPROVED",
            children=children.Select(x=>TransferStatusProjection.Document(x,workflows)).ToArray()};
    }

    // A shortage remains owned/in transit under D12. This is a read-only projection;
    // neither a partial receipt nor its display can write off or return the remainder.
    private async Task<object[]> TransferProgress(InventoryDocument source,CancellationToken ct)
    {
        var lines=await db.InventoryDocumentLines.AsNoTracking().Where(l=>l.DocumentId==source.DocumentId).OrderBy(l=>l.LineNo).ToArrayAsync(ct);
        var progress=new List<object>();
        foreach(var line in lines){
            var shipmentLines=source.Kind=="TRANSFER"?new[]{line.LineId}:
                await (from l in db.InventoryDocumentLines join d in db.InventoryDocuments on l.DocumentId equals d.DocumentId
                    where l.SourceLineId==line.LineId&&d.SourceDocumentId==source.DocumentId&&d.Kind=="TRANSFER"&&d.PostedAt!=null
                    select l.LineId).ToArrayAsync(ct);
            var shipped=-(await db.StockMovements.AsNoTracking().Where(m=>shipmentLines.Contains(m.LineId)
                &&!db.StockMovements.Any(r=>r.ReversalOfMovementId==m.MovementId)).SumAsync(m=>(decimal?)m.SignedBaseQty,ct)??0)/line.ConversionFactor;
            var received=(await (from l in db.InventoryDocumentLines join d in db.InventoryDocuments on l.DocumentId equals d.DocumentId
                join m in db.StockMovements on l.LineId equals m.LineId
                where l.SourceLineId!=null&&shipmentLines.Contains(l.SourceLineId.Value)&&d.Kind=="TRANSFER_RECEIPT"&&d.PostedAt!=null
                    &&!db.StockMovements.Any(r=>r.ReversalOfMovementId==m.MovementId)
                select (decimal?)m.SignedBaseQty).SumAsync(ct)??0)/line.ConversionFactor;
            progress.Add(new{line.LineId,line.ItemId,name=await db.InventoryItems.AsNoTracking().Where(i=>i.ItemId==line.ItemId).Select(i=>i.Name).SingleAsync(ct),
                requestedQuantity=line.RequestedQty??line.ActualQty,approvedQuantity=line.ApprovedQty,
                shippedQuantity=shipped,receivedQuantity=received,pendingReconciliationQuantity=Math.Max(0,shipped-received)});
        }
        return progress.ToArray();
    }
}
