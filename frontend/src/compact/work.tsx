import { detailText } from "./detail-text";
import { AlertPopup } from "./alert-popup";
import LocalDateTimeField from "./local-date-time-field";
import CleaningCompletionReport, {
  CleaningReportHistory,
  RelatedCleaningReport,
} from "./cleaning-completion-report";
import MaintenanceResultReport from "./maintenance-result-report";
import WorkMaterialUse, { type WorkMaterialDraft } from "./work-material-use";
import { ReplacementPanel } from "./asset-replacement";
import PageTitle from "./page-title";
import { usePagedRows } from "./use-paged-rows";
import "./housekeeping-mobile.css";
import "./housekeeping-workspace.css";
import "./maintenance-detail.css";
import PageToolbar from "./page-toolbar";
import { useEffect, useRef, useState } from "react";
import { issueTitle, Severity } from "./incident-fields";
import { SlidersHorizontal } from "lucide-react";
import {
  action,
  api,
  ApiError,
  fields,
  message,
  type Row,
  type Page,
  timestamp,
  downloadEvidence,
} from "./api";
import { useAuth } from "./auth";
import { canViewDetailHistory } from "./detail-history";
import {
  Badge,
  ConfirmationActions,
  Dialog,
  Empty,
  History,
  Pager,
  State,
  useQuery,
  label,
} from "./ui";
import CleaningQueue from "./cleaning-queue";
import { cleaningStatus, dispatchErrors, isCleaningRoomConflict } from "./cleaning-dispatch";
import CleaningDispatchFields from "./cleaning-dispatch-fields";
import CleaningDispatchBoard from "./cleaning-dispatch-board";
import CleaningRooms from "./cleaning-rooms";
import PaperInspection from "./paper-inspection";
import RequestRecipientFields, { activeRequestType } from "./request-recipient-fields";
import {
  clearOrdinaryRequests,
  ordinaryRequestKey,
  readOrdinaryRequest,
  saveOrdinaryRequest,
} from "./ordinary-request-draft";
import CleaningIncidents from "./cleaning-incidents";
import {
  commands,
  kinds,
  nextCommands,
  permission,
  terminal,
} from "./workflow";

export function maintenanceStatus(work: Row, supervisor: boolean) {
  if (supervisor && work.status === "PENDING") return "Chờ tiếp nhận";
  if (work.status === "COMPLETED")
    return work.result === "FAIL"
      ? "Không thể sửa"
      : "Đã sửa chữa thành công";
  return work.status;
}

function InspectionReason({ reviews = [], before }: { reviews?: Row[]; before?: number }) {
  const failure = reviews.find((review) => review.result === "FAIL" && (!before || review.workId < before));
  if (!failure) return null;
  return <p>Lý do không đạt: {failure.completionNote || failure.findings?.[0]?.description || "Chưa có ghi chú"}</p>;
}

export function OrdinaryRequestContent({ description, requestType, workId }: {
  description?: string | null;
  requestType?: string;
  workId?: number;
}) {
  const content = detailText(description);
  // Refills and replenishments also use INTERNAL_REQUEST. A deep link may bypass the inbox list.
  const detail = useQuery(content && workId && !requestType ? `requests/${workId}` : null, 0, false);
  if (!content || (requestType ?? detail.data?.request?.requestType) !== "GENERAL_INTERNAL_REQUEST") return null;
  return (
    <div>
      <strong>Nội dung yêu cầu</strong>
      <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{content}</p>
    </div>
  );
}

function CleaningAssignment({ work, context, assignment, showDetails }: {
  work: Row;
  context?: Row;
  assignment?: Row;
  showDetails: boolean;
}) {
  const room = detailText(context?.room);
  const location = showDetails && [detailText(context?.branch), detailText(context?.floor), room && `Phòng ${room}`]
    .filter(Boolean).join(" · ");
  const plannedStart = showDetails && timestamp(work.plannedStartAt);
  const deadline = timestamp(work.dueAt);
  const assignedBy = showDetails && detailText(assignment?.assignedBy);
  const assignedAt = timestamp(assignment?.assignedAt);
  const recipient = detailText(assignment?.assignee);
  const receivedAt = showDetails || work.actualStartAt ? timestamp(assignment?.acceptedAt) : "";
  const receivedLabel = receivedAt.length > 10 && receivedAt.slice(0, 10) === deadline.slice(0, 10)
    ? receivedAt.slice(11)
    : receivedAt;
  if (!location && !plannedStart && !deadline && !assignedBy && !recipient) return null;
  return (
    <div className="cleaning-assignment">
      {location && <div>{location}</div>}
      {plannedStart && <div>Bắt đầu dự kiến: {plannedStart}</div>}
      {deadline && <div>Hạn: {deadline}</div>}
      {assignedBy && <div>Người giao: {assignedBy}{assignedAt && ` · ${assignedAt}`}</div>}
      {recipient && <div>Người nhận: {recipient}{receivedLabel && ` · Giờ nhận: ${receivedLabel}`}</div>}
    </div>
  );
}

