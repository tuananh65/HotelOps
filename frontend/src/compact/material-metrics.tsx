import { useState } from "react";
import { Clock3, PackageCheck } from "lucide-react";
import { timestamp } from "./api";
import { useAuth } from "./auth";
import MetricHeading from "./metric-heading";
import { metricClass } from "./metric-tone";
import { State, useQuery } from "./ui";

const materials = [
  ["PENDING_APPROVAL", "Chờ duyệt", Clock3],
  ["APPROVED", "Đã duyệt – chờ xuất", PackageCheck],
] as const;

export default function MaterialMetrics() {
  const { branch, profile, can } = useAuth();
  const [revision, refresh] = useState(0);
  const allowed = can("MR_VIEW", false);
  const query = useQuery(allowed ? `documents/material-counts?branchId=${branch}` : null, revision);
  if (!allowed) return null;
  const name = profile.branches.find(b => b.branchId === branch)?.name;
  return <State {...query} retry={() => refresh(n => n + 1)}>
    {query.data?.branchId === branch && <section aria-label="Yêu cầu vật tư">
      <h2>Yêu cầu vật tư · {name || `Chi nhánh #${branch}`}</h2>
      <p className="hint">Tất cả phiếu trong phạm vi được xem đến {timestamp(query.data.asOf)}</p>
      <div className="branch-metrics">
        {materials.map(([status, title, icon]) => (
          <a
            key={status}
            className={metricClass("pendingMaterials")}
            href={`#requests?tab=materials&kind=MATERIAL_REQUEST&status=${status}`}
          >
            <MetricHeading icon={icon}>{title}</MetricHeading>
            <strong className="branch-metric-value">{query.data.counts[status] ?? 0}</strong>
          </a>
        ))}
      </div>
    </section>}
  </State>;
}
