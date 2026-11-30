import { taskWorkflowStates } from "./api";
import { TaskProgressError } from "./progress";

export interface PlanFields {
  priorityId: number;
  plannedStartAt: string | null;
  dueAt: string | null;
  slaMinutes: number | null;
}
export interface CreateTaskInput extends PlanFields {
  requestKey: string;
  departmentId: number;
  categoryId: number;
  title: string;
  description: string | null;
  requestedResult: string;
  criteria: { label: string; required: boolean }[];
  roomId: number | null;
  areaId: number | null;
  internalRequestId: number | null;
  requestLink?: { version: string; mandatory: boolean };
}
export interface TaskRequestContext {
  requestId: number;
  branchId: number;
  departmentId: number;
  title: string;
  description: string;
  priorityId: number | null;
  roomId: number | null;
  areaId: number | null;
  dueAt: string | null;
  version: string;
}
export interface PlanningOptions {
  departments: { id: number; name: string }[];
  categories: { id: number; name: string }[];
  priorities: { id: number; name: string }[];
  defaultExecutors?: { id: number; name: string }[];
  recurringAvailable?: boolean;
}
export interface PlanSnapshot {
  etag: string;
  data: Omit<PlanFields, "priorityId"> & {
    priorityId: number | null;
    taskId: number;
    branchId: number;
    state: string;
    requestedResult: string | null;
    canManage: boolean;
    canCancel: boolean;
    seriesId?: number | null;
    historyTotalCount: number;
    page: number;
    pageSize: number;
    history: {
      auditId: number;
      at: string;
      actorId: number;
      previousPriorityId: number | null;
      previousPlannedStartAt: string | null;
      previousDueAt: string | null;
      previousSlaMinutes: number | null;
      priorityId: number | null;
      plannedStartAt: string | null;
      dueAt: string | null;
      slaMinutes: number | null;
      reason: string | null;
    }[];
  };
}
export const localPlanTime = (utc: string | null) =>
  utc ? new Date(Date.parse(utc) + 7 * 3600000).toISOString().slice(0, 23) : "";
export function utcPlanTime(local: string, original: string | null = null) {
  if (!local) return null;
  if (original && local === localPlanTime(original)) return original;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?$/.test(local))
    throw new Error("Giờ địa phương không hợp lệ");
  const value = new Date(local + "+07:00");
  if (!Number.isFinite(value.valueOf()))
    throw new Error("Giờ địa phương không hợp lệ");
  return value.toISOString();
}
const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
const tag = (s: string) => /^"[0-9A-F]{16}"$/.test(s);
const controls = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/;
const validTime = (s: string | null) =>
  s === null || (typeof s === "string" && Number.isFinite(Date.parse(s)));
