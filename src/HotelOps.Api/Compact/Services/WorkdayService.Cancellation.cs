using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class WorkdayService
{
    // A single AssignBatch can schedule 100 employees for 31 days.
    private const int MaxCancellations = 100 * 31;

    public static CancelAssignmentsRequest ValidateCancellation(CancelAssignmentsRequest request)
    {
        Output.Require(request.BranchId > 0, "BRANCH_REQUIRED", 400);
        Output.Key(request.OperationKey);
        var reason = Output.Reason(request.Reason);
        var items = request.Assignments;
        Output.Require(items is { Length: > 0 and <= MaxCancellations }
            && items.All(item => item is { AssignmentId: > 0 })
            && items.DistinctBy(item => item.AssignmentId).Count() == items.Length,
            "SHIFT_ASSIGNMENTS_REQUIRED", 400);
        return request with { Reason = reason, Assignments = items!.OrderBy(item => item.AssignmentId).ToArray() };
    }

    public static void ValidateCancellationSnapshot(WorkdayAssignmentVersion[] selected,
        IReadOnlyDictionary<long, WorkdayAssignment> rows)
    {
        foreach (var item in selected)
        {
            if (!rows.TryGetValue(item.AssignmentId, out var row))
                throw new ApiException(404, "SHIFT_ASSIGNMENT_NOT_FOUND");
            Output.Version(row.RowVersion, item.RowVersion);
            RequireCancellable(row);
        }
    }

    public Task<CancelAssignmentsResponse> CancelBatch(CancelAssignmentsRequest request, CancellationToken ct)
    {
        var batch = ValidateCancellation(request);
        var fingerprint = Convert.ToHexString(SHA256.HashData(JsonSerializer.SerializeToUtf8Bytes(batch)));
        var response = new CancelAssignmentsResponse(batch.Assignments.Length);
        return atomic.Run(async () =>
        {
            await Lock(ct);
            await StaffSupplyService.Lock(db, ct);
            await access.Require("SHIFT_MANAGE", batch.BranchId, ct: ct);

            // Check the original selection before comparing versions changed by a successful first attempt.
            if (await db.WorkdayEvents.AnyAsync(e => e.OperationKey == batch.OperationKey, ct))
            {
                var firstId = batch.Assignments[0].AssignmentId.ToString();
                var prior = await db.AuditLogs.AsNoTracking()
                    .Where(a => a.OperationKey == batch.OperationKey && a.ActorUserId == actor.Id
                        && a.BranchId == batch.BranchId && a.EntityType == "Workday"
                        && a.EntityKey == firstId && a.Action == "CANCEL")
                    .Select(a => a.AfterJson).SingleOrDefaultAsync(ct);
                if (prior == null) throw new ApiException(409, "OPERATION_KEY_REUSED");
                using var stored = JsonDocument.Parse(prior);
                Output.Require(stored.RootElement.TryGetProperty("batchFingerprint", out var previous)
                    && previous.GetString() == fingerprint, "OPERATION_KEY_REUSED");
                return response;
            }

            // Keep each query below SQL Server's parameter limit, including for a full month.
            var rows = new Dictionary<long, WorkdayAssignment>();
            foreach (var ids in batch.Assignments.Select(item => item.AssignmentId).Chunk(1000))
            {
                var assignments = await (from a in db.WorkdayAssignments
                                         join s in db.WorkdayShifts on a.ShiftId equals s.ShiftId
                                         where s.BranchId == batch.BranchId && ids.Contains(a.AssignmentId)
                                         select a).ToArrayAsync(ct);
                foreach (var row in assignments) rows.Add(row.AssignmentId, row);
            }
            ValidateCancellationSnapshot(batch.Assignments, rows);

            for (var i = 0; i < batch.Assignments.Length; i++)
            {
                var row = rows[batch.Assignments[i].AssignmentId];
                var before = Output.Record(row);
                row.Status = "CANCELLED";
                // Workday events require a unique operation key per row, as in AssignBatch.
                var key = i == 0 ? batch.OperationKey : new Guid(SHA256.HashData(Encoding.UTF8.GetBytes(
                    $"{batch.OperationKey:N}:cancel:{row.AssignmentId}"))[..16]);
                Event(row, "CANCEL", key, batch.Reason);
                audit.Add("Workday", row.AssignmentId, "CANCEL", batch.BranchId, before,
                    new { assignment = Output.Record(row), reason = batch.Reason, batchFingerprint = fingerprint }, key);
            }
            await db.SaveChangesAsync(ct);
            return response;
        }, ct);
    }
}
