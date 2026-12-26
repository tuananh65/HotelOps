import { AlertPopup } from "./alert-popup";
import { calendarDate, weekdayDate } from "./date-display";
import PageTitle from "./page-title";
import { useEffect, useState } from "react";
import ShiftSupplyBalances from "./shift-supply-balances";
import WorkdayAssignment from "./workday-assignment";
import WorkdayCancellation from "./workday-cancellation";
import WorkdaySettings from "./workday-settings";
import type { WorkdayCalendar } from "./workday-scheduling";
import {
  assignmentTouchesDate,
  audienceKey,
  hoursText,
  housekeepingCycleRequired,
  scheduleLabels,
  shiftConfigurationConflicts,
  protectedCycles,
  shiftAudiences,
  shiftTime as time,
  workdayContext,
  workdayParams,
} from "./workday-scheduling";
import { api, action, dateKey, message, timestamp, type Row } from "./api";
import { useAuth } from "./auth";
import { canViewDetailHistory } from "./detail-history";
import { Badge, Dialog, Empty, History, State, useQuery } from "./ui";
import { ShiftBlockers, ShiftEndConfirmation } from "./shift-end-confirmation";
const visibleAssignment = (assignment: Row) =>
  assignment.status !== "CANCELLED" || assignment.expiredWithoutStart === true;

const startBlockMessages = {
  WORK_AND_SUPPLIES: {
    reason: "còn việc và vật tư",
    guidance: "Hoàn thành hoặc bàn giao công việc, sau đó kết thúc ca cũ và đối soát vật tư với thủ kho.",
  },
  WORK_OPEN: {
    reason: "còn việc dở dang",
    guidance: "Hoàn thành hoặc bàn giao công việc còn lại của ca cũ.",
  },
  SUPPLIES_OPEN: {
    reason: "còn vật tư",
    guidance: "Kết thúc ca cũ và đối soát vật tư với thủ kho.",
  },
  SUPPLY_VERIFICATION_PENDING: {
    reason: "còn vật tư chờ xác minh",
    guidance: "Liên hệ thủ kho để xác minh vật tư của ca cũ.",
  },
  OTHER_BRANCH_SHIFT: {
    reason: "đang mở ở chi nhánh khác",
    guidance: "Kiểm tra lịch và kết thúc ca ở chi nhánh đó.",
  },
  PREVIOUS_SHIFT_OPEN: {
    reason: "chưa kết thúc",
    guidance: "Kiểm tra và kết thúc ca cũ.",
  },
};
type StartBlock = { code: keyof typeof startBlockMessages; workDate: string | null };

function AssignmentStatus({
  assignment,
  blocks,
  showGuidance = false,
}: {
  assignment: Row;
  blocks?: Record<string, StartBlock>;
  showGuidance?: boolean;
}) {
  if (assignment.expiredWithoutStart === true)
    return <Badge value="Đã kết thúc · chưa vào ca" />;
  const block = assignment.status === "PLANNED" ? blocks?.[assignment.assignmentId] : undefined;
  const message = block && startBlockMessages[block.code];
  if (!message) return <Badge value={assignment.status} />;
  const reason = `Ca ${calendarDate(block.workDate) || "trước"} ${message.reason}`;
  return (
    <span>
      <Badge value="Chưa vào ca" />
      <br />
      {showGuidance ? `${reason}. ${message.guidance}` : <small>{reason}</small>}
    </span>
  );
}

