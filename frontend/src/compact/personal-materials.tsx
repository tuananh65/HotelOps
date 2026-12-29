import { MaterialHistoryEntry } from "./material-request-history";
import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { type Row } from "./api";
import { Empty, Pager, State, useQuery } from "./ui";
import ShiftSupplyBalances from "./shift-supply-balances";
import PersonalMaterialRequest from "./personal-material-request";
import { materialRequestCreateRoute, openMaterialRequestEvent } from "./shift-reminders";
import "./requests.css";

export default function PersonalMaterials() {
  const { branch, profile, can } = useAuth();
  const hk = profile.roles.some(r => r.code === "HK_STAFF" && r.branchId === branch) &&
    !profile.roles.some(r => r.code === "OPERATION_MANAGER" && r.branchId === branch);
  const maintenance = profile.roles.some(r => r.code === "MAINTENANCE_STAFF" && r.branchId === branch);
  const canRequest = hk && can("IR_CREATE", true) && can("MR_CREATE", true);
  const [form, setForm] = useState<"initial" | "additional" | null>(() =>
    canRequest && location.hash === materialRequestCreateRoute ? "initial" : null);
  useEffect(() => {
    const open = () => {
      if (canRequest && location.hash === materialRequestCreateRoute) setForm("initial");
    };
    window.addEventListener(openMaterialRequestEvent, open);
    window.addEventListener("hashchange", open);
    return () => {
      window.removeEventListener(openMaterialRequestEvent, open);
      window.removeEventListener("hashchange", open);
    };
  }, [canRequest]);
  const [revision, refresh] = useState(0), [page, setPage] = useState(1);
  useEffect(() => {
    const reload = () => refresh(value => value + 1);
    window.addEventListener("compact:materials-changed", reload);
    window.addEventListener("compact:notification-change", reload);
    return () => {
      window.removeEventListener("compact:materials-changed", reload);
      window.removeEventListener("compact:notification-change", reload);
    };
  }, []);
  const history = useQuery((hk || maintenance) && can("MR_VIEW", true)
    ? `requests/materials?branchId=${branch}&page=${page}` : null, revision);
  if (!hk && !maintenance) return null;
  const approved = (history.data?.items || []).flatMap((request: Row) =>
    ["APPROVED", "PARTIALLY_ISSUED"].includes(request.status)
      ? (request.lines || [])
          .filter((line: Row) => Number(line.outstanding || 0) > 0)
          .map((line: Row) => ({
            key: `${request.documentId}-${line.lineId || line.itemId}`,
            name: line.name,
            unit: line.unit,
            quantity: line.outstanding,
            request: request.documentNo,
          }))
      : [],
  );
  return <section className={hk ? "panel personal-materials housekeeping-requests" : "panel personal-materials"} aria-label="Vật tư cá nhân">
    <h2>Vật tư của tôi</h2>
    {hk && (canRequest || can("MR_VIEW")) && <div className="toolbar">
      {canRequest && <>
        <button onClick={() => setForm("initial")}>Yêu cầu vật tư đầu ca</button>
        <button onClick={() => setForm("additional")}>Bổ sung vật tư giữa ca</button>
      </>}
      {can("MR_VIEW") && <a className="button-link" href="#documents?kind=MATERIAL_REQUEST">Xem phiếu vật tư</a>}
    </div>}
    {form && canRequest && <PersonalMaterialRequest key={`${branch}:${form}`} initial={form === "initial"} close={() => setForm(null)} saved={() => { setForm(null); setPage(1); refresh(n => n + 1); }}/>}
    <ShiftSupplyBalances key={`${branch}:${profile.user.fields.userId}`} branch={branch} userId={profile.user.fields.userId} assignmentIds={[]} revision={revision} currentShift={hk}/>
    {(hk || maintenance) && approved.length > 0 && <section className="approved-materials" aria-label="Vật tư đã được duyệt">
      <h3>Vật tư đã được duyệt</h3>
      <p>Vật tư sẽ hiện trong danh sách này ngay sau khi thủ kho duyệt yêu cầu.</p>
      <div className="table-scroll"><table className="request-stock">
        <thead><tr><th>Vật tư</th><th>Số lượng được duyệt</th><th>Phiếu</th></tr></thead>
        <tbody>{approved.map((line: Row) => <tr key={line.key}>
          <td>{line.name}{line.unit && ` (${line.unit})`}</td>
          <td data-label="Số lượng được duyệt">{line.quantity}</td>
          <td data-label="Phiếu">{line.request}</td>
        </tr>)}</tbody>
      </table></div>
    </section>}
    {hk && <details><summary>Lịch sử yêu cầu vật tư và đồ dùng phòng</summary>
      <State {...history} retry={() => refresh(n => n + 1)}>
        {(history.data?.items || []).map((d: Row) => <MaterialHistoryEntry key={d.documentId} request={d}/>)}
        {!history.data?.items?.length && <Empty>Chưa có yêu cầu vật tư cá nhân.</Empty>}
        <Pager page={page} total={history.data?.total || 0} pageSize={20} onPage={setPage}/>
      </State>
    </details>}
  </section>;
}
