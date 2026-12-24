import { useRef, useState } from "react";
import { api, message, type Row } from "./api";
import { Dialog, State, useQuery } from "./ui";
import { AlertPopup } from "./alert-popup";
import { assetConditionLabel } from "./asset-presentation";
import AssetTypes from "./asset-types";
import "./asset-registration.css";

export default function AssetBulkRegistration({ branch, close, saved }: {
  branch: number; close: () => void; saved: () => void;
}) {
  const options = useQuery(`assets/registration-options?branchId=${branch}`, 0, false);
  const [revision, refresh] = useState(0), types = useQuery(`assets/types?branchId=${branch}`, revision, false);
  const [newType, setNewType] = useState(false), [type, setType] = useState("");
  const [mode, setMode] = useState("single"), [outside, setOutside] = useState(false);
  const [room, setRoom] = useState(""), [selected, select] = useState<number[]>([]);
  const [floor, setFloor] = useState(""), [roomType, setRoomType] = useState(""), [search, setSearch] = useState("");
  const [target, setTarget] = useState(false), [quantity, setQuantity] = useState("1");
  const [name, setName] = useState(""), [manualName, setManualName] = useState(false);
  const [condition, setCondition] = useState("GOOD"), [department, setDepartment] = useState(""), [location, setLocation] = useState("");
  const [serial, setSerial] = useState(""), [purchased, setPurchased] = useState(""), [warranty, setWarranty] = useState("");
  const [preview, setPreview] = useState<Row | null>(null), [result, setResult] = useState<Row | null>(null);
  const [pending, setPending] = useState(false), [uncertain, setUncertain] = useState(false), [error, setError] = useState("");
  const lock = useRef(false), request = useRef<Row | null>(null), reviewedPlan = useRef<Row | null>(null);
  const rooms: Row[] = options.data?.rooms || [], departments: Row[] = options.data?.departments || [];
  const chosenType = types.data?.items.find((t: Row) => String(t.referenceId) === type);
  const chosenRoom = rooms.find(r => String(r.roomId) === room);
  const suggestedName = chosenType ? `${chosenType.name}${!outside && chosenRoom ? ` phòng ${chosenRoom.code}` : ""}` : "";
  const roomIds = mode === "bulk" ? selected : outside ? [] : room ? [Number(room)] : [];
  const departmentMissing = outside || roomIds.some(id => !departments.some(d => d.departmentId === rooms.find(r => r.roomId === id)?.departmentId));
  function onFloor(r: Row) {
    let id = r.locationId; const seen = new Set<number>();
    while (id && !seen.has(id)) { if (String(id) === floor) return true; seen.add(id); id = options.data?.locations.find((l: Row) => l.locationId === id)?.parentLocationId; }
    return !floor;
  }
  const visible = rooms.filter(r => onFloor(r) && (!roomType || String(r.roomTypeId) === roomType) && r.code.toLowerCase().includes(search.trim().toLowerCase()));
  const canPreview = chosenType?.isActive && (outside || roomIds.length > 0) && (!departmentMissing || department) &&
    Number.isInteger(Number(quantity)) && Number(quantity) > 0 && Number(quantity) <= 100 && roomIds.length <= 100;
  async function viewPreview() {
    if (lock.current || !canPreview) return;
    lock.current = true; setPending(true); setError("");
    const plan = { branchId: branch, assetTypeId: Number(type), roomIds, quantity: mode === "single" ? 1 : Number(quantity), target: mode === "bulk" && target,
      condition, name: mode === "single" && manualName ? name.trim() : null, departmentId: departmentMissing ? Number(department) : null,
      locationId: outside && location ? Number(location) : null, serialNumber: mode === "single" ? serial.trim() || null : null,
      purchasedOn: mode === "single" ? purchased || null : null, warrantyUntil: mode === "single" ? warranty || null : null };
    try { const next = await api<Row>("assets/registration-preview", plan); reviewedPlan.current = plan; setPreview(next); }
    catch (e) { setError(message(e)); }
    finally { lock.current = false; setPending(false); }
  }
  async function confirm() {
    if (lock.current || !preview?.total) return;
    lock.current = true; setPending(true); setError("");
    request.current ??= { plan: reviewedPlan.current, version: preview.version, operationKey: crypto.randomUUID() };
    try { setResult(await api<Row>("assets/register", request.current)); setUncertain(false); saved(); }
    catch (e) { setError(message(e)); const status = (e as {status?: number}).status;
      if (status && status >= 400 && status < 500) { request.current = null; setUncertain(false); setPreview(null); }
      else setUncertain(true);
    } finally { lock.current = false; setPending(false); }
  }
  return <Dialog title="Thêm tài sản cố định" className="asset-registration" closeDisabled={pending} close={() => { if (!uncertain || window.confirm("Kết quả chưa rõ. Kiểm tra danh sách tài sản trước khi gửi yêu cầu mới. Đóng cửa sổ?")) close(); }}>
    {newType && <AssetTypes branch={branch} createOnly close={() => setNewType(false)} created={row => { refresh(n => n + 1); setType(String(row.referenceId)); }} />}
    {result ? <><p role="status">Đã ghi nhận {result.assetIds.length} tài sản.</p><div className="asset-code-results">{result.assetCodes.map((code: string) => <div key={code}>{code}</div>)}</div></> :
      <State {...options}><State {...types}>
        {preview ? <>
          <p>{preview.typeName} · {assetConditionLabel(preview.condition)}</p>
          <p role="status">{preview.selectedRooms} phòng đã chọn · {preview.roomsNeedingAssets} cần bổ sung · {preview.coveredRooms} đã đủ · {preview.total} tài sản mới</p>
          {!preview.total && <p>Các phòng đã đủ số lượng tài sản mục tiêu.</p>}
          <div className="asset-preview-scroll"><table className="mobile-records"><thead><tr><th>Phòng</th><th>Bộ phận</th><th>Hiện có</th><th>Thêm</th><th>Sau lưu</th><th>Tên và mã dự kiến</th></tr></thead><tbody>
            {preview.rooms.map((r: Row) => <tr key={r.roomId ?? "outside"}><td data-label="Phòng">{r.roomCode || "Ngoài phòng"}{r.roomType && <small>{r.roomType}</small>}</td><td data-label="Bộ phận">{r.department}</td><td data-label="Hiện có">{r.existing}</td><td data-label="Thêm">{r.add}</td><td data-label="Sau lưu">{r.after}</td><td data-label="Tên và mã dự kiến">{r.name}<details><summary>{r.codes.length} mã dự kiến</summary>{r.codes.map((code: string) => <div key={code}>{code}</div>)}</details></td></tr>)}
          </tbody></table></div>
          <p>Mã xem trước chưa được giữ chỗ. Hệ thống kiểm tra lại khi lưu.</p>
          {uncertain && <p role="alert">Chưa rõ kết quả. Thử lại cùng yêu cầu để tránh ghi nhận trùng.</p>}
          <div className="asset-registration-actions"><button className="back-navigation" disabled={pending || uncertain} onClick={() => { setPreview(null); request.current = null; }}>Quay lại</button>
            <button className="primary" disabled={pending || !preview.total} onClick={() => void confirm()}>{uncertain ? "Thử lại cùng yêu cầu" : mode === "single" ? "Lưu tài sản" : "Xác nhận ghi nhận"}</button></div>
        </> : <form onSubmit={e => { e.preventDefault(); void viewPreview(); }}>
          <fieldset disabled={pending} className="asset-registration-fields">
            <div className="toolbar" role="group" aria-label="Chế độ đăng ký">{[["single", "Một phòng"], ["bulk", "Nhiều phòng"]].map(([value, label]) => <button key={value} type="button" aria-pressed={mode === value} disabled={value === "bulk" && !options.data?.roomAccess} onClick={() => { setMode(value); setOutside(false); }}>{label}</button>)}</div>
            <div className="asset-registration-grid">
              <label>Loại tài sản<select aria-label="Loại tài sản" required value={type} onChange={e => setType(e.target.value)}><option value="">Chọn loại</option>{types.data?.items.filter((t: Row) => t.isActive).map((t: Row) => <option key={t.referenceId} value={t.referenceId}>{t.name}</option>)}</select></label>
              {types.data?.canManage && <button type="button" onClick={() => setNewType(true)}>+ Loại mới</button>}
              <label>Tình trạng ban đầu<select aria-label="Tình trạng ban đầu" value={condition} onChange={e => setCondition(e.target.value)}>{["GOOD", "FAIR", "POOR", "FAULTY", "UNDER_REPAIR", "LOST"].map(code => <option key={code} value={code}>{assetConditionLabel(code)}</option>)}</select></label>
              {mode === "single" && <>
                {!outside && <label>Phòng<select aria-label="Phòng" required value={room} onChange={e => setRoom(e.target.value)}><option value="">Chọn phòng</option>{rooms.filter(r => r.code.toLowerCase().includes(search.trim().toLowerCase())).map(r => <option key={r.roomId} value={r.roomId}>{r.code}</option>)}</select></label>}
                {!outside && <label>Tìm phòng<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Mã phòng" /></label>}
                <label>Tên tài sản<input required maxLength={200} value={manualName ? name : suggestedName} onChange={e => { setName(e.target.value); setManualName(true); }} /></label>
                {manualName && <button type="button" onClick={() => setManualName(false)}>Dùng tên gợi ý</button>}
              </>}
              {mode === "bulk" && <>
                <label>Cách ghi nhận<select aria-label="Cách ghi nhận" value={target ? "target" : "add"} onChange={e => setTarget(e.target.value === "target")}><option value="add">Thêm mới vào mỗi phòng</option><option value="target">Bổ sung đến số lượng mục tiêu</option></select></label>
                <label>Số lượng mỗi phòng<input type="number" required min={1} max={100} step={1} value={quantity} onChange={e => setQuantity(e.target.value)} /></label>
              </>}
              {departmentMissing && <label>Bộ phận<select aria-label="Bộ phận" required value={department} onChange={e => setDepartment(e.target.value)}><option value="">Chọn bộ phận</option>{departments.map(d => <option key={d.departmentId} value={d.departmentId}>{d.name}</option>)}</select></label>}
            </div>
            {mode === "bulk" && <>
              <div className="asset-registration-grid"><label>Tầng<select aria-label="Tầng" value={floor} onChange={e => setFloor(e.target.value)}><option value="">Tất cả tầng</option>{options.data?.locations.filter((l: Row) => l.kind === "FLOOR").map((l: Row) => <option key={l.locationId} value={l.locationId}>{l.name}</option>)}</select></label>
                <label>Loại phòng<select aria-label="Loại phòng" value={roomType} onChange={e => setRoomType(e.target.value)}><option value="">Tất cả loại phòng</option>{options.data?.roomTypes.map((t: Row) => <option key={t.roomTypeId} value={t.roomTypeId}>{t.name}</option>)}</select></label>
                <label>Tìm phòng<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Mã phòng" /></label></div>
              <div className="toolbar"><button type="button" onClick={() => select(old => [...new Set([...old, ...visible.map(r => r.roomId)])])}>Chọn các phòng đang hiển thị</button><button type="button" onClick={() => select(old => old.filter(id => !visible.some(r => r.roomId === id)))}>Bỏ chọn đang hiển thị</button></div>
              <p>Đã chọn {selected.length} phòng · Tối đa 100 tài sản mỗi lần</p>
              {target && <p>Tính tất cả tài sản đang hoạt động, kể cả tài sản hỏng. Thay thế là nghiệp vụ riêng.</p>}
              <div className="asset-room-selection">{visible.map(r => <label key={r.roomId}><input type="checkbox" checked={selected.includes(r.roomId)} onChange={e => select(old => e.target.checked ? [...old, r.roomId] : old.filter(id => id !== r.roomId))} />Phòng {r.code}</label>)}</div>
              <details><summary>Phòng đã chọn ({selected.length})</summary><div className="asset-selected-rooms">{selected.map(id => <button type="button" key={id} onClick={() => select(old => old.filter(value => value !== id))}>Bỏ phòng {rooms.find(r => r.roomId === id)?.code || id}</button>)}</div></details>
            </>}
            {mode === "single" && <details><summary>Thông tin bổ sung</summary><div className="asset-registration-grid">
              <label className="asset-outside"><input type="checkbox" checked={outside} onChange={e => setOutside(e.target.checked)} />Tài sản ngoài phòng</label>
              {outside && <label>Vị trí<select aria-label="Vị trí" value={location} onChange={e => setLocation(e.target.value)}><option value="">Chưa bố trí</option>{options.data?.locations.map((l: Row) => <option key={l.locationId} value={l.locationId}>{l.name}</option>)}</select></label>}
              <label>Số sê-ri<input maxLength={100} value={serial} onChange={e => setSerial(e.target.value)} /></label>
              <label>Ngày mua<input type="date" value={purchased} onChange={e => setPurchased(e.target.value)} /></label>
              <label>Hết bảo hành<input type="date" value={warranty} onChange={e => setWarranty(e.target.value)} /></label>
            </div></details>}
          </fieldset>
          <div className="asset-registration-actions"><button type="button" disabled={pending} onClick={close}>Hủy</button><button className="primary" disabled={pending || !canPreview}>Xem trước</button></div>
        </form>}
      </State></State>}
    {error && <AlertPopup>{error}</AlertPopup>}
  </Dialog>;
}
