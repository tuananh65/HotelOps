import { useEffect, useRef, useState } from "react";
import { api, ApiError, message, type Row } from "./api";
import { calendarDate } from "./date-display";
import { Dialog } from "./ui";
import {
  monthDates,
  scheduleLabels,
  shiftTime,
  weekDates,
} from "./workday-scheduling";

const maxCancellations = 3100;

type Props = {
  branch: number;
  shifts: Row[];
  date: string;
  close: () => void;
  saved: (count: number) => void;
};

async function loadAssignments(
  branch: number,
  dates: string[],
  signal: AbortSignal,
) {
  // Each weekly response can also include Sunday shifts carried over to Monday.
  const anchors = dates.filter(
    (day, index) => index === 0 || new Date(`${day}T12:00:00`).getDay() === 1,
  );
  const rows = new Map<number, Row>();
  for (const anchor of anchors) {
    const week = await api<{ canManage: boolean; assignments: Row[] }>(
      `workday?branchId=${branch}&date=${anchor}`,
      undefined,
      "GET",
      signal,
    );
    if (!week.canManage) throw new ApiError(403, "FORBIDDEN");
    for (const row of week.assignments) {
      if (dates.includes(row.workDate) && row.workDate >= anchor)
        rows.set(row.assignmentId, row);
    }
  }
  return [...rows.values()];
}

