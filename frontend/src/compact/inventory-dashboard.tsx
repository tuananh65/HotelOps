import { useState } from "react";
import { calendarDate } from "./date-display";
import AttendanceSummary from "./attendance-summary";
import MaterialMetrics from "./material-metrics";
import { metricClass } from "./metric-tone";
import {
  Boxes,
  PackageCheck,
  PackageX,
  TriangleAlert,
  ClipboardList,
  ArrowDownToLine,
  ArrowUpFromLine,
  ArrowLeftRight,
  ClipboardCheck,
  Truck,
} from "lucide-react";
import { useAuth } from "./auth";
import { timestamp, type Row } from "./api";
import { Badge, Empty, State, useQuery } from "./ui";
import PageTitle from "./page-title";
import MetricHeading from "./metric-heading";
import { documentNames, documentHref, documentNumber, initialIssueLabel } from "./inventory-document-model";

export default function InventoryDashboard() {
  const { branch } = useAuth();
  const [revision, bump] = useState(0);
  const query = useQuery(`insights/inventory?branchId=${branch}`, revision);
  const data = query.data;
  const metrics = [
    ["trackedItems", "Mặt hàng theo dõi tại chi nhánh", Boxes],
    ["stockedItems", "Mặt hàng có tồn", PackageCheck],
    ["emptyItems", "Mặt hàng hết tồn", PackageX],
    ["lowStock", "Dưới định mức tồn tối thiểu", TriangleAlert],
    ["receipts", "Phiếu nhập · 30 ngày", ArrowDownToLine],
    ["issues", "Phiếu xuất · 30 ngày", ArrowUpFromLine],
    ["transfers", "Phiếu chuyển · 30 ngày", ArrowLeftRight],
    ["openStocktakes", "Phiên kiểm kê đang mở", ClipboardCheck],
    ["openReplenishments", "Yêu cầu bổ sung đang mở", Truck],
  ] as const;
  return (
    <>
      <PageTitle>
        <h1>Tổng quan kho</h1>
      </PageTitle>

      <State {...query} retry={() => bump((x) => x + 1)}>
        {data && (
          <>
            <MaterialMetrics />
            <div className="branch-metrics">
              {metrics
                .filter(([key]) => data.metrics[key] !== null)
                .map(([key, name, icon]) => (
                  <article className={metricClass(key)} key={key}>
                    <MetricHeading icon={icon}>{name}</MetricHeading>
                    <strong className="branch-metric-value">
                      {data.metrics[key]}
                    </strong>
                  </article>
                ))}
            </div>
          </>
        )}
      </State>
      <AttendanceSummary />
      {data && !query.error && (
        <State {...query}>
          <>
            <div className="chart-grid inventory-panels">
              <section className="panel">
                <MetricHeading icon={ArrowLeftRight}>
                  Chứng từ nhập / xuất · 30 ngày
                </MetricHeading>
                {data.timeline.length ? (
                  <div className="inventory-timeline">
                    {data.timeline.map((row: Row) => (
                      <div key={`${row.day}-${row.kind}`}>
                        <span>
                          {calendarDate(row.day)} ·{" "}
                          {documentNames[row.kind]}
                        </span>
                        <meter
                          min={0}
                          max={Math.max(
                            ...data.timeline.map((r: Row) => r.count),
                            1,
                          )}
                          value={row.count}
                        />
                        <strong>{row.count}</strong>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty>Chưa có chứng từ nhập / xuất trong 30 ngày.</Empty>
                )}
              </section>
              <section className="panel">
                <MetricHeading icon={TriangleAlert}>
                  Vật tư dưới định mức
                </MetricHeading>
                {data.lowStock.map((row: Row) => (
                  <a
                    className="overview-task"
                    href="#stock"
                    key={`${row.warehouseId}-${row.itemId}`}
                  >
                    <span>
                      {row.item}
                      <small>
                        {row.warehouse} · tối thiểu {row.minimumQty} {row.unit}
                      </small>
                    </span>
                    <strong>
                      {row.availableQty ?? row.baseQty} {row.unit} khả dụng
                    </strong>
                  </a>
                ))}
                {!data.lowStock.length && (
                  <Empty>Không có vật tư dưới định mức đã cấu hình.</Empty>
                )}
              </section>
              {data.pending && (
                <section className="panel">
                  <MetricHeading icon={ClipboardList}>
                    Chờ cấp đồ hoặc đã cấp một phần · Tối đa 10 phiếu cũ nhất
                  </MetricHeading>
                  {data.pending.map((row: Row) => (
                    <a
                      className="overview-task"
                      href={documentHref(row)}
                      key={row.documentId}
                    >
                      <span>
                        {documentNumber(row)}
                        <small>{timestamp(row.createdAt)}</small>
                      </span>
                      <Badge value={row.status} text={initialIssueLabel(row.status, row.initial)} />
                    </a>
                  ))}
                  {!data.pending.length && <Empty />}
                </section>
              )}
              <section className="panel">
                <MetricHeading icon={PackageCheck}>
                  Giao dịch gần đây
                </MetricHeading>
                {data.recent.map((row: Row) => (
                  <a
                    className="overview-task"
                    href={documentHref(row)}
                    key={row.documentId}
                  >
                    <span>
                      {documentNames[row.kind]}
                      <small>
                        {documentNumber(row)} · {timestamp(row.postedAt)}
                      </small>
                    </span>
                    <Badge value={row.status} />
                  </a>
                ))}
                {!data.recent.length && <Empty />}
              </section>
            </div>
          </>
        </State>
      )}
    </>
  );
}
