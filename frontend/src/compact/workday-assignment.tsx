import { AlertPopup } from "./alert-popup";
import { calendarDate, weekdayDate } from "./date-display";
import { useEffect, useState } from "react";
import { action, api, ApiError, type Row } from "./api";
import { ConfirmPopup, Dialog, Empty, State, useQuery } from "./ui";
import {
  monthDates,
  weekDates,
  hoursText,
  shiftWithHours,
  type CalendarMarker,
  type HourWarning,
  shiftTime,
  workdayMessage,
  type WorkdayCalendar,
} from "./workday-scheduling";
import "./workday.css";
import type { FloorPair } from "./cleaning-dispatch";
import { floorAssignments, type EmployeeSchedule } from "./workday-floor-pairs";

type Candidate = EmployeeSchedule & {
  fullName: string;
  employeeCode: string;
  hourWarnings?: HourWarning[];
  hoursToken?: string;
};

type SkippedAssignment = {
  userId: number;
  workDate: string;
  reason: "SHIFT_OVERLAP";
};

// Yearly responses include adjacent months for weeks that span two years.
function mergeMarkers(primary: CalendarMarker[], extra: CalendarMarker[] = []) {
  const distinct = new Map<string, CalendarMarker>();
  for (const marker of [...primary, ...extra])
    distinct.set(`${marker.date}:${marker.name}`, marker);
  return [...distinct.values()];
}

function skippedMessage(skipped: SkippedAssignment[], users: Candidate[]) {
  if (!skipped.length) return "";
  const details = users.flatMap((user) => {
    const dates = skipped
      .filter((entry) => entry.userId === user.userId)
      .map((entry) => calendarDate(entry.workDate));
    return dates.length
      ? [`${user.fullName} (${user.employeeCode}) – ${dates.join(", ")}`]
      : [];
  });
  return `Các lượt bỏ qua do trùng lịch gồm ${details.join(". ")}.`;
}

function assignmentMessage(error: unknown, dates: string[]) {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "SHIFT_CAPACITY_REACHED":
        return "Không đủ chỗ cho số nhân viên đã chọn. Kiểm tra số chỗ còn lại theo ngày.";
      case "SHIFT_ALREADY_ENDED":
        return `Ca ngày ${calendarDate(dates[0])} đã hết giờ. Hãy chọn ngày khác.`;
      case "SHIFT_DATE_OUT_OF_RANGE":
        return "Chỉ phân ca từ hôm nay đến 366 ngày tới. Hãy kiểm tra ngày bắt đầu và ngày cuối.";
      case "SHIFT_INACTIVE":
        return "Ca đã ngừng sử dụng. Hãy chọn ca đang hoạt động.";
    }
  }
  return workdayMessage(error);
}

