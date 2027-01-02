import { useState } from "react";
import { useAuth } from "./auth";
import { timestamp, type Row } from "./api";
import { Badge, useQuery } from "./ui";
import { reportTitle } from "./incident-fields";
import RoomIssues from "./room-issues";

/** Room issues a supervisor assigned to this housekeeper. Hidden while there are none. */
export default function AssignedIssues() {
  const { branch, can } = useAuth();
  const [revision, bump] = useState(0);
  const [selected, setSelected] = useState(0);
  const query = useQuery(can("IR_VIEW") ? `work/room-issues?branchId=${branch}&assigned=true` : null, revision);
  const issues = (Array.isArray(query.data) ? query.data as Row[] : []).filter((issue) =>
    ["ROOM_ISSUE_HOUSEKEEPING_ASSIGNED", "ROOM_ISSUE_HOUSEKEEPING_REWORK"].includes(issue.stage));
  return (
    <>
      {!!issues.length && (
        <section className="panel assigned-issues" aria-labelledby="assigned-issues-title">
          <h2 id="assigned-issues-title">Sự cố được giao</h2>
          {issues.map((issue) => (
            <button type="button" key={issue.workId} onClick={() => setSelected(issue.workId)}>
              <span>
                <strong>{reportTitle(issue.title)}</strong>
                {issue.dueAt && <small>Hạn xử lý: {timestamp(issue.dueAt)}</small>}
              </span>
              <Badge value={issue.stage} />
            </button>
          ))}
        </section>
      )}
      {!!selected && (
        <RoomIssues
          key={selected}
          detailOnly
          selectedId={selected}
          onClose={() => { setSelected(0); bump((n) => n + 1); }}
          onChanged={() => bump((n) => n + 1)}
        />
      )}
    </>
  );
}
