import { useState } from "react";
import { calendarDate } from "./date-display";
import { shiftTime as time } from "./workday-scheduling";
import AttendanceSummary from "./attendance-summary";
import { metricClass } from "./metric-tone";
import {
  Bell,
  CalendarDays,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Play,
  RotateCcw,
  UserCheck,
} from "lucide-react";
import PageTitle from "./page-title";
import MetricHeading from "./metric-heading";
import { useAuth } from "./auth";
import { timestamp, type Row } from "./api";
import { Badge, Empty, State, useQuery } from "./ui";

export default function HousekeepingPersonal() {
  const { branch, can } = useAuth();
  const [revision, bump] = useState(0);
  const query = useQuery(`insights/personal?branchId=${branch}`, revision);
  const data = query.data;
  const metrics = [
    ["assignedToday", "Được giao hôm nay", UserCheck, ""],
    ["awaitingAcceptance", "Chưa nhận", ClipboardList, ""],
    ["inProgress", "Đang thực hiện", Play, ""],
    [
      "completedToday",
      "Đã gửi hoàn thành hôm nay",
      ClipboardCheck,
      "",
    ],
    ["pendingInspection", "Chờ kiểm tra", ClipboardCheck, ""],
    ["rework", "Làm lại đang mở", RotateCcw, can("CLEANING_VIEW") && "#work?kind=REWORK"],
    ["overdue", "Quá hạn cần xử lý", Clock, ""],
    ["unreadNotifications", "Thông báo chưa đọc", Bell, "#notifications"],
  ] as const;
  return (
    <>
      <PageTitle>
        <h1>Tổng quan cá nhân</h1>
      </PageTitle>
      <State {...query} retry={() => bump((n) => n + 1)}>
        {data && (
          <>
            <div className="branch-metrics personal-hk-metrics">
              {metrics.map(([key, name, icon, href]) => {
                const content = <>
                  <MetricHeading icon={icon}>{name}</MetricHeading>
                  <strong className="branch-metric-value">
                    {data.metrics[key]}
                  </strong>
                </>;
                return href
                  ? <a className={metricClass(key)} key={key} href={href}>{content}</a>
                  : <article className={metricClass(key)} key={key}>{content}</article>;
              })}
            </div>
          </>
        )}
      </State>
      <AttendanceSummary />
      {data && !query.error && (
        <State {...query}>
          <>
            <div className="chart-grid personal-hk-details">
              <section className="panel">
                <MetricHeading icon={ClipboardList}>
                  Việc ưu tiên của tôi
                </MetricHeading>
                {data.priority.map((work: Row) => (
                  <a
                    className="overview-task"
                    key={work.workId}
                    href={`#work?kind=${work.kind}&id=${work.workId}`}
                  >
                    <span>
                      {work.title}
                      {(work.room || work.dueAt) && (
                        <small>{[work.room && `Phòng ${work.room}`, timestamp(work.dueAt)].filter(Boolean).join(" · ")}</small>
                      )}
                    </span>
                    <Badge value={work.status} />
                  </a>
                ))}
                {!data.priority.length && (
                  <Empty>Chưa có công việc đang mở được giao cho bạn.</Empty>
                )}
              </section>
              {can("SHIFT_MANAGE", false) && (
                <section className="panel">
                  <MetricHeading icon={CalendarDays}>
                    Ca làm việc của tôi
                  </MetricHeading>
                  <p>
                    Hôm nay: {data.today} · {data.timezone}
                  </p>
                  {(data.shifts || []).map((shift: Row) => (
                    <article
                      className="personal-shift"
                      key={shift.assignmentId}
                    >
                      <strong>{shift.name}</strong>
                      <small>
                        {calendarDate(shift.workDate)} · {time(shift.startMinute)}–
                        {time(shift.endMinute)}
                      </small>
                      <Badge value={shift.status} />
                      {(shift.startedAt || shift.endedAt) && (
                        <small>
                          {[
                            shift.startedAt && `Vào: ${timestamp(shift.startedAt)}`,
                            shift.endedAt && `Ra: ${timestamp(shift.endedAt)}`,
                          ].filter(Boolean).join(" · ")}
                        </small>
                      )}
                    </article>
                  ))}
                  {!data.shifts?.length && (
                    <Empty>
                      Bạn chưa có ca được phân công hôm nay hoặc trong 7 ngày
                      tới.
                    </Empty>
                  )}
                </section>
              )}
            </div>
          </>
        </State>
      )}
    </>
  );
}