export default function WorkdayCancellation({
  branch,
  date,
  shifts,
  close,
  saved,
}: Props) {
  const [period, setPeriod] = useState("day");
  const [day, setDay] = useState(date);
  const [shiftId, setShiftId] = useState("");
  const [person, setPerson] = useState("");
  const [selected, setSelected] = useState<number[]>([]);
  const [reason, setReason] = useState("");
  const [rows, setRows] = useState<Row[]>();
  const [revision, refresh] = useState(0);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const lastRequest = useRef<{ payload: string; key: string } | null>(null);
  const dates =
    period === "week"
      ? weekDates(day, "")
      : period === "month"
        ? monthDates(day, "")
        : [day];
  const range = dates.join(",");

  useEffect(() => {
    const controller = new AbortController();
    setRows(undefined);
    setSelected([]);
    setPerson("");
    setLoadError("");
    setError("");
    loadAssignments(branch, range.split(","), controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) setRows(result);
      },
      (err) => {
        if (!controller.signal.aborted) setLoadError(message(err));
      },
    );
    return () => controller.abort();
  }, [branch, range, revision]);

  const byShift = new Map(shifts.map((shift) => [shift.shiftId, shift]));
  const labels = scheduleLabels(shifts);
  const eligible = (rows ?? []).filter(
    (row) =>
      byShift.has(row.shiftId) &&
      row.status === "PLANNED" &&
      (!shiftId || row.shiftId === Number(shiftId)),
  );
  const people = new Map(
    eligible.map((row) => [
      row.userId,
      [row.fullName, row.employeeCode].filter(Boolean).join(" · "),
    ]),
  );
  const visible = eligible.filter(
    (row) => !person || row.userId === Number(person),
  );
  const chosen = new Set(selected);
  const assignments = visible
    .filter((row) => chosen.has(row.assignmentId))
    .map(({ assignmentId, rowVersion }) => ({ assignmentId, rowVersion }));
  const ready =
    !pending &&
    assignments.length > 0 &&
    assignments.length <= maxCancellations &&
    !!reason.trim();

  async function submit() {
    if (!ready) return;
    const body = { branchId: branch, reason: reason.trim(), assignments };
    const payload = JSON.stringify(body);
    if (payload !== lastRequest.current?.payload)
      lastRequest.current = { payload, key: crypto.randomUUID() };
    setPending(true);
    setError("");
    try {
      const result = await api<{ count: number }>(
        "workday/assignments/cancel-batch",
        {
          ...body,
          operationKey: lastRequest.current.key,
        },
      );
      saved(result.count);
    } catch (err) {
      if (err instanceof ApiError && [404, 409].includes(err.status)) {
        setRows(undefined);
        setSelected([]);
        setLoadError(
          "Lịch đã thay đổi. Tải lại danh sách và kiểm tra các ca cần hủy.",
        );
      } else {
        setError(message(err));
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog
      title="Hủy phân ca hàng loạt"
      className="workday-cancellation"
      close={close}
      closeDisabled={pending}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <fieldset disabled={pending}>
          <strong>
            {shifts[0].role} · {shifts[0].department}
          </strong>
          <div className="cancel-filters">
            <label>
              Phạm vi hủy
              <select
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
              >
                <option value="day">Theo ngày</option>
                <option value="week">Theo tuần (thứ Hai – Chủ nhật)</option>
                <option value="month">Theo tháng</option>
              </select>
            </label>
            <label>
              Ngày trong kỳ
              <input
                type="date"
                min="2000-01-01"
                max="2100-12-31"
                required
                value={day}
                onChange={(event) => setDay(event.target.value || date)}
              />
            </label>
            <label>
              Ca làm việc
              <select
                value={shiftId}
                onChange={(event) => {
                  setShiftId(event.target.value);
                  setPerson("");
                  setSelected([]);
                }}
              >
                <option value="">Tất cả ca</option>
                {shifts.map((shift) => (
                  <option key={shift.shiftId} value={shift.shiftId}>
                    {labels.get(shift.shiftId)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Nhân viên
              <select
                value={person}
                onChange={(event) => {
                  setPerson(event.target.value);
                  setSelected([]);
                }}
              >
                <option value="">Tất cả nhân viên</option>
                {[...people].map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div role="status">
            {calendarDate(dates[0])}
            {dates.length > 1 && ` – ${calendarDate(dates[dates.length - 1])}`}
            {" · "}Chỉ hủy ca đã phân, chưa bắt đầu.
          </div>
          {loadError ? (
            <div role="alert">
              {loadError}{" "}
              <button type="button" onClick={() => refresh((n) => n + 1)}>
                Tải lại
              </button>
            </div>
          ) : !rows ? (
            <div role="status">Đang tải lịch…</div>
          ) : !visible.length ? (
            <div role="status">
              Không có phân công nào có thể hủy trong phạm vi này.
            </div>
          ) : (
            <>
              <label className="workday-check">
                <input
                  type="checkbox"
                  checked={assignments.length === visible.length}
                  onChange={(event) =>
                    setSelected(
                      event.target.checked
                        ? visible.map((row) => row.assignmentId)
                        : [],
                    )
                  }
                />
                Chọn tất cả ({visible.length})
              </label>
              <div className="cancel-assignments">
                {visible.map((row) => {
                  const shift = byShift.get(row.shiftId)!;
                  return (
                    <label className="workday-check" key={row.assignmentId}>
                      <input
                        type="checkbox"
                        checked={chosen.has(row.assignmentId)}
                        onChange={(event) =>
                          setSelected(
                            event.target.checked
                              ? [...selected, row.assignmentId]
                              : selected.filter(
                                  (id) => id !== row.assignmentId,
                                ),
                          )
                        }
                      />
                      <span>
                        <strong>{people.get(row.userId)}</strong> ·{" "}
                        {calendarDate(row.workDate)}
                        <small>
                          {shift.name} · {shiftTime(shift.startMinute)}–
                          {shiftTime(shift.endMinute)}
                        </small>
                      </span>
                    </label>
                  );
                })}
              </div>
              <label>
                Lý do hủy ca
                <textarea
                  required
                  maxLength={2000}
                  rows={2}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                />
              </label>
              {assignments.length > maxCancellations && (
                <div role="alert">
                  Mỗi lần chỉ hủy tối đa 3.100 lượt. Hãy lọc theo ca hoặc chọn
                  ít ngày hơn.
                </div>
              )}
              {error && <div role="alert">{error}</div>}
              <button className="shift-delete" disabled={!ready}>
                {pending
                  ? "Đang hủy…"
                  : `Xác nhận hủy ${assignments.length} lượt phân công`}
              </button>
            </>
          )}
        </fieldset>
      </form>
    </Dialog>
  );
}
