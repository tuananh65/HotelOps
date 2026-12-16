using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class RequestWorkflowService
{
    private const string InitialKitReason="Yêu cầu cấp vật tư phục vụ công việc buồng phòng đầu ca.";

    // Approved working-kit policy, not a second persisted configuration system.
    // Catalog codes are deliberately centralized: renaming one requires reviewing this policy.
    // Never infer lifecycle or unit conversion from a Vietnamese display name.
    private static readonly (string Code,string Lifecycle,string Unit,decimal Target,string Section)[] WorkingKit =
    [ ("CL-MOP","REUSABLE","P0-EACH",1,"TOOLS"), ("CL-CLOTH","REUSABLE","P0-EACH",3,"TOOLS"),
      ("DEMO-ITEM-5","CONSUMABLE","PAIR",4,"CLEANING"),
      ("DEMO-ITEM-2","CONSUMABLE","P0-BOTTLE",10,"ROOM"),
      ("P0-FILL-BODYWASH","CONSUMABLE","P0-BOTTLE",10,"ROOM"),
      ("P0-FILL-TOOTHBRUSH","CONSUMABLE","P0-EACH",10,"ROOM"),
      ("P0-FILL-TOOTHPASTE","CONSUMABLE","P0-TUBE",10,"ROOM"),
      ("DEMO-ITEM-4","CONSUMABLE","P0-BOTTLE",10,"ROOM"),
      ("P0-FILL-TOILETPAPER","CONSUMABLE","P0-ROLL",5,"ROOM"),
      ("LIN-SHEET","REUSABLE","P0-EACH",5,"LINEN"),
      ("LIN-PILLOWCASE","REUSABLE","P0-EACH",10,"LINEN"),
      ("DEMO-ITEM-3","REUSABLE","P0-EACH",10,"LINEN") ];

    private static bool PersonalEligible(PersonalMaterialOption item)=>PersonalStockRequestEligible(item.Code,item.CategoryCode,item.Classification);
    internal static bool PersonalStockRequestEligible(string code,string category,string lifecycle)=>
        lifecycle=="CONSUMABLE" && category is "AMENITIES" or "CLEANING" or "ROOM_SPARE"
        || lifecycle=="REUSABLE" && category=="CLEANING" && WorkingKit.Any(k=>k.Code==code&&k.Section=="TOOLS");

    private async Task<(long WarehouseId,PersonalMaterialOption[] Items)> PersonalCatalog(long branch,CancellationToken ct,bool initial=false)
    {
        var eligible=(await PersonalMaterialItems(branch).ToArrayAsync(ct)).Where(i=>(PersonalEligible(i)||(initial&&i.CategoryCode=="LINEN"&&i.Classification=="REUSABLE"))
            &&(!initial||WorkingKit.Any(k=>k.Code==i.Code))).ToArray();
        var warehouses=eligible.Select(i=>i.WarehouseId).Distinct().ToArray();
        Output.Require(warehouses.Length>0,"PERSONAL_WAREHOUSE_UNAVAILABLE");
        // Fixed policy never reads legacy A configuration, including warehouse selection.
        var warehouse=ResolvePersonalWarehouse(warehouses,[]);
        return (warehouse,eligible.Where(i=>i.WarehouseId==warehouse).ToArray());
    }

    internal static long ResolvePersonalWarehouse(long[] eligible,long[] configured)
    {
        Output.Require(configured.Length<=1&&configured.All(eligible.Contains),"PERSONAL_WAREHOUSE_AMBIGUOUS");
        Output.Require(configured.Length==1||eligible.Length==1,"PERSONAL_WAREHOUSE_AMBIGUOUS");
        return configured.Length==1?configured[0]:eligible[0];
    }

    internal static decimal KitShortage(decimal target,decimal held,decimal outstanding)=>Math.Max(0,target-held-outstanding);
    internal static decimal UnissuedDemand(string status,bool closed,decimal requested,decimal approved,decimal issued)=>closed?0:
        status is "PENDING_APPROVAL" or "NEEDS_INFORMATION"?Math.Max(0,requested-issued):
        status is "APPROVED" or "PARTIALLY_ISSUED"?Math.Max(0,approved-issued):0;

    private async Task<PersonalKitPreview> InitialKit(long branch,long duty,PersonalMaterialOption[] items,CancellationToken ct)
    {
        var warnings=new List<string>();
        var targets=new Dictionary<long,(decimal Quantity,string Section)>();
        foreach(var policy in WorkingKit){
            var item=items.SingleOrDefault(i=>i.Code==policy.Code);
            if(item==null||item.Classification!=policy.Lifecycle||item.UnitCode!=policy.Unit||(policy.Section=="LINEN"&&item.CategoryCode!="LINEN")){
                warnings.Add($"{policy.Code}: thiếu vật tư đang hoạt động, chính sách kho hoặc sai phân loại/đơn vị cơ sở của bộ đầu ca.");continue;
            }
            targets[item.ItemId]=(policy.Target,policy.Section);
        }
        var pending=await (from a in db.AuditLogs.AsNoTracking() join d in db.InventoryDocuments on a.EntityKey equals d.DocumentId.ToString()
            where a.EntityType=="PersonalMaterialRequest"&&a.ActorUserId==actor.Id&&a.BranchId==branch&&d.CreatedBy==actor.Id
                &&d.BranchId==branch&&d.Kind=="MATERIAL_REQUEST"&&d.ClosedAt==null
                &&(d.Status=="DRAFT"||d.Status=="PENDING_APPROVAL"||d.Status=="NEEDS_INFORMATION")
            orderby d.DocumentId descending select new{d.DocumentId,d.Status,a.AfterJson}).ToArrayAsync(ct);
        var open=pending.FirstOrDefault(p=>p.AfterJson!=null&&JsonSerializer.Deserialize<PersonalRequestContext>(p.AfterJson) is {Initial:true} context&&context.AssignmentId==duty);
        var lines=new List<PersonalKitLine>();
        foreach(var target in targets.OrderBy(t=>t.Key)){
            var item=items.Single(i=>i.ItemId==target.Key);
            var linen=item.CategoryCode=="LINEN"?await CleanLinenCustody.Read(db,branch,actor.Id,duty,item.ItemId,Now,ct):null;
            if(linen?.UnverifiedQuantity>0)warnings.Add($"{item.Code}: có số dư đồ vải chưa xác minh nguồn bàn giao của ca. Cần đối soát trước khi yêu cầu bộ đầu ca.");
            var held=linen?.Remaining??await PersonalUsableHolding(branch,item,ct);
            var outstanding=await PersonalOutstanding(branch,item.ItemId,ct,item.CategoryCode=="LINEN"?duty:null);
            lines.Add(new(item.ItemId,item.Name,item.Unit,target.Value.Section,target.Value.Quantity,held,outstanding,KitShortage(target.Value.Quantity,held,outstanding)));
        }
        // A preview cannot authorize a stale calculation, even when the final sum happens to be the same.
        var version=Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(new{
            actor=actor.Id,branch,duty,items=items.Where(i=>WorkingKit.Any(k=>k.Code==i.Code)).OrderBy(i=>i.ItemId),lines,warnings,pending=open}))));
        return new(lines,version,warnings,open?.DocumentId,open?.Status);
    }

    private async Task<decimal> PersonalUsableHolding(long branch,PersonalMaterialOption item,CancellationToken ct)
    {
        if(item.Classification=="REUSABLE"){
            if(await ReusableShelfLifePolicy.Overdue(db,branch,item.ItemId,Now,ct))return 0;
            var positions=await db.ReusablePositions.AsNoTracking().Where(p=>p.BranchId==branch&&p.ItemId==item.ItemId&&p.UserId==actor.Id&&p.Status=="STAFF_HOLDING").ToArrayAsync(ct);
            decimal total=0;
            foreach(var p in positions){
                if(await ReusableMissingCustody.HasPending(db,p.PositionId,ct))continue;
                var reserved=await ReusableAccounting.ReservedWriteOffs(db).Where(w=>w.PositionId==p.PositionId).SumAsync(w=>(decimal?)w.Quantity,ct)??0;
                total+=Math.Max(0,p.Quantity-reserved);
            }
            return total;
        }
        var balances=await (from b in db.StaffSupplyBalances.AsNoTracking() join a in db.StaffSupplyAllocations on b.AllocationId equals a.AllocationId
            where a.BranchId==branch&&a.UserId==actor.Id&&a.Status!="CLOSED"&&b.ItemId==item.ItemId&&b.UnitId==item.UnitId select b).ToArrayAsync(ct);
        decimal held=0;
        foreach(var balance in balances)held+=await StockBatchAccounting.StaffAvailable(db,balance,Now,ct);
        return held;
    }

    private async Task<decimal> PersonalOutstanding(long branch,long item,CancellationToken ct,long? linenDuty=null)
    {
        var linenRequests=linenDuty==null?Array.Empty<long>():await CleanLinenCustody.Requests(db,branch,actor.Id,linenDuty.Value,ct);
        var requests=await (from d in db.InventoryDocuments.AsNoTracking() join l in db.InventoryDocumentLines on d.DocumentId equals l.DocumentId
            where d.BranchId==branch&&d.CreatedBy==actor.Id&&d.Kind=="MATERIAL_REQUEST"&&d.ReceivingRoomId==null&&l.ItemId==item&&(linenDuty==null||linenRequests.Contains(d.DocumentId))
            select new{l.LineId,d.Status,d.ClosedAt,l.RequestedQty,l.ApprovedQty,l.ConversionFactor}).ToArrayAsync(ct);
        decimal total=0;
        foreach(var request in requests){
            var issued=await (from d in db.InventoryDocuments.AsNoTracking() join l in db.InventoryDocumentLines on d.DocumentId equals l.DocumentId
                where d.BranchId==branch&&d.Kind=="ISSUE"&&d.PostedAt!=null&&d.ReceivingRoomId==null&&l.SourceLineId==request.LineId
                select new{l.LineId,l.BaseQty}).ToArrayAsync(ct);
            var issueIds=issued.Select(l=>l.LineId).ToArray();
            var received=await db.StaffSupplyLedgers.Where(l=>l.DocumentLineId!=null&&issueIds.Contains(l.DocumentLineId.Value)&&l.Kind=="ADDITIONAL").SumAsync(l=>(decimal?)l.Quantity,ct)??0;
            received+=await db.ReusableMovements.Where(m=>m.DocumentLineId!=null&&issueIds.Contains(m.DocumentLineId.Value)&&m.Kind=="RECEIPT").SumAsync(m=>(decimal?)m.Quantity,ct)??0;
            var posted=issued.Sum(l=>l.BaseQty??0);
            // Requested -> approved -> posted -> received are successive stages, not four supplies.
            total+=UnissuedDemand(request.Status,request.ClosedAt!=null,(request.RequestedQty??0)*request.ConversionFactor,
                (request.ApprovedQty??0)*request.ConversionFactor,posted)+Math.Max(0,posted-received);
        }
        return total;
    }
}
