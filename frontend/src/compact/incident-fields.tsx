import { timestamp, type Row } from "./api";
import "./severity-badge.css";

/** Older spare reports kept the count in the title; the report body still shows it. */
export function reportTitle(title?: string) {
  return title?.replace(/^([^·×]+ · [^·×]+) × \d+(?=\s|$)/, "$1");
}
/** The room has its own column, so drop the suffix added when the report was created. */
export function issueTitle(row: Row) {
  const suffix = ` · Phòng ${row.room}`;
  const title = reportTitle(row.title);
  return row.room && title?.endsWith(suffix) ? title.slice(0, -suffix.length) : title;
}
/** Actual completion, or the deadline set when the work was assigned. */
export function completion(row: Row) {
  if (row.completedAt) return timestamp(row.completedAt);
  if (!row.dueAt || ["CANCELLED", "REJECTED"].includes(row.status)) return "—";
  return <>{timestamp(row.dueAt)}<small>Dự kiến</small></>;
}
export function Severity({ row }: { row: Row }) {
  return row.severity
    ? <span className="badge severity-badge" data-severity={row.severityCode}>{row.severity}</span>
    : <>—</>;
}
