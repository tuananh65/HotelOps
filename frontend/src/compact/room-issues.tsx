import { AlertPopup } from "./alert-popup";
import LocalDateTimeField from "./local-date-time-field";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./auth";
import { detailText } from "./detail-text";
import { api, ApiError, message, timestamp, type Row } from "./api";
import {
  Badge,
  ConfirmationActions,
  label,
  Dialog,
  Empty,
  Pager,
  State,
  useQuery,
} from "./ui";
import PageTitle from "./page-title";
import { reportTitle } from "./incident-fields";
import RoomIssueReportForm from "./room-issue-report-form";
import RoomIssueMove from "./room-issue-move";
import { ReplacementPanel } from "./asset-replacement";
import { EvidencePhoto } from "./cleaning-completion-report";
import RoomRepairReport from "./room-repair-report";
import { roomIssueActionStatus } from "./room-issue-action-status";
import { instant } from "./date-display";
import "./housekeeping-mobile.css";
import "./room-issue-detail.css";

const stages: Record<string, string> = {
  REPLACEMENT_REJECTED: "Kho từ chối — chờ giám sát xác minh",
  REPLACEMENT_REOPENED: "Đã xác minh lại — chờ kho cấp thay thế",
  APPROVED: "Đã xác nhận, chờ yêu cầu kho",
  MATERIAL_REQUESTED: "Chờ cấp và bổ sung đồ",
  REMEDY_REPORTED: "Chờ giám sát kiểm tra",
  REPLACEMENT_RECONCILED: "Đã đóng lệnh sửa cũ sau thay thế",
  MISSING_USED_VERIFIED: "Đã xác minh và ghi giảm đồ cũ bị thiếu",
};
/** Thirty minutes after the report, or after now when that time has already passed. */
function defaultRepairDue(createdAt?: string) {
  const halfHour = 30 * 60000;
  const reported = createdAt ? instant(createdAt) + halfHour : 0;
  const due = new Date(reported > Date.now() + 60000 ? reported : Date.now() + halfHour);
  return new Date(due.getTime() - due.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function stageName(value: string, replacement?: string, repairStatus?: string) {
  if (value === "ROOM_ISSUE_REPAIR_CREATED") {
    if (replacement === "REPLACEMENT_CONFIRMED" || replacement === "REPLACEMENT_APPROVED") return label(replacement);
    if (repairStatus === "PENDING") return "Chờ tiếp nhận";
  }
  return value === "LEGACY_ROOM_ISSUE_RECOVERED"
    ? "Xác minh hồ sơ cũ và chuyển sửa chữa"
    : stages[value?.replace("ROOM_ISSUE_", "")] || label(value);
}
export default function RoomIssues({
  detailOnly = false,
  requestView = false,
  selectedId,
  reportRoomId,
  onClose,
  onChanged,
  onRepair,
}: {
  detailOnly?: boolean;
  requestView?: boolean;
  selectedId?: number;
  /** Opens the report form for this room on top of the current screen. */
  reportRoomId?: number;
  onClose?: () => void;
  onChanged?: () => void;
  /** Takes over once a technician has the repair, so the screen can show that work instead. */
  onRepair?: (workId: number) => void;
} = {}) {
  const { branch, can, profile } = useAuth();
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const roomId = reportRoomId || Number(params.get("room"));
  const [id, setId] = useState(selectedId || Number(params.get("id")) || 0),
    [creating, setCreating] = useState(
      !!reportRoomId || (!detailOnly && params.get("create") === "1" && !!roomId),
    );
  const [revision, bump] = useState(0),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [moved, setMoved] = useState("");
  const supervisor = profile.roles.some(
    (r) =>
      r.code === "HOUSEKEEPING_SUPERVISOR" &&
      (r.branchId === branch || r.branchId === null),
  );
  const isHead =
    supervisor &&
    can("IR_PROCESS", false) &&
    !profile.roles.some(
      (r) =>
        r.code === "OPERATION_MANAGER" &&
        (r.branchId === branch || r.branchId === null),
    );
  const maintenanceLead = profile.roles.some(
    (r) =>
      r.code === "MAINTENANCE_SUPERVISOR" &&
      (r.branchId === branch || r.branchId === null),
  );
  const inFlight = useRef(false);
  const retries = useRef(new Map<string, Row>());
  const [confirmation, setConfirmation] = useState("");
  const [repairNote, setRepairNote] = useState("");
  const reviewVersion = useRef<{rowVersion: string; roomRowVersion: string} | null>(null);
  function confirmRepair(action: "review-pass" | "review-pass-cleaning" | "review-fail") {
    reviewVersion.current = {rowVersion: w.rowVersion, roomRowVersion: data.room.rowVersion};
    setRepairNote("");
    setError("");
    setConfirmation(action);
  }
  const [inspectionOpen, setInspectionOpen] = useState(false),
    [inspectionNote, setInspectionNote] = useState(""),
    [inspectionResult, setInspectionResult] = useState("");
  const reception = profile.roles.some(
    (r) =>
      r.code === "RECEPTION" && (r.branchId === branch || r.branchId === null),
  );
  const [page, setPage] = useState(1),
    [search, setSearch] = useState("");
  useEffect(() => {
    setPage(1);
    setSearch("");
  }, [branch]);
  const list = useQuery(
    detailOnly
      ? null
      : `work/room-issues?branchId=${branch}&page=${page}&search=${encodeURIComponent(search)}`,
    revision,
  );
  const detail = useQuery(id ? `work/room-issues/${id}` : null, revision);
  const manager = profile.roles.some(
    (r) =>
      r.code === "OPERATION_MANAGER" &&
      (r.branchId === branch || r.branchId === null),
  );
  const workflow = useQuery(
    id &&
      detail.data &&
      !manager &&
      !detail.data.legacy &&
      detail.data.canReadWorkflow === true &&
      !["ROOM_ISSUE_REPAIR_REVIEW", "ROOM_ISSUE_REPAIR_APPROVED"].includes(detail.data.stage) &&
      !detail.data.canRequestInspection &&
      !(isHead && detail.data.canReplaceMaterial)
      ? `requests/${id}`
      : null,
    revision,
  );
  const canHandle =
    workflow.data?.actions?.some(
      (a: string) => a === "claim" || a === "release",
    ) === true ||
    detail.data?.canDecideMissingAssetPurchase === true ||
    detail.data?.canVerifyMissingReusable === true ||
    detail.data?.canVerifyMissingAsset === true ||
    detail.data?.canRecordMissingAssetDelivery === true ||
    detail.data?.canInspectMissingAssetDelivery === true;
  const needsAssignedWork = !reception && !Number(params.get("work"));
  const types = useQuery(
    creating && !needsAssignedWork ? `work/room-issue-types?branchId=${branch}` : null,
    revision,
  );
  const objects = useQuery(
    creating && !needsAssignedWork
      ? `work/room-issue-objects?branchId=${branch}&roomId=${roomId}${params.get("work") ? `&workId=${Number(params.get("work"))}` : ""}`
      : null,
    revision,
  );
  const options = useQuery(
    isHead ||
      detail.data?.canIssueReusable ||
      (detail.data?.info?.reusable && detail.data?.store)
      ? `workspace/options?branchId=${branch}`
      : null,
    revision,
  );
  const data = detail.data,
    w = data?.work?.fields,
    stage = data?.stage?.replace("ROOM_ISSUE_", "");
  const reviewingRepair = stage === "REPAIR_REVIEW";
  const canReviewRepair = reviewingRepair && data?.canReviewRepair === true;
  const requiresCleaning = confirmation === "review-pass-cleaning";
  const repairDecision = requiresCleaning || confirmation === "review-pass" || confirmation === "review-fail";
  const reusable = data?.info?.reusable === true;
  const currentReason = data?.currentReason ?? data?.events?.find((event: Row) => event.eventType === data.stage)?.reason;
  const currentRepair = data?.maintenance?.find((repair: Row) => repair.status !== "CANCELLED");
  const replacement = currentRepair?.replacementState;
  const replacementPending = stage === "REPAIR_CREATED" &&
    ["REPLACEMENT_CONFIRMED", "REPLACEMENT_APPROVED"].includes(replacement);
  const waitingForTechnician = stage === "REPAIR_CREATED" && !replacementPending && currentRepair?.status === "PENDING";
  const repairing = stage === "REPAIR_CREATED" && !replacementPending && currentRepair?.status === "IN_PROGRESS";
  const showRepairStage = waitingForTechnician || repairing || replacementPending || reviewingRepair || stage === "REPAIR_APPROVED";
  const repairLabel = stageName(data?.stage, replacement, currentRepair?.status);
  const repairMessage = waitingForTechnician
    ? "Đang chờ kỹ thuật viên tiếp nhận công việc."
    : repairing ? "Kỹ thuật viên đang khắc phục sự cố." : null;
  const activeRepair = onRepair && stage === "REPAIR_CREATED" && !replacementPending &&
    ["PENDING", "IN_PROGRESS", "ON_HOLD"].includes(currentRepair?.status) ? currentRepair.workId : 0;
  useEffect(() => {
    if (activeRepair) onRepair?.(activeRepair);
  }, [activeRepair]);
  const housekeeping = data?.housekeeping;
  const housekeepingWork = ["HOUSEKEEPING_ASSIGNED", "HOUSEKEEPING_REWORK"].includes(stage);
  const canAssignHousekeeper = isHead && housekeeping?.canAssign === true;
  const housekeepers = useQuery<Row[]>(
    canAssignHousekeeper ? `work/candidates?branchId=${branch}&kind=CLEANING` : null,
    revision,
  );
  const availableHousekeepers = (Array.isArray(housekeepers.data) ? housekeepers.data : []).filter(
    (person) => person.userId !== profile.user.fields.userId &&
      !(housekeepingWork && person.userId === housekeeping?.assigneeUserId),
  );
  const missingReusable =
    reusable &&
    data?.info?.kind === "MISSING" &&
    data?.info?.dirtySources != null;
  const missingAsset = !!w?.assetId && data?.info?.kind === "MISSING";
  const remainingReturns = Math.max(
    0,
    Number(data?.info?.quantity || 0) -
      Number(data?.reusableRemedy?.returnedQuantity || 0),
  );
  const incompleteReusable =
    reusable &&
    (Number(data?.reusableRemedy?.issuedQuantity || 0) !==
      Number(data?.info?.quantity) ||
      (data?.info?.kind === "BROKEN" && remainingReturns > 0));
  const remainingReplacement = Math.max(0, Number(data?.info?.quantity || 0) - Number(data?.reusableRemedy?.issuedQuantity || 0));
  const canRequestReplacement = !!data?.canIssueReusable || (reusable && !missingReusable && data?.store && stage === "MATERIAL_REQUESTED"
    && remainingReplacement > 0 && data.materials.every((d: Row) => ["FULLY_ISSUED", "REJECTED", "CANCELLED", "REMAINDER_CLOSED"].includes(d.status)));
  const technicians = useQuery(
    data?.lead && data?.canCreateRepair
      ? `work/technicians?branchId=${branch}`
      : null,
    revision,
  );
  const availableTechnicians: Row[] = (technicians.data?.items || []).filter(
    (t: Row) => t.userId !== profile.user.fields.userId,
  );
  const rows = (list.data?.items || []) as Row[];
  function returnToWork() {
    const work = Number(params.get("work"));
    if (!work) return false;
    location.hash = `${profile.roles.some((r) => r.code === "HK_STAFF") ? "cleaning" : "work"}?kind=${params.get("workKind") === "REWORK" ? "REWORK" : "CLEANING"}&id=${work}`;
    return true;
  }
  async function save(path: string, body: Row, method = "POST") {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError("");
    // Preserve both the operation key and original version on an uncertain retry.
    const {
      operationKey: _key,
      rowVersion: _version,
      roomRowVersion: _roomVersion,
      ...intent
    } = body;
    const retryKey = JSON.stringify([path, method, intent, repairDecision ? [_version, _roomVersion] : null]);
    const payload = retries.current.get(retryKey) || {
      ...body,
      operationKey: crypto.randomUUID(),
    };
    retries.current.set(retryKey, payload);
    try {
      const result = await api(path, payload, method);
      retries.current.delete(retryKey);
      if (path === "work/room-issues" || path === "work/room-issues/batch") {
        setCreating(false);
        if (returnToWork()) return true;
        setId(result.workIds?.[0] || result.fields?.workId || 0);
      }
      bump((n) => n + 1);
      onChanged?.();
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status > 0 && e.status < 500)
        retries.current.delete(retryKey);
      const issueErrors: Record<string, string> = {
        PRIORITY_AND_FUTURE_DEADLINE_REQUIRED: "Chọn hạn xử lý sau thời điểm hiện tại.",
        INVALID_CLEANING_IMAGE: "Ảnh sự cố bị lỗi. Chọn ảnh JPEG hoặc PNG khác.",
        CLEANING_IMAGE_PNG_JPEG_ONLY: "Chọn ảnh sự cố định dạng JPEG hoặc PNG.",
        CLEANING_IMAGE_DIMENSIONS: "Ảnh sự cố vượt quá 40 triệu điểm ảnh. Chọn ảnh nhỏ hơn.",
        CLEANING_NOT_READY_FOR_REVIEW: "Nhân viên chưa nộp kết quả dọn phòng. Chờ nộp kết quả rồi xác nhận sự cố.",
        REPAIR_CLEANING_IN_PROGRESS: "Phòng còn lượt dọn chưa hoàn tất. Chờ nhân viên nộp kết quả trước khi yêu cầu dọn lại.",
        REPAIR_CLEANING_UNAVAILABLE: "Phòng đang có khách hoặc đã ngừng phục vụ. Chưa thể giao dọn lại.",
        ASSET_DAMAGE_ALREADY_REPORTED: "Tài sản này đã có sự cố đang xử lý. Kiểm tra danh sách vừa cập nhật trước khi chọn tài sản khác.",
        INVALID_SEVERITY: "Mức độ sự cố đã thay đổi. Chọn lại mức độ trong danh sách mới.",
        ROOM_SPARE_UNAVAILABLE: "Đồ dùng dự phòng đã thay đổi. Vui lòng chọn lại trong danh sách.",
        ROOM_SPARE_NOTE_TOO_LONG: "Tên đồ dùng, số lượng và mô tả vượt quá 2.000 ký tự. Hãy rút ngắn mô tả.",
        STALE_ROW_VERSION: "Phòng hoặc sự cố vừa được cập nhật. Kiểm tra thông tin mới trước khi xác nhận.",
      };
      setError((e instanceof ApiError && issueErrors[e.code]) || message(e));
      bump((n) => n + 1);
      return false;
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }
  const act = (command: string, body: Row = {}) =>
    save(`work/room-issues/${id}/${command}`, {
      rowVersion: w.rowVersion,
      operationKey: crypto.randomUUID(),
      roomRowVersion: data.room.rowVersion,
      ...body,
    });
  // Read the report before choosing who handles it.
  const reportFirst = reception || data?.lead || !!housekeeping;
  const reportContent = (!requestView || !!housekeeping) && detailText(w?.description) && (
    <div><strong>Nội dung báo cáo</strong><p>{w.description}</p></div>
  );
  if (activeRepair) return null;
  return (
    <>
      {!detailOnly && (
        <PageTitle>
          <h1>Sự cố phòng & Khắc phục</h1>
        </PageTitle>
      )}
      {error && !creating && !id && <AlertPopup tone="error">{error}</AlertPopup>}
      {!detailOnly && (
        <label className="room-issue-search">
          Tìm phòng hoặc sự cố
          <input
            type="search"
            value={search}
            placeholder="Số phòng, tên sự cố..."
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </label>
      )}
      {!detailOnly && (
        <State {...list} retry={() => bump((n) => n + 1)}>
          <div className="room-issue-list">
            {rows.map((r) => (
              <button
                className="panel room-issue-card"
                key={r.workId}
                onClick={() => {
                  setId(r.workId);
                  setError("");
                  setMoved("");
                }}
              >
                <strong>{reportTitle(r.title)}</strong>
                <Badge
                  value={
                    r.legacy
                      ? "Sự cố cần xử lý theo hồ sơ gốc"
                      : stageName(r.stage, r.replacementState, r.repairStatus)
                  }
                />
              </button>
            ))}
          </div>
          {!rows.length && (
            <Empty>
              {search
                ? "Không tìm thấy sự cố phù hợp."
                : "Chưa có sự cố phòng trong phạm vi được giao."}
            </Empty>
          )}
          <Pager
            page={page}
            total={list.data?.total || 0}
            pageSize={25}
            onPage={setPage}
          />
        </State>
      )}
      {creating && (
        <Dialog
          title="Báo cáo sự cố phòng"
          close={() => {
            if (!pending) {
              setCreating(false);
              if (!returnToWork()) onClose?.();
            }
          }}
        >
          {needsAssignedWork && (
            <p role="alert">Mở công việc dọn phòng hoặc kiểm tra phòng được giao rồi chọn Báo sự cố trong lúc thực hiện.</p>
          )}
          <State {...objects}>
            <State {...types}>
              {objects.data && (
                <RoomIssueReportForm
                  objects={objects.data}
                  types={types.data || []}
                  supervisor={supervisor}
                  reception={reception}
                  pending={pending}
                  cleaningWorkId={Number(params.get("work")) || null}
                  submit={(type, lines, note, severityId, title, photo) => {
                    const impacts = type.impacts || [
                      { code: "READINESS", isActive: true },
                    ];
                    const single = lines.length === 1 && !!(title || photo);
                    save(single ? "work/room-issues" : "work/room-issues/batch", {
                      branchId: branch,
                      roomId,
                      typeId: type.referenceId,
                      severityId,
                      roomRowVersion: objects.data.rowVersion,
                      operationKey: crypto.randomUUID(),
                      note: note || null,
                      impact:
                        impacts.find(
                          (i: Row) => i.code === "READINESS" && i.isActive,
                        )?.code ||
                        impacts.find((i: Row) => i.isActive)?.code ||
                        "READINESS",
                      cleaningWorkId: Number(params.get("work")) || null,
                      ...(single ? { ...lines[0], title: title || null, photo }
                        : { lines, ...(title && { title }), ...(photo && { photo }) }),
                    });
                  }}
                />
              )}
            </State>
          </State>
          {error && <AlertPopup tone="error">{error}</AlertPopup>}
        </Dialog>
      )}
      {!!id && (
        <Dialog
          title={reportTitle(w?.title) || "Chi tiết sự cố phòng"}
          className="room-drawer room-issue-drawer"
          close={() => {
            if (!pending) {
              setId(0);
              onClose?.();
            }
          }}
        >
          <State {...detail} error={detail.error instanceof ApiError && detail.error.status === 403
            ? new ApiError(403, "ROOM_ISSUE_VIEW_DENIED") : detail.error}>
            {data?.legacy && (
              <section className="panel">
                <p>
                  Sự cố này được ghi nhận trước quy trình báo cáo phòng hiện
                  tại. Hồ sơ và lịch sử gốc được giữ nguyên.
                </p>
                {data.canRecover ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      await save(`work/room-issues/${id}/recover`, {
                        rowVersion: w.rowVersion,
                        roomRowVersion: data.room.rowVersion,
                        operationKey: crypto.randomUUID(),
                        assetId: Number(f.get("assetId")),
                        note: f.get("note"),
                      });
                    }}
                  >
                    <h3>Xác minh và chuyển sửa chữa</h3>
                    <p>
                      Chỉ chuyển khi đã kiểm tra thực tế và xác định tài sản
                      hỏng. Việc chuyển không đóng sự cố hoặc đưa phòng về sẵn
                      sàng.
                    </p>
                    <label>
                      Tài sản hỏng trong phòng
                      <select
                        name="assetId"
                        required
                        defaultValue={w.assetId || ""}
                      >
                        <option value="">Chọn tài sản đã xác minh</option>
                        {data.assets
                          .filter(
                            (a: Row) => !w.assetId || w.assetId === a.assetId,
                          )
                          .map((a: Row) => (
                            <option key={a.assetId} value={a.assetId}>
                              {a.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    <label>
                      Kết quả xác minh thực tế
                      <textarea name="note" required maxLength={2000} />
                    </label>
                    <button
                      className="primary"
                      disabled={pending || !data.assets.length}
                    >
                      Chuyển trưởng đội bảo trì
                    </button>
                  </form>
                ) : (
                  <p>
                    Giám sát buồng phòng cần xác minh hồ sơ trước khi chuyển xử
                    lý.
                  </p>
                )}
              </section>
            )}
            {data && !data.legacy && w && (
              <div className="room-issue-detail">
                <div className="room-issue-status">
                  <Badge
                    value={
                      reusable && !missingReusable && stage === "REPORTED"
                        ? "Chờ kho cấp thay thế"
                        : repairLabel
                    }
                  />
                  {!reception && data.reporterName && (
                    <div className="room-issue-reporter" role="group" aria-label="Người báo cáo sự cố">
                      <small>Người báo cáo sự cố</small>
                      <strong>{data.reporterName}</strong>
                      {data.reporterDepartment && <small>{data.reporterDepartment}</small>}
                    </div>
                  )}
                </div>
                {data.info?.assetIds?.length > 1 && (
                  <div><strong>Đồ vật gặp sự cố</strong><p>{data.info.objectName}</p></div>
                )}
                {reportFirst && reportContent}
                {housekeeping?.assigneeName && (
                  <p>
                    Nhân viên khắc phục: <strong>{housekeeping.assigneeName}</strong>
                    {housekeepingWork && w.dueAt && ` · Hạn xử lý: ${timestamp(w.dueAt)}`}
                  </p>
                )}
                {manager && can("ASSET_MANAGE", false) && stage === "REPAIR_CREATED" && (
                  replacement === "REPLACEMENT_CONFIRMED" ? (
                    <a className="button-link" href={`#requests?domain=replacement&id=${currentRepair.workId}`}>Xem đề xuất thay mới</a>
                  ) : replacement === "REPLACEMENT_APPROVED" && (
                    <a className="button-link" href={`#assets?replacement=${currentRepair.workId}`}>Ghi nhận lắp đặt</a>
                  )
                )}
                {!!data.photos?.length && (
                  <div className="cleaning-photo-grid">
                    {data.photos.map((attachmentId: number) => (
                      <EvidencePhoto key={attachmentId} file={{ attachmentId }} />
                    ))}
                  </div>
                )}
                {data.repairReport && (
                  <RoomRepairReport report={data.repairReport} />
                )}
                {canReviewRepair && (
                  <section>
                    <button className="primary" disabled={pending} onClick={() => confirmRepair("review-pass")}>
                      Hoàn thành
                    </button>
                    <button
                      disabled={pending}
                      style={{ maxWidth: "100%", whiteSpace: "normal" }}
                      onClick={() => confirmRepair("review-pass-cleaning")}
                    >
                      Hoàn thành + Cần dọn lại phòng
                    </button>
                    <button className="danger" disabled={pending} onClick={() => confirmRepair("review-fail")}>
                      Từ chối
                    </button>
                  </section>
                )}
                {missingReusable && (
                  <section className="panel">
                    <h3>Đồ thay thế bị thiếu</h3>
                    <p>
                      Số lượng báo thiếu: {data.info.quantity}. Không trừ thêm
                      đồ sạch khi xử lý báo cáo này.
                    </p>
                    <p>
                      Giám sát xác minh số đồ cũ thực tế không thu hồi được
                      trước khi ghi giảm. Số liệu và lịch sử lần thay đồ được
                      giữ để truy vết.
                    </p>
                    {data.canVerifyMissingReusable && (
                      <div className="room-report-actions">
                        <button
                          className="primary"
                          disabled={pending}
                          onClick={() => setConfirmation("approve")}
                        >
                          Xác minh và ghi giảm đồ cũ
                        </button>
                        <button
                          className="danger"
                          disabled={pending}
                          onClick={() => setConfirmation("reject")}
                        >
                          Từ chối báo cáo
                        </button>
                      </div>
                    )}
                  </section>
                )}
                {missingAsset && (
                  <section className="panel">
                    <h3>Tài sản trong phòng bị thiếu</h3>
                    <p>
                      Giám sát xác minh trước khi chuyển OM xử lý mua bổ sung.
                      Duyệt mua chưa đồng nghĩa tài sản đã được nhận hoặc phòng
                      đã sẵn sàng.
                    </p>
                    {data.canDecideMissingAssetPurchase && (
                      <div className="room-report-actions">
                        <button
                          className="primary"
                          disabled={pending}
                          onClick={() => setConfirmation("approve-purchase")}
                        >
                          Duyệt mua bổ sung
                        </button>
                        <button
                          className="danger"
                          disabled={pending}
                          onClick={() => setConfirmation("reject-purchase")}
                        >
                          Từ chối mua bổ sung
                        </button>
                      </div>
                    )}
                    {data.canRecordMissingAssetDelivery && (
                      <form
                        onSubmit={async (event) => {
                          event.preventDefault();
                          const fields = new FormData(event.currentTarget);
                          await act("record-delivery", {
                            replacementAssetId: Number(
                              fields.get("replacementAssetId"),
                            ),
                            note: fields.get("note"),
                          });
                        }}
                      >
                        <p>
                          Trong Tài sản &amp; Thiết bị, đánh dấu tài sản bị mất
                          là “Thất lạc” và bố trí tài sản cùng loại vào phòng.
                          Nếu tài sản thất lạc vẫn còn gắn với phòng, hệ thống
                          sẽ gỡ vị trí cũ khi bạn xác nhận bàn giao.
                        </p>
                        <label>
                          Tài sản đã bổ sung thực tế
                          <select
                            name="replacementAssetId"
                            required
                            defaultValue=""
                            disabled={pending}
                          >
                            <option value="">Chọn tài sản đã bố trí</option>
                            {(data.replacementAssets || []).map(
                              (asset: Row) => (
                                <option
                                  key={asset.assetId}
                                  value={asset.assetId}
                                >
                                  {asset.name}
                                </option>
                              ),
                            )}
                          </select>
                        </label>
                        {!(data.replacementAssets || []).length && (
                          <p>
                            Chưa có tài sản thay thế phù hợp được ghi nhận trong
                            phòng.
                          </p>
                        )}
                        <label>
                          Ghi chú bàn giao
                          <textarea
                            name="note"
                            required
                            maxLength={2000}
                            disabled={pending}
                          />
                        </label>
                        <button
                          className="primary"
                          disabled={
                            pending || !(data.replacementAssets || []).length
                          }
                        >
                          Ghi nhận đã bổ sung
                        </button>
                      </form>
                    )}
                    {data.canInspectMissingAssetDelivery && (
                      <button
                        className="primary"
                        disabled={pending}
                        onClick={() => {
                          setInspectionResult("");
                          setError("");
                          setInspectionOpen(true);
                        }}
                      >
                        Kiểm tra tài sản đã bổ sung
                      </button>
                    )}
                  </section>
                )}
                {reusable && !missingReusable && (
                  <section className="panel">
                    <h3>Thay thế đồ tái sử dụng</h3>
                    <p>
                      Số lượng báo cáo: {data.info.quantity}. Đã cấp thay thế:{" "}
                      {data.reusableRemedy?.issuedQuantity || 0}. Đã nhận đồ
                      hỏng: {data.reusableRemedy?.returnedQuantity || 0}.
                    </p>
                    {data.info.kind === "BROKEN" && remainingReturns > 0 && (
                      <p>
                        Còn {remainingReturns} đồ hỏng chưa nhận về kho. Chưa
                        thể kiểm tra đạt cho đến khi nhận đủ.
                      </p>
                    )}
                    {data.reusableRemedy?.lossAccountingReviewRequired && (
                      <p>
                        Đồ mất chưa được ghi nhận hoàn trả hoặc xóa sổ. Chênh
                        lệch sổ kho chờ quy trình đối soát mất được phê duyệt
                        riêng.
                      </p>
                    )}
                    {(canRequestReplacement ||
                      (data.store && ["INSPECTION_FAILED", "MATERIAL_REQUESTED"].includes(stage))) && (
                      <State {...options} retry={() => bump((n) => n + 1)}>
                        <form
                          key={`${id}:${stage}`}
                          onSubmit={(e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            act(
                              canRequestReplacement
                                ? "issue-replacement"
                                : "report-remedy",
                              {
                                warehouseId:
                                  Number(f.get("warehouseId")) || null,
                                quantity: canRequestReplacement
                                  ? remainingReplacement
                                  : 0,
                                returnedQuantity:
                                  !canRequestReplacement && data.info.kind === "BROKEN"
                                    ? Number(f.get("returnedQuantity"))
                                    : 0,
                                note: f.get("note") || null,
                              },
                            );
                          }}
                        >
                          <h3>
                            {canRequestReplacement
                              ? "Tạo yêu cầu cấp đồ thay thế"
                              : "Bổ sung kết quả khắc phục"}
                          </h3>
                          <label>
                            Kho cấp / nhận đồ hỏng
                            <select name="warehouseId" required defaultValue="">
                              <option value="">Chọn kho</option>
                              {(options.data?.warehouses || []).map(
                                (r: Row) => (
                                  <option
                                    key={r.warehouseId}
                                    value={r.warehouseId}
                                  >
                                    {r.name}
                                  </option>
                                ),
                              )}
                            </select>
                          </label>
                          <p>
                            {canRequestReplacement
                              ? `Tạo yêu cầu ${remainingReplacement} đồ thay thế. Kho duyệt và xác nhận xuất riêng trên phiếu vật tư.`
                              : "Chỉ gửi kiểm tra sau khi phiếu đã được duyệt và xuất đủ. Ghi nhận số đồ hỏng thực nhận về kho."}
                          </p>
                          {!canRequestReplacement && data.info.kind === "BROKEN" ? (
                            <label>
                              Số đồ hỏng thực nhận thêm
                              <input
                                name="returnedQuantity"
                                type="number"
                                min="0"
                                max={remainingReturns}
                                step={1}
                                required
                                defaultValue={0}
                              />
                            </label>
                          ) : (
                            <p>Tạo yêu cầu chưa làm thay đổi tồn kho.</p>
                          )}
                          <label>
                            Ghi chú xử lý
                            <textarea name="note" maxLength={2000} />
                          </label>
                          <button
                            className="primary"
                            disabled={pending || !canHandle}
                          >
                            {canRequestReplacement
                              ? "Gửi yêu cầu chờ kho duyệt"
                              : "Gửi lại giám sát kiểm tra"}
                          </button>
                        </form>
                      </State>
                    )}
                    {data.canIssueReusable && (
                      <button
                        disabled={pending || !canHandle}
                        onClick={() => setConfirmation("reject-replacement")}
                      >
                        Từ chối cấp thay thế
                      </button>
                    )}
                    {isHead && stage === "REPLACEMENT_REJECTED" && (
                      <>
                        <p>
                          Phòng vẫn bị chặn cho đến khi giám sát quyết định sau
                          xác minh.
                        </p>
                        <button
                          disabled={pending || !canHandle}
                          onClick={() => setConfirmation("approve")}
                        >
                          Xác minh lại và chuyển kho
                        </button>
                        <button
                          disabled={pending || !canHandle}
                          onClick={() => setConfirmation("reject")}
                        >
                          Hủy báo cáo sai
                        </button>
                      </>
                    )}
                  </section>
                )}
                {!reusable && data.lead && data.canCreateRepair && (
                  <form
                    className="room-repair-intake"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      const due = new Date(String(f.get("dueAt")));
                      if (!(due.getTime() > Date.now())) {
                        setError("Chọn hạn xử lý sau thời điểm hiện tại.");
                        return;
                      }
                      act("create-repair", {
                        userId: Number(f.get("technician")),
                        dueAt: due.toISOString(),
                        note: f.get("note"),
                      });
                    }}
                  >
                    <h3>Tiếp nhận và phân công sửa chữa</h3>
                    <State {...technicians}>
                      <label>
                        Nhân viên bảo trì
                        <select name="technician" required defaultValue="">
                          <option value="">Chọn người thực hiện</option>
                          {availableTechnicians.map((t: Row) => (
                            <option key={t.userId} value={t.userId}>
                              {t.fullName} ·{" "}
                              {t.busy ? "Đang làm việc" : "Đang rảnh"} ·{" "}
                              {t.open} việc đang mở
                            </option>
                          ))}
                        </select>
                      </label>
                      {!availableTechnicians.length && (
                        <p role="status">
                          Chưa có nhân viên bảo trì đang trong ca để nhận công
                          việc. Kiểm tra phân ca với quản lý vận hành.
                        </p>
                      )}
                    </State>
                    <LocalDateTimeField key={id} label="Hạn xử lý" name="dueAt" defaultValue={defaultRepairDue(w.createdAt)} required />
                    <label>
                      Hướng dẫn xử lý
                      <textarea name="note" maxLength={2000} />
                    </label>
                    <button
                      className="primary"
                      disabled={
                        pending ||
                        !canHandle ||
                        technicians.loading ||
                        !!technicians.error ||
                        !availableTechnicians.length
                      }
                    >
                      Tiếp nhận và giao sửa chữa
                    </button>
                  </form>
                )}
                {canAssignHousekeeper && (
                  <form
                    key={`${id}:${housekeeping.assigneeUserId || 0}`}
                    className="room-repair-intake"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      const due = new Date(String(f.get("dueAt")));
                      if (!(due.getTime() > Date.now())) {
                        setError("Chọn hạn xử lý sau thời điểm hiện tại.");
                        return;
                      }
                      act("assign-housekeeping", {
                        userId: Number(f.get("housekeeper")),
                        dueAt: due.toISOString(),
                        note: f.get("note"),
                      });
                    }}
                  >
                    <h3>{housekeepingWork ? "Đổi nhân viên khắc phục" : "Tiếp nhận và giao nhân viên dọn phòng"}</h3>
                    <State {...housekeepers}>
                      <label>
                        Nhân viên dọn phòng
                        <select name="housekeeper" required defaultValue="">
                          <option value="">Chọn người thực hiện</option>
                          {availableHousekeepers.map((person) => (
                            <option key={person.userId} value={person.userId}>
                              {person.fullName} · {person.employeeCode}
                            </option>
                          ))}
                        </select>
                      </label>
                      {!availableHousekeepers.length && (
                        <p role="status">Chưa có nhân viên dọn phòng khác đang trong ca để nhận việc.</p>
                      )}
                    </State>
                    <LocalDateTimeField label="Hạn xử lý" name="dueAt" defaultValue={defaultRepairDue(w.createdAt)} required />
                    <label>
                      Hướng dẫn xử lý
                      <textarea name="note" maxLength={2000} />
                    </label>
                    <button
                      className="primary"
                      disabled={pending || !canHandle || housekeepers.loading || !!housekeepers.error || !availableHousekeepers.length}
                    >
                      {housekeepingWork ? "Đổi người khắc phục" : "Tiếp nhận và giao khắc phục"}
                    </button>
                  </form>
                )}
                {housekeeping?.canComplete && (
                  <form
                    className="room-repair-intake"
                    onSubmit={(e) => {
                      e.preventDefault();
                      act("complete-housekeeping", { note: new FormData(e.currentTarget).get("note") });
                    }}
                  >
                    <label>
                      Kết quả khắc phục
                      <textarea name="note" maxLength={2000} />
                    </label>
                    <button className="primary" disabled={pending}>Báo đã khắc phục xong</button>
                  </form>
                )}
                {isHead && housekeeping?.canReview && (
                  <section>
                    <button className="primary" disabled={pending || !canHandle} onClick={() => setConfirmation("housekeeping-pass")}>
                      Đạt — đóng sự cố
                    </button>
                    <button className="danger" disabled={pending || !canHandle} onClick={() => setConfirmation("housekeeping-fail")}>
                      Chưa đạt — khắc phục lại
                    </button>
                  </section>
                )}
                {workflow.error && (
                  <State {...workflow} error={workflow.error instanceof ApiError && workflow.error.status === 403
                    ? new ApiError(403, "ROOM_ISSUE_WORKFLOW_DENIED") : workflow.error}
                    retry={() => bump((n) => n + 1)}>
                    {null}
                  </State>
                )}
                {!reception && !housekeeping?.canComplete && workflow.data?.actionBlockedReason && (
                  <section className="panel" role="status">
                    <p>
                      {repairMessage ?? roomIssueActionStatus(
                        workflow.data.actionBlockedReason,
                        workflow.data.request?.queueRole,
                        workflow.data.request?.handlerName,
                      )}
                    </p>
                    <button onClick={() => bump((n) => n + 1)}>
                      Kiểm tra lại
                    </button>
                  </section>
                )}
                {!reusable &&
                  isHead &&
                  (missingAsset
                    ? data.canVerifyMissingAsset
                    : ["REPORTED", "INSPECTION_FAILED"].includes(stage) && !housekeeping?.canAssign) && (
                    <button
                      className="primary"
                      disabled={pending || !canHandle}
                      onClick={() => setConfirmation("approve")}
                    >
                      Xác nhận báo cáo
                    </button>
                  )}
                {!reusable &&
                  isHead &&
                  (missingAsset
                    ? data.canVerifyMissingAsset
                    : stage === "REPORTED" && !housekeeping?.canAssign) && (
                    <button
                      disabled={pending || !canHandle}
                      onClick={() => setConfirmation("reject")}
                    >
                      Từ chối báo cáo
                    </button>
                  )}
                {!reusable &&
                  isHead &&
                  stage === "APPROVED" &&
                  data.info.kind === "BROKEN" && (
                    <button
                      disabled={pending || !canHandle}
                      onClick={() => setConfirmation("send-repair")}
                    >
                      Gửi trưởng đội bảo trì khắc phục
                    </button>
                  )}

                {!reusable &&
                  !missingAsset &&
                  isHead &&
                  (["APPROVED", "INSPECTION_FAILED"].includes(stage) ||
                    data.canReplaceMaterial) &&
                  data.info.kind === "MISSING" && (
                    <State {...options}>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          const f = new FormData(e.currentTarget);
                          const number = (key: string) => Number(f.get(key));
                          act("request-material", {
                            departmentId: number("departmentId"),
                            warehouseId: number("warehouseId"),
                            itemId: number("itemId"),
                            unitId: number("unitId"),
                            quantity: number("quantity"),
                          });
                        }}
                      >
                        <h3>Yêu cầu kho bổ sung</h3>
                        <label>
                          Bộ phận yêu cầu
                          <select name="departmentId" required defaultValue="">
                            <option value="">Chọn bộ phận của bạn</option>
                            {(options.data?.departments || [])
                              .filter((d: Row) =>
                                profile.memberships.some(
                                  (m) =>
                                    m.branchId === branch &&
                                    m.departmentId === d.departmentId &&
                                    m.kind === "EMPLOYMENT",
                                ),
                              )
                              .map((d: Row) => (
                                <option
                                  key={d.departmentId}
                                  value={d.departmentId}
                                >
                                  {d.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label>
                          Kho cấp
                          <select name="warehouseId" required defaultValue="">
                            <option value="">Chọn kho</option>
                            {(options.data?.warehouses || []).map((r: Row) => (
                              <option key={r.warehouseId} value={r.warehouseId}>
                                {r.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label>
                          Vật tư bổ sung
                          <select
                            name="itemId"
                            required
                            defaultValue={data.info.itemId || ""}
                          >
                            <option value="">Chọn vật tư thay thế</option>
                            {(options.data?.items || [])
                              .filter(
                                (r: Row) =>
                                  !data.info.itemId ||
                                  r.itemId === data.info.itemId,
                              )
                              .map((r: Row) => (
                                <option key={r.itemId} value={r.itemId}>
                                  {r.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label>
                          Đơn vị
                          <select name="unitId" required defaultValue="">
                            <option value="">Chọn đơn vị</option>
                            {(options.data?.references || [])
                              .filter((r: Row) => r.kind === "UOM")
                              .map((r: Row) => (
                                <option
                                  key={r.referenceId}
                                  value={r.referenceId}
                                >
                                  {r.name}
                                </option>
                              ))}
                          </select>
                        </label>
                        <label>
                          Số lượng
                          <input
                            name="quantity"
                            type="number"
                            min={1}
                            step={1}
                            required
                            defaultValue={1}
                          />
                        </label>
                        <p>
                          Chỉ yêu cầu số lượng thực sự còn thiếu. Kho tiếp nhận
                          và ghi nhận cấp phát thực tế.
                        </p>
                        <button
                          disabled={
                            pending || (!canHandle && !data.canReplaceMaterial)
                          }
                        >
                          Tạo và gửi yêu cầu vật tư
                        </button>
                      </form>
                    </State>
                  )}
                {!maintenanceLead && !!data.maintenance.length && (
                  <section>
                    <h3>Công việc bảo trì</h3>
                    {data.maintenance.map((m: Row) => (
                      <div key={m.workId}>
                        <p>
                          {can("MAINTENANCE_VIEW") ? (
                            <a href={`#work?kind=MAINTENANCE&id=${m.workId}`}>
                              {m.title}
                            </a>
                          ) : (
                            m.title
                          )}{" "}
                          ·{" "}
                          <Badge
                            value={
                              m === currentRepair && showRepairStage
                                ? repairLabel
                                : m.result === "FAIL"
                                  ? "Không thể sửa"
                                  : m.status === "CLOSED"
                                    ? "Đã kiểm tra đạt"
                                    : m.status === "COMPLETED"
                                      ? "Đã sửa xong — Chờ kiểm tra phòng"
                                      : "Đang xử lý"
                            }
                          />
                        </p>
                      </div>
                    ))}
                  </section>
                )}
                {data.lead && data.maintenance.filter((m: Row) => m.result === "FAIL").map((m: Row) => (
                  <ReplacementPanel
                    key={m.workId}
                    id={m.workId}
                    showHistory={manager && !requestView}
                    showReport={!data.repairReport || m.workId !== currentRepair?.workId}
                    onSaved={() => bump((n) => n + 1)}
                  />
                ))}
                {!!data.materials.length && (
                  <section>
                    <h3>Yêu cầu bổ sung</h3>
                    {data.materials.map((d: Row) => (
                      <p key={d.documentId}>
                        {can("MR_VIEW") ? (
                          <a
                            href={`#documents?kind=MATERIAL_REQUEST&id=${d.documentId}`}
                          >
                            Mở phiếu vật tư
                          </a>
                        ) : (
                          "Phiếu vật tư"
                        )}{" "}
                        ·{" "}
                        <Badge value={d.status === "FULLY_ISSUED" ? d.status : "Đang xử lý"} />
                      </p>
                    ))}
                  </section>
                )}
                {data.lead &&
                  stage === "INSPECTION_REQUESTED" &&
                  data.info.kind === "BROKEN" &&
                  data.maintenance.some(
                    (m: Row) =>
                      m.status === "COMPLETED" && !m.technicalReviewed,
                  ) && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.currentTarget);
                        act("reopen-technical-review", { note: f.get("note") });
                      }}
                    >
                      <p>
                        Phiếu cũ chưa có nghiệm thu kỹ thuật. Mở lại để thực
                        hiện checklist và gửi nghiệm thu theo quy trình hiện
                        tại.
                      </p>
                      <label>
                        Lý do mở lại
                        <textarea
                          name="note"
                          required
                          maxLength={2000}
                        />
                      </label>
                      <button disabled={pending}>
                        Mở lại kiểm tra kỹ thuật
                      </button>
                    </form>
                  )}
                {!reusable && data.store && stage === "MATERIAL_REQUESTED" && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      act("report-remedy", {
                        note: f.get("note"),
                        documentId: Number(f.get("documentId")) || null,
                      });
                    }}
                  >
                    <h3>
                      {data.lead
                        ? "Nghiệm thu kỹ thuật"
                        : "Báo cáo đã khắc phục"}
                    </h3>
                    {data.store && (
                      <label>
                        Phiếu đã cấp đủ
                        <select name="documentId" required defaultValue="">
                          <option value="">Chọn phiếu</option>
                          {data.materials
                            .filter((d: Row) => d.status === "FULLY_ISSUED")
                            .map((d: Row) => (
                              <option key={d.documentId} value={d.documentId}>
                                Phiếu đã cấp đủ #{d.documentId}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                    <label>
                      Kết quả sửa chữa / bổ sung thực tế
                      <textarea
                        name="note"
                        required
                        maxLength={2000}
                      />
                    </label>
                    <button
                      className="primary"
                      disabled={pending || !canHandle}
                    >
                      Gửi giám sát buồng phòng kiểm tra
                    </button>
                  </form>
                )}
                {!reusable &&
                  isHead &&
                  (stage === "REMEDY_REPORTED" ||
                    data.canRequestInspection) && (
                    <button
                      className="primary"
                      disabled={
                        pending || (!canHandle && !data.canRequestInspection)
                      }
                      onClick={() => setConfirmation("request-inspection")}
                    >
                      Tiếp nhận kiểm tra phòng
                    </button>
                  )}
                {(reusable ? data.canReviewReusable : data.supervisor) &&
                  stage === "INSPECTION_REQUESTED" && (
                    <button
                      className="primary"
                      disabled={pending || !canHandle}
                      onClick={() => {
                        setInspectionResult("");
                        setInspectionNote("");
                        setInspectionOpen(true);
                        setError("");
                      }}
                    >
                      Gửi kết quả kiểm tra
                    </button>
                  )}
                {isHead && data.canReconcileRepair && (
                  <button
                    className="primary"
                    disabled={pending}
                    onClick={() => setConfirmation("reconcile-repair")}
                  >
                    Đóng lệnh sửa cũ sau thay thế
                  </button>
                )}
                {!reportFirst && reportContent}
                {(!manager || requestView) && detailText(currentReason) && currentReason !== w.description && (
                  <div><strong>Ghi chú xử lý</strong><p>{currentReason}</p></div>
                )}
                {manager && !requestView && (
                  <section className="room-issue-history">
                    <h3>Lịch sử xử lý</h3>
                    {data.events.map((e: Row, i: number) => (
                      <article key={i}>
                        <strong>{stageName(e.eventType)}</strong>
                        <small>{[e.actor, e.role, timestamp(e.occurredAt)].filter(Boolean).join(" · ")}</small>
                        {e.fromStatus && e.toStatus && e.fromStatus !== e.toStatus && (
                          <p>{label(e.fromStatus)} → {label(e.toStatus)}</p>
                        )}
                        {detailText(e.reason) && <p>{e.reason}</p>}
                      </article>
                    ))}
                  </section>
                )}
                {reception && w.roomId && !["CLOSED", "CANCELLED"].includes(w.status) && (
                  <RoomIssueMove
                    key={w.workId}
                    roomId={w.roomId}
                    issueTitle={reportTitle(w.title) || ""}
                    onMoved={(notice) => {
                      setMoved(notice);
                      bump((n) => n + 1);
                      onChanged?.();
                    }}
                  />
                )}
              </div>
            )}
          </State>
          {moved && <AlertPopup tone="success">{moved}</AlertPopup>}
          {error && !inspectionOpen && !confirmation && <AlertPopup tone="error">{error}</AlertPopup>}
        </Dialog>
      )}
      {inspectionOpen && (
        <Dialog
          className="confirmation-popup"
          title="Gửi kết quả kiểm tra phòng"
          close={() => !pending && setInspectionOpen(false)}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!inspectionResult || (inspectionResult === "FAIL" && !inspectionNote.trim())) return;
              const f = new FormData(e.currentTarget);
              if (
                await act(
                  inspectionResult === "PASS"
                    ? "inspection-pass"
                    : "inspection-fail",
                  { note: f.get("note") || null },
                )
              )
                setInspectionOpen(false);
            }}
          >
            <p>
              Kiểm tra thực tế theo checklist giấy, sau đó ghi nhận kết quả.
            </p>
            <label>
              Kết quả
              <select
                name="result"
                required
                value={inspectionResult}
                onChange={(e) => setInspectionResult(e.target.value)}
              >
                <option value="">Chọn kết quả kiểm tra</option>
                <option value="PASS" disabled={incompleteReusable}>
                  Đạt — hoàn tất kiểm tra phòng
                </option>
                <option value="FAIL">Không đạt — báo khắc phục tiếp</option>
              </select>
            </label>
            <label>
              Ghi chú (bắt buộc khi không đạt)
              <textarea
                name="note"
                required={inspectionResult === "FAIL"}
                value={inspectionNote}
                onChange={(e) => setInspectionNote(e.target.value)}
                maxLength={2000}
              />
            </label>
            {error && <AlertPopup tone="error">{error}</AlertPopup>}
            <ConfirmationActions
              pending={pending}
              disabled={
                !canHandle || !inspectionResult ||
                (inspectionResult === "FAIL" && !inspectionNote.trim()) ||
                (inspectionResult === "PASS" && incompleteReusable)
              }
              cancel={() => setInspectionOpen(false)}
            />
          </form>
        </Dialog>
      )}
      {confirmation && (
        <Dialog
          className="confirmation-popup"
          title={requiresCleaning ? "Hoàn thành + Cần dọn lại phòng"
            : confirmation === "review-pass" ? "Xác nhận sửa chữa và đóng sự cố"
            : confirmation === "review-fail" ? "Yêu cầu sửa lại"
            : confirmation === "housekeeping-pass" ? "Xác nhận đã khắc phục và đóng sự cố"
            : confirmation === "housekeeping-fail" ? "Yêu cầu khắc phục lại" : "Xác nhận xử lý báo cáo"}
          close={() => !pending && setConfirmation("")}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (inFlight.current || (repairDecision && !canReviewRepair)) return;
              const note = repairDecision ? repairNote.trim() : new FormData(e.currentTarget).get("note");
              if (confirmation === "review-fail" && !note) return;
              if (repairDecision) {
                const version = reviewVersion.current;
                if (version && version.rowVersion === w.rowVersion && version.roomRowVersion === data.room.rowVersion) {
                  await act(requiresCleaning ? "review-pass" : confirmation, {
                    note,
                    ...version,
                    ...(requiresCleaning ? { requiresCleaning: true } : {}),
                  });
                } else {
                  setError("Phiếu đã thay đổi. Vui lòng xem lại báo cáo sửa chữa.");
                }
                setConfirmation("");
              } else if (await act(confirmation, { note })) setConfirmation("");
            }}
          >
            <label>
              {confirmation === "approve" && data && (
                <span>Phòng {data.room.code} · {data.isOccupied ? "Đang có khách" : "Chưa có khách nhận phòng"}{data.severity && " · " + data.severity}{data.isBlocked && " · Đang chặn phòng"}<br /></span>
              )}
              {confirmation === "review-fail"
                ? "Lý do yêu cầu sửa lại (bắt buộc)"
                : confirmation === "housekeeping-fail"
                  ? "Lý do chưa đạt (bắt buộc)"
                : repairDecision || confirmation === "housekeeping-pass"
                  ? "Ghi chú xác nhận (không bắt buộc)"
                  : confirmation === "reject"
                    ? "Lý do từ chối"
                    : confirmation === "reconcile-repair"
                      ? "Ghi chú đóng lệnh sửa cũ theo kết quả kiểm tra đã đạt"
                      : "Kết quả xác minh / ghi chú"}
              <textarea
                name="note"
                value={repairDecision ? repairNote : undefined}
                onChange={repairDecision ? (event) => setRepairNote(event.target.value) : undefined}
                required={[
                  "approve",
                  "reject",
                  "review-fail",
                  "housekeeping-fail",
                  "reject-replacement",
                  "approve-purchase",
                  "reject-purchase",
                  "reconcile-repair",
                ].includes(confirmation)}
                maxLength={2000}
              />
            </label>
            {error && <AlertPopup tone="error">{error}</AlertPopup>}
            <ConfirmationActions
              pending={pending}
              disabled={
                repairDecision ? !canReviewRepair || (confirmation === "review-fail" && !repairNote.trim()) :
                !canHandle &&
                !(
                  confirmation === "reconcile-repair" &&
                  data?.canReconcileRepair
                ) &&
                !(
                  confirmation === "request-inspection" &&
                  data?.canRequestInspection
                )
              }
              cancel={() => { setError(""); setConfirmation(""); }}
            />
          </form>
        </Dialog>
      )}
    </>
  );
}
