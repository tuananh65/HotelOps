import { ApiError, api, message } from "./api";

export type SupplyGroup = "A" | "B" | "C";
export type SupplyConfiguration = {
  configurationId: number;
  branchId: number;
  itemId: number | null;
  assetId: number | null;
  code: string;
  name: string;
  supplyGroup: SupplyGroup;
  warehouseId: number | null;
  unitId: number | null;
  unit: string | null;
  initialQuantity: number;
  minimumStock: number;
  perGuestQuantity: number;
  isActive: boolean;
  revision: number;
  updatedBy: number;
  updatedByName?: string | null;
  updatedAt: string;
  rowVersion: string;
};
export type SaveSupplyConfiguration = Pick<
  SupplyConfiguration,
  | "branchId"
  | "itemId"
  | "assetId"
  | "supplyGroup"
  | "warehouseId"
  | "unitId"
  | "initialQuantity"
  | "minimumStock"
  | "perGuestQuantity"
  | "isActive"
> & { rowVersion: string | null };
export type SupplyBalance = {
  balanceId: number;
  itemId: number;
  code: string;
  name: string;
  unitId: number;
  warehouseId: number;
  initialTarget: number;
  initialIssued: number;
  additionalIssued: number;
  reserved: number;
  used: number;
  returned: number;
  remaining: number;
  available: number;
  rowVersion: string;
};
export type SupplyAllocation = {
  allocationId: number;
  branchId: number;
  userId: number;
  assignmentId: number;
  status: string;
  shortageReason: string | null;
  createdAt: string;
  closedAt: string | null;
  rowVersion: string;
  items: SupplyBalance[];
  returnDueAt?: string | null;
  reusableItems?: {
    positionId: number;
    itemId: number;
    code: string;
    name: string;
    status: string;
    quantity: number;
    initialIssued?: number;
    additionalIssued?: number;
    used?: number;
    returned?: number;
  }[];
};
export type SupplyLedger = {
  ledgerId: number;
  itemId: number;
  kind: string;
  quantity: number;
  workId: number | null;
  reservationId: number | null;
  documentLineId: number | null;
  actorUserId: number;
  occurredAt: string;
};
export const supplyGroups: Record<SupplyGroup, string> = {
  A: "A · Vật tư cấp theo công việc",
  B: "B · Đồ dùng bền",
  C: "C · Thiết bị sửa chữa bên ngoài",
};
export const supplyQuantity = (value: number) =>
  value.toLocaleString("vi-VN", { maximumFractionDigits: 4 });
export const saveSupplyConfiguration = (body: SaveSupplyConfiguration) =>
  api<SupplyConfiguration>("supplies/configuration", body, "PUT");
export function supplyMessage(error: unknown): string {
  const code =
    error instanceof ApiError
      ? error.code
      : typeof error === "string"
        ? error
        : "";
  const labels: Record<string, string> = {
    INVALID_RECEIPT_QUANTITIES:
      "Số lượng thực nhận phải là số nguyên, không âm.",
    ALL_RECEIPT_LINES_REQUIRED:
      "Phiếu xuất đã thay đổi. Tải lại để xác nhận tất cả dòng vật tư, kể cả dòng nhận bằng không.",
    RECEIPT_EXCEEDS_OUTSTANDING:
      "Số lượng nhận vượt phần chưa nhận. Tải lại phiếu để kiểm tra.",
    EMPLOYEE_ISSUE_REQUIRED:
      "Chỉ nhận vật tư từ phiếu xuất cá nhân đã được thủ kho ghi sổ.",
    ISSUE_REVERSED: "Phiếu xuất này đã được đảo; không thể nhận thêm vật tư.",
    INVALID_RETURN_QUANTITY_OR_CONDITION:
      "Nhập số lượng trả lớn hơn không và chọn tình trạng hợp lệ.",
    RETURN_DAMAGED_BATCH_REQUIRED: "Đồ hỏng đã có đề nghị ghi giảm. Kiểm đếm và xác nhận toàn bộ phần còn lại theo tình trạng hỏng.",
    RETURN_EXCEEDS_AVAILABLE:
      "Số lượng trả vượt số còn giữ khả dụng. Tải lại số dư trước khi lập đề nghị khác.",
    RETURN_EXCEEDS_REQUEST:
      "Số nhận trả vượt phần còn lại của đề nghị. Tải lại danh sách để kiểm tra.",
    RETURN_CONDITION_REQUIRES_REVIEW:
      "Vật tư đã báo bẩn, hỏng, hết hạn hoặc cách ly cần được kiểm tra; không thể xác nhận ngay là tốt.",
    RETURN_REQUEST_NOT_FOUND:
      "Không tìm thấy đề nghị trả trong phạm vi được phép.",
    STAFF_WAREHOUSE_MISMATCH:
      "Vật tư thuộc kho khác với số đang giữ. Liên hệ thủ kho để đối soát.",
    STALE_ROW_VERSION:
      "Dữ liệu đã thay đổi. Đóng biểu mẫu và tải lại trước khi tiếp tục.",
    SUPPLY_CONFIGURATION_REQUIRED:
      "Chi nhánh chưa cấu hình định mức vật tư cho phòng.",
    STOCK_INSUFFICIENT:
      "Kho chưa đủ vật tư để cấp. Gửi yêu cầu bổ sung để được xử lý.",
    INVALID_SUPPLY_QUANTITY:
      "Số lượng phải là số nguyên, không âm.",
    INTEGER_QUANTITY_REQUIRED:
      "Chỉ nhập số lượng nguyên.",
    FILL_SUPPLY_CONFIGURATION_INCOMPLETE:
      "Chọn đơn vị và nhập định mức cho mỗi khách lớn hơn không.",
    BRANCH_REQUIRES_ONE_ACTIVE_WAREHOUSE:
      "Chi nhánh phải có đúng một kho hoạt động. Vui lòng kiểm tra cấu hình kho của chi nhánh.",
    REQUESTER_DEPARTMENT_MEMBERSHIP_REQUIRED:
      "Chưa xác định được bộ phận của bạn tại chi nhánh này. Vui lòng liên hệ quản lý.",
    SUPPLY_BASE_UNIT_REQUIRED: "Sử dụng đúng đơn vị cơ sở của vật tư.",
    WAREHOUSE_UNAVAILABLE:
      "Kho đã ngừng hoạt động hoặc không thuộc chi nhánh này.",
    ITEM_UNAVAILABLE: "Vật tư không còn hoạt động.",
    ASSET_UNAVAILABLE: "Tài sản không còn hoạt động tại chi nhánh này.",
    SUPPLY_RESERVATIONS_OPEN:
      "Còn vật tư giữ cho công việc. Giải quyết công việc trước khi kết thúc ca.",
    SUPPLY_OWNER_REQUIRED: "Bạn chỉ được xem vật tư của mình.",
  };
  return (
    labels[code.split(":")[0]] ||
    (typeof error === "string"
      ? "Không thể xử lý vật tư. Vui lòng tải lại hoặc liên hệ giám sát."
      : message(error))
  );
}
