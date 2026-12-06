using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public static class HousekeepingFloorPairs
{
    public static async Task<HousekeepingFloorPairDto[]> Load(HotelOpsCompactDbContext db, long branchId, CancellationToken ct)
        => Build(await db.Locations.AsNoTracking().Where(x => x.BranchId == branchId && x.Kind == "FLOOR" && x.IsActive)
            .Select(x => new HousekeepingFloorDto(x.LocationId, x.Name, x.FloorNumber)).ToArrayAsync(ct));

    public static HousekeepingFloorPairDto[] Build(IEnumerable<HousekeepingFloorDto> source)
    {
        var floors = source.ToArray();
        if (floors.Length == 0) throw new ApiException(409, "HOUSEKEEPING_FLOORS_UNAVAILABLE", "Chi nhánh chưa có tầng hoạt động để phân công.");
        if (floors.Any(x => x.FloorNumber == null) || floors.Select(x => x.FloorNumber).Distinct().Count() != floors.Length
            || floors.Select(x => x.LocationId).Distinct().Count() != floors.Length)
            throw new ApiException(409, "HOUSEKEEPING_FLOOR_ORDER_INVALID", "Cần khai báo số tầng duy nhất cho từng tầng hoạt động; không thể tự suy ra từ mã phòng.");
        return floors.OrderBy(x => x.FloorNumber).Chunk(2).Select(pair => new HousekeepingFloorPairDto(
            string.Join("-", pair.Select(x => x.LocationId)), string.Join(" – ", pair.Select(x => x.Name)),
            pair[0].LocationId, pair.Length == 2 ? pair[1].LocationId : null, pair)).ToArray();
    }

    public static async Task<long?> ResolveRoomFloor(HotelOpsCompactDbContext db, long branchId, long roomId, CancellationToken ct)
    {
        var location = await db.Rooms.AsNoTracking().Where(r => r.RoomId == roomId && r.BranchId == branchId && r.IsActive)
            .Select(r => (long?)r.LocationId).SingleOrDefaultAsync(ct);
        if (location == null) return null;
        var locations = await db.Locations.AsNoTracking().Where(x => x.BranchId == branchId).ToArrayAsync(ct);
        return ResolveFloor(locations, location.Value);
    }

    public static long? ResolveFloor(IEnumerable<Location> source, long locationId)
    {
        var locations = source.ToDictionary(x => x.LocationId);
        var visited = new HashSet<long>();
        long? current = locationId;
        long? branch = null;
        while (current != null && visited.Add(current.Value) && locations.TryGetValue(current.Value, out var row))
        {
            branch ??= row.BranchId;
            if (!row.IsActive || row.BranchId != branch) return null;
            if (row.Kind == "FLOOR") return row.LocationId;
            if (row.Kind != "AREA") return null;
            current = row.ParentLocationId;
        }
        return null;
    }

    public static HousekeepingFloorPairDto RequirePair(HousekeepingFloorPairDto[] pairs, long? first, long? second)
        => pairs.SingleOrDefault(p => p.FirstFloorLocationId == first && p.SecondFloorLocationId == second)
            ?? throw new ApiException(400, "HOUSEKEEPING_FLOOR_PAIR_INVALID", "Chọn đúng cặp tầng hoạt động của chi nhánh cho từng nhân viên/ngày.");
}
