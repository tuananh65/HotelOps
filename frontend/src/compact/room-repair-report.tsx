import { EvidencePhoto } from "./cleaning-completion-report";
import { detailText } from "./detail-text";
import { timestamp, type Row } from "./api";
import { supplyQuantity } from "./supply-api";
import { Badge } from "./ui";

/** What the technician reported, as the maintenance lead reviews it. */
export default function RoomRepairReport({ report }: { report: Row }) {
  const materials: Row[] | undefined = report.materials;
  const note = detailText(report.note);
  return (
    <section className="panel room-repair-report">
      <h3>Báo cáo sửa chữa</h3>
      <dl>
        <dt>{report.replaced ? "Người thay thiết bị" : "Kỹ thuật viên"}</dt>
        <dd>{report.technician}</dd>
        {report.completedAt && (
          <>
            <dt>Thời gian hoàn thành</dt>
            <dd>{timestamp(report.completedAt)}</dd>
          </>
        )}
        {(report.result || note) && (
          <>
            <dt>Kết quả sửa chữa</dt>
            <dd>
              {report.result && (
                <Badge value={report.replaced ? "Đã thay mới thiết bị" : report.result === "FAIL" ? "Không thể sửa" : "Đã sửa chữa thành công"} />
              )}
              {note && <p>{note}</p>}
            </dd>
          </>
        )}
        {materials && !report.replaced && (
          <>
            <dt>Vật tư đã dùng</dt>
            <dd>
              {materials.length ? (
                <ul>
                  {materials.map((item) => (
                    <li key={item.itemId}>
                      {item.name}: {supplyQuantity(item.quantity)} {item.unit}
                    </li>
                  ))}
                </ul>
              ) : (
                "Không dùng vật tư"
              )}
            </dd>
          </>
        )}
      </dl>
      {!!report.attachmentIds?.length && (
        <div className="cleaning-photo-grid">
          {report.attachmentIds.map((attachmentId: number) => (
            <EvidencePhoto key={attachmentId} file={{ attachmentId }} />
          ))}
        </div>
      )}
    </section>
  );
}
