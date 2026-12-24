import { useState, type ReactNode } from "react";
import { type Row, timestamp } from "./api";
import { Badge, Empty, History, Pager, State, useQuery } from "./ui";
import PageTitle from "./page-title";

export default function RoomOperationalDetail({ roomId, close, actions }: { roomId: number; close: () => void; actions?: ReactNode }) {
  const [page, setPage] = useState(1), [revision, refresh] = useState(0);
  const query = useQuery(`rooms/${roomId}/operational-detail?page=${page}`, revision, false);
  const detail = query.data;
  const positions = (linen: boolean) => (detail?.positions || []).filter((p: Row) => (p.categoryCode === "LINEN") === linen);
  const reports=(purpose:string)=>(detail?.reports || []).map((report:Row)=><div key={report.workEventId}><p>#{report.workId} · {report.fullName} · Lượt phòng {report.turnoverNo} · {timestamp(report.occurredAt)}</p>
    <p>{report.turnoverNo === detail?.overview.turnoverNo ? "Lượt phòng hiện tại" : "Lượt phòng trước"}</p>
    {!report.materials ? <p>Báo cáo cũ chưa ghi checklist vật tư.</p> : <div className="table-scroll"><table><thead><tr><th>Vật tư</th><th>Tham chiếu khi báo cáo</th><th>Đã kiểm tra</th><th>Thực tế</th></tr></thead><tbody>{report.materials.lines.filter((r:Row)=>r.purpose===purpose).map((r:Row)=><tr key={r.itemId}><td>{r.name}</td><td>{r.reference == null ? "Chưa có định mức" : `${r.reference} ${r.unit}`}</td><td>{r.checked ? "Đã kiểm tra" : "Chưa kiểm tra"}</td><td>{r.actual} {r.unit}{r.purpose==="LINEN" && <small>{r.recoveredDirty == null ? "Báo cáo cũ chưa ghi thu hồi" : `Thu hồi bẩn: ${r.recoveredDirty} · hỏng: ${r.recoveredDamaged}`}</small>}</td></tr>)}</tbody></table></div>}</div>);
  return <article aria-label="Chi tiết phòng">
    <div className="toolbar"><button className="back-navigation" onClick={close}>← Danh sách phòng</button>{actions}</div>
    <State {...query} retry={() => refresh(n => n + 1)}>{detail && <>
      <PageTitle><h1>Phòng {detail.overview.code}</h1></PageTitle>
      <section aria-label="Tổng quan"><h2>Tổng quan</h2>
        <p>{detail.overview.branch} · {detail.overview.floor} · {detail.overview.roomType} · {detail.overview.capacity} người</p>
        <p><Badge value={detail.overview.operationalStatus} /> <Badge value={detail.overview.readiness} /></p>
        <p>Vệ sinh: {detail.overview.cleaningStatus ? <Badge value={detail.overview.cleaningStatus} /> : "Chưa có công việc"} · Kiểm tra: {detail.overview.inspectionStatus ? <Badge value={detail.overview.inspectionStatus} /> : "Chưa có kết quả"}</p>
        {detail.blocks.map((b: Row) => <p key={b.blockId}>Chặn phòng: {b.reason}</p>)}
        {detail.openIncidents.map((w: Row) => <p key={w.workId}>{w.workNo} · {w.title} · <Badge value={w.status} /></p>)}
      </section>
      <section aria-label="Tài sản cố định"><h2>Tài sản cố định</h2>
        {!detail.assets.length ? <Empty /> : <div className="table-scroll"><table><thead><tr><th>Mã</th><th>Tên / loại</th><th>Tình trạng</th></tr></thead><tbody>
          {detail.assets.map((a: Row) => <tr key={a.assetId}><td>{a.assetCode}</td><td>{a.name} · {a.typeName}{!a.isActive && " · Ngừng dùng"}</td><td><Badge value={a.conditionCode} /></td></tr>)}
        </tbody></table></div>}
        <h3>Bảo trì và sự cố tài sản</h3>
        {detail.workHistory.filter((w:Row)=>w.assetId && ["MAINTENANCE","INCIDENT"].includes(w.kind)).map((w:Row)=><p key={w.workId}>Tài sản #{w.assetId} · {w.workNo} · {w.title} · <Badge value={w.status} /> · {timestamp(w.completedAt || w.createdAt)}</p>)}
        <p>Lịch sử theo trang đang xem; xem các trang tiếp theo ở cuối trang.</p>
        {detail.assetEvents.map((e: Row) => <p key={e.assetEventId}>Tài sản #{e.assetId} · <Badge value={e.eventType} /> · {timestamp(e.occurredAt)}</p>)}
      </section>
      {[[false,"Đồ dùng bền"],[true,"Đồ vải"]].map(([linen,title]) => <section key={String(title)} aria-label={String(title)}>
        <h2>{title}</h2>
        {!detail.canViewSupplies ? <p>Bạn chưa có quyền xem số liệu kho.</p> : !positions(Boolean(linen)).length ? <Empty /> : <div className="table-scroll"><table><thead><tr><th>Vật tư</th><th>Số lượng ghi nhận</th><th>Tình trạng</th></tr></thead><tbody>
          {positions(Boolean(linen)).map((p: Row) => <tr key={p.positionId}><td>{p.name}</td><td>{p.quantity} {p.unit}</td><td><Badge value={p.status} /></td></tr>)}
        </tbody></table></div>}
        {linen && <>{!detail.reports.length && <p>Chưa có báo cáo thay đồ vải trên trang này.</p>}{reports("LINEN")}<p>Số lượng vị trí không thay thế lịch sử bàn giao. Không tự suy định mức thay đồ vải.</p></>}
      </section>)}
      <section aria-label="Vật tư tiêu hao"><h2>Vật tư tiêu hao</h2>
        {!detail.reports.length && <p>Chưa có báo cáo bổ sung trên trang này.</p>}{reports("CONSUMABLE")}<p>Không suy tồn vật tư trong phòng từ định mức hoặc yêu cầu cấp.</p>
      </section>
      <section aria-label="Lịch sử"><h2>Lịch sử</h2>
        {detail.workHistory.map((w: Row) => <p key={w.workId}>{w.workNo} · {({CLEANING:"Dọn phòng",REWORK:"Làm lại",INSPECTION:"Kiểm tra",MAINTENANCE:"Bảo trì",INCIDENT:"Sự cố"} as Record<string,string>)[w.kind] || w.kind} · {w.title} · <Badge value={w.status} /> · {timestamp(w.completedAt || w.createdAt)}</p>)}
        <Pager page={page} total={Math.max(detail.workTotal,detail.reportTotal || 0,detail.movementTotal || 0,detail.assetEventTotal || 0)} pageSize={detail.pageSize} onPage={setPage} />
        <h3>Luân chuyển đồ dùng</h3>
        {detail.movements.map((m: Row) => <p key={m.reusableMovementId}>{m.name} · {m.quantity} · {({ISSUE:"Cấp phát",MOVE:"Luân chuyển đồ dùng",RECOVERY:"Thu hồi",WRITE_OFF:"Ghi giảm",CONDITION:"Đổi tình trạng"} as Record<string,string>)[m.kind] || m.kind} · {timestamp(m.occurredAt)}</p>)}
        <History rows={detail.events} />
      </section>
    </>}</State>
  </article>;
}
