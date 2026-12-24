import { AlertPopup } from "./alert-popup";
import { X } from "lucide-react";
import { assetConditions } from "./asset-presentation";
import { statusColors } from "./status-colors";
import "./popup-close.css";
import "./shift-status.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, message, type Row } from "./api";
import { displayTime } from "./date-display";
export function useQuery<T = any>(
  path: string | null,
  revision = 0,
  realtime = true,
  // Bumping this re-reads silently: no loading state, and a failed read keeps
  // the data already on screen.
  background = 0,
) {
  const seenBackground = useRef(background);
  const [notificationRevision, setNotificationRevision] = useState(0);
  useEffect(() => {
    if (
      !realtime ||
      !path ||
      !/^(work|requests|room-issues|insights|notifications|documents|rooms|inventory|staff-supplies|reusable-inventory)([/?-]|$)/.test(
        path,
      )
    )
      return;
    const refresh = () => setNotificationRevision((value) => value + 1);
    window.addEventListener("compact:notification-change", refresh);
    return () =>
      window.removeEventListener("compact:notification-change", refresh);
  }, [path, realtime]);
  const [state, set] = useState<{
    data?: T;
    error?: unknown;
    loading: boolean;
    path?: string | null;
  }>({ loading: true });
  useEffect(() => {
    const controller = new AbortController();
    const silent = seenBackground.current !== background;
    seenBackground.current = background;
    if (!silent)
      set((previous) => ({
        path,
        data: previous.path === path ? previous.data : undefined,
        loading: true,
      }));
    if (!path) {
      set({ path, loading: false });
      return;
    }
    api<T>(path, undefined, "GET", controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) set({ path, data, loading: false });
      },
      (error) => {
        if (!controller.signal.aborted)
          set((previous) =>
            silent && previous.path === path && previous.data !== undefined
              ? { ...previous, loading: false }
              : { path, error, loading: false },
          );
      },
    );
    return () => controller.abort();
  }, [path, revision, notificationRevision, background]);
  return state.path === path ? state : { loading: !!path };
}
export function State({
  loading,
  error,
  children,
  retry,
  data,
}: {
  loading?: boolean;
  error?: unknown;
  children: ReactNode;
  retry?: () => void;
  data?: unknown;
}) {
  if (loading && data === undefined)
    return (
      <div className="empty" role="status">
        <span className="spinner" /> Đang tải dữ liệu…
      </div>
    );
  if (error)
    return (
      <AlertPopup tone="error">
        {message(error)} {retry && <button onClick={retry}>Thử lại</button>}
      </AlertPopup>
    );
  return (
    <div className="query-state" aria-busy={!!loading} inert={!!loading}>
      {children}
    </div>
  );
}
export function Empty({
  children = "Chưa có dữ liệu trong phạm vi đã chọn.",
}: {
  children?: ReactNode;
}) {
  return <div className="empty">{children}</div>;
}
const labels: Record<string, string> = {
  OVERDUE: "Quá hạn",
  ...assetConditions,
  DAMAGED: "Hỏng",
  EXPIRED: "Hết hạn",
  QUARANTINED: "Cách ly",
  LEGACY_REVIEW: "Chờ đối soát",
  STAFF_HOLDING: "Nhân viên đang giữ",
  IN_USE: "Đang sử dụng",
  LAUNDRY: "Đang giặt",
  WRITTEN_OFF: "Đã ghi giảm",
  CONSUMABLE: "Vật tư tiêu hao",
  REUSABLE: "Vật tư tái sử dụng",
  UNCLASSIFIED: "Chưa phân loại",
  UNKNOWN: "Chưa xác định",
  RESERVED: "Đã đặt",
  RESERVE: "Đặt phòng",
  "CANCEL-RESERVATION": "Hủy đặt phòng",
  "CHECK-IN": "Khách đến nhận phòng",
  "CHECK-OUT": "Trả phòng",
  CHECKIN: "Khách đến nhận phòng",
  CHECKOUT: "Trả phòng",
  MOVE: "Chuyển khách sang phòng khác",
  OCCUPANCY_MOVE_IN: "Nhận khách chuyển đến",
  RESERVATION_MOVE_IN: "Nhận đặt phòng chuyển đến",
  RESERVATION_MOVE_OUT: "Chuyển đặt phòng sang phòng khác",
  INSPECTION_PASSED: "Kiểm tra phòng đạt",
  INSPECTION_FAILED: "Kiểm tra phòng không đạt",
  BLOCK: "Chặn phòng",
  UNBLOCK: "Gỡ chặn phòng",
  AUTO_END: "Tự động kết thúc ca",
  ADMIN_BASELINE_RESET: "Khởi tạo lại trạng thái phòng",
  NEEDS_CLEANING: "Cần dọn dẹp",
  PLANNED: "Đã phân ca",
  WORKING: "Đang trong ca",
  ACTIVE: "Đang hoạt động",
  INACTIVE: "Ngừng hoạt động",
  REASSIGNED: "Đã phân công lại",
  SUPERVISOR_HANDOVER_REQUESTED: "Đã đề nghị giám sát tiếp nhận bàn giao",
  SUPERVISOR_HANDOVER_ACCEPTED: "Giám sát đã tiếp nhận bàn giao",
  HANDOVER_OFFERED: "Đã đề nghị bàn giao",
  HANDOVER_ACCEPTED: "Đã nhận bàn giao",
  HANDOVER_REJECTED: "Đã từ chối bàn giao",
  CLEANING_WITH_INCIDENT: "Hoàn thành vệ sinh có sự cố",
  SUBMIT: "Đã gửi duyệt",
  REJECT: "Đã từ chối",
  CLOSE: "Đã đóng",
  "REQUEST-INFORMATION": "Yêu cầu bổ sung thông tin",
  ENDED: "Đã kết thúc",
  CANCELLED: "Đã hủy",
  READY: "Sẵn sàng",
  DIRTY: "Cần dọn",
  PENDING_CLEANING: "Chờ dọn phòng",
  CLEANING_IN_PROGRESS: "Đang dọn phòng",
  CREATED: "Đã tạo",
  LINE_SAVED: "Đã lưu vật tư",
  DRAFT_UPDATED: "Đã cập nhật thông tin phiếu",
  ASSIGN: "Phân ca",
  START: "Bắt đầu ca",
  AUTO_START: "Ca tự có hiệu lực",
  END: "Kết thúc ca",
  CANCEL: "Hủy ca",
  OCCUPIED: "Có khách",
  AVAILABLE: "Sẵn sàng",
  BLOCKED: "Bảo trì",
  IN_PROGRESS: "Đang thực hiện",
  ASSIGNED: "Đã giao",
  ACCEPTED: "Đã nhận",
  PENDING_ASSIGNMENT: "Chờ phân công",
  PENDING_ACCEPTANCE: "Chờ nhận",
  PENDING_INSPECTION: "Chờ kiểm tra",
  PENDING_REINSPECTION: "Chờ kiểm tra lại",
  PENDING_CONCLUSION: "Chờ kết luận",
  REWORK_REQUIRED: "Cần làm lại",
  COMPLETED: "Hoàn thành",
  CLOSED: "Đã đóng",
  OPEN: "Mới",
  PENDING: "Chờ xử lý",
  INSPECTING: "Đang kiểm tra",
  ON_HOLD: "Tạm dừng",
  PAUSED: "Tạm dừng",
  PENDING_VERIFICATION: "Chờ xác nhận",
  RESOLVED: "Đã xử lý",
  DRAFT: "Bản nháp",
  PENDING_APPROVAL: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  POSTED: "Đã ghi sổ",
  PASSED: "Đạt",
  FAILED: "Không đạt",
  REJECTED: "Từ chối",
  SUBMITTED: "Đã gửi",
  REQUESTED: "Đã yêu cầu",
  NEEDS_INFORMATION: "Cần bổ sung",
  PARTIALLY_ISSUED: "Đã cấp một phần",
  FULLY_ISSUED: "Đã cấp đủ",
  PARTIALLY_RECEIVED: "Đã nhận một phần",
  FULLY_RECEIVED: "Đã nhận đủ",
  RECEIVED: "Đã nhận",
  IN_TRANSIT: "Đang chuyển",
  COUNTED: "Đã kiểm đếm",
  REMAINDER_CLOSED: "Đã đóng phần còn lại",
  DERIVED: "Đã tạo chứng từ liên kết",
  POST: "Đã ghi sổ",
  APPROVE: "Đã duyệt",
  COUNT: "Đã kiểm đếm",
};
export const label = (s: string) => labels[s] || s;
export const personName = (name?: string, id?: number) =>
  name?.trim() || (id ? `Chưa có tên nhân viên (mã ${id})` : "Chưa rõ người thực hiện");
