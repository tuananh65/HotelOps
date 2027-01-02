using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class DocumentService
{
    // Technician requests for their maintenance job: approve, issue and receipt are three separate steps.
    private Task<bool> IsWorkRequest(InventoryDocument request,CancellationToken ct)=>
        request.Kind!="MATERIAL_REQUEST"||request.ReceivingRoomId!=null||request.SourceWorkId==null?Task.FromResult(false):
        db.WorkItems.AnyAsync(w=>w.WorkId==request.SourceWorkId&&w.BranchId==request.BranchId&&w.Kind=="MAINTENANCE",ct);

    /// <summary>Called inside the receipt transaction once the requester has counted every issued line.</summary>
    internal async Task CompleteReceivedRequest(InventoryDocument request,Guid key,CancellationToken ct)
    {
        if(request.Status!="FULLY_ISSUED"||request.ClosedAt!=null
            ||!await IsWorkRequest(request,ct)&&!await IsInitialRequest(request,ct))return;
        Output.Require(db.Database.CurrentTransaction!=null&&request.CreatedBy==actor.Id,"SUPPLY_TRANSACTION_REQUIRED");
        request.Status="COMPLETED";
        await db.SaveChangesAsync(ct);
        await Event(request,"RECEIVED",key,null,ct);
    }
}