export default function Work({
  onlyKind,
  allowedKinds,
  title,
  personal = false,
  coordinator = false,
  reviewOnly = false,
  technicalStaff = false,
  historyMine = false,
  housekeeping = false,
  hideKindTabs = false,
  initialKind,
  readScope,
  initialStatus,
  cleaningCurrent = false,
  detailOnly = false,
  hideOrdinaryRequest,
  requestSummaries,
  onCloseDetail,
  onRepairReported,
}: {
  onlyKind?: string;
  allowedKinds?: string[];
  title?: string;
  personal?: boolean;
  coordinator?: boolean;
  reviewOnly?: boolean;
  technicalStaff?: boolean;
  historyMine?: boolean;
  housekeeping?: boolean;
  hideKindTabs?: boolean;
  initialKind?: string;
  readScope?: number;
  initialStatus?: string;
  cleaningCurrent?: boolean;
  detailOnly?: boolean;
  hideOrdinaryRequest?: (work: Row) => boolean;
  requestSummaries?: Row[];
  onCloseDetail?: () => void;
  /** Opens the room issue once the technician has reported, so the lead reads the result there. */
  onRepairReported?: (roomIssueId: number) => void;
}) {
  const { branch, can, profile } = useAuth();
  const currentHash = location.hash;
  const [route, searchParams] = currentHash.split("?");
  const params = new URLSearchParams(searchParams);
  const requestedKind = params.get("kind");
  const completingCleaning =
    params.get("action") === "complete" &&
    (cleaningCurrent ||
      (route === "#work" &&
        ["CLEANING", "REWORK"].includes(requestedKind || "")));
  const branchRoles = profile.roles.filter(
    (r) => r.branchId === null || r.branchId === branch,
  );
  const housekeepingStaff = branchRoles.some((r) => r.code === "HK_STAFF");
  const receptionOnly =
    branchRoles.length > 0 && branchRoles.every((r) => r.code === "RECEPTION");
  const operationsManager = branchRoles.some(
    (r) => r.code === "OPERATION_MANAGER",
  );
  const showHistory = canViewDetailHistory(profile.roles, branch, readScope);
  const maintenanceSupervisor = branchRoles.some(
    (r) => r.code === "MAINTENANCE_SUPERVISOR",
  );
  const requestCoordinator =
    branchRoles.some((r) => ["OPERATION_MANAGER", "OWNER"].includes(r.code)) ||
    profile.memberships.some(
      (m) => m.branchId === branch && m.kind === "DEPARTMENT_AUTHORITY",
    );
  const visible = kinds.filter(
    (k) =>
      can(k[2]) &&
      !(housekeepingStaff && k[0] === "INCIDENT") &&
      (!receptionOnly || k[0] === "INTERNAL_REQUEST") &&
      (!onlyKind || k[0] === onlyKind) &&
      (!allowedKinds || allowedKinds.includes(k[0])),
  );
  const serverFilters = !!onlyKind || !!allowedKinds || personal;
  const reception = profile.roles.some(
    (r) =>
      r.code === "RECEPTION" && (r.branchId === null || r.branchId === branch),
  );
  const [mine] = useState(
    readScope !== undefined
      ? false
      : personal ||
          (!allowedKinds &&
            !["TASK_MANAGE", "CLEANING_ASSIGN", "MAINTENANCE_ASSIGN"].some(
              (p) => can(p, false),
            )),
  );
  const [kind, setKind] = useState(
      (initialKind && visible.some((k) => k[0] === initialKind)
        ? initialKind
        : null) ||
        (onlyKind && visible.some((k) => k[0] === onlyKind)
          ? onlyKind
          : null) ||
        visible.find((k) => k[0] === requestedKind)?.[0] ||
        (can("MAINTENANCE_EXECUTE") && !can("MAINTENANCE_ASSIGN")
          ? "MAINTENANCE"
          : null) ||
        visible[0]?.[0] ||
        "CLEANING",
    ),
    [page, setPage] = useState(1),
    [revision, bump] = useState(0),
    [id, setId] = useState<number | null>(Number(params.get("id")) || null);
  const draftKey = ordinaryRequestKey(profile.user.fields.userId, branch);
  const [requestDraft, setRequestDraft] = useState(() =>
    kind === "INTERNAL_REQUEST" ? readOrdinaryRequest(draftKey) : {},
  );
  const [creating, setCreating] = useState(
      !completingCleaning && (params.get("create") === "1" ||
        (onlyKind === "INTERNAL_REQUEST" && !id && Object.keys(requestDraft).length > 0)),
    ),
    [command, setCommand] = useState(
      housekeeping &&
        new URLSearchParams(location.hash.split("?")[1]).get("assign") === "1"
        ? "assign"
        : "",
    ),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [search, setSearch] = useState(
      new URLSearchParams(location.hash.split("?")[1]).get("search") || "",
    ),
    [parentDraft, setParentDraft] = useState<Row | null>(null);
  const materialDraft = useRef<WorkMaterialDraft | null>(null);
  const [cleaningRoom, setCleaningRoom] = useState<Row | null>(null);
  const [changedRoom, setChangedRoom] = useState<Row | null>(null);
  const roomCheck = useQuery(
    creating && kind === "CLEANING" && error && !cleaningRoom && changedRoom?.code
      ? `work/cleaning-queue?branchId=${branch}&queue=all&page=1&search=${encodeURIComponent(changedRoom.code)}&sort=due`
      : null,
    revision,
  );
  const currentRoomWork = roomCheck.data?.items?.find(
    (room: Row) => room.roomId === changedRoom?.roomId && room.workId,
  );
  const [dispatchReady, setDispatchReady] = useState(false);
  const [dispatchHint, setDispatchHint] = useState("");
  const [dispatchSupport, setDispatchSupport] = useState(false);
  const requestTypes = useQuery(
    kind === "INTERNAL_REQUEST" && creating
      ? `work/internal-request-types?branchId=${branch}`
      : null,
    revision,
  );
  const requestDescriptionRequired = !!activeRequestType(
    requestTypes.data,
    requestDraft.categoryId,
  )?.requireDescription;
  function discardRequestDraft() {
    if (kind !== "INTERNAL_REQUEST") return;
    clearOrdinaryRequests(draftKey);
    setRequestDraft({});
  }
  const [requestedRoom, setRequestedRoom] = useState(
    Number(new URLSearchParams(location.hash.split("?")[1]).get("room")) ||
      undefined,
  );
  const [filters, setFilters] = useState(false),
    [status, setStatus] = useState(
      initialStatus || (reviewOnly ? "COMPLETED" : ""),
    ),
    [department, setDepartment] = useState("");
  const supervisor =
    (housekeeping || kind === "CLEANING") &&
    can("CLEANING_ASSIGN", false) &&
    !mine;
  const defaultSort = cleaningCurrent || supervisor ? "due" : "latest";
  const [sort, setSort] = useState(defaultSort),
    [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  const assignedOnly =
    personal &&
    !historyMine &&
    ["CLEANING", "REWORK", "OPERATIONAL", "MAINTENANCE"].includes(kind);
  const [deriving, setDeriving] = useState(false),
    [deriveKey, setDeriveKey] = useState("");
  const technical =
    readScope !== undefined ||
    coordinator ||
    (technicalStaff && ["MAINTENANCE", "INCIDENT"].includes(kind));
  const [priority, setPriority] = useState("");
  const [queue, setQueue] = useState(
    new URLSearchParams(location.hash.split("?")[1]).get("queue") || "",
  );
  const commandText = (command: string) =>
    ["CLEANING", "REWORK"].includes(kind) && command === "cancel"
      ? "Đóng việc"
      : kind === "REWORK" && command === "assign" && assignments.some((a) => a.assignmentStatus === "ACTIVE")
      ? "Giao người khác"
      : kind === "MAINTENANCE" && command === "maintenance-report"
      ? "Báo cáo kết quả"
      : kind === "MAINTENANCE" && command === "start"
        ? "Tiếp tục công việc đã nhận"
        : kind === "MAINTENANCE" && command === "complete"
          ? "Đã sửa chữa thành công"
          : ["CLEANING", "REWORK"].includes(kind) &&
              command === "assign" &&
              assignments.some((a) => a.assignmentStatus === "ACTIVE")
            ? "Hỗ trợ dọn phòng"
            : coordinator && kind === "MAINTENANCE"
              ? command === "verify"
                ? "Chấp nhận"
                : command === "reopen"
                  ? "Yêu cầu xử lý lại"
                  : commands[command]
              : commands[command];
  const dateFilter = (day: string, offset = 0) => {
    const value = new Date(`${day}T00:00:00`);
    value.setDate(value.getDate() + offset);
    return encodeURIComponent(value.toISOString());
  };
  const statusOptions =
    kind === "INTERNAL_REQUEST"
      ? [
          "DRAFT",
          "SUBMITTED",
          "PENDING_ACCEPTANCE",
          "ACCEPTED",
          "IN_PROGRESS",
          "COMPLETED",
          "CLOSED",
          "REJECTED",
          "CANCELLED",
        ]
      : kind === "INCIDENT"
        ? ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED", "CANCELLED"]
        : kind === "INSPECTION"
          ? [
              "ASSIGNED",
              "INSPECTING",
              "PENDING_CONCLUSION",
              "PASSED",
              "FAILED",
              "CANCELLED",
            ]
          : kind === "MAINTENANCE"
            ? [
                "PENDING",
                "IN_PROGRESS",
                "ON_HOLD",
                "COMPLETED",
                "CLOSED",
                "CANCELLED",
              ]
            : kind === "CLEANING"
              ? [
                  "PENDING_ASSIGNMENT",
                  "ASSIGNED",
                  "IN_PROGRESS",
                  "ON_HOLD",
                  "PENDING_INSPECTION",
                  "REWORK_REQUIRED",
                  "COMPLETED",
                  "CLOSED",
                  "CANCELLED",
                ]
              : kind === "REWORK"
                ? [
                    "PENDING_ACCEPTANCE",
                    "ACCEPTED",
                    "IN_PROGRESS",
                    "ON_HOLD",
                    "PENDING_REINSPECTION",
                    "COMPLETED",
                    "CLOSED",
                    "CANCELLED",
                  ]
                : [
                    "PENDING_ASSIGNMENT",
                    "ASSIGNED",
                    "ACCEPTED",
                    "IN_PROGRESS",
                    "PAUSED",
                    "PENDING_VERIFICATION",
                    "CLOSED",
                    "CANCELLED",
                  ];
  const requestPersonal = kind === "INTERNAL_REQUEST" && !requestCoordinator;
  const managerTechnical = operationsManager && readScope === undefined &&
    ["MAINTENANCE", "INCIDENT"].includes(kind);
  const replacements = useQuery<Row[]>(
    managerTechnical && can("ASSET_MANAGE", false)
      ? `work/replacements?branchId=${branch}`
      : null,
    revision,
  );
  const decisions = new Map<number, number>();
  for (const proposal of replacements.data || []) {
    if (!proposal.canDecide) continue;
    decisions.set(proposal.workId, proposal.workId);
    if (proposal.parentWorkId && !decisions.has(proposal.parentWorkId))
      decisions.set(proposal.parentWorkId, proposal.workId);
  }
  const technicalQuery = `${cleaningCurrent ? "&cleaningCurrent=true" : ""}${historyMine ? "&historyMine=true" : ""}${priority ? `&priorityId=${priority}` : ""}${queue && kind === "MAINTENANCE" ? `&queue=${queue}` : ""}`;
  const [cleaningRefresh, refreshCleaning] = useState(0);
  useEffect(() => {
    if (completingCleaning || (!supervisor && !(cleaningCurrent && housekeepingStaff)))
      return;
    const refresh = () => {
      if (document.visibilityState === "visible") refreshCleaning((value) => value + 1);
    };
    const timer = window.setInterval(refresh, 15000);
    window.addEventListener("focus", refresh);
    window.addEventListener("compact:notification-change", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("compact:notification-change", refresh);
    };
  }, [cleaningCurrent, completingCleaning, housekeepingStaff, supervisor]);
  const listPath = supervisor || detailOnly || completingCleaning
    ? null
    : `work?${readScope === 0 ? "" : `branchId=${readScope ?? branch}&`}kind=${kind}${technicalQuery}&mine=${requestPersonal ? true : assignedOnly || historyMine ? false : mine}${assignedOnly ? "&assignedToMe=true" : ""}${serverFilters ? `&search=${encodeURIComponent(search)}&sort=${sort}${from ? `&from=${dateFilter(from)}` : ""}${to ? `&to=${dateFilter(to, 1)}` : ""}${department ? `&departmentId=${department}` : ""}${status === "OVERDUE" ? "&overdue=true" : status ? `&status=${status}` : ""}` : ""}`;
  // Exclude linked handovers and personal material requests before paging.
  const filterOrdinary = kind === "INTERNAL_REQUEST" && !!hideOrdinaryRequest;
  const ordinary = usePagedRows(filterOrdinary ? listPath : null, revision);
  const query = useQuery<Page>(
      listPath && !filterOrdinary ? `${listPath}&page=${page}` : null,
      revision, true, cleaningRefresh,
    ),
    detail = useQuery(id ? `work/${id}` : null, revision),
    options = useQuery(
      completingCleaning ? null : `workspace/options?branchId=${branch}`,
      revision,
    );
  const related = useQuery(
    id && !completingCleaning ? `work/${id}/related` : null,
    revision,
  );
  const ownTime = useQuery(
    !completingCleaning && can("TASK_VIEW")
      ? `insights/time?branchId=${branch}`
      : null,
    revision,
  );
  const activeTimer = fields(ownTime.data).find((t) => !t.closedAt);
  const otherActiveWork =
    !!activeTimer && Number(activeTimer.workId) !== Number(id);
  const actionLocked = useRef(false);
  async function openActiveWork() {
    if (!activeTimer || pending) return;
    try {
      const d = await api(`work/${activeTimer.workId}`);
      setKind(d.work.fields.kind);
      setId(activeTimer.workId);
      setCommand("");
      setError("");
      if (personal)
        location.hash = `work?kind=${d.work.fields.kind}&id=${activeTimer.workId}`;
    } catch (failure) {
      setError(message(failure));
    }
  }
  const candidates = useQuery<Row[]>(
    id &&
      ["assign", "handover-offer"].includes(command) &&
      !(command === "assign" && ["CLEANING", "REWORK"].includes(kind))
      ? `work/candidates?branchId=${branch}&kind=${kind}${command === "handover-offer" || kind === "INTERNAL_REQUEST" ? "&workId=" + id : ""}`
      : null,
  );
  const cleaningOptions = useQuery<{ canCreate: boolean; candidates: Row[] }>(
    creating && ["CLEANING", "REWORK"].includes(kind) && can("CLEANING_ASSIGN")
      ? `work/cleaning-creation-options?branchId=${branch}`
      : null,
    revision,
  );
  const parents = useQuery<Page>(
    creating && ["INSPECTION", "REWORK"].includes(kind)
      ? `work?branchId=${branch}&kind=CLEANING&pageSize=100`
      : null,
  );
  const parentId = Number(
    new URLSearchParams(location.hash.split("?")[1]).get("parent"),
  );
  const exactParent = useQuery(
    creating && (parentDraft?.workId || parentId) && ["INSPECTION", "REWORK"].includes(kind)
      ? `work/${parentDraft?.workId || parentId}`
      : null,
  );
  const creationParent = parentDraft || exactParent.data?.work?.fields;
  const lastFailure = exactParent.data?.reviews?.find((review: Row) => review.result === "FAIL");
  const detailWork = detail.data?.work?.fields;
  const hiddenRequest = detailWork?.kind === "INTERNAL_REQUEST" && hideOrdinaryRequest?.(detailWork);
  const w = hiddenRequest || (receptionOnly && detailWork?.kind !== "INTERNAL_REQUEST")
        ? undefined
        : detailWork,
    assignments = fields(detail.data?.assignments),
    ownAssignment = assignments.find(
      (a) =>
        a.assigneeUserId === profile.user.fields.userId &&
        a.assignmentStatus === "ACTIVE",
    );
  const activeAssignment = detail.data?.assignmentDetails?.find(
    (a: Row) => a.assignmentStatus === "ACTIVE",
  );
  const currentAssignee = detailText(w?.kind === "MAINTENANCE" && w.assigneeName
    ? w.assigneeName : activeAssignment?.assignee);
  const assigningCleaning = command === "assign" && ["CLEANING", "REWORK"].includes(w?.kind);
  const canReassign = ["PENDING_ASSIGNMENT", "ASSIGNED", "PENDING_ACCEPTANCE", "ACCEPTED"].includes(w?.status) && !w?.actualStartAt;
  const assignmentBlocked = assigningCleaning && (detail.loading || !canReassign || !dispatchReady);
  const events = fields(detail.data?.events);
  const reportedIssue = onRepairReported && w?.kind === "MAINTENANCE" && ["COMPLETED", "CLOSED"].includes(w.status)
    ? w.roomIssueId : 0;
  useEffect(() => {
    if (reportedIssue) onRepairReported?.(reportedIssue);
  }, [reportedIssue]);
  const acceptedHandover = assigningCleaning && !assignments.some((a) => a.assignmentStatus === "ACTIVE")
    ? events.find((event) => event.eventType === "SUPERVISOR_HANDOVER_ACCEPTED")
    : undefined;
  const handoverRequesterId = detail.data?.handoverRequesterId ?? (acceptedHandover?.relatedEventId
    ? events.find((event) => event.eventType === "SUPERVISOR_HANDOVER_REQUESTED" &&
        event.workEventId === acceptedHandover.relatedEventId)?.actorUserId
    : undefined);
  const handoverLink = useRef(
    housekeeping && new URLSearchParams(location.hash.split("?")[1]).get("handover") === "1" ? id : null,
  );
  useEffect(() => {
    if (!id || handoverLink.current !== id || !detail.data) return;
    handoverLink.current = null;
    if (detail.data.capabilities?.canAcceptHandover)
      setCommand("accept-handover-request");
  }, [id, detail.data]);
  const waitingDetail = useRef<number | null>(null);
  useEffect(() => {
    if (!cleaningCurrent || !housekeepingStaff || !id) {
      waitingDetail.current = null;
      return;
    }
    if (detail.data?.capabilities?.hasPendingHandover) waitingDetail.current = id;
    if (waitingDetail.current === id && detail.error &&
        [403, 404].includes((detail.error as { status?: number }).status ?? 0)) {
      setId(null);
      setCommand("");
      setError("");
    }
  }, [cleaningCurrent, housekeepingStaff, id, detail.data, detail.error]);
  const awaitingHandover = cleaningCurrent && housekeepingStaff &&
    (detail.data?.capabilities?.hasPendingHandover ||
      query.data?.items.some((item) => item.fields.handoverRequestedAt));
  useEffect(() => {
    if (!awaitingHandover || pending) return;
    // A reassigned employee can lose access to both the detail and its notification.
    const refresh = () => {
      if (document.visibilityState === "visible") bump((value) => value + 1);
    };
    const timer = window.setInterval(refresh, 5000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [awaitingHandover, pending]);
  const maintenanceReports = events.filter((e) =>
    ["COMPLETE", "MAINTENANCE_UNREPAIRABLE"].includes(e.eventType),
  );
  const hasMaintenanceReport =
    w?.kind === "MAINTENANCE" &&
    (!!detail.data?.completionReport || maintenanceReports.length > 0 || ["PASS", "FAIL"].includes(w.result));
  const latestReview = detail.data?.maintenance?.reviews?.[0];
  const inspectionReviews = showHistory
    ? detail.data?.reviews
    : detail.data?.reviews?.slice(0, 1);
  const offerId = detail.data?.pendingHandoverOfferId ?? events.find(
    (e) =>
      e.eventType === "HANDOVER_OFFERED" &&
      e.recipientUserId === profile.user.fields.userId &&
      !events.some(
        (x) =>
          x.relatedEventId === e.workEventId &&
          ["HANDOVER_ACCEPTED", "HANDOVER_REJECTED"].includes(x.eventType),
      ),
  )?.workEventId;
  const requestConflict =
    w?.kind === "INTERNAL_REQUEST" &&
    detail.data?.capabilities?.requestAssignmentConflict === true;
  const readOnlyWork =
    (operationsManager &&
      ["INCIDENT", "INTERNAL_REQUEST"].includes(w?.kind || kind)) ||
    (w?.kind === "INTERNAL_REQUEST" &&
      branchRoles.some((r) => r.code === "OWNER"));
  const choices =
    w && !readOnlyWork
      ? nextCommands(
          kind,
          w.status,
          !!ownAssignment ||
            (w.kind === "MAINTENANCE" &&
              detail.data?.capabilities?.canClaimMaintenance === true),
          !!ownAssignment?.acceptedAt,
          w.createdBy === profile.user.fields.userId,
          requestConflict,
        )
          .map((a) =>
            ["CLEANING", "REWORK"].includes(kind) && a === "accept"
              ? "start"
              : a,
          )
          .filter(
            (a) =>
              !(
                ["accept", "start"].includes(a) &&
                detail.data?.capabilities?.hasPendingHandover
              ) &&
              !(a === "pause" && ["CLEANING", "REWORK"].includes(w.kind)) &&
              !(
                a === "cancel" &&
                (w.kind === "INSPECTION" ||
                  (["CLEANING", "REWORK"].includes(w.kind) &&
                    (!supervisor || detail.data?.hasOpenRoomIssues ||
                      detail.data?.capabilities?.hasPendingHandover ||
                      !["ASSIGNED", "PENDING_ACCEPTANCE", "ACCEPTED", "PENDING_ASSIGNMENT", "ON_HOLD", "IN_PROGRESS"].includes(w.status))))
              ) &&
              !(w.kind === "INSPECTION" && a !== "cancel") &&
              !(w.kind === "MAINTENANCE" && a === "verify") &&
              !(
                maintenanceSupervisor &&
                w.kind === "MAINTENANCE" &&
                a !== "reopen"
              ) &&
              !(
                w.kind === "MAINTENANCE" &&
                a === "unrepairable" &&
                !w.assetId
              ) &&
              !(
                a === "assign" &&
                ((["CLEANING", "REWORK"].includes(w.kind) &&
                  (!canReassign || detail.data?.capabilities?.hasPendingHandover ||
                    (w.kind === "CLEANING" && assignments.some((x) => x.assignmentStatus === "ACTIVE")))) ||
                  (w.kind === "INSPECTION" &&
                    w.status === "PENDING_CONCLUSION"))
              ) &&
              !(
                w.kind === "INCIDENT" &&
                ["assign", "cancel", "verify", "reopen"].includes(a) &&
                (!can("INCIDENT_TRIAGE", false) ||
                  detail.data?.capabilities?.canCoordinateIncident === false)
              ) &&
              !(
                w.kind === "INTERNAL_REQUEST" &&
                ((a === "cancel" && !requestConflict) ||
                  (["route", "assign"].includes(a) &&
                    detail.data?.capabilities?.canCoordinateRequest === false) ||
                  (["cancel", "reject"].includes(a) &&
                    detail.data?.capabilities?.canHandleRequest === false))
              ) &&
              can(
                permission(kind, a),
                !!ownAssignment || w.createdBy === profile.user.fields.userId,
              ) &&
              !(
                (a === "verify" ||
                  (w.kind === "MAINTENANCE" && a === "reopen")) &&
                !(
                  w.kind === "OPERATIONAL" &&
                  detail.data?.capabilities?.canSelfVerifyOperational === true
                ) &&
                assignments.some(
                  (x) => x.assigneeUserId === profile.user.fields.userId,
                )
              ),
          )
      : [];
  const paperHousekeeping = ["CLEANING", "REWORK", "INSPECTION"].includes(kind);
  const reportIncident =
    w?.roomId && detail.data?.capabilities?.canReportRoomIssue === true ? (
      <a
        className="button-link incident-action"
        data-cleaning-continuation={
          detail.data?.capabilities?.canContinueCleaning ? "true" : undefined
        }
        href={`#room-issues?room=${w.roomId}&create=1&work=${w.workId}&workKind=${w.kind}`}
      >
        Báo sự cố
      </a>
    ) : null;
  const canExecute =
    w &&
    !readOnlyWork &&
    !(maintenanceSupervisor && w.kind === "MAINTENANCE") &&
    !!ownAssignment &&
    can(permission(w.kind, "execute"), true);
  const canRecordMaintenanceUse = w?.kind === "MAINTENANCE" && ["IN_PROGRESS", "ON_HOLD"].includes(w.status);
  const showWorkMaterials = w?.kind === "MAINTENANCE" && canExecute &&
    (canRecordMaintenanceUse || (technicalStaff && !terminal.includes(w.status) && can("MR_CREATE")));
  if (
    canExecute &&
    !requestConflict &&
    !paperHousekeeping &&
    w.kind !== "MAINTENANCE" &&
    ["IN_PROGRESS", "INSPECTING"].includes(w.status)
  )
    choices.push("progress");
  if (
    w &&
    !["CLEANING", "REWORK", "MAINTENANCE"].includes(w.kind) &&
    !readOnlyWork &&
    !(maintenanceSupervisor && w.kind === "MAINTENANCE") &&
    !terminal.includes(w.status)
  ) {
    if (
      ownAssignment &&
      !requestConflict &&
      can(permission(kind, "handover-offer")) &&
      !(
        ["MAINTENANCE", "INCIDENT"].includes(kind) &&
        !can(
          kind === "MAINTENANCE" ? "MAINTENANCE_ASSIGN" : "INCIDENT_TRIAGE",
          false,
        )
      )
    )
      choices.push("handover-offer");
    if (
      offerId &&
      (!["MAINTENANCE", "INCIDENT"].includes(kind) ||
        can(
          kind === "MAINTENANCE" ? "MAINTENANCE_ASSIGN" : "INCIDENT_TRIAGE",
          false,
        ))
    ) {
      if (
        !requestConflict &&
        !(
          w.kind === "INTERNAL_REQUEST" &&
          w.createdBy === profile.user.fields.userId
        )
      )
        choices.push("handover-accept");
      choices.push("handover-reject");
    }
  }
  const roomIssue =
    w?.kind === "INCIDENT" &&
    (detail.data?.isRoomIssue ?? events.some((e) =>
      ["ROOM_ISSUE_REPORTED", "LEGACY_ROOM_ISSUE_RECOVERED"].includes(
        e.eventType,
      ),
    ));
  if (
    detail.data?.capabilities?.canRequestHandover &&
    !ownAssignment?.acceptedAt &&
    !w?.actualStartAt &&
    !detail.data?.capabilities?.hasPendingHandover
  )
    choices.push("request-handover");
  if (detail.data?.capabilities?.canAcceptHandover)
    choices.push("accept-handover-request");
  const pendingRepairReview = w?.pendingRepairReview === true;
  const repairIssueId = w?.roomIssueId || (roomIssue ? w.workId : w?.parentWorkId);
  if (roomIssue || pendingRepairReview) choices.length = 0;
  const cleaningList = cleaningCurrent ? "#cleaning" : "#work";
  const cleaningDetail = `${cleaningList}?kind=${kind}&id=${id}`;
  const isCleaning = ["CLEANING", "REWORK"].includes(w?.kind);
  const showCleaningDetails = isCleaning && (
    operationsManager || branchRoles.some(r => r.code === "HOUSEKEEPING_SUPERVISOR")
  );
  const staffCleaning = housekeepingStaff && isCleaning && !showCleaningDetails;
  const cleaningAssignment = activeAssignment ??
    detail.data?.assignmentDetails?.find((a: Row) => a.assignmentStatus === "COMPLETED");
  const deadline = timestamp(w?.dueAt);
  const startingCleaning = isCleaning && command === "start";
  const cleaningInProgress = isCleaning && w.status === "IN_PROGRESS";
  const openIssueNotice =
    cleaningInProgress && detail.data?.hasOpenRoomIssues && (
      <p role="status">
        Sự cố đã phát hiện. Bạn có thể hoàn thành phần vệ sinh để gửi giám sát
        kiểm tra.
      </p>
    );
  if (completingCleaning) {
    const matchesWork =
      isCleaning &&
      w.workId === id &&
      w.branchId === branch &&
      w.kind === requestedKind &&
      w.kind === kind &&
      can("CLEANING_VIEW");
    const canComplete =
      matchesWork && cleaningInProgress && choices.includes("complete");
    const returnToDetail = () => {
      if (location.hash !== currentHash) return;
      if (history.state?.cleaningDetail === cleaningDetail) history.back();
      else location.replace(matchesWork ? cleaningDetail : cleaningList);
    };
    return (
      <>
        <PageTitle>
          <h1>Hoàn thành dọn phòng</h1>
        </PageTitle>
        <State {...detail} retry={() => bump((value) => value + 1)}>
          {canComplete ? (
            <>
              {openIssueNotice}
              {w.kind === "REWORK" && <InspectionReason reviews={detail.data?.reviews} before={w.workId} />}
              <CleaningCompletionReport
                key={`${w.workId}-${ownAssignment?.assignmentId}-${w.actualStartAt}`}
                work={w}
                room={detail.data.context?.room}
                pending={pending}
                busy={setPending}
                canContinueAfterShift={
                  detail.data.capabilities?.canContinueCleaning === true
                }
                cancel={() => {
                  if (!pending) returnToDetail();
                }}
                saved={returnToDetail}
              />
            </>
          ) : (
            <Empty>Không thể gửi hoàn thành cho công việc này.</Empty>
          )}
        </State>
        {!canComplete && (
          <button type="button" className="back-navigation" onClick={returnToDetail}>
            Quay lại
          </button>
        )}
      </>
    );
  }
  function reloadCleaningRooms(failure?: ApiError) {
    setChangedRoom(cleaningRoom);
    setCleaningRoom(null);
    setRequestedRoom(undefined);
    setDispatchSupport(false);
    setDispatchReady(false);
    setError(failure && (failure.status >= 500 || failure.status === 0)
      ? `Chưa xác nhận được kết quả tạo việc cho phòng ${cleaningRoom?.code}. Tải lại danh sách phòng trước khi tạo lại.`
      : "Phòng vừa thay đổi hoặc đã được giao. Hãy chọn phòng khác trong danh sách mới.");
    bump((n) => n + 1);
  }
  async function mutate(path: string, body: Row, method = "POST") {
    if (pending || actionLocked.current) return;
    actionLocked.current = true;
    setPending(true);
    setError("");
    try {
      const result = await api(path, body, method);
      setCommand("");
      setCreating(false);
      if (path === "work") {
        discardRequestDraft();
        setId(result.fields.workId);
        if (housekeeping && kind === "INSPECTION") setCommand("assign");
        if (housekeeping && kind === "INSPECTION" && kind !== initialKind)
          location.hash = `work?kind=${kind}&id=${result.fields.workId}&assign=1`;
        else if (housekeeping)
          history.replaceState(
            null,
            "",
            `#work?kind=${kind}&id=${result.fields.workId}`,
          );
        setCleaningRoom(null);
        setDispatchSupport(false);
      }
      if (path.endsWith("/maintenance")) {
        setDeriving(false);
        location.hash = `work?kind=MAINTENANCE&id=${result.fields.workId}`;
      }
      bump((x) => x + 1);
    } catch (e) {
      const assigning = ["CLEANING", "REWORK"].includes(kind) &&
        (path === "work" || path.endsWith("/actions/assign"));
      if (creating && kind === "CLEANING" && e instanceof ApiError &&
          (isCleaningRoomConflict(e.code) || e.status >= 500 || e.status === 0)) {
        reloadCleaningRooms(e);
        return;
      }
      const conflict = assigning && e instanceof ApiError && e.status === 409 &&
        /^(STALE_ROW_VERSION|CONCURRENCY_CONFLICT|HOUSEKEEPING_WORK_ALREADY_ACTIVE|ROOM_NO_LONGER_NEEDS_CLEANING|ROOM_CYCLE_NO_LONGER_CURRENT|ROOM_UNAVAILABLE|ASSIGNMENT_NOT_ALLOWED|CLEANING_(ASSIGNEE|NEXT_SLOT|UNFINISHED|SHIFT_TIME|SUPPORT|NO_ELIGIBLE))/.test(e.code);
      if (conflict) {
        setDispatchReady(false);
        setError(dispatchErrors[e.code] || "Phân công vừa thay đổi. Kiểm tra lại ca và người nhận trước khi giao việc.");
      } else {
        setError(message(e));
      }
      if (!creating || ["CLEANING", "REWORK"].includes(kind))
        bump((x) => x + 1);
    } finally {
      actionLocked.current = false;
      setPending(false);
    }
  }
  const close = () => {
    if (!pending) {
      setId(null);
      setCommand("");
      setError("");
      onCloseDetail?.();
    }
  };
  const refs = (type: string) =>
    options.data?.references?.filter((r: Row) => r.kind === type) || [];
  const ordinaryRows = ordinary.data?.filter((row) => !hideOrdinaryRequest?.(row));
  const totalRows = ordinaryRows?.length ?? query.data?.total ?? 0;
  const currentPage = filterOrdinary ? Math.min(page, Math.max(1, Math.ceil(totalRows / 50))) : page;
  const visibleRows = ordinaryRows
    ? ordinaryRows.slice((currentPage - 1) * 50, currentPage * 50)
    : fields(query.data?.items).filter((r) =>
        serverFilters || r.title.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
      );
  // The technician's own list uses the same room and severity columns as the issue lists.
  const repairList = technicalStaff && technical && readScope === undefined;
  const roomCode = (r: Row) =>
    r.roomCode || options.data?.rooms?.find((x: Row) => x.roomId === r.roomId)?.code || r.roomId;
  const showDeadline = visibleRows.some((row) => timestamp(row.dueAt));
  const clickableStaffRow = housekeepingStaff && kind !== "INTERNAL_REQUEST";
  const mayCreate =
    kind !== "INSPECTION" &&
    !(kind === "INTERNAL_REQUEST" && branchRoles.some((r) => r.code === "OWNER")) &&
    !(operationsManager && ["INCIDENT", "INTERNAL_REQUEST"].includes(kind)) &&
    !(maintenanceSupervisor && kind === "MAINTENANCE") &&
    !(reception && kind === "INCIDENT") &&
    can(visible.find((k) => k[0] === kind)?.[3] || "");
  const createAction = !reviewOnly && mayCreate && (
    <button
      className="primary"
      onClick={() => {
        setError("");
        if (supervisor) setKind("CLEANING");
        setDispatchSupport(false);
        setParentDraft(null);
        setCleaningRoom(null);
        setRequestedRoom(undefined);
        setCreating(true);
      }}
    >
      + Tạo mới
    </button>
  );
  return (
    <>
      {!detailOnly && (
        <>
          <div className="page-heading">
            <PageTitle>
              <h1>
                {title ||
                  (housekeeping
                    ? {
                        CLEANING: "Phân công dọn phòng",
                        INSPECTION: "Kiểm tra phòng",
                        REWORK: "Xử lý làm lại",
                        INCIDENT: "Sự cố & Thông báo",
                      }[kind] || "Buồng phòng"
                    : null) ||
                  (onlyKind === "INTERNAL_REQUEST"
                    ? "Yêu cầu nội bộ"
                    : onlyKind
                      ? "Công việc"
                      : supervisor
                        ? "Điều phối buồng phòng"
                        : "Công việc & yêu cầu")}
              </h1>
            </PageTitle>
          </div>
          {!hideKindTabs && visible.length > 1 && (
            <div className="tabs">
              {visible.map((k) => (
                <button
                  key={k[0]}
                  aria-pressed={kind === k[0]}
                  onClick={() => {
                    setKind(k[0]);
                    setPage(1);
                    setId(null);
                    setSearch("");
                    setStatus(reviewOnly ? "COMPLETED" : "");
                    setDepartment("");
                    setCommand("");
                    setCreating(false);
                  }}
                >
                  {k[1]}
                </button>
              ))}
            </div>
          )}
          {!supervisor && (
            <PageToolbar actions={createAction}>
              <label className="search">
                {supervisor
                  ? "Tìm phòng / công việc"
                  : serverFilters
                    ? "Tìm công việc / yêu cầu"
                    : "Tìm trong trang"}
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    if (serverFilters) setPage(1);
                  }}
                  placeholder={
                    supervisor
                      ? "Số phòng hoặc tên công việc…"
                      : "Tên công việc…"
                  }
                />
              </label>
              {serverFilters && !supervisor && (
                <button
                  aria-expanded={filters}
                  onClick={() => setFilters(!filters)}
                >
                  <SlidersHorizontal size={18} /> Bộ lọc
                  {status || department ? " •" : ""}
                </button>
              )}
            </PageToolbar>
          )}
          {serverFilters && !supervisor && filters && (
            <PageToolbar>
              <label>
                Trạng thái
                <select
                  disabled={reviewOnly}
                  value={status}
                  onChange={(e) => {
                    setStatus(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="OVERDUE">Quá hạn</option>
                  {statusOptions.map((s) => (
                    <option key={s} value={s}>
                      {label(cleaningStatus(kind, s))}
                    </option>
                  ))}
                </select>
              </label>
              {readScope !== 0 && (
                <label>
                  Bộ phận xử lý
                  <select
                    value={department}
                    onChange={(e) => {
                      setDepartment(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Tất cả bộ phận</option>
                    {(options.data?.departments || []).map((d: Row) => (
                      <option key={d.departmentId} value={d.departmentId}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              {technicalStaff && kind === "MAINTENANCE" && (
                <>
                  <label>
                    Nhóm công việc
                    <select
                      value={queue}
                      onChange={(e) => {
                        setQueue(e.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="">Tất cả công việc</option>
                      <option value="awaiting">Chờ tiếp nhận</option>
                      <option value="active">Đang xử lý</option>
                      <option value="review">Chờ nghiệm thu</option>
                      <option value="rework">Cần xử lý lại</option>
                      <option value="scheduled">Bảo trì định kỳ</option>
                    </select>
                  </label>
                  <label>
                    Mức độ ưu tiên
                    <select
                      value={priority}
                      onChange={(e) => {
                        setPriority(e.target.value);
                        setPage(1);
                      }}
                    >
                      <option value="">Tất cả mức ưu tiên</option>
                      {refs("PRIORITY").map((r: Row) => (
                        <option key={r.referenceId} value={r.referenceId}>
                          {r.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              <label>
                Sắp xếp
                <select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                >
                  {!cleaningCurrent && <option value="latest">Mới nhất</option>}
                  <option value="due">Hạn gần nhất</option>
                  {cleaningCurrent ? <option value="room">Số phòng</option> : <option value="title">Tên công việc</option>}
                </select>
              </label>
              <label>
                Tạo từ ngày
                <input
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <label>
                Đến ngày
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  onChange={(e) => {
                    setTo(e.target.value);
                    setPage(1);
                  }}
                />
              </label>
              <button
                onClick={() => {
                  setStatus(reviewOnly ? "COMPLETED" : "");
                  setPriority("");
                  setQueue("");
                  setDepartment("");
                  setSearch("");
                  setSort(defaultSort);
                  setFrom("");
                  setTo("");
                  setPage(1);
                }}
              >
                Đặt lại
              </button>
            </PageToolbar>
          )}
          {activeTimer && (
            <section className="active-shift">
              <div>
                <strong>
                  Bạn đang thực hiện{" "}
                  {paperHousekeeping
                    ? "một công việc"
                    : `công việc #${activeTimer.workId}`}
                </strong>
                <p>
                  Hoàn thành công việc đang thực hiện trước khi bắt đầu công
                  việc khác.
                </p>
              </div>
              <button
                className="primary"
                disabled={pending}
                onClick={openActiveWork}
              >
                Mở việc đang chạy
              </button>
            </section>
          )}
          {supervisor ? (
            <CleaningQueue
              revision={revision}
              refresh={cleaningRefresh}
              search={search}
              onSearch={setSearch}
              sort={sort}
              onSort={setSort}
              dispatch={(room, support) => {
                setDispatchSupport(support);
                setDispatchReady(false);
                setKind(room.kind === "REWORK" ? "REWORK" : "CLEANING");
                setError("");
                if (room.workId) {
                  setId(room.workId);
                  setCommand("assign");
                } else {
                  setParentDraft(
                    room.parentWorkId
                      ? {
                          workId: room.parentWorkId,
                          roomId: room.roomId,
                          title: `Phòng ${room.code}`,
                        }
                      : null,
                  );
                  setCleaningRoom(null);
                  setRequestedRoom(room.roomId);
                  setId(null);
                  setCommand("");
                  setCreating(true);
                }
              }}
              create={(room) => {
                setDispatchSupport(false);
                setKind("CLEANING");
                setCleaningRoom(room);
                setParentDraft(null);
                setId(null);
                setCommand("");
                setError("");
                setCreating(true);
              }}
              open={(r, support = false) => {
                setDispatchSupport(support);
                setDispatchReady(false);
                setKind(r.kind || "CLEANING");
                setId(r.workId);
                setError("");
                const awaitingOwner = r.status === "PENDING_ASSIGNMENT" ||
                  (r.kind === "REWORK" && r.status === "PENDING_ACCEPTANCE" && !r.assignee);
                setCommand(support || awaitingOwner ? "assign" : "");
              }}
            />
          ) : (
            <State {...(filterOrdinary ? ordinary : query)} retry={() => bump((x) => x + 1)}>
              {cleaningCurrent && housekeepingStaff && (
                <CleaningDispatchBoard
                  revision={revision}
                  personal
                  openWork={async (workId) => {
                    try {
                      const current = await api(`work/${workId}`);
                      setKind(current.work.fields.kind);
                      setId(workId);
                      setCommand("");
                      setError("");
                    } catch (error) {
                      setError(message(error));
                    }
                  }}
                />
              )}
              <div
                className={`table-scroll ${clickableStaffRow ? "staff-work-list" : ""}`}
              >
                <table className={clickableStaffRow ? undefined : "mobile-records"}>
                  <thead>
                    <tr>
                      <th>Công việc</th>
                      {readScope !== undefined && <th>Chi nhánh</th>}
                      {repairList && <th>Phòng</th>}
                      {technical && <th>{repairList ? "Mức độ" : "Ưu tiên / Phụ trách"}</th>}
                      <th>Trạng thái</th>
                      {showDeadline && <th>Hạn xử lý</th>}
                      {!clickableStaffRow && <th>Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((r) => (
                      <tr
                        key={r.workId}
                        tabIndex={clickableStaffRow ? 0 : undefined}
                        role={clickableStaffRow ? "button" : undefined}
                        aria-label={
                          clickableStaffRow ? `Mở ${r.title}` : undefined
                        }
                        onClick={
                          clickableStaffRow
                            ? () => {
                                setKind(r.kind);
                                setId(r.workId);
                                setError("");
                                setCommand("");
                              }
                            : undefined
                        }
                        onKeyDown={
                          clickableStaffRow
                            ? (e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setKind(r.kind);
                                  setId(r.workId);
                                  setError("");
                                  setCommand("");
                                }
                              }
                            : undefined
                        }
                      >
                        <td data-label="Công việc">
                          <strong>{repairList ? issueTitle({ ...r, room: roomCode(r) }) : r.title}</strong>
                          {r.kind === "REWORK" && !r.afterRepair && <small className="cleaning-round">Lần làm lại #{r.workId}</small>}
                          {r.status === "REWORK_REQUIRED" && <small className="cleaning-round">Lượt dọn gốc đã kết thúc</small>}
                          {r.supportFloors && <small><strong>Hỗ trợ khác tầng</strong> · Phụ trách {r.supportFloors} → Phòng {r.roomCode || r.roomId}</small>}
                          {r.handoverRequestedAt && (
                            <small role="status">Đang chờ bàn giao · Chặn kết thúc ca</small>
                          )}
                          {!repairList && r.roomId && <small>Phòng {roomCode(r)}</small>}
                          {technical && !repairList && r.assetName && (
                            <small>{r.assetName}</small>
                          )}
                        </td>
                        {readScope !== undefined && (
                          <td data-label="Chi nhánh">
                            {profile.branches.find(
                              (b) => b.branchId === r.branchId,
                            )?.name}
                          </td>
                        )}
                        {repairList && <td data-label="Phòng">{r.roomId ? roomCode(r) : "—"}</td>}
                        {repairList && <td data-label="Mức độ"><Severity row={r} /></td>}
                        {technical && !repairList && (
                          <td data-label="Ưu tiên / Phụ trách">
                            {r.priorityName}
                            <small>{r.assigneeName || "Chưa phân công"}</small>
                          </td>
                        )}
                        <td data-label="Trạng thái">
                          {r.afterRepair && <Badge value="REWORK_REQUIRED" text="Dọn dẹp lại" />}
                          <Badge
                            value={
                              r.pendingRepairReview ? "ROOM_ISSUE_REPAIR_REVIEW" :
                              decisions.has(r.workId) ? "Chờ OM xử lý" :
                              r.kind === "MAINTENANCE"
                                ? maintenanceStatus(r, maintenanceSupervisor)
                                : housekeepingStaff &&
                                    ["ASSIGNED", "PENDING_ACCEPTANCE"].includes(
                                      r.status,
                                    )
                                  ? "Chờ nhận"
                                  : r.completedWithIncident
                                    ? "Đã dọn xong — phòng gặp sự cố"
                                    : cleaningStatus(r.kind, r.status)
                            }
                          />
                        </td>
                        {showDeadline && <td data-label="Hạn xử lý">{timestamp(r.dueAt)}</td>}
                        {!clickableStaffRow && (
                          <td data-label="Thao tác">
                            {maintenanceSupervisor && r.pendingRepairReview && r.roomIssueId ? (
                              <a href={`#room-issues?id=${r.roomIssueId}`}>Xem kết quả sửa chữa</a>
                            ) : decisions.has(r.workId) ? (
                              <a href={`#requests?domain=replacement&id=${decisions.get(r.workId)}`}>Duyệt thay mới</a>
                            ) : managerTechnical && r.roomIssueId ? (
                              <a href={`#room-issues?id=${r.roomIssueId}`}>Xem sự cố</a>
                            ) : (
                            <button
                              onClick={() => {
                                setId(r.workId);
                                setError("");
                                setCommand("");
                              }}
                            >
                              {kind === "INTERNAL_REQUEST" || managerTechnical || allowedKinds || personal || coordinator
                                ? "Chi tiết"
                                : "Xử lý"}
                            </button>
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!visibleRows.length && (
                <Empty>
                  {search.trim() ? (
                    <>
                      {serverFilters
                        ? "Không có công việc khớp tìm kiếm."
                        : "Không có công việc khớp tìm kiếm trong trang này."}{" "}
                      <button onClick={() => setSearch("")}>
                        Xóa tìm kiếm
                      </button>
                    </>
                  ) : (
                    "Chưa có công việc trong phạm vi đã chọn."
                  )}
                </Empty>
              )}
              <Pager
                page={currentPage}
                total={totalRows}
                onPage={setPage}
              />
            </State>
          )}
        </>
      )}
      {creating && mayCreate && (
        <Dialog
          title={`Tạo ${visible.find((k) => k[0] === kind)?.[1].toLowerCase()}`}
          close={() => {
            if (!pending) {
              discardRequestDraft();
              setCreating(false);
              if (housekeeping && parentDraft) {
                setKind("CLEANING");
                setId(parentDraft.workId);
              }
            }
          }}
        >
          <State {...options}>
            {kind === "CLEANING" && can("CLEANING_ASSIGN") && !cleaningRoom ? (
              <>
                {error && (
                  <div role="alert">
                    <p>{currentRoomWork?.assignee
                      ? `Phòng ${currentRoomWork.room} đã được giao cho ${currentRoomWork.assignee}. Hãy chọn phòng khác.`
                      : currentRoomWork
                        ? `Phòng ${currentRoomWork.room} đã có việc dọn. Mở công việc hiện tại để phân công.`
                        : error}</p>
                    <button type="button" onClick={() => bump((n) => n + 1)}>Tải lại danh sách phòng</button>
                  </div>
                )}
                <CleaningRooms
                  revision={revision}
                  create={(room) => {
                    setError("");
                    setCleaningRoom(room);
                  }}
                  roomId={requestedRoom}
                />
              </>
            ) : (
              <form
                onChange={(event) => {
                  if (kind === "INTERNAL_REQUEST") {
                    setRequestDraft(saveOrdinaryRequest(draftKey, event.currentTarget, requestDraft));
                  }
                }}
                onSubmit={(e) => {
                  e.preventDefault();
                  if (
                    ["CLEANING", "REWORK"].includes(kind) &&
                    (cleaningOptions.loading ||
                      cleaningOptions.error ||
                      !cleaningOptions.data?.canCreate ||
                      !dispatchReady)
                  )
                    return;
                  if (
                    kind === "INTERNAL_REQUEST" &&
                    (requestTypes.loading || requestTypes.error)
                  )
                    return;
                  const f = new FormData(e.currentTarget);
                  const num = (k: string) =>
                    f.get(k) ? Number(f.get(k)) : null;
                  const parent =
                    creationParent ||
                    fields(parents.data?.items).find(
                      (p) => p.workId === num("parentWorkId"),
                    );
                  mutate("work", {
                    branchId: branch,
                    kind,
                    title: f.get("title"),
                    description: f.get("description") || null,
                    roomId: parent?.roomId || num("roomId"),
                    roomRowVersion:
                      kind === "CLEANING"
                        ? cleaningRoom?.rowVersion
                        : undefined,
                    parentWorkId: parent?.workId || num("parentWorkId"),
                    departmentId:
                      kind === "INTERNAL_REQUEST"
                        ? String(f.get("requestRecipient")).startsWith(
                            "department:",
                          )
                          ? Number(
                              String(f.get("requestRecipient")).split(":")[1],
                            )
                          : null
                        : num("departmentId"),
                    categoryId:
                      kind === "INTERNAL_REQUEST" ? num("categoryId") : null,
                    assigneeUserId: ["CLEANING", "REWORK"].includes(kind)
                      ? num("assigneeUserId")
                      : kind === "INTERNAL_REQUEST" &&
                          String(f.get("requestRecipient")).startsWith("user:")
                        ? Number(
                            String(f.get("requestRecipient")).split(":")[1],
                          )
                        : undefined,
                    isCrossFloorSupport:
                      f.get("isCrossFloorSupport") === "true",
                    requesterDepartmentId:
                      kind === "INTERNAL_REQUEST"
                        ? num("requesterDepartmentId")
                        : null,
                    checklistTemplateId: num("checklistTemplateId"),
                    priorityId: num("priorityId"),
                    severityId: num("severityId"),
                    assetId: kind === "INCIDENT" ? num("assetId") : null,
                    dueAt: f.get("dueAt")
                      ? new Date(String(f.get("dueAt"))).toISOString()
                      : null,
                  });
                }}
              >
                {kind === "INTERNAL_REQUEST" && (
                  <State {...requestTypes} retry={() => bump((n) => n + 1)}>
                    {requestTypes.data && (
                      <RequestRecipientFields
                        catalog={requestTypes.data}
                        creatorId={profile.user.fields.userId}
                        departments={options.data?.departments || []}
                        draft={requestDraft}
                      />
                    )}
                  </State>
                )}
                <label>
                  Tiêu đề
                  <input
                    key={creationParent?.workId}
                    name="title"
                    required
                    maxLength={250}
                    defaultValue={
                      kind === "INTERNAL_REQUEST"
                        ? requestDraft.title || ""
                        : cleaningRoom && kind === "CLEANING"
                        ? `Dọn phòng ${cleaningRoom.code}`
                        : creationParent
                          ? `${kind === "INSPECTION" ? "Kiểm tra" : kind === "REWORK" ? "Dọn lại" : "Bảo trì"} · ${creationParent.title}`
                          : ""
                    }
                  />
                </label>
                <label>
                  Mô tả
                  <textarea
                    key={lastFailure?.workId}
                    defaultValue={kind === "INTERNAL_REQUEST" ? requestDraft.description :
                      kind === "REWORK" ? lastFailure?.completionNote || lastFailure?.findings?.[0]?.description : undefined}
                    name="description"
                    maxLength={4000}
                    required={
                      kind === "INTERNAL_REQUEST" && requestDescriptionRequired
                    }
                  />
                </label>
                {kind === "CLEANING" && cleaningRoom ? (
                  <section className="panel">
                    <strong>Phòng {cleaningRoom.code}</strong>
                    <p>
                      {cleaningRoom.floor} · {cleaningRoom.roomType} ·{" "}
                      {cleaningRoom.capacity} người
                    </p>
                    <input
                      type="hidden"
                      name="roomId"
                      value={cleaningRoom.roomId}
                    />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => {
                        setCleaningRoom(null);
                        setRequestedRoom(undefined);
                        setDispatchSupport(false);
                        setDispatchReady(false);
                      }}
                    >
                      Chọn phòng khác
                    </button>
                  </section>
                ) : ["INSPECTION", "REWORK"].includes(kind) ? (
                  <label>
                    Công việc dọn phòng gốc
                    {creationParent ? (
                      <>
                        <input
                          type="hidden"
                          name="parentWorkId"
                          value={creationParent.workId}
                        />
                        <p>{creationParent.title}</p>
                        {kind === "REWORK" && <InspectionReason reviews={exactParent.data?.reviews} />}
                      </>
                    ) : (
                      <select
                        name="parentWorkId"
                        required
                        defaultValue=""
                        onChange={(e) =>
                          setParentDraft(
                            fields(parents.data?.items).find(
                              (p) => p.workId === Number(e.target.value),
                            ) ?? null,
                          )
                        }
                      >
                        <option value="">Chọn công việc</option>
                        {fields(parents.data?.items)
                          .filter((p) =>
                            ["PENDING_INSPECTION", "REWORK_REQUIRED"].includes(
                              p.status,
                            ),
                          )
                          .map((p) => (
                            <option key={p.workId} value={p.workId}>
                              {p.title}
                            </option>
                          ))}
                      </select>
                    )}
                  </label>
                ) : (
                  <label>
                    Phòng
                    <select
                      name="roomId"
                      required={kind === "CLEANING"}
                      defaultValue={
                        (kind === "INTERNAL_REQUEST" ? requestDraft.roomId : undefined) ??
                        params.get("room") ?? ""
                      }
                    >
                      <option value="">Không gắn phòng</option>
                      {options.data?.rooms.map((r: Row) => (
                        <option key={r.roomId} value={r.roomId}>
                          {r.code}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {kind === "INCIDENT" && (
                  <>
                    <label>
                      Tài sản liên quan
                      <select name="assetId" defaultValue="">
                        <option value="">Không gắn tài sản</option>
                        {(options.data?.incidentAssets || []).map((a: Row) => (
                          <option key={a.assetId} value={a.assetId}>
                            {a.assetCode} · {a.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Mức độ nghiêm trọng
                      <select name="severityId" defaultValue="">
                        <option value="">Chưa chọn</option>
                        {refs("SEVERITY").map((r: Row) => (
                          <option key={r.referenceId} value={r.referenceId}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
                {["CLEANING", "REWORK"].includes(kind) ? (
                  <State {...cleaningOptions} retry={() => bump((x) => x + 1)}>
                    {!cleaningOptions.data?.canCreate && (
                      <AlertPopup>
                        Bạn cần được phân ca và đang trong giờ làm việc tại chi
                        nhánh này để tạo yêu cầu dọn phòng.
                      </AlertPopup>
                    )}
                    {kind === "REWORK" && (
                      <p>Hệ thống chọn người làm lại theo tầng và thời gian còn trong ca. Chọn Hỗ trợ dọn phòng để gọi nhân viên khác tầng.</p>
                    )}
                    <CleaningDispatchFields
                      key={`create-${cleaningRoom?.roomId ?? creationParent?.workId ?? "empty"}`}
                      roomId={cleaningRoom?.roomId ?? creationParent?.roomId}
                      parentWorkId={
                        kind === "REWORK" ? creationParent?.workId : undefined
                      }
                      revision={revision}
                      pending={pending || !cleaningOptions.data?.canCreate}
                      initialSupport={dispatchSupport}
                      onRoomConflict={kind === "CLEANING" ? reloadCleaningRooms : undefined}
                      onReady={setDispatchReady}
                      onHint={setDispatchHint}
                    />
                  </State>
                ) : (
                  <label>
                    {kind !== "INTERNAL_REQUEST" && (
                      <>
                        Bộ phận xử lý
                        <select name="departmentId" defaultValue="">
                          <option value="">Chưa chọn</option>
                          {options.data?.departments.map((r: Row) => (
                            <option key={r.departmentId} value={r.departmentId}>
                              {r.name}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                  </label>
                )}
                {kind === "INTERNAL_REQUEST" && (
                  <label>
                    Bộ phận yêu cầu
                    <select
                      name="requesterDepartmentId"
                      required
                      defaultValue={requestDraft.requesterDepartmentId || ""}
                    >
                      <option value="">Chọn bộ phận của bạn</option>
                      {options.data?.departments
                        .filter(
                          (d: Row) =>
                            profile.roles.some(
                              (r) =>
                                ["OPERATION_MANAGER"].includes(r.code) &&
                                r.branchId === branch,
                            ) ||
                            profile.memberships.some(
                              (m) =>
                                m.branchId === branch &&
                                m.kind === "EMPLOYMENT" &&
                                m.departmentId === d.departmentId,
                            ),
                        )
                        .map((d: Row) => (
                          <option key={d.departmentId} value={d.departmentId}>
                            {d.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {!paperHousekeeping && options.data?.checklists && (
                  <label>
                    Mẫu checklist
                    <select
                      name="checklistTemplateId"
                      defaultValue={kind === "INTERNAL_REQUEST" ? requestDraft.checklistTemplateId || "" : ""}
                      required={kind === "INSPECTION"}
                    >
                      <option value="">Không chọn</option>
                      {options.data.checklists
                        .filter(
                          (t: Row) =>
                            t.kind === (kind === "REWORK" ? "CLEANING" : kind),
                        )
                        .map((t: Row) => (
                          <option
                            key={t.checklistTemplateId}
                            value={t.checklistTemplateId}
                          >
                            {t.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                {!["CLEANING", "REWORK"].includes(kind) && (
                  <LocalDateTimeField
                    label="Hạn hoàn thành"
                    name="dueAt"
                    defaultValue={kind === "INTERNAL_REQUEST" ? requestDraft.dueAt : undefined}
                  />
                )}
                {["CLEANING", "REWORK"].includes(kind) && !pending && (
                  <p className="hint" aria-live="polite">
                    {cleaningOptions.loading || (parentId > 0 && exactParent.loading)
                      ? "Đang kiểm tra phòng và ca làm việc…"
                      : cleaningOptions.error ? "Chưa tải được thông tin ca làm việc."
                      : !cleaningOptions.data?.canCreate ? "Bạn cần có ca đang làm tại chi nhánh này."
                      : dispatchHint}
                  </p>
                )}
                <button
                  className="primary"
                  disabled={
                    pending ||
                    !!(parentId && exactParent.loading) ||
                    (["CLEANING", "REWORK"].includes(kind) &&
                      (cleaningOptions.loading ||
                        !!cleaningOptions.error ||
                        !cleaningOptions.data?.canCreate ||
                        !dispatchReady))
                  }
                >
                  {kind === "INTERNAL_REQUEST" ? "Lưu đơn nháp" : "Tạo công việc"}
                </button>
              </form>
            )}
          </State>
          {error && !(kind === "CLEANING" && !cleaningRoom) && <AlertPopup tone="error">{error}</AlertPopup>}
        </Dialog>
      )}
      {deriving && w && (
        <Dialog
          title="Tạo công việc bảo trì"
          close={() => {
            if (!pending) setDeriving(false);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              mutate(`work/${id}/maintenance`, {
                rowVersion: w.rowVersion,
                operationKey: deriveKey,
                title: f.get("title"),
                reason: f.get("reason"),
                dueAt: f.get("dueAt")
                  ? new Date(String(f.get("dueAt"))).toISOString()
                  : null,
              });
            }}
          >
            <label>
              Tên công việc
              <input
                name="title"
                required
                maxLength={250}
                defaultValue={`Xử lý: ${w.title}`}
              />
            </label>
            <LocalDateTimeField label="Hạn xử lý" name="dueAt" />
            <label>
              Lý do
              <textarea name="reason" required />
            </label>
            {error && <AlertPopup tone="error">{error}</AlertPopup>}
            <button disabled={pending} className="primary">
              Tạo công việc
            </button>
          </form>
        </Dialog>
      )}
      {id && !hiddenRequest && (
        <Dialog
          className={`room-drawer${w?.kind === "MAINTENANCE" ? " maintenance-detail" : ""}${showWorkMaterials ? " with-work-materials" : ""}`}
          title={w?.title || "Chi tiết công việc"}
          close={close}
        >
          <State {...detail}>
            {w && (
              <>
                <div className="work-status work-detail-actions status-actions">
                  <Badge
                    value={
                      pendingRepairReview ? "ROOM_ISSUE_REPAIR_REVIEW" :
                      w.kind === "MAINTENANCE"
                        ? maintenanceStatus(w, maintenanceSupervisor)
                        : housekeepingStaff &&
                            ["ASSIGNED", "PENDING_ACCEPTANCE"].includes(
                              w.status,
                            )
                          ? "Chờ nhận"
                          : detail.data?.inspectionVariant
                            ? `Chờ kiểm tra - ${detail.data.inspectionVariant.toLowerCase()}`
                            : detail.data?.hasOpenRoomIssues &&
                                [
                                  "PENDING_INSPECTION",
                                  "PENDING_REINSPECTION",
                                  "REWORK_REQUIRED",
                                ].includes(w.status)
                              ? "Kiểm tra phòng gặp sự cố"
                              : cleaningStatus(w.kind, w.status)
                    }
                  />
                  {!paperHousekeeping && w.kind !== "MAINTENANCE" && w.kind !== "INTERNAL_REQUEST" && (
                    <span>#{w.workId}</span>
                  )}
                  {w.kind !== "CLEANING" ||
                  !["PENDING_INSPECTION", "REWORK_REQUIRED"].includes(
                    w.status,
                  )
                    ? reportIncident
                    : null}
                  {w.kind === "MAINTENANCE" &&
                    choices.includes("complete") && (
                      <button
                        type="button"
                        className="primary"
                        disabled={pending}
                        onClick={() => {
                          setCommand("maintenance-report");
                          setError("");
                        }}
                      >
                        Báo cáo kết quả
                      </button>
                    )}
                  {choices
                    .filter(
                      (a) =>
                        w.kind !== "MAINTENANCE" ||
                        ![
                          "complete",
                          "unrepairable",
                          "pause",
                          "progress",
                        ].includes(a),
                    )
                    .map((a) => (
                      <button
                        key={a}
                        data-cleaning-continuation={
                          (a === "request-handover" &&
                            detail.data?.capabilities?.canRequestHandover) ||
                          (detail.data?.capabilities?.canContinueCleaning ===
                            true &&
                            ["CLEANING", "REWORK"].includes(w.kind) &&
                            ["complete", "resume"].includes(a))
                            ? "true"
                            : undefined
                        }
                        className={
                          [
                            "cancel",
                            "reject",
                            "fail",
                            "handover-reject",
                            "unrepairable",
                          ].includes(a)
                            ? "work-action-danger"
                            : [
                                  "request-handover",
                                  "handover-offer",
                                  "pause",
                                  "reopen",
                                ].includes(a)
                              ? "work-action-warning"
                              : "primary"
                        }
                        disabled={
                          pending ||
                          (otherActiveWork &&
                            (["start", "resume"].includes(a) ||
                              (w.kind === "MAINTENANCE" && a === "accept")))
                        }
                        onClick={() => {
                          if (a === "complete" && isCleaning) {
                            // The drawer may have opened from local state only.
                            history.replaceState(null, "", cleaningDetail);
                            location.hash = `${cleaningDetail}&action=complete`;
                            history.replaceState({ cleaningDetail }, "");
                            return;
                          }
                          if (
                            w.kind === "MAINTENANCE" &&
                            ["accept", "start", "resume"].includes(a)
                          ) {
                            mutate(
                              `work/${id}/actions/${a}`,
                              action(w.rowVersion, {}),
                            );
                            return;
                          }
                          setCommand(a);
                          setError("");
                        }}
                      >
                        {requestConflict && a === "cancel" ? "Xử lý phân công trùng" : commandText(a)}
                      </button>
                    ))}
                </div>
                {w.kind === "INTERNAL_REQUEST" && detail.data?.capabilities?.requestCoordinatorMissing && (
                  <p role="alert" className="alert">
                    Đơn đang chờ vì bộ phận nhận chưa có người đủ quyền điều phối.
                    Hãy báo quản lý phân công người phụ trách.
                  </p>
                )}
                {w.kind === "INTERNAL_REQUEST" && (
                  <OrdinaryRequestContent
                    description={w.description}
                    workId={w.workId}
                    requestType={w.requestType ?? requestSummaries?.find(row => row.workId === w.workId)?.requestType}
                  />
                )}
                {(showCleaningDetails || staffCleaning) && (
                  <CleaningAssignment
                    work={w}
                    showDetails={showCleaningDetails}
                    context={detail.data?.context}
                    assignment={assigningCleaning ? undefined : cleaningAssignment}
                  />
                )}
                {(w.kind === "REWORK" || w.status === "REWORK_REQUIRED") && (
                  <>
                    {!staffCleaning && <strong>{w.kind === "REWORK" ? `Lần làm lại #${w.workId}` : "Lượt dọn gốc đã kết thúc"}</strong>}
                    <InspectionReason reviews={detail.data?.reviews} before={w.kind === "REWORK" ? w.workId : undefined} />
                  </>
                )}
                {!staffCleaning && (personal ||
                  coordinator ||
                  housekeeping ||
                  readScope !== undefined ||
                  w.kind === "MAINTENANCE") && (
                  detail.data?.assignmentDetails?.filter((a: Row) =>
                    assignments.some((entry) => entry.assignmentId === a.assignmentId && entry.isCrossFloorSupport),
                  ).map((a: Row) => (
                    <div className="assignment-summary" key={a.assignmentId}>
                      <strong>Hỗ trợ khác tầng</strong> · Phụ trách{" "}
                      {detail.data?.supportAssignments?.find((s: Row) => s.assignmentId === a.assignmentId)?.floors || "chưa rõ tầng"}
                      {" → "}{detail.data?.context?.floor} · Phòng {detail.data?.context?.room || w.roomId}
                      {" · "}{a.assignmentStatus === "ACTIVE" ? label(cleaningStatus(w.kind, w.status)) : a.assignmentStatus === "REASSIGNED" ? "Đã giao lại" : label(cleaningStatus(w.kind, a.assignmentStatus))}
                    </div>
                  )))}
                <section className="workflow-next" aria-label="Bước tiếp theo">
                  {openIssueNotice}
                  {detail.data?.roomIssues?.length > 0 && (
                    <CleaningIncidents
                      work={w}
                      issues={detail.data.roomIssues}
                      canConfirm={
                        detail.data.capabilities?.canConfirmRoomIssue === true
                      }
                      saved={() => bump((n) => n + 1)}
                    />
                  )}
                  {detailText(detail.data?.repairReworkReason) && (
                    <p role="status"><strong>Lý do yêu cầu sửa lại:</strong> {detail.data.repairReworkReason}</p>
                  )}
                  {maintenanceSupervisor && pendingRepairReview && repairIssueId ? (
                    <a className="button-link" href={`#room-issues?id=${repairIssueId}`}>
                      Xem kết quả sửa chữa
                    </a>
                  ) : roomIssue && (
                    <a
                      className="button-link"
                      href={`#room-issues?id=${w.workId}`}
                    >
                      Mở quy trình khắc phục sự cố phòng
                    </a>
                  )}
                  {w.kind === "INSPECTION" &&
                    !terminal.includes(w.status) &&
                    can("INSPECTION_PERFORM") && (
                      <a
                        className="button-link"
                        href={`#work?kind=CLEANING&id=${w.parentWorkId}`}
                      >
                        Mở công việc để ghi kết quả kiểm tra
                      </a>
                    )}
                  {w.kind === "CLEANING" &&
                    ["PENDING_INSPECTION", "REWORK_REQUIRED"].includes(
                      w.status,
                    ) && (
                      <>
                        {showCleaningDetails && (
                          <>
                            <h3>
                              {detail.data?.hasOpenRoomIssues
                                ? "Kiểm tra phòng gặp sự cố"
                                : w.status === "REWORK_REQUIRED"
                                  ? "Dọn lại và kiểm tra lại"
                                  : "Kiểm tra phòng"}
                            </h3>
                            <p>
                              {operationsManager
                                ? "Công việc đã được gửi kiểm tra. Xem kết quả và việc làm lại được giao bên dưới."
                                : "Kiểm tra thực tế theo checklist giấy và ghi kết quả Đạt/Không đạt."}
                            </p>
                          </>
                        )}
                        <div className="inspection-actions">
                          {related.data &&
                            detail.data?.capabilities
                              ?.canRecordPaperInspection === true && (
                              <PaperInspection
                                key={w.workId}
                                room={detail.data.context?.room}
                                work={w}
                                related={fields(related.data)}
                                reviews={detail.data?.reviews || []}
                                saved={() => bump((n) => n + 1)}
                              />
                            )}
                          {reportIncident}
                        </div>
                        {[["REWORK", "Tạo việc dọn lại", "CLEANING_ASSIGN"]]
                          .filter(
                            ([k, , p]) =>
                              can(p) &&
                              !(
                                k === "REWORK" && w.status !== "REWORK_REQUIRED"
                              ) &&
                              !(
                                k === "INSPECTION" &&
                                w.status === "REWORK_REQUIRED" &&
                                !fields(related.data).some(
                                  (r) =>
                                    r.kind === "REWORK" &&
                                    r.status === "PENDING_REINSPECTION" &&
                                    !fields(related.data).some(
                                      (i) =>
                                        i.kind === "INSPECTION" &&
                                        i.status === "FAILED" &&
                                        i.workId > r.workId &&
                                        i.verifiedAt &&
                                        r.completedAt &&
                                        new Date(i.verifiedAt) >=
                                          new Date(r.completedAt),
                                    ),
                                )
                              ) &&
                              !(
                                k === "INSPECTION" &&
                                fields(related.data).some(
                                  (r) =>
                                    r.kind === "REWORK" &&
                                    !terminal.includes(r.status) &&
                                    r.status !== "PENDING_REINSPECTION",
                                )
                              ) &&
                              !fields(related.data).some(
                                (r) =>
                                  r.kind === k &&
                                  !terminal.includes(r.status) &&
                                  !(
                                    r.kind === "REWORK" &&
                                    r.status === "PENDING_REINSPECTION" &&
                                    fields(related.data).some(
                                      (i) =>
                                        i.kind === "INSPECTION" &&
                                        i.status === "FAILED" &&
                                        i.workId > r.workId &&
                                        i.verifiedAt &&
                                        r.completedAt &&
                                        new Date(i.verifiedAt) >=
                                          new Date(r.completedAt),
                                    )
                                  ),
                              ),
                          )
                          .map(([k, n]) => (
                            <button
                              key={k}
                              className="primary"
                              onClick={() => {
                                setParentDraft(w);
                                setKind(k);
                                setId(null);
                                setCommand("");
                                setCreating(true);
                              }}
                            >
                              {n}
                            </button>
                          ))}
                      </>
                    )}
                  {!coordinator &&
                    w.kind === "INCIDENT" &&
                    !readOnlyWork &&
                    !maintenanceSupervisor &&
                    can("MAINTENANCE_ASSIGN") &&
                    !terminal.includes(w.status) && (
                      <button
                        onClick={() => {
                          setParentDraft(w);
                          setKind("MAINTENANCE");
                          setId(null);
                          setCommand("");
                          setCreating(true);
                        }}
                      >
                        Tạo công việc bảo trì
                      </button>
                    )}
                  <State {...related} retry={() => bump((n) => n + 1)}>
                    {fields(related.data)
                      .filter((r) => r.workId !== id && !(maintenanceSupervisor && w.kind === "MAINTENANCE" && r.kind === "INCIDENT"))
                      .map((r) => (
                        <button
                          key={r.workId}
                          onClick={() => {
                            if (
                              housekeeping ||
                              (coordinator && r.kind === "MAINTENANCE")
                            ) {
                              location.hash = `work?kind=${r.kind}&id=${r.workId}`;
                              return;
                            }
                            setKind(r.kind);
                            setId(r.workId);
                            setCommand("");
                            setError("");
                          }}
                        >
                          {r.title} · <Badge value={cleaningStatus(r.kind, r.status)} />
                        </button>
                      ))}
                  </State>
                </section>
                {maintenanceSupervisor && w.kind === "MAINTENANCE" && !hasMaintenanceReport && (
                  <div>Nhân viên: <strong>{currentAssignee || "Chưa phân công"}</strong></div>
                )}
                {!isCleaning && housekeeping && currentAssignee && (
                  <div>Người nhận: {currentAssignee}</div>
                )}
                {!staffCleaning && w.kind !== "INTERNAL_REQUEST" && detailText(w.description) && (
                  <div><strong>Nội dung công việc</strong><p>{w.description}</p></div>
                )}
                {!isCleaning && deadline && <div>Hạn: {deadline}</div>}
                {otherActiveWork && (
                  <section className="active-shift" role="status">
                    <div>
                      <strong>Bạn đang thực hiện một công việc khác.</strong>
                      <p>
                        Hoàn thành việc đang chạy trước khi bắt đầu hoặc tiếp
                        tục công việc này.
                      </p>
                    </div>
                    <button
                      type="button"
                      className="primary"
                      disabled={pending}
                      onClick={openActiveWork}
                    >
                      Mở việc đang chạy
                    </button>
                  </section>
                )}
                {detail.data?.capabilities?.hasPendingHandover && (
                  <p className="panel" role="status">
                    {detail.data.capabilities.canAcceptHandover
                      ? "Nhân viên đang chờ bạn tiếp nhận bàn giao."
                      : "Đang chờ bàn giao. Việc này đang chặn kết thúc ca. Bạn không thể nhận hoặc bắt đầu việc này."}
                  </p>
                )}
                {requestConflict &&
                  (choices.includes("reopen") || choices.includes("cancel")) && (
                    <p className="panel" role="status">
                      Người tạo từng được phân công nên không thể xác nhận kết
                      quả.{" "}
                      {choices.includes("reopen")
                        ? "Mở lại yêu cầu và ghi lý do để người đang xử lý hoặc bộ phận phụ trách có thể hủy."
                        : "Chọn Xử lý phân công trùng để xem và xác nhận hủy yêu cầu cũ. Nếu vẫn cần hỗ trợ, hãy tạo yêu cầu mới và chọn người khác."}
                    </p>
                  )}
                {command && (
                  <Dialog
                    className={startingCleaning ? "confirmation-popup cleaning-start" : "confirmation-popup"}
                    title={startingCleaning ? "Bạn có chắc chắn muốn bắt đầu công việc dọn phòng không?" : commandText(command)}
                    hideCloseButton={startingCleaning}
                    close={() => {
                      if (!pending) setCommand("");
                    }}
                  >
                    {w.kind === "MAINTENANCE" &&
                    command === "maintenance-report" ? (
                      <MaintenanceResultReport
                        key={w.workId}
                        work={w}
                        pending={pending}
                        busy={setPending}
                        canReplace={choices.includes("unrepairable")}
                        assets={detail.data?.maintenance?.repairAssets}
                        cancel={() => {
                          if (!pending) setCommand("");
                        }}
                        saved={() => {
                          setCommand("");
                          setError("");
                          bump((value) => value + 1);
                        }}
                      />
                    ) : (
                      <form
                        className="action-form"
                        data-cleaning-continuation={
                          (command === "request-handover" &&
                            detail.data?.capabilities?.canRequestHandover) ||
                          (detail.data?.capabilities?.canContinueCleaning ===
                            true &&
                            ["CLEANING", "REWORK"].includes(w.kind) &&
                            command === "resume")
                            ? "true"
                            : undefined
                        }
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (pending || actionLocked.current) return;
                          if (assignmentBlocked) return;
                          if (isCleaning && command === "cancel" && !String(new FormData(e.currentTarget).get("reason") ?? "").trim()) {
                            setError("Ghi lý do đóng việc.");
                            return;
                          }
                          if (
                            otherActiveWork &&
                            ["start", "resume"].includes(command)
                          ) {
                            setError(
                              "Hoàn thành việc đang chạy trước khi bắt đầu hoặc tiếp tục công việc này.",
                            );
                            return;
                          }
                          const f = new FormData(e.currentTarget);
                          mutate(
                            `work/${id}/actions/${command}`,
                            action(w.rowVersion, {
                              reason: f.get("reason") || null,
                              progress:
                                command === "progress"
                                  ? Number(f.get("progress"))
                                  : null,
                              userId: f.get("userId")
                                ? Number(f.get("userId"))
                                : null,
                              isCrossFloorSupport:
                                f.get("isCrossFloorSupport") === "true",
                              relatedId: command.startsWith("handover-")
                                ? offerId
                                : f.get("relatedId")
                                  ? Number(f.get("relatedId"))
                                  : null,
                              priorityId: f.get("priorityId")
                                ? Number(f.get("priorityId"))
                                : null,
                              dueAt: f.get("dueAt")
                                ? new Date(String(f.get("dueAt"))).toISOString()
                                : null,
                            }),
                          );
                        }}
                      >
                        {!startingCleaning && <h3>{commandText(command)}</h3>}
                        {command === "assign" && w.kind === "MAINTENANCE" && (
                          <section
                            className="maintenance-assignment-context"
                            aria-label="Thông tin công việc phân công"
                          >
                            <label>
                              Tên công việc
                              <input value={w.title || ""} readOnly />
                            </label>
                            <label>
                              Vị trí
                              <input
                                value={
                                  [
                                    detail.data?.context?.branch,
                                    detail.data?.context?.floor,
                                    detail.data?.context?.room
                                      ? `Phòng ${detail.data.context.room}`
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ") || "Chưa có vị trí"
                                }
                                readOnly
                              />
                            </label>
                            {!detail.data?.context?.room && (
                              <p className="hint">
                                Công việc chưa gắn phòng cụ thể.
                              </p>
                            )}
                            {detail.data?.maintenance?.asset && (
                              <p>
                                Thiết bị: {detail.data.maintenance.asset.name} ·{" "}
                                {detail.data.maintenance.asset.assetCode}
                              </p>
                            )}
                          </section>
                        )}
                        {command === "progress" && (
                          <label>
                            Tiến độ (%)
                            <input
                              type="number"
                              name="progress"
                              min={0}
                              max={100}
                              required
                              defaultValue={w.progressPercent}
                            />
                          </label>
                        )}
                        {["assign", "handover-offer"].includes(command) &&
                          !(
                            command === "assign" &&
                            ["CLEANING", "REWORK"].includes(kind)
                          ) && (
                            <State {...candidates}>
                              <label>
                                {w.kind === "MAINTENANCE"
                                  ? "Phân cho nhân viên bảo trì"
                                  : "Nhân viên"}
                                <select name="userId" required defaultValue="">
                                  <option value="">Chọn nhân viên</option>
                                  {candidates.data
                                    ?.filter(
                                      (u) =>
                                        w.kind !== "INTERNAL_REQUEST" ||
                                        u.userId !== w.createdBy,
                                    )
                                    .map((u) => (
                                      <option key={u.userId} value={u.userId}>
                                        {u.fullName}
                                        {w.kind === "MAINTENANCE"
                                          ? ` · ${u.busy ? "Đang làm việc" : "Đang rảnh"} · ${u.open ?? 0} việc đang mở`
                                          : ""}
                                      </option>
                                    ))}
                                </select>
                              </label>
                            </State>
                          )}
                        {assigningCleaning && (
                          <>
                            <p>
                              <strong>Phòng {detail.data?.context?.room || w.roomCode || w.roomId}</strong>
                              {" · Người nhận hiện tại: "}
                              {currentAssignee || "Chưa phân công"}
                            </p>
                            {!detail.loading && canReassign && (
                              <CleaningDispatchFields
                                key={`assign-${w.workId}-${w.rowVersion}`}
                                roomId={w.roomId}
                                workId={w.workId}
                                handoverRequesterId={handoverRequesterId}
                                name="userId"
                                revision={0}
                                pending={pending}
                                initialSupport={dispatchSupport}
                                onReady={setDispatchReady}
                                onHint={setDispatchHint}
                              />
                            )}
                          </>
                        )}
                        {command === "route" && (
                          <label>
                            Bộ phận nhận
                            <select name="relatedId" required defaultValue="">
                              <option value="">Chọn bộ phận</option>
                              {options.data?.departments.map((d: Row) => (
                                <option
                                  key={d.departmentId}
                                  value={d.departmentId}
                                >
                                  {d.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}
                        {command === "triage" && (
                          <>
                            <label>
                              Ưu tiên
                              <select
                                name="priorityId"
                                required
                                defaultValue=""
                              >
                                <option value="">Chọn mức ưu tiên</option>
                                {refs("PRIORITY").map((r: Row) => (
                                  <option
                                    key={r.referenceId}
                                    value={r.referenceId}
                                  >
                                    {r.name}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <LocalDateTimeField label="Hạn xử lý" name="dueAt" required />
                          </>
                        )}
                        {!(
                          paperHousekeeping &&
                          ["accept", "start", "complete", "assign"].includes(
                            command,
                          )
                        ) && (
                          <label>
                            {isCleaning && command === "cancel" ? "Lý do đóng việc (bắt buộc)" : "Lý do / ghi chú"}
                            <textarea
                              name="reason"
                              maxLength={2000}
                              required={
                                (kind === "MAINTENANCE" &&
                                  ["complete", "unrepairable"].includes(
                                    command,
                                  )) ||
                                command.startsWith("handover-") ||
                                [
                                  "request-handover",
                                  "accept-handover-request",
                                ].includes(command) ||
                                [
                                  "pause",
                                  "cancel",
                                  "reopen",
                                  "reject",
                                  "fail",
                                  "triage",
                                  "escalate",
                                ].includes(command) ||
                                (command === "assign" &&
                                  assignments.some(
                                    (a) => a.assignmentStatus === "ACTIVE",
                                  ))
                              }
                            />
                          </label>
                        )}
                        {assignmentBlocked && !pending && (
                          <p className="hint" aria-live="polite">
                            {detail.loading ? "Đang cập nhật công việc…" : canReassign
                              ? dispatchHint
                              : `Công việc ở trạng thái ${label(cleaningStatus(w.kind, w.status))}, không thể phân công lại.`}
                          </p>
                        )}
                        <ConfirmationActions
                          pending={pending}
                          disabled={
                            (otherActiveWork &&
                              ["start", "resume"].includes(command)) ||
                            assignmentBlocked
                          }
                          cancel={() => setCommand("")}
                        />
                      </form>
                    )}
                    {error && (
                      <AlertPopup tone="error">{error}</AlertPopup>
                    )}
                  </Dialog>
                )}
                {error && !creating && !deriving && !command && (
                  <AlertPopup tone="error">{error}</AlertPopup>
                )}
                {technical && detail.data?.maintenance && (
                  <section>
                    {detail.data.maintenance.assetNames?.length > 1 ? (
                      <p>Thiết bị: {detail.data.maintenance.assetNames.join(", ")}</p>
                    ) : detail.data.maintenance.asset && (
                      <p>
                        Thiết bị: {detail.data.maintenance.asset.name} ·{" "}
                        {detail.data.maintenance.asset.assetCode}
                      </p>
                    )}
                    {detailText(w.completionNote) && (
                      <p>Kết quả thực hiện: {w.completionNote}</p>
                    )}
                    {(w.kind === "MAINTENANCE" ? hasMaintenanceReport : showHistory || latestReview) && (
                      <>
                        <h3>Kết quả xử lý</h3>
                        {w.kind === "MAINTENANCE" && currentAssignee && (
                          <p>Người thực hiện: {currentAssignee}</p>
                        )}
                        {w.kind === "MAINTENANCE" && !detail.data.repairReworkReason && (
                          <p
                            className={`maintenance-result-status ${pendingRepairReview ? "" : w.result === "FAIL" ? "is-failed" : "is-success"}`}
                            role="status"
                          >
                            {pendingRepairReview
                              ? label("ROOM_ISSUE_REPAIR_REVIEW")
                              : w.result === "FAIL"
                              ? "Không thể sửa"
                              : w.result === "PASS"
                                ? "Đã sửa chữa thành công"
                                : "Đã gửi báo cáo kết quả"}
                            {w.completedAt && (
                              <small>
                                Thời gian báo cáo: {timestamp(w.completedAt)}
                              </small>
                            )}
                          </p>
                        )}
                        {!showHistory && latestReview && (
                          <p>
                            {latestReview.eventType === "REOPEN" ? "Yêu cầu xử lý lại" : "Đã nghiệm thu"}
                            {latestReview.reason && ` · ${latestReview.reason}`}
                          </p>
                        )}
                        {showHistory && (w.kind !== "MAINTENANCE" ||
                          maintenanceReports.length > 0) && (
                          <History
                            rows={workHistory(
                              w.kind === "MAINTENANCE"
                                ? maintenanceReports
                                : detail.data.maintenance.reviews,
                              w.kind,
                            )}
                          />
                        )}
                      </>
                    )}
                    {!showWorkMaterials && detail.data.maintenance.materials?.map((d: Row) => (
                      <a
                        className="overview-task"
                        key={d.documentId}
                        href={`#documents?kind=MATERIAL_REQUEST&id=${d.documentId}`}
                      >
                        {d.reason?.trim() || `Yêu cầu vật tư · ${w.title}`} · <Badge value={d.status} />
                      </a>
                    ))}
                    {w.kind === "INCIDENT" &&
                      !terminal.includes(w.status) &&
                      !fields(related.data).some(
                        (r) =>
                          r.kind === "MAINTENANCE" &&
                          !["CLOSED", "CANCELLED"].includes(r.status),
                      ) &&
                      can("MAINTENANCE_ASSIGN", false) && (
                        <button
                          onClick={() => {
                            setError("");
                            setDeriveKey(crypto.randomUUID());
                            setDeriving(true);
                          }}
                        >
                          Tạo công việc bảo trì
                        </button>
                      )}
                  </section>
                )}
                {(isCleaning || hasMaintenanceReport) &&
                  (!staffCleaning || !!detail.data?.attachments?.length || !!detail.data?.completionReport || events.some(event => event.eventType === "COMPLETE")) && (
                  <CleaningReportHistory detail={detail.data} />
                )}
                {["CLEANING", "REWORK", "INSPECTION"].includes(w.kind) &&
                  fields(related.data)
                    .filter(
                      (item) =>
                        ["CLEANING", "REWORK"].includes(item.kind) &&
                        item.workId !== w.workId,
                    )
                    .map((item) => (
                      <RelatedCleaningReport
                        key={item.workId}
                        workId={item.workId}
                        reviewing={detail.data.capabilities?.canRecordPaperInspection}
                      />
                    ))}
                {showWorkMaterials && (
                    <WorkMaterialUse
                      key={w.workId}
                      requestOnly={!canRecordMaintenanceUse}
                      draftRef={materialDraft}
                      workId={w.workId}
                      canContinueAfterShift={
                        detail.data?.capabilities?.canContinueCleaning === true
                      }
                      saved={() => bump((n) => n + 1)}
                    />
                  )}
                {w.kind === "CLEANING" && detail.data?.suppliesConsumed && (
                  <p className="hint">
                    Vật tư đã được ghi nhận tiêu hao cho công việc này.
                  </p>
                )}
                {hasMaintenanceReport && w.result === "FAIL" && w.assetId && !technicalStaff && (
                  <ReplacementPanel
                    id={w.workId}
                    showHistory={showHistory}
                    onSaved={() => bump((n) => n + 1)}
                  />
                )}
                {!["CLEANING", "REWORK", "INSPECTION", "MAINTENANCE"].includes(
                  w.kind,
                ) && (
                  <>
                    <h3>Checklist</h3>
                    {fields(detail.data?.checklist).map((c) => (
                      <div className="check-item" key={c.workChecklistItemId}>
                        <div>
                          {c.descriptionSnapshot}
                          {c.requiredSnapshot && <small>Bắt buộc</small>}
                        </div>
                        <select
                          aria-label={`Kết quả ${c.descriptionSnapshot}`}
                          disabled={
                            pending ||
                            !canExecute ||
                            !["IN_PROGRESS", "INSPECTING"].includes(w.status)
                          }
                          value={c.outcome || ""}
                          onChange={(e) =>
                            mutate(
                              `work/${id}/checklist/${c.workChecklistItemId}`,
                              {
                                rowVersion: c.rowVersion,
                                outcome: e.target.value,
                                note: c.note || null,
                              },
                              "PUT",
                            )
                          }
                        >
                          <option value="" disabled>
                            Chưa đánh giá
                          </option>
                          <option value="PASS">Đạt</option>
                          <option value="FAIL">Không đạt</option>
                          {!c.requiredSnapshot && (
                            <option value="NA">Không áp dụng</option>
                          )}
                        </select>
                      </div>
                    ))}
                    {canExecute &&
                      ["IN_PROGRESS", "INSPECTING"].includes(w.status) &&
                      fields(detail.data?.checklist)
                        .filter((c) => c.outcome)
                        .map((c) => (
                          <form
                            key={`note-${c.workChecklistItemId}-${c.rowVersion}`}
                            onSubmit={(e) => {
                              e.preventDefault();
                              mutate(
                                `work/${id}/checklist/${c.workChecklistItemId}`,
                                {
                                  rowVersion: c.rowVersion,
                                  outcome: c.outcome,
                                  note:
                                    new FormData(e.currentTarget).get("note") ||
                                    null,
                                },
                                "PUT",
                              );
                            }}
                          >
                            <label>
                              Ghi chú: {c.descriptionSnapshot}
                              <textarea
                                name="note"
                                maxLength={2000}
                                defaultValue={c.note || ""}
                              />
                            </label>
                            <button disabled={pending}>
                              Lưu ghi chú checklist
                            </button>
                          </form>
                        ))}
                    {!detail.data?.checklist?.length && (
                      <p className="hint">
                        Công việc không có checklist đính kèm.
                      </p>
                    )}
                  </>
                )}
                {w.kind !== "MAINTENANCE" &&
                  !paperHousekeeping &&
                  !housekeepingStaff && (
                    <>
                      <h3>Minh chứng</h3>
                      {(detail.data?.attachments || []).map((file: Row) => (
                        <button
                          key={file.attachmentId}
                          disabled={pending}
                          onClick={async () => {
                            setPending(true);
                            setError("");
                            try {
                              await downloadEvidence(
                                file.attachmentId,
                                file.originalName,
                              );
                            } catch (e) {
                              setError(message(e));
                            } finally {
                              setPending(false);
                            }
                          }}
                        >
                          {file.originalName}
                        </button>
                      ))}
                      {!detail.data?.attachments?.length && (
                        <p className="hint">Chưa có tệp minh chứng.</p>
                      )}
                      {!readOnlyWork &&
                        !terminal.includes(w.status) &&
                        ((canExecute &&
                          ["IN_PROGRESS", "INSPECTING"].includes(w.status)) ||
                          (w.kind === "INCIDENT" &&
                            w.createdBy === profile.user.fields.userId &&
                            can("INCIDENT_CREATE"))) && (
                          <form
                            onSubmit={async (e) => {
                              e.preventDefault();
                              if (pending) return;
                              const form = e.currentTarget;
                              const data = new FormData(form);
                              data.set("branchId", String(branch));
                              data.set("workId", String(id));
                              setPending(true);
                              setError("");
                              try {
                                await api("evidence", data);
                                form.reset();
                                bump((n) => n + 1);
                              } catch (e) {
                                setError(message(e));
                              } finally {
                                setPending(false);
                              }
                            }}
                          >
                            <label>
                              Ảnh / tệp minh chứng
                              <input
                                name="file"
                                type="file"
                                accept="image/png,image/jpeg,application/pdf"
                                required
                              />
                            </label>
                            <small>PNG, JPEG hoặc PDF; tối đa 10 MB.</small>
                            <button disabled={pending}>Tải minh chứng</button>
                          </form>
                        )}
                    </>
                  )}
                {kind === "INSPECTION" &&
                  ownAssignment &&
                  ["INSPECTING", "PENDING_CONCLUSION"].includes(w.status) && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const form = e.currentTarget;
                        mutate(`work/${id}/findings`, {
                          rowVersion: w.rowVersion,
                          description: new FormData(form).get("description"),
                        });
                      }}
                    >
                      <label>
                        Ghi nhận lỗi cần làm lại
                        <textarea name="description" required />
                      </label>
                      <button disabled={pending}>Ghi nhận lỗi</button>
                    </form>
                  )}
                {fields(detail.data?.findings).map((f) => (
                  <section className="panel" key={f.findingId}>
                    <p>
                      {f.description} · <Badge value={f.status} />
                    </p>
                    {f.status === "OPEN" &&
                      can("DEFECT_RESOLVE") &&
                      can("INSPECTION_PERFORM") &&
                      w.status !== "PASSED" && (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            const data = new FormData(e.currentTarget);
                            mutate(
                              `work/${id}/findings/${f.findingId}/resolve`,
                              action(f.rowVersion, {
                                relatedId: Number(data.get("relatedId")),
                                reason: data.get("reason"),
                              }),
                            );
                          }}
                        >
                          <label>
                            Công việc đã dọn lại
                            <select name="relatedId" required defaultValue="">
                              <option value="">
                                Chọn việc đã gửi kiểm tra lại
                              </option>
                              {fields(related.data)
                                .filter(
                                  (r) =>
                                    r.kind === "REWORK" &&
                                    r.status === "PENDING_REINSPECTION",
                                )
                                .map((r) => (
                                  <option key={r.workId} value={r.workId}>
                                    {r.title}
                                  </option>
                                ))}
                            </select>
                          </label>
                          <label>
                            Kết quả xác minh
                            <textarea
                              name="reason"
                              required
                              maxLength={2000}
                            />
                          </label>
                          <button disabled={pending}>
                            Xác nhận lỗi đã xử lý
                          </button>
                        </form>
                      )}
                  </section>
                ))}
                {w.kind !== "INTERNAL_REQUEST" && (w.kind !== "MAINTENANCE" || hasMaintenanceReport) && (
                  <>
                    {showHistory && <h3>Lịch sử xử lý</h3>}
                    {(personal || housekeeping) &&
                      inspectionReviews?.map((review: Row) => (
                        <section className="panel" key={review.workId}>
                          <h3>
                            {["Kết quả kiểm tra", timestamp(review.verifiedAt)].filter(Boolean).join(" · ")}
                          </h3>
                          <Badge value={review.status} />
                          <p>{review.completionNote}</p>
                          {(review.findings || []).map(
                            (finding: Row, i: number) => (
                              <p key={i}>
                                {finding.description} ·{" "}
                                <Badge value={finding.status} />
                                {finding.resolutionNote && (
                                  <small>{finding.resolutionNote}</small>
                                )}
                              </p>
                            ),
                          )}
                        </section>
                      ))}
                    {showHistory && <History rows={workHistory(events, w.kind)} />}
                  </>
                )}
              </>
            )}
          </State>
        </Dialog>
      )}
    </>
  );
}
function workHistory(rows: Row[], kind: string) {
  if (!["MAINTENANCE", "CLEANING", "REWORK", "INSPECTION"].includes(kind))
    return rows;
  const labels: Record<string, string> = {
    ASSIGN: "Phân công công việc",
    ACCEPT: "Đã nhận công việc",
    START: "Bắt đầu công việc",
    PAUSE: "Tạm dừng công việc",
    RESUME: "Tiếp tục công việc",
    PROGRESS: "Cập nhật tiến độ",
    COMPLETE:
      kind === "MAINTENANCE" ? "Đã sửa chữa thành công" : "Gửi hoàn thành",
    UNREPAIRABLE: "Không thể sửa",
    MAINTENANCE_UNREPAIRABLE: "Không thể sửa",
    HANDOVER_REQUESTED: "Đề nghị giám sát tiếp nhận bàn giao",
    HANDOVER_REQUEST_ACCEPTED: "Giám sát đã tiếp nhận bàn giao",
    VERIFY: "Đã nghiệm thu",
    REOPEN: "Yêu cầu xử lý lại",
    CANCEL: kind === "CLEANING" || kind === "REWORK" ? "Đóng việc" : "Hủy công việc",
    INSPECTION_PASSED: "Kiểm tra đạt",
    INSPECTION_FAILED: "Kiểm tra không đạt",
    PAPER_INSPECTION_RECORDED: "Ghi nhận kiểm tra theo checklist giấy",
    PASS: "Kiểm tra đạt",
    FAIL: "Kiểm tra không đạt",
  };
  return rows.map((row) => ({
    ...row,
    action: labels[row.action || row.eventType] || row.action || row.eventType,
  }));
}
