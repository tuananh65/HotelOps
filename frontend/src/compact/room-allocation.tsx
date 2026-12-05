import { useRef, useState } from "react";
import { api, fields, message, type Row } from "./api";
import { useAuth } from "./auth";
import { AlertPopup } from "./alert-popup";
import { Dialog, State, useQuery, label } from "./ui";
import { useCatalogRows } from "./use-catalog-rows";

export default function RoomAllocation({
  branch,
  close,
}: {
  branch: number;
  close: () => void;
}) {
  const { profile } = useAuth();
  const options = useQuery(`workspace/options?branchId=${branch}`);
  const [filterOpen, setFilterOpen] = useState(false);
  const roomCatalog = useCatalogRows(filterOpen ? "rooms" : null, branch);
  const locations = useCatalogRows(filterOpen ? "locations" : null, branch);
  const roomTypes = useCatalogRows(filterOpen ? "room-types" : null, branch);
  const [floor, setFloor] = useState("");
  const [roomType, setRoomType] = useState("");
  const visibleRooms: Row[] = (filterOpen ? roomCatalog.data || [] : options.data?.rooms || [])
    .filter((r: Row) => r.isActive !== false && (!floor || String(r.locationId) === floor) && (!roomType || String(r.roomTypeId) === roomType));
  const [rooms, setRooms] = useState<number[]>([]);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<number[] | null>(null);
  const [progressOpen, setProgressOpen] = useState(false);
  const payload = useRef<object | null>(null);
  const locked = useRef(false);
  async function submit(form: HTMLFormElement) {
    if (locked.current) return;
    const data = new FormData(form);
    payload.current ??= {
      branchId: branch,
      warehouseId: Number(data.get("warehouse")),
      departmentId: Number(data.get("department")),
      itemId: Number(data.get("item")),
      quantity: Number(data.get("quantity")),
      target: data.get("mode") === "target",
      roomIds: rooms,
      operationKey: crypto.randomUUID(),
    };
    locked.current = true;
    setPending(true);
    setSubmitted(true);
    setError("");
    try {
      const receipt = await api("documents/room-allocation", payload.current);
      setResult(receipt.documentIds);
    } catch (e) {
      setError(message(e));
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  return (
    <Dialog
      title="Yêu cầu vật tư cho nhiều phòng"
      close={() => {
        if (!pending) close();
      }}
    >
      <p>
        Chọn vật tư tái sử dụng từ danh mục kho. Hệ thống kiểm tra phân loại và
        số lượng; thủ kho duyệt rồi xác nhận xuất thực tế theo từng phòng.
      </p>
      {result !== null ? (
        <div role="status">
          <p>
            {result.length
              ? `Đã gửi ${result.length} yêu cầu chờ thủ kho duyệt.`
              : "Các phòng đã đạt số lượng mục tiêu; không tạo yêu cầu."}
          </p>
          {result.map((id) => (
            <p key={id}>
              <a href={`#fulfillment?id=${id}`}>Xem yêu cầu {id}</a>
            </p>
          ))}
          {!!result.length && <button type="button" onClick={() => setProgressOpen(true)}>Theo dõi giao từng phòng</button>}
          {progressOpen && result.map(id => <RoomDeliveryProgress key={id} documentId={id} rooms={options.data?.rooms || []} />)}
        </div>
      ) : (
        <State {...options}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(e.currentTarget);
            }}
          >
            <fieldset disabled={submitted || pending}>
              <label>
                Vật tư
                <select name="item" required defaultValue="">
                  <option value="">Chọn vật tư tái sử dụng</option>
                  {options.data?.items
                    .filter((i: Row) => i.classification === "REUSABLE")
                    .map((i: Row) => (
                      <option value={i.itemId} key={i.itemId}>
                        {i.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Kho xuất
                <select name="warehouse" required defaultValue="">
                  <option value="">Chọn kho</option>
                  {options.data?.warehouses.map((w: Row) => (
                    <option value={w.warehouseId} key={w.warehouseId}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Bộ phận yêu cầu
                <select name="department" required defaultValue="">
                  <option value="">Chọn bộ phận</option>
                  {options.data?.departments
                    .filter((d: Row) =>
                      profile.memberships.some(
                        (m) =>
                          m.branchId === branch &&
                          m.departmentId === d.departmentId &&
                          m.kind === "EMPLOYMENT",
                      ),
                    )
                    .map((d: Row) => (
                      <option value={d.departmentId} key={d.departmentId}>
                        {d.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                Cách cấp
                <select name="mode">
                  <option value="add">Thêm số lượng cho mỗi phòng</option>
                  <option value="target">Bổ sung đến số lượng mục tiêu</option>
                </select>
              </label>
              <label>
                Số lượng mỗi phòng
                <input
                  name="quantity"
                  type="number"
                  min={1}
                  step={1}
                  required
                />
              </label>
              <p>
                Phòng đã vượt mục tiêu được giữ nguyên. Yêu cầu đang chờ cùng
                vật tư/phòng cần xử lý trước khi gửi mục tiêu mới.
              </p>
              <button type="button" onClick={() => setFilterOpen(true)}>Lọc phòng theo tầng/loại</button>
              {filterOpen && <State {...roomCatalog}><State {...locations}><State {...roomTypes}>
                <label>Tầng<select aria-label="Tầng" value={floor} onChange={(e) => setFloor(e.target.value)}>
                  <option value="">Tất cả tầng</option>
                  {locations.data?.filter((l: Row) => l.isActive && l.kind === "FLOOR").map((l: Row) =>
                    <option key={l.locationId} value={l.locationId}>{l.name}</option>)}
                </select></label>
                <label>Loại phòng<select aria-label="Loại phòng" value={roomType} onChange={(e) => setRoomType(e.target.value)}>
                  <option value="">Tất cả loại phòng</option>
                  {roomTypes.data?.filter((r: Row) => r.isActive).map((r: Row) =>
                    <option key={r.roomTypeId} value={r.roomTypeId}>{r.name}</option>)}
                </select></label>
              </State></State></State>}
              <button type="button" onClick={() => setRooms((old) => [...new Set([...old, ...visibleRooms.map((r) => r.roomId)])])}>
                Chọn các phòng đang hiển thị
              </button>
              <p>Đã chọn {rooms.length} phòng; giữ các phòng đã chọn khi đổi bộ lọc.</p>
              {visibleRooms.map((room: Row) => (
                <label key={room.roomId}>
                  <input
                    type="checkbox"
                    checked={rooms.includes(room.roomId)}
                    onChange={(e) =>
                      setRooms((old) =>
                        e.target.checked
                          ? [...old, room.roomId]
                          : old.filter((id) => id !== room.roomId),
                      )
                    }
                  />
                  Phòng {room.code}
                </label>
              ))}
            </fieldset>
            <button
              className="primary"
              disabled={pending || rooms.length === 0}
            >
              {submitted ? "Thử lại cùng yêu cầu" : "Gửi thủ kho duyệt"}
            </button>
            {submitted && (
              <p>
                Giữ nguyên nội dung khi thử lại để tránh tạo trùng. Kiểm tra
                danh sách yêu cầu trước khi đóng và gửi yêu cầu khác.
              </p>
            )}
          </form>
        </State>
      )}
      {error && <AlertPopup>{error}</AlertPopup>}
    </Dialog>
  );
}

function RoomDeliveryProgress({ documentId, rooms }: { documentId: number; rooms: Row[] }) {
  const [revision, refresh] = useState(0);
  const query = useQuery(`documents/${documentId}`, revision);
  const document = query.data?.document?.fields;
  const progress = fields(query.data?.fulfillment);
  return <section>
    <State {...query} retry={() => refresh(n => n + 1)}>
      {document && <>
        <p>Phòng {rooms.find(r => r.roomId === document.receivingRoomId)?.code || document.receivingRoomId} · {label(document.status)}</p>
        <table><thead><tr><th>Đề nghị</th><th>Được duyệt</th><th>Đã giao</th><th>Còn được cấp</th></tr></thead>
          <tbody>{fields(query.data?.lines).map(line => {
            const issued = Number(progress.find(row => row.lineId === line.lineId)?.issuedBaseQty || 0);
            const approved = Number(line.approvedQty || 0) * Number(line.conversionFactor || 1);
            return <tr key={line.lineId}><td>{line.requestedQty ?? line.actualQty}</td><td>{line.approvedQty ?? "Chờ duyệt"}</td><td>{issued}</td><td>{Math.max(0, approved - issued)}</td></tr>;
          })}</tbody></table>
        <a href={`#fulfillment?id=${documentId}`}>Tiếp tục theo phiếu hiện có</a>
      </>}
    </State>
  </section>;
}