export default function WorkdayAssignment({
  slot,
  today,
  branch,
  close,
  openSettings,
  saved,
  invalidate,
}: {
  slot: Row;
  today: string;
  branch: number;
  close: () => void;
  openSettings: () => void;
  saved: (count: number, skipped: string) => void;
  invalidate: () => void;
}) {
  const [period, setPeriod] = useState("day");
  const [dismissedHours, setDismissedHours] = useState("");
  const [excluded, setExcluded] = useState<string[]>([]);
  const [fullDates, setFullDates] = useState<string[]>([]);
  const [weekdays, setWeekdays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [users, setUsers] = useState<number[]>([]);
  const [confirmedHolidays, setConfirmedHolidays] = useState("");
  const [hoursAcknowledged, setHoursAcknowledged] = useState("");
  const [revision, refresh] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [staleShift, setStaleShift] = useState(false);
  const [operationKey] = useState(() => crypto.randomUUID());
  const requiresFloorPair =
    slot.requiresFloorPair === true || slot.roleCode === "HK_STAFF";
  const [floorSelections, setFloorSelections] = useState<
    Record<number, string>
  >({});
  const allDates: string[] = (
    period === "month"
      ? monthDates(slot.date, today)
      : period === "week"
        ? weekDates(slot.date, today)
        : [slot.date]
  ).filter((d) => d !== today || slot.endMinute > (slot.currentMinute ?? 0));
  const requestedDates = allDates.filter(
    (d) =>
      !excluded.includes(d) &&
      (period === "day" ||
        weekdays.includes(new Date(`${d}T12:00:00`).getDay())),
  );
  const dates = requestedDates.filter((d) => !fullDates.includes(d));
  const requestedList = requestedDates.join(",");
  const dateList = dates.join(",");
  const primaryCalendar = useQuery<WorkdayCalendar>(
    `workday/calendar?branchId=${branch}&year=${slot.date.slice(0, 4)}`,
    revision,
  );
  const otherYear = allDates
    .find((d) => d.slice(0, 4) !== slot.date.slice(0, 4))
    ?.slice(0, 4);
  const extraCalendar = useQuery<WorkdayCalendar>(
    otherYear ? `workday/calendar?branchId=${branch}&year=${otherYear}` : null,
    revision,
  );
  const calendar = {
    loading: primaryCalendar.loading || (!!otherYear && extraCalendar.loading),
    error: primaryCalendar.error || extraCalendar.error,
    data:
      primaryCalendar.data && (!otherYear || extraCalendar.data)
        ? {
            ...primaryCalendar.data,
            markers: mergeMarkers(
              primaryCalendar.data.markers,
              extraCalendar.data?.markers,
            ),
          }
        : undefined,
  };
  const batch = useQuery<{
    users: Candidate[];
    conflicts?: Row[];
    slots: { workDate: string; remaining: number }[];
    floorPairs?: FloorPair[] | null;
  }>(
    dates.length
      ? `workday/candidates/batch?shiftId=${slot.shiftId}&${dates.map((d) => `dates=${d}`).join("&")}`
      : null,
    revision,
  );
  const remaining = new Map(
    batch.data?.slots.map((s) => [s.workDate, s.remaining]),
  );
  const incomplete =
    !!batch.data &&
    (batch.data.slots.length !== dates.length ||
      dates.some((d) => !remaining.has(d)));
  const hasFullDates =
    period !== "day" &&
    !batch.loading &&
    !incomplete &&
    batch.data?.slots.some((s) => s.remaining === 0);
  // Eligibility, hours tokens and floor pairs belong to the exact dates queried.
  // Each follow-up request drops at least one date from the previous batch.
  useEffect(() => {
    if (!hasFullDates || !batch.data) return;
    const full = batch.data.slots
      .filter((s) => s.remaining === 0)
      .map((s) => s.workDate);
    setFullDates((old) => [...old, ...full]);
  }, [batch.data, hasFullDates]);
  const candidates = {
    ...batch,
    loading: batch.loading || hasFullDates,
    data: incomplete || hasFullDates ? undefined : batch.data,
  };
  useEffect(() => {
    setError("");
  }, [requestedList, period]);
  useEffect(() => {
    if (!requiresFloorPair || !dateList) {
      setUsers([]);
      setFloorSelections({});
    }
    setConfirmedHolidays("");
    setHoursAcknowledged("");
  }, [dateList, requiresFloorPair]);
  useEffect(() => {
    if (!requiresFloorPair || !candidates.data) return;
    const { users, floorPairs } = candidates.data;
    const eligible = new Map(
      users.map((user) => [user.userId, user.floorPairs ?? floorPairs ?? []]),
    );
    setUsers((old) => old.filter((id) => eligible.has(id)));
    setFloorSelections((old) =>
      Object.fromEntries(
        Object.entries(old).filter(([id, key]) =>
          eligible.get(Number(id))?.some((pair) => pair.key === key),
        ),
      ),
    );
  }, [candidates.data, requiresFloorPair]);
  const available = candidates.data?.users ?? [];
  const selected = users.filter((id) => available.some((u) => u.userId === id));
  const selectedUsers = available.filter((u) => selected.includes(u.userId));
  const hasPartialSchedules = available.some((u) => u.skippedDates?.length);
  const skippedUsers = selectedUsers.filter((u) => u.skippedDates?.length);
  const floorPairs = candidates.data?.floorPairs ?? [];
  const hasPairs =
    floorPairs.length > 0 || available.some((u) => u.floorPairs?.length);
  const showPairs = requiresFloorPair && !candidates.loading;
  const selectedFloors = requiresFloorPair
    ? floorAssignments(
        selected,
        dates,
        floorSelections,
        floorPairs,
        selectedUsers,
      )
    : [];
  const warnings = selectedUsers.flatMap((u) =>
    (u.hourWarnings ?? []).map((w) => ({
      ...w,
      userId: u.userId,
      fullName: u.fullName,
    })),
  );
  const hoursFingerprint = JSON.stringify({
    dates,
    users: selectedUsers.map((u) => ({
      id: u.userId,
      token: u.hoursToken,
    })),
  });
  const hoursConfirmed =
    warnings.length === 0 || hoursAcknowledged === hoursFingerprint;
  const slots = (candidates.data?.slots ?? []).map((slot) => {
    const worksOnDate = (u: Candidate) =>
      !u.skippedDates?.includes(slot.workDate);
    return {
      ...slot,
      assigned: selectedUsers.filter(worksOnDate).length,
      eligible: available.filter(worksOnDate).length,
    };
  });
  const assignmentCount = slots.reduce((sum, s) => sum + s.assigned, 0);
  const overCapacity = slots.filter((s) => s.assigned > s.remaining);
  const canSelectAll =
    available.length <= 100 && slots.every((s) => s.eligible <= s.remaining);
  const filledSlots = slots.filter((s) => s.assigned >= s.remaining);
  const capacity = slots.length
    ? Math.min(...slots.map((s) => s.remaining))
    : 0;
  const limitingDates = slots
    .filter((s) => s.remaining === capacity)
    .map((s) => calendarDate(s.workDate));
  const shiftLabel = shiftWithHours(slot);
  const conflicts = candidates.data?.conflicts ?? [];
  const markers = calendar.data?.markers ?? [];
  const holidayDates = slots
    .filter(
      (s) =>
        (!selected.length || s.assigned) &&
        markers.some((m) => m.date === s.workDate),
    )
    .map((s) => s.workDate);
  const holidayKey = holidayDates.join(",");
  const acknowledged = !!holidayKey && confirmedHolidays === holidayKey;
  const canSubmit =
    !pending &&
    !staleShift &&
    selectedFloors !== null &&
    assignmentCount > 0 &&
    !candidates.loading &&
    !candidates.error &&
    !!calendar.data &&
    !calendar.loading &&
    !calendar.error &&
    overCapacity.length === 0 &&
    hoursConfirmed &&
    (holidayDates.length === 0 || acknowledged);
  const selectUsers = (next: number[]) => {
    setError("");
    setUsers(next);
    setFloorSelections((old) =>
      Object.fromEntries(
        Object.entries(old).filter(([key]) => next.includes(Number(key))),
      ),
    );
  };
  const toggleUser = (id: number) =>
    selectUsers(
      selected.includes(id)
        ? selected.filter((userId) => userId !== id)
        : [...selected, id],
    );
  return (
    <Dialog
      title="Phân công ca"
      close={() => {
        if (!pending) close();
      }}
    >
      <p>
        {shiftLabel}
        {period === "day" && ` · ${calendarDate(slot.date)}`}
      </p>
      <form
        className="workday-assignment"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!canSubmit) return;
          setPending(true);
          setError("");
          try {
            const result = await api<{
              count: number;
              skipped?: SkippedAssignment[];
            }>(
              "workday/assignments/batch",
              action(slot.rowVersion, {
                operationKey,
                shiftId: slot.shiftId,
                userIds: selected,
                workDates: dates,
                expectedSkippedDates: Object.fromEntries(
                  skippedUsers.map((u) => [u.userId, u.skippedDates]),
                ),
                floorAssignments: selectedFloors,
                holidaysAcknowledged: acknowledged,
                hoursAcknowledgements: hoursConfirmed
                  ? Object.fromEntries(
                      selectedUsers
                        .filter((u) => u.hourWarnings?.length)
                        .map((u) => [u.userId, u.hoursToken]),
                    )
                  : {},
              }),
            );
            saved(
              result.count,
              skippedMessage(result.skipped ?? [], selectedUsers),
            );
          } catch (err) {
            setHoursAcknowledged("");
            if (err instanceof ApiError && err.code === "STALE_ROW_VERSION") {
              setStaleShift(true);
            } else {
              const names = selectedUsers
                .map((user) => user.fullName)
                .join(", ");
              const when =
                dates.length === 1
                  ? `ngày ${calendarDate(dates[0])}`
                  : `${dates.length} ngày đã chọn`;
              setError(
                `${shiftLabel} · ${when} · ${names}. ${assignmentMessage(err, dates)}`,
              );
              refresh((x) => x + 1);
            }
            invalidate();
          } finally {
            setPending(false);
          }
        }}
      >
        <fieldset disabled={pending || staleShift}>
          <label>
            Phạm vi phân ca
            <select
              value={period}
              onChange={(e) => {
                setPeriod(e.target.value);
                setExcluded([]);
                setFullDates([]);
                selectUsers([]);
              }}
            >
              <option value="day">Ngày {calendarDate(slot.date)}</option>
              <option value="week">Theo tuần (thứ Hai – Chủ nhật)</option>
              <option value="month">
                Theo tháng {slot.date.slice(5, 7)}/{slot.date.slice(0, 4)}
              </option>
            </select>
          </label>
          {period !== "day" && (
            <>
              <p>
                {period === "week"
                  ? "Chọn các ngày trong tuần chứa ngày đã chọn, từ thứ Hai đến Chủ nhật."
                  : "Chọn các ngày trong tháng đã chọn."}{" "}
                Chỉ chọn ngày còn chỗ và ca chưa hết giờ.
              </p>
              <div
                className="workday-weekdays"
                role="group"
                aria-label="Thứ áp dụng"
              >
                {[1, 2, 3, 4, 5, 6, 0].map((day) => (
                  <label key={day} className="workday-check">
                    <input
                      type="checkbox"
                      checked={weekdays.includes(day)}
                      onChange={() =>
                        setWeekdays((old) =>
                          old.includes(day)
                            ? old.filter((d) => d !== day)
                            : [...old, day],
                        )
                      }
                    />
                    {day ? `Thứ ${day + 1}` : "Chủ nhật"}
                  </label>
                ))}
              </div>
            </>
          )}
          {(period !== "day" || calendar.loading || !!calendar.error) && (
            <State {...calendar} retry={() => refresh((x) => x + 1)}>
              {period !== "day" && (
                <>
                  <p className="muted">{calendar.data?.notice}</p>
                  {markers.some((m) => allDates.includes(m.date)) && (
                    <button
                      type="button"
                      onClick={() =>
                        setExcluded((old) => [
                          ...new Set([
                            ...old,
                            ...allDates.filter((d) =>
                              markers.some((m) => m.date === d),
                            ),
                          ]),
                        ])
                      }
                    >
                      Bỏ các ngày có mốc lễ
                    </button>
                  )}
                  <div
                    className="workday-date-options"
                    role="group"
                    aria-label="Ngày phân ca"
                  >
                    {allDates.map((d) => (
                      <label
                        key={d}
                        className={`workday-check ${markers.some((m) => m.date === d) ? "workday-holiday" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={dates.includes(d)}
                          disabled={
                            fullDates.includes(d) ||
                            !weekdays.includes(
                              new Date(`${d}T12:00:00`).getDay(),
                            )
                          }
                          onChange={() =>
                            setExcluded((old) =>
                              old.includes(d)
                                ? old.filter((x) => x !== d)
                                : [...old, d],
                            )
                          }
                        />
                        <span>
                          {weekdayDate(d)}
                          {fullDates.includes(d) ? (
                            <small>Đã đủ người</small>
                          ) : remaining.has(d) && !incomplete ? (
                            <small>Còn {remaining.get(d)} chỗ</small>
                          ) : null}
                          {markers
                            .filter((m) => m.date === d)
                            .map((m) => (
                              <small key={m.name}>{m.name}</small>
                            ))}
                        </span>
                      </label>
                    ))}
                  </div>
                  {fullDates.length > 0 && dates.length > 0 && (
                    <p role="status">
                      Đã bỏ chọn {fullDates.length} ngày vì {slot.name} đã đủ
                      người
                      {fullDates.length <= 3 &&
                        ` (${fullDates.map(calendarDate).join(", ")})`}
                      .
                    </p>
                  )}
                </>
              )}
            </State>
          )}
          {!dates.length ? (
            <Empty>
              {requestedDates.length
                ? `${shiftLabel} đã đủ người vào tất cả các ngày đã chọn. Hãy chọn ngày hoặc ca khác.`
                : "Chọn ít nhất một ngày."}
            </Empty>
          ) : candidates.error || incomplete ? (
            <AlertPopup tone="error">
              {shiftLabel} ·{" "}
              {incomplete
                ? "Chưa xác định được số chỗ trống cho từng ngày."
                : assignmentMessage(candidates.error, dates)}{" "}
              <button type="button" onClick={() => refresh((x) => x + 1)}>
                Thử lại
              </button>
            </AlertPopup>
          ) : capacity === 0 && candidates.data ? (
            <p role="alert">
              {shiftLabel} ngày {calendarDate(slot.date)} đã đủ người. Hãy chọn
              ngày hoặc ca khác.
            </p>
          ) : (
            <State {...candidates}>
              <p>
                {hasPartialSchedules
                  ? `Phân ca trong ${dates.length} ngày · Tự bỏ qua ngày trùng của từng người.`
                  : `Nhân viên đủ điều kiện trên tất cả ${dates.length} ngày · Còn ít nhất ${capacity} chỗ mỗi ngày.`}
              </p>
              {conflicts.length > 0 && (
                <details open={!available.length || !!error}>
                  <summary>Trùng lịch ({conflicts.length} lượt)</summary>
                  {conflicts.map((conflict, index) => (
                    <p key={index}>
                      <strong>{conflict.fullName}</strong> · {shiftLabel} ngày{" "}
                      {calendarDate(conflict.requestedDate)} trùng với{" "}
                      {conflict.shiftName
                        ? `${conflict.shiftName} ngày ${calendarDate(conflict.workDate)} (${shiftTime(conflict.startMinute)}–${shiftTime(conflict.endMinute)})`
                        : "ca đã phân ở chi nhánh khác"}
                      .
                    </p>
                  ))}
                  <button
                    type="button"
                    disabled={pending}
                    onClick={openSettings}
                  >
                    Kiểm tra cấu hình ca
                  </button>
                </details>
              )}
              {available.length > 0 ? (
                <>
                  <label className="workday-check">
                    <input
                      type="checkbox"
                      checked={selected.length === available.length}
                      disabled={
                        !canSelectAll && selected.length !== available.length
                      }
                      onChange={(e) =>
                        selectUsers(
                          e.target.checked
                            ? available.map((u) => u.userId)
                            : [],
                        )
                      }
                    />
                    Chọn tất cả ({available.length})
                  </label>
                  <div className="workday-people">
                    {available.map((u) => (
                      <label key={u.userId} className="workday-check">
                        <input
                          type="checkbox"
                          checked={selected.includes(u.userId)}
                          disabled={
                            !selected.includes(u.userId) &&
                            (selected.length >= 100 ||
                              filledSlots.some(
                                (s) => !u.skippedDates?.includes(s.workDate),
                              ))
                          }
                          onChange={() => toggleUser(u.userId)}
                        />
                        <span>
                          {u.fullName} · {u.employeeCode}
                          {!!u.skippedDates?.length && (
                            <small>
                              Phân {dates.length - u.skippedDates.length}/
                              {dates.length} ngày. Bỏ qua{" "}
                              {u.skippedDates.map(calendarDate).join(", ")} do
                              trùng lịch.
                            </small>
                          )}
                        </span>
                      </label>
                    ))}
                  </div>
                </>
              ) : (
                <Empty>
                  Không có nhân viên đủ điều kiện cho {slot.name}
                  {slot.role && ` · ${slot.role}`}
                  {slot.department && ` · ${slot.department}`} trong các ngày đã
                  chọn. Hãy đổi ca hoặc chọn ngày khác.
                </Empty>
              )}
              {hasPartialSchedules && overCapacity.length > 0 && (
                <p role="alert">
                  Không đủ chỗ vào{" "}
                  {overCapacity.map((s) => calendarDate(s.workDate)).join(", ")}
                  . Hãy bớt nhân viên hoặc bỏ ngày thiếu chỗ.
                </p>
              )}
              {hasPartialSchedules &&
                !overCapacity.length &&
                !canSelectAll &&
                filledSlots.length > 0 && (
                  <p role="status">
                    Đã chọn đủ người vào{" "}
                    {filledSlots
                      .map((s) => calendarDate(s.workDate))
                      .join(", ")}
                    .
                  </p>
                )}
              {!hasPartialSchedules && available.length > capacity && (
                <p role={selected.length > capacity ? "alert" : "status"}>
                  {slot.name} chỉ còn {capacity} chỗ vào{" "}
                  {limitingDates.length === dates.length && dates.length > 1
                    ? "tất cả ngày đã chọn"
                    : limitingDates.join(", ")}
                  .
                  {selected.length > capacity
                    ? ` Đã chọn ${selected.length} người. Hãy bớt nhân viên hoặc bỏ ngày thiếu chỗ.`
                    : ` Có thể chọn tối đa ${capacity} nhân viên.`}
                </p>
              )}
              <details>
                <summary>Sức chứa theo ngày</summary>
                {slots.map((s) => (
                  <p key={s.workDate}>
                    {calendarDate(s.workDate)}: đã chọn {s.assigned}/
                    {s.remaining} chỗ
                  </p>
                ))}
              </details>
              {showPairs && !hasPairs && (
                <p role="alert">
                  Không có cặp tầng trống cho tất cả ngày đã chọn. Hãy đổi ca
                  hoặc ngày phân công.
                </p>
              )}
              {showPairs && selected.length > 0 && (
                <>
                  <h3>Cặp tầng phụ trách</h3>
                  {dates.length > 1 && (
                    <p>
                      Mỗi nhân viên phụ trách cùng một cặp tầng trong các ngày
                      được phân ca.
                    </p>
                  )}
                  <div className="workday-floor-assignments">
                    {selectedUsers.map((user) => {
                      const userId = user.userId;
                      const chosen = floorSelections[userId];
                      const occupied = new Set(
                        selectedUsers
                          .filter(
                            (other) =>
                              other.userId !== userId &&
                              dates.some(
                                (date) =>
                                  !user.skippedDates?.includes(date) &&
                                  !other.skippedDates?.includes(date),
                              ),
                          )
                          .map((other) => floorSelections[other.userId]),
                      );
                      const availablePairs = (
                        user.floorPairs ?? floorPairs
                      ).filter(
                        (pair) =>
                          pair.key === chosen || !occupied.has(pair.key),
                      );
                      return (
                        <label key={userId}>
                          {user.fullName} · {user.employeeCode}
                          <select
                            aria-label={`Cặp tầng của ${user.fullName} · ${user.employeeCode}`}
                            required
                            disabled={availablePairs.length === 0}
                            value={chosen ?? ""}
                            onChange={(e) => {
                              const key = e.target.value;
                              setFloorSelections((old) => ({
                                ...old,
                                [userId]: key,
                              }));
                            }}
                          >
                            <option value="">
                              {availablePairs.length
                                ? "Chọn cặp tầng"
                                : "Hết cặp tầng phù hợp"}
                            </option>
                            {availablePairs.map((pair) => (
                              <option key={pair.key} value={pair.key}>
                                {pair.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      );
                    })}
                  </div>
                  {!skippedUsers.length &&
                    floorPairs.length > 0 &&
                    floorPairs.length < selected.length && (
                      <p role="alert">
                        Chỉ có {floorPairs.length} cặp tầng trống cho{" "}
                        {selected.length} nhân viên. Hãy bớt nhân viên hoặc đổi
                        ngày phân công.
                      </p>
                    )}
                  {(skippedUsers.length > 0 ||
                    floorPairs.length >= selected.length) &&
                    !selectedFloors && (
                      <p role="status">
                        Chọn cặp tầng riêng cho những nhân viên làm cùng ngày.
                      </p>
                    )}
                </>
              )}
            </State>
          )}
          {holidayDates.length > 0 && (
            <label className="workday-check">
              <input
                type="checkbox"
                checked={acknowledged}
                onChange={(e) =>
                  setConfirmedHolidays(e.target.checked ? holidayKey : "")
                }
              />
              Tôi đã xem {holidayDates.length} ngày có mốc lễ và xác nhận vẫn
              phân ca các ngày này.
            </label>
          )}
          {warnings.length > 0 &&
            !hoursConfirmed &&
            dismissedHours !== hoursFingerprint && (
              <ConfirmPopup
                title="Cảnh báo vượt giờ"
                confirm={() => {
                  setHoursAcknowledged(hoursFingerprint);
                  setError("");
                }}
                cancel={() => setDismissedHours(hoursFingerprint)}
                pending={pending}
              >
                <h3>Vượt giới hạn phân ca</h3>
                <p>
                  {slot.roleCode === "HK_STAFF"
                    ? "Nhân viên buồng phòng chỉ cảnh báo vượt 40 giờ/tuần (thứ Hai–Chủ nhật), không cảnh báo 8 giờ/ngày."
                    : "Giới hạn thông thường: 8 giờ/ngày, 40 giờ/tuần (thứ Hai–Chủ nhật)."}{" "}
                  Tổng dưới đây gồm lịch đã có và lịch đang thêm.
                </p>
                <ul>
                  {warnings.map((w) => (
                    <li key={`${w.userId}-${w.period}-${w.from}`}>
                      <strong>{w.fullName}</strong> ·{" "}
                      {w.period === "DAY" ? "Ngày" : "Tuần"}{" "}
                      {calendarDate(w.from)}
                      {w.period === "WEEK" ? ` – ${calendarDate(w.to)}` : ""}:{" "}
                      {hoursText(w.existingMinutes)} đã có +{" "}
                      {hoursText(w.addedMinutes)} thêm ={" "}
                      <strong>{hoursText(w.totalMinutes)}</strong> /{" "}
                      {hoursText(w.limitMinutes)}.
                    </li>
                  ))}
                </ul>
                <p>
                  Xác nhận để tiếp tục phân ca vượt giới hạn cho các nhân viên
                  trên.
                </p>
              </ConfirmPopup>
            )}
          {warnings.length > 0 && (
            <p role="status">
              {hoursConfirmed
                ? "Đã xác nhận số giờ vượt."
                : "Chưa xác nhận số giờ vượt; chưa thể lưu phân ca."}{" "}
              <button
                type="button"
                onClick={() => {
                  setDismissedHours("");
                  setHoursAcknowledged("");
                }}
              >
                Xem cảnh báo vượt giờ
              </button>
            </p>
          )}
          <p role="status">
            {skippedUsers.length
              ? `Sẽ tạo ${assignmentCount} lượt phân công cho ${selected.length} người. Bỏ qua ${selected.length * dates.length - assignmentCount} lượt do trùng lịch.`
              : `Sẽ tạo ${selected.length} người × ${dates.length} ngày = ${assignmentCount} lượt phân công.`}
          </p>
          <button className="primary" disabled={!canSubmit}>
            Xác nhận phân ca
          </button>
        </fieldset>
        {staleShift && (
          <AlertPopup tone="error" persistent>
            Cấu hình {shiftLabel} đã thay đổi. Đóng biểu mẫu và chọn lại ca trên
            lịch mới.
            <button type="button" className="back-navigation" onClick={close}>
              Quay lại lịch
            </button>
          </AlertPopup>
        )}
        {error && <AlertPopup>{error}</AlertPopup>}
      </form>
    </Dialog>
  );
}