function base(branch: number) {
  if (!positive(branch)) throw new Error("Chi nhánh không hợp lệ");
  return `/api/branches/${branch}/operational-tasks`;
}
function route(branch: number, task: number) {
  if (!positive(task)) throw new Error("Công việc không hợp lệ");
  return base(branch) + `/${task}`;
}
export async function planningRequest(
  url: string,
  signal: AbortSignal,
  init: RequestInit = {},
) {
  const r = await fetch(url, {
    ...init,
    signal,
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
  });
  if (!r.ok) throw new TaskProgressError(r.status);
  return r;
}
export async function planningMutation(
  url: string,
  method: string,
  body: unknown,
  signal: AbortSignal,
  etag?: string,
) {
  const csrf = await (await planningRequest("/api/auth/csrf", signal)).json();
  if (
    csrf?.headerName !== "X-CSRF-TOKEN" ||
    typeof csrf.csrfToken !== "string" ||
    !csrf.csrfToken.trim() ||
    /[\r\n]/.test(csrf.csrfToken)
  )
    throw new Error("Phản hồi CSRF không hợp lệ");
  signal.throwIfAborted();
  return planningRequest(url, signal, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-TOKEN": csrf.csrfToken,
      ...(etag ? { "If-Match": etag } : {}),
    },
    body: JSON.stringify(body),
  });
}
function validatePlan(p: PlanFields) {
  if (
    !positive(p.priorityId) ||
    !validTime(p.plannedStartAt) ||
    !validTime(p.dueAt) ||
    (p.slaMinutes !== null &&
      (!positive(p.slaMinutes) || p.slaMinutes > 2147483647)) ||
    (p.plannedStartAt &&
      p.dueAt &&
      Date.parse(p.dueAt) < Date.parse(p.plannedStartAt))
  )
    throw new Error("Độ ưu tiên, thời lượng hoặc thời hạn không hợp lệ");
}
export async function creationOptions(
  branch: number,
  department: number | null,
  signal: AbortSignal,
): Promise<PlanningOptions> {
  if (department !== null && !positive(department))
    throw new Error("Bộ phận không hợp lệ");
  const body = await (
    await planningRequest(
      base(branch) +
        "/creation-options" +
        (department ? `?department=${department}` : ""),
      signal,
    )
  ).json();
  if (
    !body ||
    ["departments", "categories", "priorities"].some(
      (k) =>
        !Array.isArray(body[k]) ||
        body[k].some(
          (r: { id: number; name: string }) =>
            !r || !positive(r.id) || typeof r.name !== "string",
        ),
    )
  )
    throw new Error("Lựa chọn lập kế hoạch không hợp lệ");
  if (
    body.recurringAvailable !== undefined &&
    typeof body.recurringAvailable !== "boolean"
  )
    throw new Error("Khả dụng của công việc định kỳ không hợp lệ");
  if (
    body.recurringAvailable === true &&
    (!Array.isArray(body.defaultExecutors) ||
      body.defaultExecutors.some(
        (r: { id: number; name: string }) =>
          !r || !positive(r.id) || typeof r.name !== "string",
      ))
  )
    throw new Error("Người thực hiện mặc định không hợp lệ");
  return body;
}
export function validateTaskCreation(input: CreateTaskInput) {
  validatePlan(input);
  if (
    !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(input.requestKey) ||
    !positive(input.departmentId) ||
    !positive(input.categoryId) ||
    !input.title.trim() ||
    input.title.length > 200 ||
    !input.requestedResult.trim() ||
    input.requestedResult.length > 4000 ||
    (input.description?.length ?? 0) > 4000 ||
    [input.title, input.requestedResult, input.description ?? ""].some((s) =>
      controls.test(s),
    ) ||
    !Array.isArray(input.criteria) ||
    input.criteria.length < 1 ||
    input.criteria.length > 100 ||
    input.criteria.some(
      (c) =>
        !c ||
        !c.label.trim() ||
        c.label.length > 250 ||
        typeof c.required !== "boolean" ||
        controls.test(c.label),
    ) ||
    new Set(input.criteria.map((c) => c.label.trim().toUpperCase())).size !==
      input.criteria.length ||
    (input.roomId !== null && !positive(input.roomId)) ||
    (input.areaId !== null && !positive(input.areaId)) ||
    (input.roomId !== null && input.areaId !== null) ||
    (input.internalRequestId !== null &&
      (!positive(input.internalRequestId) ||
        !input.requestLink ||
        !/^[A-Za-z0-9+/]{11}=$/.test(input.requestLink.version) ||
        typeof input.requestLink.mandatory !== "boolean")) ||
    (input.internalRequestId === null && input.requestLink !== undefined)
  )
    throw new Error("Định nghĩa công việc không hợp lệ");
}
export async function createTask(
  branch: number,
  input: CreateTaskInput,
  signal: AbortSignal,
) {
  validateTaskCreation(input);
  const response = await planningMutation(
    base(branch),
    "POST",
    input,
    signal,
    input.requestLink ? `"${input.requestLink.version}"` : undefined,
  );
  const body = await response.json();
  const etag = response.headers.get("ETag") ?? "";
  if (
    !positive(body?.taskId) ||
    body.branchId !== branch ||
    typeof body.code !== "string" ||
    !taskWorkflowStates.includes(body.state) ||
    body.messageCode !== "MSG08" ||
    !tag(etag)
  )
    throw new Error("Chưa xác nhận kết quả tạo việc");
  return {
    taskId: body.taskId as number,
    branchId: branch,
    state: body.state as string,
  };
}
export async function readTaskPlan(
  branch: number,
  task: number,
  page: number,
  signal: AbortSignal,
): Promise<PlanSnapshot> {
  if (!positive(page)) throw new Error("Trang lịch sử không hợp lệ");
  const response = await planningRequest(
    route(branch, task) + `/plan?page=${page}`,
    signal,
  );
  const data = await response.json();
  const etag = response.headers.get("ETag") ?? "";
  if (
    !data ||
    data.taskId !== task ||
    data.branchId !== branch ||
    !tag(etag) ||
    !taskWorkflowStates.includes(data.state) ||
    typeof data.canManage !== "boolean" ||
    typeof data.canCancel !== "boolean" ||
    (data.seriesId !== undefined &&
      data.seriesId !== null &&
      !positive(data.seriesId)) ||
    (data.requestedResult !== null &&
      typeof data.requestedResult !== "string") ||
    !validTime(data.plannedStartAt) ||
    !validTime(data.dueAt) ||
    (data.priorityId !== null && !positive(data.priorityId)) ||
    (data.slaMinutes !== null && !positive(data.slaMinutes)) ||
    data.page !== page ||
    data.pageSize !== 25 ||
    !Number.isSafeInteger(data.historyTotalCount) ||
    data.historyTotalCount < 0 ||
    !Array.isArray(data.history) ||
    data.history.length > 25 ||
    data.history.some(
      (h: PlanSnapshot["data"]["history"][number]) =>
        !h ||
        !positive(h.auditId) ||
        !positive(h.actorId) ||
        !validTime(h.at) ||
        !validTime(h.previousDueAt) ||
        !validTime(h.dueAt) ||
        (h.reason !== null && typeof h.reason !== "string"),
    )
  )
    throw new Error("Bản chụp dữ liệu kế hoạch không hợp lệ");
  return { data, etag };
}
export async function changeTaskPlan(
  branch: number,
  task: number,
  snapshot: PlanSnapshot,
  input: PlanFields | null,
  reason: string,
  signal: AbortSignal,
) {
  const path = route(branch, task);
  if (
    snapshot.data.taskId !== task ||
    snapshot.data.branchId !== branch ||
    !snapshot.data.canManage ||
    !tag(snapshot.etag) ||
    controls.test(reason) ||
    reason.length > 4000 ||
    (input === null && (!snapshot.data.canCancel || reason.trim().length < 10))
  )
    throw new Error("Thao tác kế hoạch không hợp lệ");
  if (input) validatePlan(input);
  const response = await planningMutation(
    path + (input ? "/plan" : "/cancel"),
    input ? "PUT" : "POST",
    { ...input, reason: reason.trim() || null },
    signal,
    snapshot.etag,
  );
  const body = await response.json();
  const etag = response.headers.get("ETag") ?? "";
  if (
    body?.taskId !== task ||
    body.branchId !== branch ||
    body.state !== (input ? snapshot.data.state : "CANCELLED") ||
    body.messageCode !== "MSG08" ||
    !tag(etag) ||
    etag === snapshot.etag
  )
    throw new Error("Chưa xác nhận kết quả kế hoạch");
  return body;
}