function days(start: string) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(`${start}T12:00:00`);
    d.setDate(d.getDate() + i);
    return dateKey(d);
  });
}
export default function Workday() {
  const { branch, profile, can } = useAuth();
  const branchRoles = profile.roles.filter(
    (r) => r.branchId == null || r.branchId === branch,
  );
  const operationsManager =
    branchRoles.length > 0 &&
    branchRoles.every((r) => r.code === "OPERATION_MANAGER");
  const [initial] = useState(() => workdayContext(branch));
  const [date, setDate] = useState(initial.date ?? dateKey()),
    [audience, setAudience] = useState(initial.audience ?? ""),
    [revision, bump] = useState(0),
    [slot, setSlot] = useState<Row | null>(null),
    [detail, setDetail] = useState<Row | null>(null),
    [pending, setPending] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [settings, setSettings] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [showHistorical, setShowHistorical] = useState(
    initial.history ?? false,
  );
  const [ending, setEnding] = useState<Row | null>(null);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (
        !settings &&
        !cancelling &&
        !pending &&
        !slot &&
        !detail &&
        document.visibilityState === "visible"
      )
        bump((n) => n + 1);
    }, 30000);
    return () => window.clearInterval(timer);
  }, [settings, cancelling, pending, slot, detail]);
  useEffect(() => {
    setSlot(null);
    setDetail(null);
    setSettings(false);
    setCancelling(false);
    setEnding(null);
    setError("");
    setNotice("");
  }, [branch]);
  const query = useQuery(`workday?branchId=${branch}&date=${date}`, revision),
    data = query.data;
  const calendar = useQuery<WorkdayCalendar>(
    `workday/calendar?branchId=${branch}&year=${date.slice(0, 4)}`,
  );
  const shifts = (data?.shifts ?? []).filter(
    (s: Row) => !data?.canManage || s.isActive || showHistorical,
  );
  const audiences = shiftAudiences(shifts);
  const selectedAudience = audiences.some(([key]) => key === audience)
    ? audience
    : audiences[0]?.[0] || "";
  const visibleShifts = shifts.filter(
    (s: Row) => audienceKey(s) === selectedAudience,
  );
  const labels = scheduleLabels(visibleShifts);
  const shiftConflicts = data?.canManage
    ? shiftConfigurationConflicts(visibleShifts, labels)
    : [];
  const incompleteHousekeepingCycle =
    data?.canManage &&
    visibleShifts[0]?.roleCode === "HK_STAFF" &&
    !protectedCycles(visibleShifts).has(selectedAudience);
  const showHistory = canViewDetailHistory(profile.roles, branch);
  const history = useQuery<Row[]>(
    detail && showHistory ? `workday/assignments/${detail.assignmentId}/history` : null,
    revision,
  );
  async function mutate(path: string, body: Row) {
    if (pending) return;
    setPending(true);
    setError("");
    setNotice("");
    try {
      await api(path, body);
      setSlot(null);
      setDetail(null);
      setEnding(null);
      setNotice("Đã cập nhật lịch làm việc.");
      window.dispatchEvent(new Event("compact:shift-required"));
      bump((x) => x + 1);
    } catch (e) {
      setError(message(e));
      bump((x) => x + 1);
    } finally {
      setPending(false);
    }
  }
  const jump = (n: number) => {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() + n);
    setDate(dateKey(d));
  };
  const dailyAssignments = (data?.assignments ?? []).filter(
    (a: Row) =>
      visibleAssignment(a) &&
      assignmentTouchesDate(
        a.workDate,
        data?.shifts.find((s: Row) => s.shiftId === a.shiftId)?.endMinute ?? 0,
        date,
      ),
  );
  function openSettings() {
    if (!operationsManager) {
      setSettings(true);
      return;
    }
    const params = workdayParams(
      branch,
      date,
      selectedAudience,
      showHistorical,
    );
    location.hash = `configuration?tab=shifts&${params}`;
  }
  if (settings && data?.canManage)
    return (
      <WorkdaySettings
        initialAudience={selectedAudience}
        initialHistory={showHistorical}
        close={(target, history) => {
          setAudience(target || selectedAudience);
          setShowHistorical(history);
          setSettings(false);
          bump((x) => x + 1);
        }}
      />
    );
  return (
    <>
      <div className="page-heading workday-controls">
        <PageTitle>
          <h1>Lịch làm việc</h1>
        </PageTitle>
        {data?.canManage && (
          <label className="workday-audience">
            Đối tượng
            <select
              value={selectedAudience}
              disabled={!audiences.length}
              onChange={(e) => {
                setAudience(e.target.value);
                setSlot(null);
                setDetail(null);
              }}
            >
              {!audiences.length && <option value="">Chưa có đối tượng</option>}
              {audiences.map(([key, name]) => (
                <option key={key} value={key}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="toolbar">
          {data?.canManage && visibleShifts.length > 0 && (
            <button
              className="shift-delete"
              disabled={query.loading}
              onClick={() => {
                setError("");
                setNotice("");
                setCancelling(true);
              }}
            >
              Hủy phân ca hàng loạt
            </button>
          )}
          {data?.canManage && (
            <button
              onClick={() => {
                openSettings();
              }}
            >
              Cấu hình ca
            </button>
          )}
          <button
            className={data?.canManage ? "workday-nav" : undefined}
            disabled={query.loading}
            onClick={() => jump(data?.canManage ? -7 : -1)}
            aria-label={data?.canManage ? "Tuần trước" : "Ngày trước"}
          >
            ← {data?.canManage ? "Tuần trước" : "Ngày trước"}
          </button>
          <input
            id="week-date"
            aria-label={data?.canManage ? "Ngày trong tuần" : "Ngày làm việc"}
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value || dateKey())}
          />
          <button
            className={data?.canManage ? "workday-nav" : undefined}
            disabled={query.loading}
            onClick={() => jump(data?.canManage ? 7 : 1)}
            aria-label={data?.canManage ? "Tuần sau" : "Ngày sau"}
          >
            {data?.canManage ? "Tuần sau" : "Ngày sau"} →
          </button>
          <button className={data?.canManage ? "workday-nav" : undefined} onClick={() => setDate(data?.today || dateKey())}>
            Hôm nay
          </button>
        </div>
      </div>
      {error && <AlertPopup>{error}</AlertPopup>}
      {notice && <AlertPopup tone="success">{notice}</AlertPopup>}
      {calendar.error && (
        <AlertPopup>Chưa tải được mốc lễ. {message(calendar.error)}</AlertPopup>
      )}
      {data?.canManage && calendar.data?.notice && (
        <p className="muted">{calendar.data.notice}</p>
      )}
      {data?.canManage && (
        <label className="checkbox-label">
          <input
            type="checkbox"
            checked={showHistorical}
            onChange={(e) => setShowHistorical(e.target.checked)}
          />
          Hiện lịch sử ca đã ngừng sử dụng
        </label>
      )}
      <State {...query} retry={() => bump((x) => x + 1)}>
        {data && (
          <>
            {(data.active ? [data.active] : []).map((shift) => (
              <section
                key={shift.assignmentId}
                className="active-shift shift-working"
              >
                <div>
                  <strong>Ca đang hoạt động: {shift.name}</strong>
                  <p>
                    Từ {timestamp(shift.startedAt)} · Thời gian công việc được
                    quản lý riêng.
                  </p>
                </div>
                {shift.canEnd && (
                  <button
                    className="end-shift-button"
                    disabled={pending}
                    onClick={() => setEnding(shift)}
                  >
                    Kết thúc ca
                  </button>
                )}
                {!shift.canEnd && <ShiftBlockers shift={shift} />}
              </section>
            ))}
            {ending && data.active?.assignmentId === ending.assignmentId && (
              <ShiftEndConfirmation
                shift={data.active}
                error={error}
                pending={pending}
                cancel={() => setEnding(null)}
                confirm={() => {
                  if (data.active.canEnd)
                    mutate(
                      `workday/assignments/${ending.assignmentId}/end`,
                      action(data.active.rowVersion),
                    );
                }}
              />
            )}
            {(data.pendingReconciliations ?? []).map((shift: Row) => (
              <section key={shift.assignmentId} className="panel" role="status">
                <h3>{shift.name} · Còn vật tư cần đối soát</h3>
                <p>
                  {timestamp(shift.endedAt) && `Đã kết thúc: ${timestamp(shift.endedAt)}. `}
                  Liên hệ thủ kho để
                  đối soát và xác nhận vật tư thực trả.
                </p>
              </section>
            ))}
            {profile.roles.some(
              (r) =>
                r.branchId === branch &&
                ["HK_STAFF", "MAINTENANCE_STAFF"].includes(r.code),
            ) &&
              (can("STAFF_SUPPLY_VIEW", true) ||
                can("MAINTENANCE_EXECUTE", true)) && (
                <ShiftSupplyBalances
                  branch={branch}
                  userId={profile.user.fields.userId}
                  assignmentIds={dailyAssignments
                    .filter(
                      (item: Row) => item.userId === profile.user.fields.userId,
                    )
                    .map((item: Row) => item.assignmentId)}
                  activeId={data.active?.assignmentId}
                  pendingReturnIds={(data.pendingReconciliations ?? []).map(
                    (item: Row) => item.assignmentId,
                  )}
                  revision={revision}
                />
              )}
            <div className="section-title">
              <h2>{data.canManage ? "Lịch theo đối tượng" : "Công việc"}</h2>
              <span>
                {data.canManage ? "Tuần bắt đầu " : "Ngày "}
                {calendarDate(data.canManage ? data.weekStart : date)}
              </span>
            </div>
            <p className="muted">
              Ngày lịch là ngày bắt đầu ca. Ca qua đêm tiếp tục sang ngày hôm
              sau.
            </p>
            {(incompleteHousekeepingCycle || shiftConflicts.length > 0) && (
              <div role="alert">
                {incompleteHousekeepingCycle && <p>{housekeepingCycleRequired}</p>}
                {shiftConflicts.map((text, index) => <p key={index}>{text}</p>)}
                <button onClick={openSettings}>Kiểm tra cấu hình ca</button>
              </div>
            )}
            {data.canManage && !visibleShifts.length ? (
              <Empty>Chưa có ca làm việc cho đối tượng đã chọn.</Empty>
            ) : data.canManage ? (
              <div className="calendar-scroll">
                <table className="calendar">
                  <thead>
                    <tr>
                      <th>Nhóm / ca</th>
                      {days(data.weekStart).map((d) => (
                        <th key={d} className={d === data.today ? "today" : ""}>
                          {weekdayDate(d)}
                          {calendar.data?.markers
                            .filter((m) => m.date === d)
                            .map((m) => (
                              <small
                                key={m.name}
                                className="workday-calendar-marker"
                              >
                                {m.name}
                              </small>
                            ))}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visibleShifts.map((s: Row) => (
                      <tr key={s.shiftId}>
                        <th>
                          <strong>{labels.get(s.shiftId)}</strong>
                          {!s.isActive && (
                            <small>Đã ngừng sử dụng · chỉ xem lịch sử</small>
                          )}
                          {s.isActive && s.roleCode === "OPERATION_MANAGER" && (
                            <small>Chỉ xem lịch sử · không phân công mới</small>
                          )}
                          <small>
                            {labels.get(s.shiftId) === s.name &&
                              `${time(s.startMinute)}–${time(s.endMinute)} · `}
                            {hoursText(s.endMinute - s.startMinute)} ·{" "}
                            {s.capacity} người
                          </small>
                        </th>
                        {days(data.weekStart).map((d) => {
                          const rows = data.assignments.filter(
                            (a: Row) =>
                              a.shiftId === s.shiftId &&
                              a.workDate === d &&
                              visibleAssignment(a),
                          );
                          const occupied = rows.filter(
                            (a: Row) => a.status !== "CANCELLED",
                          ).length;
                          return (
                            <td
                              key={d}
                              data-label={weekdayDate(d, "long")}
                              className={d === data.today ? "today" : ""}
                            >
                              <span className="capacity">
                                {occupied}/{s.capacity}
                              </span>
                              {rows.map((a: Row) => (
                                <button
                                  className="shift-person"
                                  key={a.assignmentId}
                                  onClick={() => {
                                    setError("");
                                    setDetail(a);
                                  }}
                                >
                                  <strong>{a.fullName}</strong>
                                  {(s.requiresFloorPair ||
                                    s.roleCode === "HK_STAFF") && (
                                    <small>
                                      {a.floorPairLabel ||
                                        "Chưa ghi nhận tầng (lịch cũ)"}
                                    </small>
                                  )}
                                  <AssignmentStatus assignment={a} blocks={data.startBlocks} />
                                </button>
                              ))}
                              {s.isActive &&
                                d === data.today &&
                                s.endMinute <= data.currentMinute && (
                                  <small>Ca đã hết giờ</small>
                                )}
                              {(d > data.today ||
                                (d === data.today &&
                                  s.endMinute > data.currentMinute)) &&
                                s.isActive &&
                                s.roleCode !== "OPERATION_MANAGER" &&
                                !incompleteHousekeepingCycle &&
                                occupied < s.capacity && (
                                  <button
                                    className="add-shift"
                                    aria-label={`Phân ${labels.get(s.shiftId)} ngày ${d}`}
                                    onClick={() => {
                                      setError("");
                                      setSlot({
                                        ...s,
                                        date: d,
                                        today: data.today,
                                        currentMinute: data.currentMinute,
                                      });
                                    }}
                                  >
                                    + Phân ca
                                  </button>
                                )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="shift-list">
                {dailyAssignments.map((a: Row) => {
                  const s = data.shifts.find(
                    (s: Row) => s.shiftId === a.shiftId,
                  );
                  return (
                    <article className="panel" key={a.assignmentId}>
                      <div>
                        <span className="eyebrow">
                          {weekdayDate(a.workDate, "long")}
                        </span>
                        <h3>{s?.name}</h3>
                        {a.workDate !== date && <p>Ca bắt đầu từ ngày trước</p>}
                        {(s?.requiresFloorPair ||
                          s?.roleCode === "HK_STAFF") && (
                          <p>
                            {a.floorPairLabel || "Chưa ghi nhận tầng (lịch cũ)"}
                          </p>
                        )}
                        <p>
                          {time(s.startMinute)}–{time(s.endMinute)}
                        </p>
                        {calendar.data?.markers
                          .filter((m) => m.date === a.workDate)
                          .map((m) => (
                            <small
                              key={m.name}
                              className="workday-calendar-marker"
                            >
                              {m.name}
                            </small>
                          ))}
                      </div>
                      <div className="status-actions">
                        <AssignmentStatus assignment={a} blocks={data.startBlocks} />
                        <button onClick={() => setDetail(a)}>Chi tiết</button>
                      </div>
                    </article>
                  );
                })}
                {!dailyAssignments.length && (
                  <Empty>Bạn chưa được phân ca trong ngày này.</Empty>
                )}
              </div>
            )}
          </>
        )}
      </State>
      {cancelling && data?.canManage && visibleShifts.length > 0 && (
        <WorkdayCancellation
          branch={branch}
          date={date}
          shifts={visibleShifts}
          close={() => {
            setCancelling(false);
            bump((x) => x + 1);
          }}
          saved={(count) => {
            setCancelling(false);
            setNotice(`Đã hủy ${count} lượt phân công.`);
            window.dispatchEvent(new Event("compact:shift-required"));
            bump((x) => x + 1);
          }}
        />
      )}
      {slot && slot.roleCode !== "OPERATION_MANAGER" && (
        <WorkdayAssignment
          key={`${branch}:${slot.shiftId}:${slot.date}`}
          slot={slot}
          today={slot.today}
          branch={branch}
          close={() => setSlot(null)}
          openSettings={() => {
            setSlot(null);
            openSettings();
          }}
          invalidate={() => bump((x) => x + 1)}
          saved={(count, skipped) => {
            setSlot(null);
            setNotice(`Đã tạo ${count} lượt phân công. ${skipped}`.trim());
            bump((x) => x + 1);
          }}
        />
      )}
      {detail && (
        <Dialog
          title="Chi tiết ca làm việc"
          close={() => {
            if (!pending) setDetail(null);
          }}
        >
          <h3>{detail.fullName}</h3>
          {data?.shifts?.some(
            (s: Row) => s.shiftId === detail.shiftId && s.roleCode === "HK_STAFF",
          ) && (
            <p>
              Cặp tầng phụ trách:{" "}
              {detail.floorPairLabel || "Chưa ghi nhận tầng (lịch cũ)"}. Phạm vi
              được giữ nguyên trong lịch sử.
            </p>
          )}
          <p>
            {calendarDate(detail.workDate)} ·{" "}
            <AssignmentStatus assignment={detail} blocks={data?.startBlocks} showGuidance />
          </p>
          {detail.expiredWithoutStart === true && (
            <p>
              Ca đã quá giờ kết thúc 1 giờ và được hệ thống đóng tự động. Nhân
              viên chưa vào ca; không ghi nhận thời gian làm việc.
            </p>
          )}
          {timestamp(detail.startedAt) && <p>Bắt đầu: {timestamp(detail.startedAt)}</p>}
          {timestamp(detail.endedAt) && <p>Kết thúc: {timestamp(detail.endedAt)}</p>}
          {data?.canManage && detail.status === "PLANNED" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                mutate(
                  `workday/assignments/${detail.assignmentId}/cancel`,
                  action(detail.rowVersion, { reason: f.get("reason") }),
                );
              }}
            >
              <label>
                Lý do hủy ca
                <textarea name="reason" required maxLength={2000} />
              </label>
              <button className="shift-delete" disabled={pending}>Hủy phân công</button>
            </form>
          )}
          {showHistory && (
            <>
              <h3>Lịch sử</h3>
              <State {...history}>
                <History
                  rows={(history.data || []).map((row: Row) =>
                    row.action === "AUTO_CANCEL_EXPIRED"
                      ? { ...row, action: "Tự động kết thúc ca chưa bắt đầu" }
                      : row,
                  )}
                />
              </State>
            </>
          )}
          {error && <AlertPopup>{error}</AlertPopup>}
        </Dialog>
      )}
    </>
  );
}
