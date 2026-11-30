import { createHttpClient } from "../auth/http";
import { safeId } from "./contracts";
import {
  decodeScheduledResponse,
  strongWorkdayTag,
  type ScheduledResult,
} from "./scheduledContracts";
const workdayConflictCodes = new Set([
  "PAUSE_ALL_CLEANING_RECONCILIATION_REQUIRED",
  "PAUSE_ALL_TASK_RECONCILIATION_REQUIRED",
  "PAUSE_ALL_MAINTENANCE_RECONCILIATION_REQUIRED",
  "PAUSE_ALL_REWORK_RECONCILIATION_REQUIRED",
  "RUNNING_OCCURRENCE_REQUIRES_COMPLETION",
  "MSG31_PAUSE_ALL_REQUIRED",
]);
/** In-memory, no retries. Enabled only in explicitly approved integration/test callers. */
export function createScheduledWorkdayApi(
  fetcher: typeof fetch = globalThis.fetch.bind(globalThis),
  dispatchEnabled = false,
) {
  let pending = false;
  async function mutate(
    ...args: Parameters<typeof dispatch>
  ): Promise<ScheduledResult> {
    if (pending)
      return { outcome: "NOT_DISPATCHED", error: { reason: "BUSY" } };
    pending = true;
    try {
      return await dispatch(...args);
    } finally {
      pending = false;
    }
  }
  async function dispatch(
    branch: number,
    assignmentId: number | null,
    workdayId: number | undefined,
    etag: string | undefined,
    current: () => boolean,
    signal?: AbortSignal,
    pauseAll = false,
    unscheduled?: { departmentId: number; reason: string },
  ): Promise<ScheduledResult> {
    if (!dispatchEnabled)
      return { outcome: "NOT_DISPATCHED", error: { reason: "DISABLED" } };
    if (
      !safeId(branch) ||
      (assignmentId === null
        ? workdayId === undefined && !unscheduled
        : !safeId(assignmentId)) ||
      (unscheduled !== undefined &&
        (workdayId !== undefined ||
          assignmentId !== null ||
          !safeId(unscheduled.departmentId) ||
          !unscheduled.reason.trim() ||
          unscheduled.reason.length > 1000 ||
          unscheduled.reason.includes("\0"))) ||
      (workdayId !== undefined &&
        (!safeId(workdayId) || !strongWorkdayTag(etag))) ||
      signal?.aborted ||
      !current()
    )
      return {
        outcome: "NOT_DISPATCHED",
        error: { reason: "INVALID_REQUEST" },
      };
    // Keep observed failure status even when the response body cannot be read.
    // No response or a malformed successful bootstrap supplies no failure status.
    let bootstrapFailureStatus: number | undefined;
    const csrf = createHttpClient(async (url, options) => {
      const response = await fetcher(url, options);
      if (response.status >= 400 && response.status <= 599)
        bootstrapFailureStatus = response.status;
      return response;
    });
    const token = await csrf({
      method: "GET",
      url: "/api/auth/csrf",
      expectedStatus: 200,
      signal,
      decode(v) {
        if (
          v &&
          typeof v === "object" &&
          "headerName" in v &&
          v.headerName === "X-CSRF-TOKEN" &&
          "csrfToken" in v &&
          typeof v.csrfToken === "string" &&
          /^[\x21-\x7e]{1,8192}$/.test(v.csrfToken)
        )
          return v.csrfToken;
      },
    });
    if (!token.ok)
      return {
        outcome: "NOT_DISPATCHED",
        error: {
          reason: "CSRF",
          ...(token.error.kind === "http"
            ? { status: token.error.status }
            : bootstrapFailureStatus !== undefined
              ? { status: bootstrapFailureStatus }
              : {}),
        },
      };
    if (signal?.aborted || !current())
      return { outcome: "NOT_DISPATCHED", error: { reason: "STALE" } };
    try {
      const headers = new Headers({
        Accept: "application/json",
        "Content-Type": "application/json",
        "X-CSRF-TOKEN": token.data,
      });
      if (etag !== undefined) headers.set("If-Match", etag);
      const r = await fetcher(
        `/api/branches/${branch}/workdays${workdayId === undefined ? "" : `/${workdayId}/end`}`,
        {
          method: "POST",
          credentials: "include",
          cache: "no-store",
          redirect: "error",
          signal,
          headers,
          body: JSON.stringify(
            workdayId === undefined
              ? unscheduled
                ? { shiftAssignmentId: null, ...unscheduled }
                : { shiftAssignmentId: assignmentId }
              : { pauseAll },
          ),
        },
      );
      if (signal?.aborted || !current())
        return { outcome: "OUTCOME_UNKNOWN", error: { reason: "STALE" } };
      if (r.status !== (workdayId === undefined ? 201 : 200)) {
        let code: string | undefined;
        // Only extract a bounded error code; never display arbitrary server content.
        // An unreadable problem body must not turn an observed rejection into an unknown write.
        if (r.status === 409) {
          try {
            const problem: unknown = await r.json();
            if (
              problem &&
              typeof problem === "object" &&
              "title" in problem &&
              typeof problem.title === "string" &&
              workdayConflictCodes.has(problem.title)
            )
              code = problem.title;
          } catch {
            /* Preserve the HTTP rejection. */
          }
        }
        if (signal?.aborted || !current())
          return { outcome: "OUTCOME_UNKNOWN", error: { reason: "STALE" } };
        return {
          outcome: [400, 401, 403, 409, 412].includes(r.status)
            ? "REJECTED"
            : "OUTCOME_UNKNOWN",
          error: {
            reason: "HTTP",
            status: r.status,
            ...(code ? { code } : {}),
          },
        };
      }
      if (
        r.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !==
        "application/json"
      )
        return {
          outcome: "OUTCOME_UNKNOWN",
          error: { reason: "INVALID_RESPONSE" },
        };
      let v: unknown;
      try {
        v = await r.json();
      } catch {
        return {
          outcome: "OUTCOME_UNKNOWN",
          error: { reason: "INVALID_RESPONSE" },
        };
      }
      if (signal?.aborted || !current())
        return { outcome: "OUTCOME_UNKNOWN", error: { reason: "STALE" } };
      const data = decodeScheduledResponse(
        v,
        branch,
        {
          assignmentId,
          workdayId,
          status: workdayId === undefined ? "WORKING" : "ENDED",
        },
        r.headers.get("ETag"),
      );
      return data &&
        (!unscheduled || data.departmentId === unscheduled.departmentId)
        ? { outcome: "CONFIRMED", data }
        : { outcome: "OUTCOME_UNKNOWN", error: { reason: "INVALID_RESPONSE" } };
    } catch {
      return {
        outcome: "OUTCOME_UNKNOWN",
        error: { reason: signal?.aborted ? "CANCELLED" : "NETWORK" },
      };
    }
  }
  return {
    startUnscheduled: (
      branch: number,
      departmentId: number,
      reason: string,
      current: () => boolean,
      signal?: AbortSignal,
    ) =>
      mutate(branch, null, undefined, undefined, current, signal, false, {
        departmentId,
        reason,
      }),
    start: (
      branch: number,
      assignmentId: number,
      current: () => boolean,
      signal?: AbortSignal,
    ) => mutate(branch, assignmentId, undefined, undefined, current, signal),
    end: (
      branch: number,
      workdayId: number,
      assignmentId: number | null,
      etag: string,
      current: () => boolean,
      signal?: AbortSignal,
      pauseAll = false,
    ) =>
      mutate(branch, assignmentId, workdayId, etag, current, signal, pauseAll),
  };
}