export const itemName = (name?: string, code?: string, id?: number) => {
  const title = name?.trim() && name !== code ? name : "Chưa có tên vật tư";
  return code ? `${title} · ${code}` : !name && id ? `${title} (mã ${id})` : title;
};
export function Badge({
  value,
  text,
  className = "",
}: {
  value: string;
  text?: string;
  className?: string;
}) {
  const shiftClass =
    value === "WORKING" ? "shift-working" : value === "ENDED" ? "shift-ended" : "";
  return (
    <span
      className={["badge", shiftClass, className].filter(Boolean).join(" ")}
      style={statusColors(value)}
    >
      {text ?? label(value)}
    </span>
  );
}
export function PopupClose({
  onClick,
  disabled = false,
  label = "Đóng",
}: {
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="button"
      className="popup-close"
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
    >
      <X size={18} aria-hidden="true" />
    </button>
  );
}
export function Dialog({
  title,
  children,
  close,
  closeDisabled = false,
  hideCloseButton = false,
  className,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  closeDisabled?: boolean;
  hideCloseButton?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdropPress = useRef(false);
  useEffect(() => {
    const before = document.activeElement as HTMLElement;
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      before?.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={className}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!closeDisabled) close();
      }}
      onPointerDown={(e) => {
        const bounds = e.currentTarget.getBoundingClientRect();
        backdropPress.current =
          e.target === e.currentTarget &&
          (e.clientX < bounds.left ||
            e.clientX > bounds.right ||
            e.clientY < bounds.top ||
            e.clientY > bounds.bottom);
      }}
      onClick={(e) => {
        const bounds = e.currentTarget.getBoundingClientRect();
        if (
          !closeDisabled &&
          backdropPress.current &&
          e.target === e.currentTarget &&
          (e.clientX < bounds.left ||
            e.clientX > bounds.right ||
            e.clientY < bounds.top ||
            e.clientY > bounds.bottom)
        )
          close();
        backdropPress.current = false;
      }}
    >
      <header>
        <h2>{title}</h2>
        {!hideCloseButton && <PopupClose onClick={close} disabled={closeDisabled} />}
      </header>
      {children}
    </dialog>
  );
}
export function ConfirmationActions({
  confirmLabel = "Xác nhận",
  cancel,
  confirm,
  pending = false,
  disabled = false,
}: {
  confirmLabel?: string;
  cancel: () => void;
  confirm?: () => void;
  pending?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="confirmation-actions">
      <button
        type={confirm ? "button" : "submit"}
        className="confirm-accept"
        disabled={pending || disabled}
        onClick={confirm}
      >
        {pending ? "Đang xử lý…" : confirmLabel}
      </button>
      <button
        type="button"
        className="confirm-cancel"
        disabled={pending}
        onClick={cancel}
      >
        Hủy
      </button>
    </div>
  );
}
export function ConfirmPopup({
  title,
  children,
  confirm,
  cancel,
  pending = false,
  disabled = false,
}: {
  title: string;
  children: ReactNode;
  confirm: () => void;
  cancel: () => void;
  pending?: boolean;
  disabled?: boolean;
}) {
  return (
    <Dialog
      title={title}
      className="confirmation-popup"
      close={cancel}
      closeDisabled={pending}
    >
      {children}
      <ConfirmationActions
        confirm={confirm}
        cancel={cancel}
        pending={pending}
        disabled={disabled}
      />
    </Dialog>
  );
}
export function History({ rows }: { rows: Row[] }) {
  return (
    <ol className="history">
      {rows.map((r, i) => (
        <li key={i}>
          <strong>{label(r.action || r.eventType || "Cập nhật")}</strong>
          <span>
            {personName(r.actor, r.actorUserId)} · {displayTime(r.occurredAt || r.createdAt)}
          </span>
          {(r.reason || r.note) && <p>{r.reason || r.note}</p>}
        </li>
      ))}
      {!rows.length && <Empty>Chưa có lịch sử.</Empty>}
    </ol>
  );
}
export function Pager({
  page,
  total,
  onPage,
  pageSize = 50,
}: {
  page: number;
  total: number;
  onPage: (p: number) => void;
  pageSize?: number;
}) {
  return (
    <div className="pager">
      <span role="status" aria-live="polite">
        Hiển thị {total ? (page - 1) * pageSize + 1 : 0}–
        {Math.min(page * pageSize, total)} / {total} bản ghi · Trang {page} /{" "}
        {Math.max(1, Math.ceil(total / pageSize))}
      </span>
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        Trước
      </button>
      <button
        type="button"
        disabled={page * pageSize >= total}
        onClick={() => onPage(page + 1)}
      >
        Tiếp
      </button>
    </div>
  );
}
