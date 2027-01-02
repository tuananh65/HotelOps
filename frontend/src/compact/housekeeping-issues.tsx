import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import type { Row } from "./api";
import IssueInbox from "./issue-inbox";
import PageTitle from "./page-title";
import RoomIssues, { stageName } from "./room-issues";
import { label, useQuery } from "./ui";

function status(row: Row) {
  if (row.queue === "waiting") return "Chờ tiếp nhận";
  if (row.queue === "inspection") return "PENDING_INSPECTION";
  if (row.stage === "ROOM_ISSUE_HOUSEKEEPING_ASSIGNED") return stageName("ROOM_ISSUE_REPAIR_CREATED");
  return row.stage ? stageName(row.stage, row.replacementState) : label(row.status);
}

export default function HousekeepingIssues() {
  const { branch } = useAuth();
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const [selected, setSelected] = useState(Number(params.get("id")) || 0);
  const [reporting, setReporting] = useState(params.get("create") === "1" ? Number(params.get("room")) || 0 : 0);
  const [queue, setQueue] = useState("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [revision, bump] = useState(0);
  const query = useQuery(
    `work/housekeeping-inbox?branchId=${branch}&queue=${queue}&page=${page}&search=${encodeURIComponent(search)}`,
    revision,
  );
  useEffect(() => {
    setPage(1);
  }, [branch, search, queue]);
  function show(id: number) {
    setSelected(id);
    history.replaceState(null, "", id ? `#room-issues?id=${id}` : "#room-issues");
    if (!id) bump((n) => n + 1);
  }
  return (
    <>
      <PageTitle>
        <h1>Sự cố phòng</h1>
      </PageTitle>
      <IssueInbox
        label="Trạng thái sự cố"
        query={query}
        refresh={() => bump((n) => n + 1)}
        queue={queue}
        onQueue={setQueue}
        search={search}
        onSearch={setSearch}
        page={page}
        onPage={setPage}
        empty="Không có sự cố phòng phù hợp."
        status={status}
        actions={(row) => (
          <button onClick={() => show(row.workId)}>
            {row.queue === "waiting" ? "Tiếp nhận" : "Xem chi tiết"}
          </button>
        )}
      />
      {!!selected && (
        <RoomIssues
          key={selected}
          detailOnly
          selectedId={selected}
          onClose={() => show(0)}
          onChanged={() => bump((n) => n + 1)}
        />
      )}
      {!!reporting && (
        <RoomIssues
          key={`report:${reporting}`}
          detailOnly
          reportRoomId={reporting}
          onClose={() => { setReporting(0); show(0); }}
          onChanged={() => bump((n) => n + 1)}
        />
      )}
    </>
  );
}
