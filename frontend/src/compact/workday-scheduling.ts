import { ApiError, dateKey, message } from "./api";

export type CalendarMarker = {
  date: string;
  name: string;
  kind: string;
  source: string;
};
export type WorkdayCalendar = { markers: CalendarMarker[]; notice: string };
export const shiftTime = (minutes: number) => {
  if (minutes === 1440) return "24:00";
  const clock = minutes % 1440;
  return `${String(Math.floor(clock / 60)).padStart(2, "0")}:${String(clock % 60).padStart(2, "0")}${minutes > 1440 ? " (ngày hôm sau)" : ""}`;
};

export function assignmentTouchesDate(
  workDate: string,
  endMinute: number,
  date: string,
) {
  if (workDate === date) return true;
  if (endMinute <= 1440) return false;
  const next = new Date(`${workDate}T12:00:00`);
  next.setDate(next.getDate() + 1);
  return dateKey(next) === date;
}

export function monthDates(date: string, today: string): string[] {
  const first = new Date(`${date.slice(0, 7)}-01T12:00:00`);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  return Array.from({ length: last }, (_, i) =>
    dateKey(new Date(first.getFullYear(), first.getMonth(), i + 1, 12)),
  ).filter((day) => day >= today);
}
export function weekDates(date: string, today: string): string[] {
  const first = new Date(`${date}T12:00:00`);
  first.setDate(first.getDate() - ((first.getDay() + 6) % 7));
  return Array.from({ length: 7 }, (_, i) =>
    dateKey(
      new Date(first.getFullYear(), first.getMonth(), first.getDate() + i, 12),
    ),
  ).filter((day) => day >= today);
}
export type HourWarning = {
  period: "DAY" | "WEEK";
  from: string;
  to: string;
  existingMinutes: number;
  addedMinutes: number;
  totalMinutes: number;
  limitMinutes: number;
};
export const hoursText = (minutes: number) =>
  `${Math.floor(minutes / 60)} giờ${minutes % 60 ? ` ${minutes % 60} phút` : ""}`;

