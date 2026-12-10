namespace HotelOps.Api.Compact.Services;

/// <summary>Pure scheduling rules shared by dispatch commands and board forecasts.</summary>
public static class HousekeepingDispatchEvaluator
{
    public sealed record Job(long WorkId, bool Started, DateTime? PlannedStartAt, DateTime? DueAt,
        bool IsCrossFloorSupport = false, bool IsCurrentLocalWork = false);
    public sealed record Load(DateTime? AvailableAt, long? CurrentWorkId, long? NextWorkId, string? Blocker);
    public sealed record Projection(DateTime StartAt, DateTime EndAt, double RemainingMinutes);
    public sealed record Worker(long UserId, DateTime AvailableAt, DateTime ShiftEndAt);
    public sealed record QueueJob(long Key, int DurationMinutes);
    public sealed record Forecast(long Key, long? UserId, DateTime? StartAt, DateTime? EndAt);

    public static bool OccupiesSlot(string kind, string status, DateTime? completedAt) =>
        kind is "CLEANING" or "REWORK" && completedAt == null
        && status is "ASSIGNED" or "PENDING_ACCEPTANCE" or "ACCEPTED" or "IN_PROGRESS" or "ON_HOLD";

    public static int? Duration(DateTime? plannedStartAt, DateTime? dueAt)
    {
        if (plannedStartAt == null || dueAt == null) return null;
        var minutes = (dueAt.Value - plannedStartAt.Value).TotalMinutes;
        return minutes is 20 or 25 or 30 ? (int)minutes : null;
    }

    public static Load EvaluateLoad(DateTime now, IEnumerable<Job> jobs, bool enforceNextSlot = true)
    {
        var rows = jobs.ToArray();
        var current = rows.Where(j => j.Started).ToArray();
        var next = rows.Where(j => !j.Started).ToArray();
        var currentId = current.FirstOrDefault()?.WorkId;
        var nextId = next.FirstOrDefault()?.WorkId;
        if (current.Length > 1 || next.Length > 1)
            return new(null, currentId, nextId, "CLEANING_LEGACY_OVERLOAD");
        if (rows.Any(j => j.DueAt <= now))
            return new(null, currentId, nextId, "CLEANING_UNFINISHED_OVERDUE");
        if (rows.Any(j => Duration(j.PlannedStartAt, j.DueAt) == null))
            return new(null, currentId, nextId, "CLEANING_ESTIMATE_UNKNOWN");
        var available = current.Length == 0 ? now : current[0].DueAt!.Value;
        // A queued job can start earlier after the previous job finishes early.
        // Its original deadline is never changed by this projection.
        foreach (var job in next) available = available.AddMinutes(Duration(job.PlannedStartAt, job.DueAt)!.Value);
        return new(available, currentId, nextId,
            enforceNextSlot && next.Length != 0 ? "CLEANING_NEXT_SLOT_FULL" : null);
    }

    public static Load EvaluateSupportLoad(DateTime now, IEnumerable<Job> jobs)
    {
        var rows = jobs.ToArray();
        var load = EvaluateLoad(now, rows);
        // Support provenance remains occupied even after the employee changes duty or branch.
        if (rows.Any(j => j.IsCrossFloorSupport))
            return load with { AvailableAt = null, Blocker = "CLEANING_SUPPORT_ALREADY_ASSIGNED" };
        // Only idle staff or one currently running local job can accept support.
        // Accepted/unstarted, held, stale-duty and unresolved-floor jobs do not qualify.
        if (rows.Length > 1 || rows.Any(j => !j.Started || !j.IsCurrentLocalWork))
            return load with { AvailableAt = null, Blocker = "CLEANING_NEXT_SLOT_FULL" };
        return load;
    }

    public static Projection? Project(DateTime now, DateTime shiftStartAt, DateTime shiftEndAt,
        DateTime availableAt, int durationMinutes)
    {
        if (durationMinutes is not (20 or 25 or 30) || now < shiftStartAt || now >= shiftEndAt) return null;
        var start = availableAt > now ? availableAt : now;
        var cutoff = shiftEndAt.AddMinutes(-10);
        var end = start.AddMinutes(durationMinutes);
        return end <= cutoff ? new(start, end, (cutoff - start).TotalMinutes) : null;
    }

    public static Forecast[] ForecastQueue(DateTime now, IEnumerable<Worker> workers, IEnumerable<QueueJob> queue)
    {
        var pool = workers.ToDictionary(w => w.UserId);
        var result = new List<Forecast>();
        foreach (var room in queue)
        {
            var eligible = pool.Values.Select(w => new { Worker = w,
                    Projection = Project(now, now, w.ShiftEndAt, w.AvailableAt, room.DurationMinutes) })
                .Where(x => x.Projection != null).OrderBy(x => x.Projection!.EndAt).ThenBy(x => x.Worker.UserId).FirstOrDefault();
            if (eligible == null) { result.Add(new(room.Key, null, null, null)); continue; }
            var p = eligible.Projection!;
            result.Add(new(room.Key, eligible.Worker.UserId, p.StartAt, p.EndAt));
            pool[eligible.Worker.UserId] = eligible.Worker with { AvailableAt = p.EndAt };
        }
        return result.ToArray();
    }

    public static bool Overlaps(DateTime now, IEnumerable<(DateTime Start, DateTime End)> shifts)
    {
        var rows = shifts.Distinct().ToArray();
        return rows.Any(a => rows.Any(b => a.Start < b.Start && a.End - b.Start == TimeSpan.FromMinutes(60)
            && now >= b.Start && now < (a.End < b.End ? a.End : b.End)));
    }
}
