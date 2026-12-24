using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

internal static class RoomCleaningTime
{
    internal const string Kind = "ROOM_CLEANING";
    internal const string Field = "cleaningMinutes";
    private const int Default = HousekeepingDispatchEvaluator.DefaultDurationMinutes;

    private static string Code(long branch, long type) => $"ROOM-{branch}-{type}";

    private static int? Minutes(JsonElement value) =>
        value.ValueKind == JsonValueKind.Number && value.TryGetInt32(out var minutes) && minutes is 20 or 25 or 30
            ? minutes : null;

    internal static int Validate(JsonElement value) =>
        Minutes(value) ?? throw new ApiException(400, "CLEANING_DURATION_REQUIRED");

    private static int Read(string? json)
    {
        if (json == null) return Default;
        try
        {
            using var settings = JsonDocument.Parse(json);
            var root = settings.RootElement;
            return root.ValueKind == JsonValueKind.Object && root.TryGetProperty(Field, out var value)
                ? Minutes(value) ?? Default : Default;
        }
        catch (JsonException)
        {
            // A damaged optional setting must not prevent guests from checking out.
            return Default;
        }
    }

    internal static async Task<int> ForType(HotelOpsCompactDbContext db, long branch, long type, CancellationToken ct)
    {
        var code = Code(branch, type);
        var json = await db.ReferenceValues.AsNoTracking()
            .Where(v => v.Kind == Kind && v.Code == code && v.IsActive)
            .Select(v => v.SettingsJson).SingleOrDefaultAsync(ct);
        return Read(json);
    }

    internal static async Task<Dictionary<long, int>> ForTypes(HotelOpsCompactDbContext db, long branch,
        IEnumerable<long> types, CancellationToken ct)
    {
        var ids = types.Distinct().ToArray();
        var codes = ids.Select(id => Code(branch, id)).ToArray();
        var settings = await db.ReferenceValues.AsNoTracking()
            .Where(v => v.Kind == Kind && codes.Contains(v.Code) && v.IsActive)
            .ToDictionaryAsync(v => v.Code, v => v.SettingsJson, ct);
        return ids.ToDictionary(id => id, id => Read(settings.GetValueOrDefault(Code(branch, id))));
    }

    internal static ResourceDto Record(RoomType type, int minutes)
    {
        var row = Output.Record(type);
        return row with { Fields = new Dictionary<string, object?>(row.Fields) { [Field] = minutes } };
    }

    internal static async Task Save(HotelOpsCompactDbContext db, RoomType type, int minutes, CancellationToken ct)
    {
        var code = Code(type.BranchId, type.RoomTypeId);
        var setting = await db.ReferenceValues.SingleOrDefaultAsync(v => v.Kind == Kind && v.Code == code, ct);
        if (setting == null)
        {
            setting = new ReferenceValue { Kind = Kind, Code = code, Name = code };
            db.ReferenceValues.Add(setting);
        }
        setting.IsActive = true;
        setting.SettingsJson = JsonSerializer.Serialize(new { cleaningMinutes = minutes });
        await db.SaveChangesAsync(ct);
    }
}
