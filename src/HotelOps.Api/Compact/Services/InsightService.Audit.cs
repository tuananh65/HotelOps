using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class InsightService
{
    public async Task<object> Audit(long branchId, int page, CancellationToken ct, string? search = null)
    {
        await access.Require("AUDIT_VIEW", branchId, ct: ct);
        var global = await access.Allows("AUDIT_VIEW", ct: ct);
        return await AuditPage(branchId, global, page, search).ToArrayAsync(ct);
    }

    private IQueryable<AuditRow> AuditPage(long branchId, bool global, int page, string? search)
    {
        var query = from log in db.AuditLogs.AsNoTracking()
            where log.BranchId == branchId || (global && log.BranchId == null)
            join user in db.Users on log.ActorUserId equals user.UserId into actors
            from actorUser in actors.DefaultIfEmpty()
            select new
            {
                log.AuditId, log.BranchId, log.ActorUserId, log.EntityType, log.EntityKey,
                log.Action, log.OccurredAt, log.OperationKey,
                ActorName = actorUser == null ? null : actorUser.FullName,
                RoomCode = log.EntityType == "Room" ? db.Rooms
                    .Where(r => r.BranchId == log.BranchId && r.RoomId.ToString() == log.EntityKey)
                    .Select(r => r.Code).FirstOrDefault() : null,
                LotNumber = log.EntityType == "StockBatch" ? db.StockBatches
                    .Where(b => b.BranchId == log.BranchId && b.BatchId.ToString() == log.EntityKey)
                    .Select(b => b.LotNumber).FirstOrDefault() : null
            };

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim();
            var actions = MatchingCodes(ActionLabels, term);
            var types = MatchingCodes(EntityLabels, term);
            var matchesRoomMove = OperationEventLabel("MOVE", "Room").Contains(term, StringComparison.OrdinalIgnoreCase);
            var matchesSystem = "Hệ thống".Contains(term, StringComparison.OrdinalIgnoreCase);
            query = query.Where(x => x.EntityType.Contains(term) || x.EntityKey.Contains(term) || x.Action.Contains(term)
                || types.Contains(x.EntityType)
                || (matchesRoomMove && x.EntityType == "Room" && x.Action == "MOVE")
                || (actions.Contains(x.Action) && (x.EntityType != "Room" || x.Action != "MOVE"))
                || (matchesSystem && x.ActorUserId == null)
                || (x.ActorName != null && x.ActorName.Contains(term))
                || (x.RoomCode != null && ("Phòng " + x.RoomCode).Contains(term))
                || (x.LotNumber != null && x.LotNumber.Contains(term))
                || (x.EntityType == "InventoryDocument" && ("Phiếu kho #" + x.EntityKey).Contains(term)));
        }

        return query.OrderByDescending(x => x.AuditId).Skip((Math.Max(1, page) - 1) * 100).Take(100)
            .Select(x => new AuditRow(x.AuditId, x.BranchId, x.ActorUserId, x.EntityType, x.EntityKey,
                x.Action, x.OccurredAt, x.OperationKey, x.ActorName,
                OperationEventLabel(x.Action, x.EntityType), AuditSubject(x.EntityType, x.EntityKey, x.RoomCode, x.LotNumber)));
    }

    private sealed record AuditRow(long AuditId, long? BranchId, long? ActorUserId, string EntityType,
        string EntityKey, string Action, DateTime OccurredAt, Guid OperationKey, string? ActorName,
        string ActionLabel, string EntityLabel);

    private static string[] MatchingCodes(Dictionary<string, string> labels, string term) =>
        labels.Where(pair => pair.Value.Contains(term, StringComparison.OrdinalIgnoreCase))
            .Select(pair => pair.Key).ToArray();

    private static string AuditSubject(string type, string key, string? roomCode, string? lotNumber)
    {
        if (type == "Room") return string.IsNullOrWhiteSpace(roomCode) ? "Phòng chưa rõ số" : $"Phòng {roomCode}";
        if (type == "StockBatch" && !string.IsNullOrWhiteSpace(lotNumber)) return $"Lô vật tư {lotNumber}";
        var label = EntityLabels.GetValueOrDefault(type, "Đối tượng khác");
        return long.TryParse(key, out _) ? $"{label} #{key}" : label;
    }

    private static readonly Dictionary<string, string> EntityLabels = new(StringComparer.OrdinalIgnoreCase)
    {
        ["Room"] = "Phòng", ["RoomType"] = "Loại phòng", ["RoomIssueType"] = "Loại sự cố phòng",
        ["Branch"] = "Chi nhánh", ["Location"] = "Vị trí", ["Department"] = "Bộ phận",
        ["User"] = "Tài khoản", ["Role"] = "Vai trò", ["Permission"] = "Quyền",
        ["UserRole"] = "Vai trò của người dùng", ["Membership"] = "Phân bổ nhân sự",
        ["ReferenceValue"] = "Danh mục", ["Attachment"] = "Tệp đính kèm",
        ["Work"] = "Công việc", ["WorkItem"] = "Công việc", ["WorkTemplate"] = "Mẫu công việc",
        ["Workday"] = "Phân ca", ["WorkdayShift"] = "Ca làm việc", ["HousekeepingCycle"] = "Chu kỳ dọn phòng",
        ["ChecklistTemplate"] = "Mẫu kiểm tra", ["ChecklistResult"] = "Kết quả kiểm tra", ["Finding"] = "Lỗi kiểm tra",
        ["RequestWorkflow"] = "Yêu cầu nội bộ", ["InternalRequestType"] = "Loại yêu cầu nội bộ",
        ["Asset"] = "Tài sản", ["AssetRegistration"] = "Đăng ký tài sản",
        ["AutomaticAssetRegistration"] = "Đăng ký tài sản tự động",
        ["InventoryDocument"] = "Phiếu kho", ["StockBatch"] = "Lô vật tư", ["Warehouse"] = "Kho",
        ["InventoryItem"] = "Vật tư", ["InventoryPolicy"] = "Định mức tồn kho",
        ["ItemLifecycleProfile"] = "Cấu hình vòng đời vật tư", ["DirectReceipt"] = "Phiếu nhập kho",
        ["AssignedRoomSupply"] = "Cấp vật tư cho phòng", ["RoomAllocation"] = "Phân bổ vật tư phòng",
        ["SupplyConfiguration"] = "Cấu hình cấp vật tư", ["InitialIssue"] = "Phiếu cấp đầu ca",
        ["MaterialReceipt"] = "Nhận vật tư", ["MaterialReturn"] = "Trả vật tư",
        ["PersonalMaterialRequest"] = "Phiếu yêu cầu vật tư", ["PersonalMaterialSubmission"] = "Yêu cầu cấp vật tư",
        ["WorkMaterialRequest"] = "Yêu cầu vật tư cho công việc", ["LinenSupplyRequest"] = "Yêu cầu đồ vải",
        ["ReusableCommand"] = "Giao dịch vật tư tái sử dụng", ["ReusableWriteOff"] = "Ghi giảm vật tư tái sử dụng",
        ["StaffSupplyAllocation"] = "Vật tư cấp cho nhân viên", ["StaffSupplyBalance"] = "Vật tư nhân viên đang giữ"
    };
}
