using HotelOps.Api.Compact.Contracts;

namespace HotelOps.Api.Compact.Services;

/// <summary>Pure scheduling rules shared by dispatch commands and board forecasts.</summary>
public static class HousekeepingDispatchEvaluator
{
    public const int DefaultDurationMinutes = 30;
    public const int ReturnBufferMinutes = 15;
    public sealed record Job(long WorkId, bool Started, DateTime? PlannedStartAt, DateTime? DueAt,
        bool IsCrossFloorSupport = false, bool IsCurrentLocalWork = false, TimeSpan? Worked = null);
    public sealed record Load(DateTime? AvailableAt, long? CurrentWorkId, long? NextWorkId, string? Blocker, int QueuedCount);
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

    public static DateTime Cutoff(DateTime shiftEndAt) => shiftEndAt.AddMinutes(-ReturnBufferMinutes);

    public static Load EvaluateLoad(DateTime now, IEnumerable<Job> jobs)
    {
        var rows = jobs.ToArray();
        var current = rows.Where(j => j.Started).ToArray();
        var next = rows.Where(j => !j.Started).ToArray();
        var currentId = current.FirstOrDefault()?.WorkId;
        var nextId = next.OrderBy(j => j.DueAt ?? DateTime.MaxValue).ThenBy(j => j.WorkId).FirstOrDefault()?.WorkId;
        string? blocker = current.Length > 1 ? "CLEANING_LEGACY_OVERLOAD" : null;
        var available = now;
        foreach (var job in rows)
        {
            var minutes = Duration(job.PlannedStartAt, job.DueAt);
            // Incomplete historical estimates block new manual assignments, but the
            // supervisor still needs a forecast for all rooms in this queue.
            if (minutes == null) blocker ??= "CLEANING_ESTIMATE_UNKNOWN";
            // A waiting room still needs its full duration, even when its planned start has passed.
            var remaining = TimeSpan.FromMinutes(minutes ?? DefaultDurationMinutes);
            if (job.Started)
            {
                var worked = job.Worked ?? (minutes == null ? TimeSpan.Zero : now - job.PlannedStartAt!.Value);
                if (worked > TimeSpan.Zero) remaining -= worked;
            }
            if (remaining > TimeSpan.Zero) available += remaining;
        }
        // Keep the forecast available to supervisors while an overdue job blocks manual dispatch.
        if (rows.Any(j => j.DueAt <= now)) blocker ??= "CLEANING_UNFINISHED_OVERDUE";
        return new(available, currentId, nextId, blocker, next.Length);
    }

    public static CleaningWorkloadDto? Workload(DateTime now, DateTime shiftEndAt, long userId, Load load, Job job)
    {
        if (load.AvailableAt is not DateTime end) return null;
        var cutoff = Cutoff(shiftEndAt);
        var overCapacity = end > cutoff;
        var uncertain = load.Blocker is "CLEANING_ESTIMATE_UNKNOWN" or "CLEANING_LEGACY_OVERLOAD";
        return new(userId, load.QueuedCount, (int)Math.Ceiling((end - now).TotalMinutes),
            Math.Max(0, (int)Math.Floor((cutoff - now).TotalMinutes)), end, cutoff, overCapacity,
            (overCapacity || uncertain) && !job.Started, uncertain);
    }

    public static Load EvaluateSupportLoad(DateTime now, IEnumerable<Job> jobs)
    {
        var rows = jobs.ToArray();
        var load = EvaluateLoad(now, rows);
        // Support provenance remains occupied even after the employee changes duty or branch.
        if (rows.Any(j => j.IsCrossFloorSupport))
            return load with { AvailableAt = null, Blocker = "CLEANING_SUPPORT_ALREADY_ASSIGNED" };
        if (rows.Any(j => !j.IsCurrentLocalWork))
            return load with { AvailableAt = null, Blocker = "CLEANING_SUPPORT_DUTY_MISMATCH" };
        return load;
    }

    public static Projection? Project(DateTime now, DateTime shiftStartAt, DateTime shiftEndAt,
        DateTime availableAt, int durationMinutes)
    {
        if (durationMinutes is not (20 or 25 or 30) || now < shiftStartAt || now >= shiftEndAt) return null;
        var start = availableAt > now ? availableAt : now;
        var cutoff = Cutoff(shiftEndAt);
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
}
