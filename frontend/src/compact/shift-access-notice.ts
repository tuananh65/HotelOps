export interface ShiftAccess {
  canOperate: boolean;
  block?: {
    code: string;
    assignmentId?: number;
    workDate?: string;
    shiftName?: string;
    returnDueAt?: string | null;
  } | null;
}

export function shiftAccessNotice(
  access: ShiftAccess | null,
  failed = false,
): string {
  if (failed)
    return "Chưa kiểm tra được trạng thái ca. Hệ thống sẽ tự thử lại; vui lòng kiểm tra kết nối.";
  if (!access) return "Đang kiểm tra trạng thái ca…";
  if (access.canOperate) return "";
  const block = access.block;
  const date = block?.workDate?.split("-").reverse().join("/");
  const shift = `${block?.shiftName ? `ca ${block.shiftName}` : "ca trước"}${date ? ` ngày ${date}` : ""}`;
  switch (block?.code) {
    case "PREVIOUS_SHIFT_OPEN":
      return `Bạn còn ${shift} chưa kết thúc. Chọn “Kết thúc ca” để đóng ca cũ. Vật tư được xử lý hoàn trả sau 5 phút; ca mới chỉ có thể kích hoạt khi ca cũ và vật tư đã được xử lý xong.`;
    case "OTHER_BRANCH_SHIFT":
      return `Bạn đang có ${shift} tại chi nhánh khác. Vui lòng kiểm tra lịch và hoàn tất ca đó trước khi làm việc tại chi nhánh này.`;
    case "SUPPLY_RETURN_PENDING": {
      const due = block.returnDueAt
        ? new Date(
            block.returnDueAt.endsWith("Z") ||
              /[+-]\d\d:\d\d$/.test(block.returnDueAt)
              ? block.returnDueAt
              : `${block.returnDueAt}Z`,
          )
        : null;
      const deadline =
        due && Number.isFinite(due.getTime())
          ? ` (mốc xử lý: ${due.toLocaleString("vi-VN")})`
          : "";
      return `Ca đã kết thúc. Vật tư của ${shift} đang chờ xử lý hoàn trả${deadline}. Hệ thống sẽ tự cập nhật khi hoàn tất; không cần phân ca lại.`;
    }
    case "SUPPLY_VERIFICATION_PENDING":
      return "Vật tư của ca trước còn chờ xác minh. Liên hệ bộ phận phụ trách để hoàn tất xác minh trước khi kích hoạt ca mới.";
    case "SHIFT_NOT_ELIGIBLE":
      return "Bạn có ca đang mở nhưng chưa đủ điều kiện thao tác tại chi nhánh này. Liên hệ quản lý vận hành kiểm tra vai trò, bộ phận và giờ ca.";
    default:
      return "Bạn cần được phân ca và đang trong giờ ca để thực hiện thao tác này. Liên hệ quản lý vận hành nếu cần kiểm tra phân ca.";
  }
}
