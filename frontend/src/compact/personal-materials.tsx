import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { dateKey, type Row } from "./api";
import { instant } from "./date-display";
import { useQuery } from "./ui";
import ShiftSupplyBalances from "./shift-supply-balances";
import PersonalMaterialRequest from "./personal-material-request";
import { activeHousekeepingShift, materialRequestCreateRoute, openMaterialRequestEvent, type WorkdaySnapshot } from "./shift-reminders";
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
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const reload = () => refresh(value => value + 1);
    window.addEventListener("compact:materials-changed", reload);
    window.addEventListener("compact:notification-change", reload);
    return () => {
      window.removeEventListener("compact:materials-changed", reload);
      window.removeEventListener("compact:notification-change", reload);
    };
  }, []);
  const requests = useQuery((hk || maintenance) && can("MR_VIEW", true)
    ? `requests/materials?branchId=${branch}&page=1` : null, revision);
  const [today] = useState(dateKey);
  const workday = useQuery<WorkdaySnapshot>(canRequest ? `workday?branchId=${branch}&date=${today}` : null, revision);
  if (!hk && !maintenance) return null;
  // One start-of-shift request per shift; a refused or withdrawn one can be sent again.
  const shiftStart = activeHousekeepingShift(workday.data)?.startedAt;
  const kits = (requests.data?.items || []).filter((request: Row) =>
    request.initial && !["REJECTED", "CANCELLED"].includes(request.status) && request.createdAt);
  // While the shift is still loading, any earlier kit keeps the button hidden so it does not flash.
  const requestedKit = shiftStart
    ? kits.some((request: Row) => instant(request.createdAt) >= instant(shiftStart))
    : kits.length > 0 && workday.loading && !workday.data;
  const kitKnown = !!requests.data || !!requests.error || !can("MR_VIEW", true);
  const approved = (requests.data?.items || []).flatMap((request: Row) =>
    !["REJECTED", "CANCELLED"].includes(request.status)
      ? (request.lines || []).flatMap((line: Row) => {
          const waitingIssue = Number(line.outstanding || 0);
          const waitingReceipt = Number(
            line.awaitingReceipt ?? Math.max(0, Number(line.issued || 0) - Number(line.received || 0)),
          );
          const rows: Row[] = [];
          if (waitingIssue > 0) {
            rows.push({
              key: `${request.documentId}-${line.lineId || line.itemId}-issue`,
              name: line.name,
              unit: line.unit,
              quantity: waitingIssue,
              state: "Chờ kho cấp",
              request: request.documentNo,
            });
          }
          if (waitingReceipt > 0) {
            rows.push({
              key: `${request.documentId}-${line.lineId || line.itemId}-receipt`,
              name: line.name,
              unit: line.unit,
              quantity: waitingReceipt,
              state: "Chờ nhận",
              request: request.documentNo,
            });
          }
          return rows;
        })
      : [],
  );
  return <section className={hk ? "panel personal-materials housekeeping-requests" : "panel personal-materials"} aria-label="Vật tư cá nhân">
    <h2>Vật tư của tôi</h2>
    {hk && (canRequest || can("MR_VIEW")) && <div className="toolbar personal-material-actions">
      {canRequest && <>
        {kitKnown && !requestedKit && <button onClick={() => setForm("initial")}>Yêu cầu vật tư đầu ca</button>}
        <button onClick={() => setForm("additional")}>Bổ sung vật tư giữa ca</button>
      </>}
      {can("MR_VIEW") && <a className="button-link" href="#documents?kind=MATERIAL_REQUEST">Xem phiếu vật tư</a>}
    </div>}
    {form && canRequest && <PersonalMaterialRequest key={`${branch}:${form}`} initial={form === "initial"} close={() => setForm(null)} saved={() => { setForm(null); refresh(n => n + 1); }}/>}
    <ShiftSupplyBalances key={`${branch}:${profile.user.fields.userId}`} branch={branch} userId={profile.user.fields.userId} assignmentIds={[]} revision={revision} currentShift={hk}/>
    {(hk || maintenance) && approved.length > 0 && <section className="approved-materials" aria-label="Vật tư đã được duyệt">
      <h3>Vật tư đã được duyệt</h3>
      <p>Vật tư còn chờ cấp hoặc đã xuất nhưng chưa nhận đều hiện trong danh sách này.</p>
      <div className="table-scroll"><table className="held-stock">
        <thead><tr><th>Vật tư</th><th>Trạng thái</th><th>Số lượng</th><th>Phiếu</th></tr></thead>
        <tbody>{approved.map((line: Row) => <tr key={line.key}>
          <td>{line.name}{line.unit && ` (${line.unit})`}</td>
          <td data-label="Trạng thái">{line.state}</td>
          <td data-label="Số lượng">{line.quantity}</td>
          <td data-label="Phiếu">{line.request}</td>
        </tr>)}</tbody>
      </table></div>
    </section>}
  </section>;
}
