import { AlertPopup } from "./alert-popup";
import { calendarDate, weekdayDate } from "./date-display";
import { useEffect, useState } from "react";
import { action, api, ApiError, type Row } from "./api";
import { ConfirmPopup, Dialog, Empty, State, useQuery } from "./ui";
import {
  monthDates,
  weekDates,
  hoursText,
  type HourWarning,
  shiftTime,
  workdayMessage,
  type WorkdayCalendar,
} from "./workday-scheduling";
import "./workday.css";
import type { FloorPair } from "./cleaning-dispatch";
import { floorAssignments } from "./workday-floor-pairs";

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
  saved: (count: number) => void;
  invalidate: () => void;
}) {
  const [period, setPeriod] = useState("day");
  const [dismissedHours, setDismissedHours] = useState("");
  const [excluded, setExcluded] = useState<string[]>([]);
  const [fullDates, setFullDates] = useState<string[]>([]);
  const [weekdays, setWeekdays] = useState([0, 1, 2, 3, 4, 5, 6]);
  const [users, setUsers] = useState<number[]>([]);
  const [acknowledged, setAcknowledged] = useState(false);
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
            markers: [
              ...primaryCalendar.data.markers,
              ...(extraCalendar.data?.markers ?? []),
            ],
          }
        : undefined,
  };
  const batch = useQuery<{
    users: Row[];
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
    setAcknowledged(false);
    setHoursAcknowledged("");
  }, [dateList, requiresFloorPair]);
  useEffect(() => {
    if (!requiresFloorPair || !candidates.data) return;
    const eligible = new Set(candidates.data.users.map((user) => user.userId));
    const free = new Set(candidates.data.floorPairs?.map((pair) => pair.key));
    setUsers((old) => old.filter((id) => eligible.has(id)));
    setFloorSelections((old) =>
      Object.fromEntries(
        Object.entries(old).filter(
          ([id, key]) => eligible.has(Number(id)) && free.has(key),
        ),
      ),
    );
  }, [candidates.data, requiresFloorPair]);
  const available = candidates.data?.users ?? [];
  const selected = users.filter((id) => available.some((u) => u.userId === id));
  const floorPairs = candidates.data?.floorPairs ?? [];
  const chosenPairs = new Set(selected.map((id) => floorSelections[id]));
  const showPairs = requiresFloorPair && !candidates.loading;
  const selectedFloors = requiresFloorPair
    ? floorAssignments(selected, dates, floorSelections, floorPairs)
    : [];
  const warnings = available
    .filter((u) => selected.includes(u.userId))
    .flatMap((u) =>
      (u.hourWarnings ?? []).map((w: HourWarning) => ({
        ...w,
        userId: u.userId,
        fullName: u.fullName,
      })),
    );
  const hoursFingerprint = JSON.stringify({
    dates,
    users: selected.map((id) => ({
      id,
      token: available.find((u) => u.userId === id)?.hoursToken,
    })),
  });
  const hoursConfirmed =
    warnings.length === 0 || hoursAcknowledged === hoursFingerprint;
  const slots = candidates.data?.slots ?? [];
  const capacity = slots.length
    ? Math.min(...slots.map((s) => s.remaining))
    : 0;
  const limitingDates = slots
    .filter((s) => s.remaining === capacity)
    .map((s) => calendarDate(s.workDate));
  const shiftLabel = `${slot.name} (${shiftTime(slot.startMinute)}–${shiftTime(slot.endMinute)})`;
  const conflicts = candidates.data?.conflicts ?? [];
  const markers = calendar.data?.markers ?? [];
  const holidayDates = dates.filter((d) => markers.some((m) => m.date === d));
  const canSubmit =
    !pending &&
    !staleShift &&
    selectedFloors !== null &&
    selected.length > 0 &&
    dates.length > 0 &&
    !candidates.loading &&
    !candidates.error &&
    !!calendar.data &&
    !calendar.loading &&
    !calendar.error &&
    selected.length <= capacity &&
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
      <p className="muted">
        Ngày phân công là ngày bắt đầu ca, kể cả ca kết thúc vào ngày hôm sau.
      </p>
      <form
        className="workday-assignment"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!canSubmit) return;
          setPending(true);
          setError("");
          try {
            const result = await api(
              "workday/assignments/batch",
              action(slot.rowVersion, {
                operationKey,
                shiftId: slot.shiftId,
                userIds: selected,
                workDates: dates,
                floorAssignments: selectedFloors,
                holidaysAcknowledged: acknowledged,
                hoursAcknowledgements: hoursConfirmed
                  ? Object.fromEntries(
                      available
                        .filter(
                          (u) =>
                            selected.includes(u.userId) &&
                            u.hourWarnings?.length,
                        )
                        .map((u) => [u.userId, u.hoursToken]),
                    )
                  : {},
              }),
            );
            saved(result.count);
          } catch (err) {
            setHoursAcknowledged("");
            if (err instanceof ApiError && err.code === "STALE_ROW_VERSION") {
              setStaleShift(true);
            } else {
              const names = available
                .filter((user) => selected.includes(user.userId))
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
                Nhân viên đủ điều kiện trên tất cả {dates.length} ngày · Còn ít
                nhất {capacity} chỗ mỗi ngày.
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
                  <p>
                    Chọn ngày hoặc nhân viên khác, hoặc kiểm tra lại khung giờ
                    ca.
                  </p>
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
                      disabled={available.length > capacity}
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
                            selected.length >= capacity
                          }
                          onChange={() => toggleUser(u.userId)}
                        />
                        {u.fullName} · {u.employeeCode}
                      </label>
                    ))}
                  </div>
                </>
              ) : (
                <Empty>
                  Không có nhân viên đủ điều kiện cho {slot.name}
                  {slot.role && ` · ${slot.role}`}
                  {slot.department && ` · ${slot.department}`} trên tất cả ngày
                  đã chọn. Hãy đổi ca hoặc bỏ bớt ngày.
                </Empty>
              )}
              {available.length > capacity && (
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
                    {calendarDate(s.workDate)}: còn {s.remaining} chỗ
                  </p>
                ))}
              </details>
              {showPairs && floorPairs.length === 0 && (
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
                      Mỗi nhân viên phụ trách cùng một cặp tầng trong cả{" "}
                      {dates.length} ngày đã chọn.
                    </p>
                  )}
                  <div className="workday-floor-assignments">
                    {selected.map((userId) => {
                      const user = available.find((u) => u.userId === userId)!;
                      const chosen = floorSelections[userId];
                      const availablePairs = floorPairs.filter(
                        (pair) =>
                          pair.key === chosen || !chosenPairs.has(pair.key),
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
                            <option value="">Chọn cặp tầng</option>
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
                  {floorPairs.length > 0 &&
                    floorPairs.length < selected.length && (
                      <p role="alert">
                        Chỉ có {floorPairs.length} cặp tầng trống cho{" "}
                        {selected.length} nhân viên. Hãy bớt nhân viên hoặc đổi
                        ngày phân công.
                      </p>
                    )}
                  {floorPairs.length >= selected.length && !selectedFloors && (
                    <p role="status">
                      Chọn một cặp tầng khác nhau cho mỗi nhân viên để xác nhận
                      phân ca.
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
                onChange={(e) => setAcknowledged(e.target.checked)}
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
                  {requiresFloorPair
                    ? "Nhân viên buồng phòng chỉ cảnh báo vượt 40 giờ/tuần (thứ Hai–Chủ nhật), không cảnh báo 8 giờ/ngày."
                    : "Giới hạn thông thường: 8 giờ/ngày, 40 giờ/tuần (thứ Hai–Chủ nhật)."}{" "}
                  Tổng dưới đây gồm lịch đã có và lịch đang thêm.
                </p>
                <ul>
                  {warnings.map((w) => (
                    <li key={`${w.userId}-${w.period}-${w.from}`}>
                      <strong>{w.fullName}</strong> ·{" "}
                      {w.period === "DAY" ? "Ngày" : "Tuần"} {w.from}
                      {w.period === "WEEK" ? ` – ${w.to}` : ""}:{" "}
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
            Sẽ tạo {selected.length} người × {dates.length} ngày ={" "}
            {selected.length * dates.length} lượt phân công. Nếu có xung đột,
            toàn bộ lượt lưu sẽ bị từ chối.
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
