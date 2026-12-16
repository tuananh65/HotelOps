using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

// Versioned evidence in existing document events; not an alternative inventory ledger.
internal static class Bf04Replenishment
{
    internal const string Version="BF04/1";
    internal const string Created="BF04_CREATED",Plan="BF04_PLAN",Delivery="BF04_DELIVERY",Requirement="BF04_REQUIREMENT";
    internal static string Normalize(string value)=>string.Join(' ',value.Normalize(NormalizationForm.FormC).Trim().Split((char[]?)null,StringSplitOptions.RemoveEmptyEntries)).ToUpperInvariant();
    internal static string Supplier(string? value)
    {
        var result=value?.Trim();Output.Require(result is {Length:>0 and <=200},"BF04_SUPPLIER_REQUIRED",400);return result!;
    }
    internal static Guid Identity(string value)=>new(SHA256.HashData(Encoding.UTF8.GetBytes(value)).AsSpan(0,16));
    internal static Task<bool> IsCurrent(HotelOpsCompactDbContext db,long? document,CancellationToken ct)=>
        db.DocumentEvents.AnyAsync(e=>e.DocumentId==document&&e.EventType==Created,ct);
    internal static async Task Add(HotelOpsCompactDbContext db,InventoryDocument document,string type,Guid key,long actor,DateTime now,object data,CancellationToken ct)
    {
        var revision=(await db.DocumentEvents.Where(e=>e.DocumentId==document.DocumentId).MaxAsync(e=>(int?)e.RevisionNo,ct)??0)+1;
        db.DocumentEvents.Add(new DocumentEvent{BranchId=document.BranchId,DocumentId=document.DocumentId,EventType=type,RevisionNo=revision,
            ActorUserId=actor,OperationKey=key,OccurredAt=now,SnapshotJson=JsonSerializer.Serialize(data)});
        await db.SaveChangesAsync(ct);
    }
    internal static async Task<T?> Last<T>(HotelOpsCompactDbContext db,long document,string type,CancellationToken ct) where T:class
    {
        var json=await db.DocumentEvents.AsNoTracking().Where(e=>e.DocumentId==document&&e.EventType==type).OrderByDescending(e=>e.DocumentEventId).Select(e=>e.SnapshotJson).FirstOrDefaultAsync(ct);
        return json==null?null:JsonSerializer.Deserialize<T>(json);
    }
}