const errors: Record<string, string> = {
  HOUSEKEEPING_CYCLE_INVALID:
    "Bộ ca buồng phòng phải có đúng 3 ca, phủ đủ 24 giờ và giao nhau đúng 60 phút ở cả ba lần giao ca, kể cả qua ngày.",
  SHIFT_CONFIGURATION_CHANGED:
    "Mẫu ca buồng phòng đã thay đổi. Tải lại mẫu ca, kiểm tra danh sách thay thế rồi xác nhận lại.",
  HOUSEKEEPING_CYCLE_REQUIRED:
    "Cấu hình ca buồng phòng phải bảo đảm đủ 24 giờ và giao ca 60 phút; không thể thay riêng ca làm phá vỡ bộ ca hiện tại.",
  HOUSEKEEPING_FLOORS_UNAVAILABLE:
    "Chi nhánh chưa có tầng hoạt động để phân công.",
  HOUSEKEEPING_FLOOR_ORDER_INVALID:
    "Cần khai báo số tầng duy nhất cho các tầng hoạt động trước khi phân ca.",
  HOUSEKEEPING_FLOOR_PAIR_INVALID:
    "Cặp tầng không còn hợp lệ. Tải lại và chọn cặp tầng trong chi nhánh.",
  HOUSEKEEPING_FLOOR_ASSIGNMENTS_REQUIRED:
    "Chọn cặp tầng cho từng nhân viên và từng ngày phân ca.",
  FLOOR_ASSIGNMENT_OUT_OF_SELECTION:
    "Phân tầng phải thuộc đúng nhân viên/ngày đang phân ca.",
  FLOOR_ASSIGNMENT_DUPLICATE:
    "Mỗi nhân viên/ngày chỉ được có một cặp tầng trong ca này.",
  FLOOR_ASSIGNMENTS_HOUSEKEEPING_ONLY:
    "Chỉ phân cặp tầng cho ca nhân viên buồng phòng.",
  PREVIOUS_SHIFT_HOUSEKEEPING_ONLY:
    "Chỉ chọn ca liền trước khi cấu hình ca buồng phòng.",
  HOUSEKEEPING_PREVIOUS_SHIFT_INVALID:
    "Chọn ca liền trước đang hoạt động, cùng bộ phận và đối tượng.",
  HOUSEKEEPING_PREVIOUS_SHIFT_REQUIRED:
    "Chọn ca buồng phòng liền trước để cấu hình giao ca 60 phút.",
  HOUSEKEEPING_SHIFT_OVERLAP_60_REQUIRED:
    "Ca kế tiếp phải bắt đầu trước giờ kết thúc ca trước 60 phút và kết thúc sau ca trước. Tạo mẫu ca mới nếu mẫu cũ đã có lịch sử.",
  SHIFT_DATES_REQUIRED: "Chọn từ 1 đến 31 ngày để phân ca.",
  SHIFT_DUPLICATE_DATES: "Danh sách ngày có ngày bị lặp.",
  SHIFT_ONE_MONTH_REQUIRED: "Chọn các ngày trong cùng một tháng.",
  SHIFT_ONE_MONTH_OR_WEEK_REQUIRED:
    "Chọn các ngày trong cùng một tuần hoặc một tháng.",
  SHIFT_HOURS_CONFIRMATION_REQUIRED:
    "Lịch vượt giới hạn giờ áp dụng cho đối tượng, hoặc số giờ đã thay đổi. Hãy xem lại cảnh báo và xác nhận trước khi lưu.",
  SHIFT_ROLE_DEPARTMENT_MISMATCH:
    "Đối tượng không thuộc bộ phận đã chọn hoặc không còn nhân viên đủ điều kiện. Hãy chọn lại.",
  SHIFT_EMPLOYEES_REQUIRED: "Chọn từ 1 đến 100 nhân viên, không trùng người.",
  SHIFT_HOLIDAY_ACKNOWLEDGEMENT_REQUIRED:
    "Xác nhận đã xem các mốc lễ trong những ngày phân ca.",
  SHIFT_NAME_REQUIRED: "Nhập tên ca, tối đa 150 ký tự.",
  INVALID_SHIFT_DEFINITION:
    "Giờ kết thúc phải sau giờ bắt đầu, thời lượng tối đa 24 giờ; chọn ngày hôm sau cho ca qua đêm. Sức chứa từ 1 đến 100.",
  SHIFT_HISTORY_DEFINITION_LOCKED:
    "Ca đã có lịch sử: giữ bộ phận, đối tượng và giờ ca. Hãy tạo ca mới nếu cần thay đổi.",
  SHIFT_DEPARTMENT_INVALID: "Bộ phận phải đang hoạt động trong chi nhánh này.",
  SHIFT_ROLE_INVALID: "Đối tượng phải đang hoạt động và có quyền ghi nhận ca.",
  SHIFT_HAS_OPEN_ASSIGNMENTS:
    "Ca còn phân công chưa kết thúc. Hãy xử lý các phân công trước khi ngừng ca hoặc thay thế bộ 3 ca; lịch hiện tại chưa được thay đổi.",
  SHIFT_CAPACITY_BELOW_ASSIGNED:
    "Sức chứa mới thấp hơn số người đã phân trong một ngày.",
  SHIFT_DEFINITION_EXISTS: "Đã có ca cùng bộ phận, đối tượng và khung giờ.",
  SHIFT_EMPLOYEE_NOT_ELIGIBLE:
    "Có người không còn đủ điều kiện hoặc trùng lịch trong những ngày đã chọn. Hãy tải lại ứng viên.",
};
export const workdayMessage = (error: unknown) =>
  error instanceof ApiError && errors[error.code]
    ? errors[error.code]
    : message(error);
