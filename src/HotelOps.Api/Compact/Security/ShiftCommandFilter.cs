using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using HotelOps.Api.Compact.Contracts;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Security;

// Resolve the persisted resource branch, never a caller-selected replacement branch.
public sealed class ShiftCommandFilter(HotelOpsCompactDbContext db,Actor actor,TimeProvider clock,ShiftExpiryService shifts):IAsyncActionFilter
{
    public async Task OnActionExecutionAsync(ActionExecutingContext context,ActionExecutionDelegate next)
    {
        var request=context.HttpContext.Request;
        // Refresh both read capabilities/candidates and writes before their transactions.
        // Anonymous authentication endpoints must not trigger operational mutations.
        // A PMS call is not a staff session and must not move any staff shift.
        if(context.HttpContext.User.Identity?.IsAuthenticated==true&&!context.HttpContext.User.HasClaim(c=>c.Type==PmsApiKeyAuthentication.ClientClaim))
            await shifts.Synchronize(context.HttpContext.RequestAborted);
        if(!ShiftCommandAccess.IsBusinessCommand(request.Method,request.Path.Value??"")){await next();return;}
        var ct=context.HttpContext.RequestAborted;
        var parts=(request.Path.Value??"").Split('/',StringSplitOptions.RemoveEmptyEntries);
        var resource=parts.Length>2?parts[2].ToLowerInvariant():"";
        long? branch=null;
        var id=context.ActionArguments.TryGetValue("workId",out var workId)?workId:
            context.ActionArguments.TryGetValue("id",out var resourceId)?resourceId:null;
        if(id is long key)
        {
            branch=resource switch
            {
                "work" or "requests"=>await db.WorkItems.Where(x=>x.WorkId==key).Select(x=>(long?)x.BranchId).SingleOrDefaultAsync(ct),
                "supplies" when parts.Length>3&&(parts[3].Equals("work",StringComparison.OrdinalIgnoreCase)||parts[3].Equals("room-assessments",StringComparison.OrdinalIgnoreCase))
                    =>await db.WorkItems.AsNoTracking().Where(x=>x.WorkId==key).Select(x=>(long?)x.BranchId).SingleOrDefaultAsync(ct),
                "supplies" when parts.Length>3&&parts[3].Equals("handovers",StringComparison.OrdinalIgnoreCase)
                    =>await db.InventoryDocuments.AsNoTracking().Where(x=>x.DocumentId==key).Select(x=>(long?)x.BranchId).SingleOrDefaultAsync(ct),
                "supplies" when parts.Length>3&&parts[3].Equals("returns",StringComparison.OrdinalIgnoreCase)
                    =>await db.AuditLogs.AsNoTracking().Where(x=>x.AuditId==key&&x.EntityType=="MaterialReturn"&&x.Action=="REQUESTED").Select(x=>x.BranchId).SingleOrDefaultAsync(ct),
                "rooms"=>await db.Rooms.Where(x=>x.RoomId==key).Select(x=>(long?)x.BranchId).SingleOrDefaultAsync(ct),
                "documents"=>await DocumentBranch(key, context, parts[^1], ct),
                "assets"=>await db.Assets.Where(x=>x.AssetId==key).Select(x=>(long?)x.BranchId).SingleOrDefaultAsync(ct),
                "evidence"=>await db.Attachments.Where(x=>x.AttachmentId==key).Select(x=>(long?)x.BranchId).SingleOrDefaultAsync(ct),
                "inventory-lifecycle"=>await db.StockBatches.Where(x=>x.BatchId==key).Select(x=>(long?)x.BranchId).SingleOrDefaultAsync(ct),
                "reusable-inventory" when parts.Contains("positions",StringComparer.OrdinalIgnoreCase)=>await db.ReusablePositions.Where(x=>x.PositionId==key).Select(x=>(long?)x.BranchId).SingleOrDefaultAsync(ct),
                "reusable-inventory"=>await db.ReusableWriteOffs.Where(x=>x.WriteOffId==key).Select(x=>(long?)x.BranchId).SingleOrDefaultAsync(ct),
                _=>null
            };
        }
        if(resource=="evidence"&&context.ActionArguments.TryGetValue("workId",out var evidenceWorkId)&&evidenceWorkId is long ownerId)
            branch=await db.WorkItems.AsNoTracking().Where(w=>w.WorkId==ownerId).Select(w=>(long?)w.BranchId).SingleOrDefaultAsync(ct);
        branch??=context.ActionArguments.TryGetValue("branchId",out var branchArgument)?branchArgument as long?:null;
        if(branch==null)
            foreach(var value in context.ActionArguments.Values)
                if(value?.GetType().GetProperty("BranchId")?.GetValue(value) is long requestBranch){branch=requestBranch;break;}
        if(resource=="documents" && context.ActionArguments.Values.OfType<CreateDocumentRequest>().SingleOrDefault() is { Kind: "TRANSFER_REQUEST" } create)
            branch=create.DestinationBranchId??create.BranchId;
        long? continuationWork=null;
        if(HttpMethods.IsPost(request.Method))
        {
            if(request.Path.Value?.TrimEnd('/').Equals("/api/v2/work/room-issues",StringComparison.OrdinalIgnoreCase)==true)
                continuationWork=context.ActionArguments.Values.OfType<RoomIssueCreateRequest>().SingleOrDefault()?.CleaningWorkId;
            else if(request.Path.Value?.TrimEnd('/').Equals("/api/v2/work/room-issues/batch",StringComparison.OrdinalIgnoreCase)==true)
                continuationWork=context.ActionArguments.Values.OfType<RoomIssueBatchRequest>().SingleOrDefault()?.CleaningWorkId;
            else if(resource=="reusable-inventory"&&parts.Contains("positions")&&parts.LastOrDefault()=="move")
                continuationWork=context.ActionArguments.Values.OfType<ReusableMoveRequest>().SingleOrDefault()?.WorkId;
        }
        if(branch is long continuationBranch&&continuationWork is long cleaningWork
            &&await CleaningContinuationAccess.CanFinishExisting(db,actor,clock,cleaningWork,continuationBranch,ct))
            context.HttpContext.Items[CleaningContinuationAccess.BoundWorkKey]=cleaningWork;
        if(branch is long scope&&!await CleaningContinuationAccess.AllowsRequest(db,actor,clock,scope,ct))await ShiftCommandAccess.Require(db,actor.Id,scope,clock.GetUtcNow().UtcDateTime,ct);
        // Resource-specific services also call Access.Require inside their transaction.
        await next();
    }

    private async Task<long?> DocumentBranch(long id, ActionExecutingContext context, string action, CancellationToken ct)
    {
        var document = await db.InventoryDocuments.AsNoTracking()
            .Where(d => d.DocumentId == id)
            .Select(d => new { d.Kind, d.BranchId, d.DestinationBranchId })
            .SingleOrDefaultAsync(ct);
        if (document == null) return null;

        // A linked document is handled at the warehouse performing that step.
        var derivedKind = context.ActionArguments.Values.OfType<DeriveDocumentRequest>().SingleOrDefault()?.Kind;
        var destination = document.DestinationBranchId ?? document.BranchId;
        return document.Kind switch
        {
            "TRANSFER_REQUEST" when action is "approve" or "reject" || derivedKind == "TRANSFER" => document.BranchId,
            "TRANSFER_REQUEST" => destination,
            "TRANSFER" when derivedKind == "TRANSFER_RECEIPT" => destination,
            _ => document.BranchId
        };
    }
}
