import { useRef, useState } from "react";
import { api, message, type Row } from "./api";
import { Dialog, State } from "./ui";
import { AlertPopup } from "./alert-popup";
import { useCatalogRows } from "./use-catalog-rows";

export default function AssetBulkRegistration({
  branch,
  close,
  saved,
}: {
  branch: number;
  close: () => void;
  saved: () => void;
}) {
  const rooms = useCatalogRows("rooms", branch, 0);
  const references = useCatalogRows("references", branch, 0);
  const [filterOpen, setFilterOpen] = useState(false);
  const locations = useCatalogRows(filterOpen ? "locations" : null, branch);
  const roomTypes = useCatalogRows(filterOpen ? "room-types" : null, branch);
  const [floor, setFloor] = useState("");
  const [roomType, setRoomType] = useState("");
  const [selected, select] = useState<Record<number, string>>({});
  const [serials, setSerials] = useState<Record<number, string>>({});
  const visibleRooms = (rooms.data || []).filter((r: Row) => r.isActive &&
    (!floor || String(r.locationId) === floor) && (!roomType || String(r.roomTypeId) === roomType));
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [success, setSuccess] = useState(false);
  const request = useRef<object | null>(null);
  const locked = useRef(false);
  const key = useRef(crypto.randomUUID());
  async function submit(form: HTMLFormElement) {
    if (locked.current) return;
    const data = new FormData(form);
    if (!request.current) {
      if (Object.entries(selected).some(([roomId, codes]) =>
        (serials[Number(roomId)] || "").split("\n").some((serial, index) =>
          serial.trim() && !codes.split("\n")[index]?.trim()))) {
        setError("Số sê-ri phải tương ứng từng dòng mã tài sản; không nhập sê-ri khi chưa có mã.");
        return;
      }
      request.current = {
        branchId: branch,
        assetTypeId: Number(data.get("type")),
        name: data.get("name"),
        operationKey: key.current,
        targetQuantity: data.get("target") ? Number(data.get("target")) : null,
        rooms: Object.entries(selected).map(([roomId, identities]) => ({
          roomId: Number(roomId),
          assets: identities
            .split("\n")
            .map((assetCode, index) => ({
              assetCode: assetCode.trim(),
              serialNumber: (serials[Number(roomId)] || "").split("\n")[index]?.trim() || null,
              condition: data.get("condition"),
            })).filter((asset) => asset.assetCode),
        })),
      };
    }
    locked.current = true;
    setPending(true);
    setSubmitted(true);
    setError("");
    try {
      await api("assets/register-bulk", request.current);
      setSuccess(true);
      saved();
    } catch (e) {
      setError(message(e));
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  return (
    <Dialog
      title="Ghi nhận tài sản vào nhiều phòng"
      close={() => {
        if (!pending) close();
      }}
    >
      <p>
        Chỉ ghi nhận thiết bị đã có hoặc đã lắp đặt. Nhập mã riêng của từng
        thiết bị; không tạo tồn kho.
      </p>
      {success ? (
        <p role="status">
          Đã ghi nhận tài sản. Có thể đóng cửa sổ để xem danh sách cập nhật.
        </p>
      ) : (
        <State {...rooms}>
          <State {...references}>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submit(e.currentTarget);
              }}
            >
              <fieldset disabled={pending || submitted}>
                <label>
                  Loại tài sản
                  <select name="type" required defaultValue="">
                    <option value="">Chọn loại</option>
                    {references.data
                      ?.filter(
                        (r: Row) => r.kind === "ASSET_TYPE" && r.isActive,
                      )
                      .map((r: Row) => (
                        <option key={r.referenceId} value={r.referenceId}>
                          {r.name}
                        </option>
                      ))}
                  </select>
                </label>
                <label>
                  Tên thiết bị
                  <input name="name" required maxLength={200} />
                </label>
                <label>
                  Tình trạng
                  <select name="condition">
                    <option value="GOOD">Tốt</option>
                    <option value="FAIR">Khá</option>
                    <option value="POOR">Kém</option>
                    <option value="FAULTY">Hỏng</option>
                  </select>
                </label>
                <label>
                  Bổ sung đến số lượng mỗi phòng (để trống để thêm số thiết bị
                  đã nhập)
                  <input name="target" type="number" min={1} max={100} />
                </label>
                <p>
                  Mỗi dòng là một mã tài sản thực tế. Với chế độ bổ sung, nhập
                  đúng số thiết bị còn thiếu; phòng đã đủ để trống danh sách mã.
                </p>
                <button type="button" onClick={() => setFilterOpen(true)}>Lọc phòng theo tầng/loại</button>
                {filterOpen && <State {...locations}><State {...roomTypes}>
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
                </State></State>}
                <button type="button" onClick={() => select((old) => ({ ...old,
                  ...Object.fromEntries(visibleRooms.map((r: Row) => [r.roomId, old[r.roomId] ?? ""])) }))}>
                  Chọn các phòng đang hiển thị
                </button>
                <p>Đã chọn {Object.keys(selected).length} phòng; giữ các phòng đã chọn khi đổi bộ lọc.</p>
                {visibleRooms
                  .map((r: Row) => (
                    <div key={r.roomId}>
                      <label>
                        <input
                          type="checkbox"
                          checked={selected[r.roomId] !== undefined}
                          onChange={(e) =>
                            select((old) => {
                              const next = { ...old };
                              if (e.target.checked) next[r.roomId] = "";
                              else delete next[r.roomId];
                              return next;
                            })
                          }
                        />
                        Phòng {r.code}
                      </label>
                      {selected[r.roomId] !== undefined && (
                        <>
                        <label>
                          Mã tài sản tại phòng {r.code}
                          <textarea
                            value={selected[r.roomId]}
                            onChange={(e) =>
                              select((old) => ({
                                ...old,
                                [r.roomId]: e.target.value,
                              }))
                            }
                          />
                        </label>
                        <label>Số sê-ri tại phòng {r.code} (không bắt buộc)
                          <textarea value={serials[r.roomId] || ""} onChange={(e) => setSerials((old) => ({ ...old, [r.roomId]: e.target.value }))}
                            placeholder="Cùng thứ tự dòng mã tài sản; để trống dòng nếu không có sê-ri." />
                        </label>
                        </>
                      )}
                    </div>
                  ))}
              </fieldset>
              <button
                className="primary"
                disabled={pending || Object.keys(selected).length === 0}
              >
                {submitted
                  ? "Thử lại cùng yêu cầu"
                  : "Xác nhận tài sản thực tế"}
              </button>
              {submitted && (
                <p>
                  Yêu cầu đã gửi được giữ nguyên khi thử lại để tránh ghi nhận
                  trùng. Nếu cần đổi nội dung, kiểm tra danh sách tài sản trước
                  khi mở yêu cầu mới.
                </p>
              )}
            </form>
          </State>
        </State>
      )}
      {error && <AlertPopup>{error}</AlertPopup>}
    </Dialog>
  );
}
