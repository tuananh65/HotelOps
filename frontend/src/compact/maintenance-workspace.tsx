import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { action, api, message, type Row } from "./api";
import { AlertPopup } from "./alert-popup";
import { Dialog, Empty, State, useQuery } from "./ui";
import PageTitle from "./page-title";
import IssueInbox, { issueQueues } from "./issue-inbox";
import RoomIssues, { stageName } from "./room-issues";
import Work, { maintenanceStatus } from "./work";
import "./housekeeping-workspace.css";

export default function MaintenanceWorkspace({ historyPage = false }: { historyPage?: boolean }) {
  const { branch, can } = useAuth();
  const route = historyPage ? "#history" : "#work";
  const [assigning, setAssigning] = useState<Row | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [activeQueue, setQueue] = useState(
    location.hash.startsWith("#in-progress") ? "doing" :
      new URLSearchParams(location.hash.split("?")[1]).get("queue") === "waiting" ? "waiting" : "all",
  );
  const queue = historyPage ? "done" : activeQueue;
  const [search, setSearch] = useState(""),
    [page, setPage] = useState(1),
    [revision, bump] = useState(0);
  const params = new URLSearchParams(location.hash.split("?")[1]);
  const [selected, setSelected] = useState<Row | null>(() =>
    Number(params.get("id"))
      ? {
          workId: Number(params.get("id")),
          kind: params.get("kind") || "INCIDENT",
        }
      : null,
  );
  const query = useQuery(
    `work/maintenance-inbox?branchId=${branch}&queue=${queue}&page=${page}&search=${encodeURIComponent(search)}`,
    revision,
  );
  const candidates = useQuery<Row[]>(
    assigning ? `work/candidates?branchId=${branch}&kind=MAINTENANCE` : null,
    revision,
  );
  useEffect(() => {
    setAssigning(null);
    setError("");
  }, [branch]);
  async function assign(userId: number) {
    if (!assigning || pending) return;
    setPending(true);
    try {
      await api(`work/${assigning.workId}/actions/assign`, action(assigning.rowVersion, { userId }));
    } catch (failure) {
      setError(message(failure));
    } finally {
      setPending(false);
      setAssigning(null);
      bump((n) => n + 1);
    }
  }
  useEffect(() => {
    setPage(1);
  }, [branch, search, queue]);
  function open(row: Row) {
    setSelected(row);
    history.replaceState(null, "", `${route}?kind=${row.kind}&id=${row.workId}`);
  }
  function close() {
    setSelected(null);
    bump((n) => n + 1);
    history.replaceState(null, "", route);
  }
  return (
    <>
      <PageTitle>
        <h1>{historyPage ? "Lịch sử sửa chữa" : "Công việc bảo trì"}</h1>
      </PageTitle>
      <IssueInbox
        label="Trạng thái bảo trì"
        query={query}
        refresh={() => bump((n) => n + 1)}
        queue={queue}
        onQueue={historyPage ? undefined : setQueue}
        search={search}
        onSearch={setSearch}
        page={page}
        onPage={setPage}
        empty="Không có công việc bảo trì phù hợp."
        notice={error && <AlertPopup tone="error">{error}</AlertPopup>}
        notes={(r) => <>
          {r.needsAssignment && <small>Chưa giao thợ</small>}
          {r.kind === "MAINTENANCE" && r.assigneeName && <small>Thợ phụ trách: {r.assigneeName}</small>}
        </>}
        status={(r) =>
          r.kind === "MAINTENANCE" ? maintenanceStatus(r, true) :
          ["ROOM_ISSUE_REPAIR_REVIEW", "ROOM_ISSUE_REPAIR_APPROVED"].includes(r.stage) ||
          (r.stage === "ROOM_ISSUE_REPAIR_CREATED" && r.queue === "doing")
            ? stageName(r.stage, r.replacementState)
            : r.queue === "inspection"
            ? "PENDING_INSPECTION"
            : issueQueues.find((t) => t[0] === r.queue)?.[1] || r.status}
        actions={(r) => <>
          {r.needsAssignment && can("MAINTENANCE_ASSIGN", false) && (
            <button
              className="primary"
              onClick={() => {
                setError("");
                setAssigning(r);
              }}
            >
              Giao thợ
            </button>
          )}
          <button onClick={() => open(r)}>
            {r.stage === "ROOM_ISSUE_REPAIR_REVIEW"
              ? "Xem kết quả sửa chữa"
              : r.kind === "INCIDENT" && r.queue === "waiting"
              ? "Tiếp nhận"
              : "Xem chi tiết"}
          </button>
        </>}
      />
      {assigning && (
        <Dialog title="Giao việc bảo trì" close={() => setAssigning(null)} closeDisabled={pending}>
          <p>{assigning.title}{assigning.room && ` · Phòng ${assigning.room}`}</p>
          <State {...candidates} retry={() => bump((n) => n + 1)}>
            {candidates.data?.length ? (
              <form onSubmit={(event) => {
                event.preventDefault();
                void assign(Number(new FormData(event.currentTarget).get("userId")));
              }}>
                <label>
                  Thợ đang trong ca
                  <select name="userId" required defaultValue="" disabled={pending}>
                    <option value="">Chọn thợ</option>
                    {candidates.data.map((person) => (
                      <option key={person.userId} value={person.userId}>
                        {person.fullName} · {person.employeeCode} · {person.busy ? "Bận" : "Rảnh"} · {person.open} việc mở
                      </option>
                    ))}
                  </select>
                </label>
                <button className="primary" disabled={pending}>Xác nhận</button>
              </form>
            ) : (
              <Empty>Chưa có thợ đủ điều kiện trong ca tại chi nhánh này.</Empty>
            )}
          </State>
        </Dialog>
      )}
      {selected &&
        (selected.kind === "INCIDENT" ? (
          <RoomIssues
            key={selected.workId}
            detailOnly
            selectedId={selected.workId}
            onClose={close}
            onChanged={() => bump((n) => n + 1)}
            onRepair={(workId) => open({ workId, kind: "MAINTENANCE" })}
          />
        ) : (
          <Work
            key={selected.workId}
            onlyKind="MAINTENANCE"
            technicalStaff
            detailOnly
            onCloseDetail={close}
            onRepairReported={(workId) => open({ workId, kind: "INCIDENT" })}
          />
        ))}
    </>
  );
}
