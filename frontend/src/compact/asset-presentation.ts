export const assetConditions: Record<string, string> = {
  PENDING_INSPECTION: "Chờ kiểm kê thực tế",
  GOOD: "Tốt",
  FAIR: "Trung bình",
  POOR: "Kém",
  FAULTY: "Hỏng",
  UNDER_REPAIR: "Đang sửa chữa",
  LOST: "Thất lạc",
};

export const assetEventNames: Record<string, string> = {
  REGISTER: "Đăng ký tài sản",
  CONDITION: "Cập nhật tình trạng",
  MOVE: "Di chuyển tài sản",
  HANDOVER: "Bàn giao tài sản",
  ACCEPT: "Nhận bàn giao",
  REJECT: "Từ chối bàn giao",
  RETIRE: "Ngừng sử dụng",
  REPLACEMENT_IN: "Lắp thiết bị thay thế",
  REPLACEMENT_OUT: "Gỡ thiết bị cũ",
  INTERNAL_REPAIR_ASSIGNED: "Phân công sửa chữa",
};

export function assetConditionLabel(code: string) {
  return assetConditions[code] || "Chưa xác định";
}

export function assetConditionCounts(
  rows: { condition: string; count: number }[],
) {
  const counts = { good: 0, faulty: 0, other: 0 };
  for (const row of rows) {
    const group =
      row.condition === "GOOD"
        ? "good"
        : row.condition === "FAULTY"
          ? "faulty"
          : "other";
    counts[group] += row.count;
  }
  return counts;
}
