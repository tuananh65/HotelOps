import { useEffect, useRef, useState } from "react";
import { calendarDate } from "./date-display";
import { api, ApiError, message, type Row } from "./api";
import { useAuth } from "./auth";
import { AlertPopup } from "./alert-popup";
import { Badge, Dialog, Empty, State, useQuery } from "./ui";
import { categoryLabels } from "./inventory-categories";
import { documentNumber, initialIssueLabel } from "./inventory-document-model";
import { materialRequestFormOpened } from "./shift-reminders";
import "./personal-material-request.css";

const purposes: Record<string,string> = { PERSONAL: "Vật tư cá nhân", LINEN: "Đồ vải", ROOM: "Cấp đồ dùng phòng" };

const cleaningKitGroup = { order: 0, label: "Dụng cụ vệ sinh" };
const kitGroups: Record<string, { order: number; label: string }> = {
  TOOLS: cleaningKitGroup,
  CLEANING: cleaningKitGroup,
  ROOM: { order: 1, label: "Vật tư tiêu hao" },
  LINEN: { order: 2, label: "Đồ vải sạch" },
};

export default function PersonalMaterialRequest({ initial, close, saved }: {
  initial: boolean; close: () => void; saved: (id: number) => void;
}) {
  const { branch, profile, can } = useAuth();
  const permitted = profile.roles.some(r => r.branchId === branch && r.code === "HK_STAFF") &&
    !profile.roles.some(r => r.branchId === branch && r.code === "OPERATION_MANAGER") && can("IR_CREATE", true) && can("MR_CREATE", true);
  const [revision, refresh] = useState(0);
  // A terminal failure stays visible until explicit retry. No shift-error event feedback loop.
  const options = useQuery(permitted ? `requests/refill-options?branchId=${branch}&initial=${initial}` : null, revision, false);
  const initialFormReady = initial && permitted && !options.loading && !options.error && !!options.data;
  useEffect(() => {
    if (initialFormReady) materialRequestFormOpened(profile.user.fields.userId, branch, options.data.assignmentId);
  }, [initialFormReady, profile.user.fields.userId, branch, options.data?.assignmentId]);
  const [category, setCategory] = useState("");
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const [selected, setSelected] = useState<Record<number, boolean>>({});
  const [reason, setReason] = useState("");
  const [roomWork, setRoomWork] = useState(""), [linenRecipient, setLinenRecipient] = useState("");
  const [linenType, setLinenType] = useState("");
  const [storekeeper, setStorekeeper] = useState("");
  const [results, setResults] = useState<Row[]>([]);
  const [pending, setPending] = useState(false), [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false), payload = useRef<object | null>(null), selectAll = useRef<HTMLInputElement>(null);
  const items: Row[] = options.data?.items || [], categories: Row[] = options.data?.categories || [];
  const remembered = useRef<Record<number, Row>>({});
  useEffect(() => { for (const item of items) remembered.current[item.itemId] = item; }, [options.data]);
  const activeCategory = category || String(categories[0]?.id ?? "");
  const lines = items.filter(i => String(i.categoryId) === activeCategory);
  const selectable = lines.filter(i => i.selectable !== false && i.categoryCode !== "MAINTENANCE");
  const maintenance = categories.find(c => String(c.id) === activeCategory)?.code === "MAINTENANCE";
  const linenCombo = [["LIN-SHEET", 1], ["LIN-PILLOWCASE", 2], ["DEMO-ITEM-3", 2]] as const;
  const canSelectCombo = linenCombo.every(([code]) => items.some(i => i.code === code && i.purpose === "LINEN" && i.selectable !== false));
  // Keep unavailable selections visible and removable after an explicit refresh.
  const chosen = Object.keys(selected).map(Number).filter(id => selected[id]).map(id =>
    items.find(i => i.itemId === id) || remembered.current[id] || { itemId: id, name: `Vật tư #${id}`, unit: "" });
  const marked = selectable.filter(i => selected[i.itemId]).length;
  const kit = options.data?.kit, kitLines: Row[] = kit?.lines || [];
  const required = kitLines.filter(i => i.quantity > 0);
  useEffect(() => { if (selectAll.current) selectAll.current.indeterminate = marked > 0 && marked < selectable.length; }, [marked, selectable.length]);
  const hasLinen = !initial && chosen.some(i => i.purpose === "LINEN");
  const hasRoom = !initial && chosen.some(i => i.purpose === "ROOM");
  const roomOptions = useQuery(permitted && hasRoom ? `requests/materials/rooms?branchId=${branch}` : null, revision, false);
  if (!permitted) return <Dialog title="Vật tư cá nhân" close={close}><p>Chức năng yêu cầu đầu và giữa ca dành cho nhân viên buồng phòng đủ quyền. Kỹ thuật viên yêu cầu vật tư tại công việc bảo trì được giao.</p></Dialog>;
  const title = initial ? "Yêu cầu vật tư đầu ca" : "Bổ sung vật tư giữa ca";
  if (options.error) {
    const outsideShift = options.error instanceof ApiError && options.error.code === "ACTIVE_SHIFT_REQUIRED";
    return <Dialog title={title} close={close}>
      <p role="alert">{outsideShift
        ? "Bạn cần được phân ca và đang trong giờ ca buồng phòng tại chi nhánh này để yêu cầu vật tư."
        : message(options.error)}</p>
      <button type="button" onClick={() => refresh(n => n + 1)}>Thử lại</button>
    </Dialog>;
  }
  if (results.length) {
    const finish = () => saved(results.find(g => g.documentId)?.documentId || 0);
    return <Dialog title="Đã gửi yêu cầu vật tư" close={finish}>
      <section aria-label="Kết quả gửi yêu cầu" role="status">
        {results.map(g => <p key={g.purpose}>
          {initial && results.length === 1 ? "Vật tư đầu ca" : purposes[g.purpose]} · <strong>{g.documentId ? documentNumber(g) : `#${g.id}`}</strong>{" "}
          <Badge value={g.status || (g.documentId ? "PENDING_APPROVAL" : "SUBMITTED")} text={initialIssueLabel(g.status, initial)} />{" "}
          {g.documentId && <a onClick={finish} href={`#documents?kind=MATERIAL_REQUEST&id=${g.documentId}`}>Xem phiếu</a>}
        </p>)}
      </section>
    </Dialog>;
  }
  const coordination = options.data?.coordination;
  const storekeepers: Row[] = options.data?.storekeepers || [];
  const directNotification = !initial && !hasLinen && (!chosen.length || chosen.some(i => i.purpose === "PERSONAL"));
  const notifyKeeper = directNotification && storekeepers.some(u => String(u.userId) === storekeeper);
  function stockHint(item: Row, quantity: number) {
    const available = options.data?.availableQty?.[item.itemId];
    if (available != null) {
      return <small role="status">Kho còn {available} {item.unit} có thể cấp.{quantity > available && " Không đủ số lượng yêu cầu."}</small>;
    }
    if (options.data?.shortages?.includes(item.itemId))
      return <small role="status">{initial ? "Kho chưa đủ số lượng đầu ca." : "Kho tạm hết hàng có thể cấp."}</small>;
    return null;
  }
  const linenTypes: Row[] = coordination?.linenTypes || [];
  const selectedLinenType = linenTypes.find(t => String(t.referenceId) === linenType) || (!linenType && linenTypes.length === 1 ? linenTypes[0] : null);
  const linenRecipients: Row[] = (coordination?.linenRecipients || []).filter((u: Row) => !coordination?.linenConfigured || selectedLinenType?.recipientIds?.includes(u.userId));
  const linenTypeControl = hasLinen && coordination?.linenConfigured && <label>Loại yêu cầu đồ vải
    <select aria-label="Loại yêu cầu đồ vải" required disabled={pending || submitted} value={selectedLinenType?.referenceId || ""} onChange={e => { setLinenType(e.target.value); setLinenRecipient(""); }}>
      <option value="">Chọn loại yêu cầu</option>{linenTypes.map(t => <option key={t.referenceId} value={t.referenceId}>{t.name}</option>)}
    </select>{!linenTypes.length && <small role="alert">Chưa có loại cấp đồ vải với người gửi và thủ kho nhận hợp lệ. Cần quản lý cấu hình loại yêu cầu.</small>}
  </label>;

  const invalidSelection = Object.keys(selected).some(id => selected[Number(id)] && !items.some(i => i.itemId === Number(id) && i.selectable !== false && i.categoryCode !== "MAINTENANCE"));
  const contextValid = (!hasLinen || !!linenRecipients.some((u: Row) => String(u.userId) === linenRecipient)) && (!hasRoom || !!roomOptions.data?.some((r: Row) => String(r.workId) === roomWork) && !roomOptions.loading && !roomOptions.error);
  const canSubmit = !invalidSelection && !pending && !options.loading && !options.error && !!options.data &&
    (submitted || (initial ? !!kit && !kit.warnings?.length && !kit.pendingDocumentId && required.length > 0 && contextValid : chosen.length > 0 && contextValid));
  return <Dialog title={title} close={() => { if (!locked.current) close(); }}>
    <div className="personal-material-form">
      <State {...options}>
        {options.data && <p className="personal-material-duty"><strong>{options.data.shiftName}</strong> · {calendarDate(options.data.workDate)}</p>}
        <form onSubmit={async event => {
          event.preventDefault();
          if (locked.current || !canSubmit) return;
          const requested = initial ? required.map(i => ({ itemId: i.itemId, quantity: i.quantity })) : chosen.map(i => ({ itemId: i.itemId, quantity: Number(quantities[i.itemId] ?? "1") }));
          if (!payload.current && (!requested.length || requested.some(i => !Number.isFinite(i.quantity) || i.quantity <= 0))) {
            setError("Chọn ít nhất một vật tư và nhập số lượng lớn hơn 0."); return;
          }
          payload.current ??= { branchId: options.data.branchId, warehouseId: options.data.warehouseId, items: requested,
            reason: initial ? "Yêu cầu cấp vật tư phục vụ công việc buồng phòng đầu ca." : reason,
            initial, kitVersion: initial ? kit.version : null,
            roomWorkId: hasRoom ? Number(roomWork) : null,
            linenRecipientId: hasLinen ? Number(linenRecipient) : notifyKeeper ? Number(storekeeper) : null,
            linenRequestTypeId: hasLinen && coordination?.linenConfigured ? selectedLinenType?.referenceId : null, operationKey: crypto.randomUUID() };
          locked.current = true; setPending(true); setSubmitted(true); setError("");
          try {
            const result = await api("requests/materials", payload.current);
            payload.current = null; setSelected({}); setQuantities({}); setReason(""); setSubmitted(false);
            const groups = result.groups?.length ? result.groups : [{ purpose: "PERSONAL", id: result.documentId, resource: "document" }];
            setResults(groups.map((group: Row) => {
              const documentId = group.resource === "document" ? group.id : group.documentId;
              return { ...group, documentId, ...result.receipts?.find((r: Row) => r.documentId === documentId) };
            }));
          } catch (err) {
            setError(message(err));
            if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
              payload.current = null; setSubmitted(false);
              // Refresh is explicit; terminal responses never trigger another request automatically.
            }
          } finally { locked.current = false; setPending(false); }
        }}>
          {initial ? <>
            {kit?.pendingDocumentId && <p role="status">Yêu cầu đầu ca #{kit.pendingDocumentId}: <Badge value={kit.pendingStatus} text={initialIssueLabel(kit.pendingStatus, true)}/></p>}
            {required.length > 0 && <table className="initial-kit" aria-label="Vật tư cần cấp đầu ca">
              <thead><tr>
                <th scope="col">Tên vật tư</th><th scope="col">Loại vật tư</th>
                <th scope="col">Số lượng cần cấp</th><th scope="col">Đơn vị</th>
              </tr></thead>
              <tbody>{required.map(item => ({ item, group: kitGroups[item.section] }))
                .sort((a, b) => (a.group?.order ?? 3) - (b.group?.order ?? 3))
                .map(({ item, group }) => <tr key={item.itemId} data-section={item.section}>
                  <td><span>{item.name}</span>{stockHint(item, item.quantity)}</td>
                  <td>{group?.label ?? "Khác"}</td>
                  <td>{item.quantity}</td>
                  <td>{item.unit}</td>
                </tr>)}</tbody>
            </table>}
            {kit && !kit.warnings?.length && !required.length && !kit.pendingDocumentId && <p role="status">{kitLines.length ? "Đã đủ vật tư đầu ca." : "Chưa có bộ vật tư đầu ca hợp lệ."}</p>}
            {kit?.warnings?.map((warning: string) => <p role="status" key={warning}>{warning}</p>)}
          </> : <fieldset disabled={pending || submitted}>
            {directNotification && storekeepers.length > 0 && <label>Thủ kho nhận thông báo
              <select value={notifyKeeper ? storekeeper : ""} onChange={e => setStorekeeper(e.target.value)}>
                <option value="">Gửi đến hàng đợi thủ kho</option>
                {storekeepers.map(u => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}
              </select>
            </label>}
            {directNotification && options.data?.storekeepers?.length === 0 &&
              <p role="status">Chưa có thủ kho đang trực để chọn. Phiếu sẽ gửi đến hàng đợi thủ kho.</p>}
            <div className="personal-material-categories" aria-label="Nhóm vật tư">
              {categories.map(c => <button key={c.id} type="button" aria-pressed={activeCategory === String(c.id)} onClick={() => setCategory(String(c.id))}>
                {c.code === "MAINTENANCE" && "🔒 "}{categoryLabels[c.code] || c.name} ({chosen.filter(i => i.categoryId === c.id).length})
              </button>)}
            </div>
            {categories.find(c => String(c.id) === activeCategory)?.code === "LINEN" && <button type="button" disabled={!canSelectCombo} onClick={() => {
              const combo = linenCombo.map(([code, quantity]) => ({ item: items.find(i => i.code === code && i.purpose === "LINEN")!, quantity }));
              setSelected(old => ({ ...old, ...Object.fromEntries(combo.map(({ item }) => [item.itemId, true])) }));
              setQuantities(old => ({ ...old, ...Object.fromEntries(combo.map(({ item, quantity }) => [item.itemId, String(quantity)])) }));
            }}>Chọn 1 combo đồ vải (1 ga / 2 vỏ gối / 2 khăn tắm)</button>}
            <table><thead><tr><th>Tên vật tư</th><th>Đơn vị</th><th>Số lượng</th><th>Chọn <input ref={selectAll} type="checkbox" aria-label="Chọn tất cả vật tư trong nhóm hiện tại"
              disabled={!selectable.length} checked={selectable.length > 0 && marked === selectable.length} onChange={e => {
                const checked = e.target.checked;
                setSelected(old => ({ ...old, ...Object.fromEntries(selectable.map(i => [i.itemId, checked])) }));
              }}/></th></tr></thead><tbody>
              {lines.map(i => <tr key={i.itemId}><td>{i.name}{i.blockedReason && <small role="status">{i.blockedReason}</small>}</td><td>{i.unit}</td><td>
                <input aria-label={`Số lượng ${i.name}`} type="number" min={i.classification === "REUSABLE" ? 1 : 0.0001} step={i.classification === "REUSABLE" ? 1 : 0.0001}
                  required={!!selected[i.itemId]} disabled={!selected[i.itemId] || i.selectable === false || i.categoryCode === "MAINTENANCE"} value={quantities[i.itemId] ?? "1"} onChange={e => setQuantities(old => ({ ...old, [i.itemId]: e.target.value }))}/>
                {i.selectable !== false && stockHint(i, selected[i.itemId] ? Number(quantities[i.itemId] ?? 1) : 0)}
              </td><td><input type="checkbox" aria-label={`Chọn ${i.name}`} disabled={i.selectable === false || i.categoryCode === "MAINTENANCE"} checked={!!selected[i.itemId]} onChange={e => setSelected(old => ({ ...old, [i.itemId]: e.target.checked }))}/></td></tr>)}
            </tbody></table>
            {maintenance ? <p role="status">Dành cho bộ phận bảo trì. Cần hỗ trợ: dùng Báo sự cố phòng tại công việc.</p> : !lines.length && <Empty>Nhóm này chưa có vật tư đủ điều kiện yêu cầu.</Empty>}
            <section aria-label="Vật tư đã chọn" className="personal-material-selection"><h3>Đã chọn {chosen.length} loại vật tư</h3>
              {chosen.map(i => <div key={i.itemId}><span>{purposes[i.purpose || "PERSONAL"]} · {i.name}: {quantities[i.itemId] ?? "1"} {i.unit}</span><button type="button" aria-label={`Bỏ ${i.name}`} onClick={() => setSelected(old => ({ ...old, [i.itemId]: false }))}>Bỏ</button></div>)}
            </section>
            {linenTypeControl}
            {hasLinen && <label>Người nhận yêu cầu đồ vải<select required value={linenRecipient} onChange={e => setLinenRecipient(e.target.value)}><option value="">Chọn thủ kho đang trong ca</option>{linenRecipients.map((u: Row) => <option key={u.userId} value={u.userId}>{u.fullName}</option>)}</select></label>}
            {hasRoom && <State {...roomOptions} retry={() => refresh(n => n + 1)}><label>Phòng thuộc công việc được giao<select required value={roomWork} onChange={e => setRoomWork(e.target.value)}><option value="">Chọn công việc/phòng</option>{roomOptions.data?.map((r: Row) => <option key={r.workId} value={r.workId}>Phòng {r.code} · #{r.workId}</option>)}</select></label><small>Gửi thẳng hàng đợi thủ kho duyệt và xuất vào phòng.</small>{!roomOptions.loading && !roomOptions.error && !roomOptions.data?.length && <p>Chưa có công việc/phòng được giao hợp lệ trong ca.</p>}</State>}
            {hasLinen && <p role="status">Thủ kho duyệt và cấp đồ vải theo phiếu. Xác nhận số lượng khi nhận đồ.</p>}
            {invalidSelection && <p role="alert">Một vật tư đã chọn không còn khả dụng. Bỏ lựa chọn hoặc tải lại vật tư trước khi gửi.</p>}
            <label>Lý do yêu cầu<textarea required maxLength={2000} value={reason} onChange={e => setReason(e.target.value)}/></label>
          </fieldset>}
          {!submitted && hasLinen && !linenRecipients.some((u: Row) => String(u.userId) === linenRecipient) && (
            <p role="status">{coordination?.linenConfigured && !selectedLinenType
              ? "Chọn loại yêu cầu đồ vải trước khi chọn thủ kho."
              : linenRecipients.length ? "Chọn thủ kho đang trong ca tại ô Người nhận yêu cầu đồ vải để gửi."
              : "Chưa có thủ kho đang trong ca để nhận yêu cầu. Phiếu chưa gửi. Tải lại khi thủ kho bắt đầu ca."}</p>
          )}
          {!submitted && hasRoom && !roomWork && <p role="status">Chọn phòng thuộc công việc được giao để gửi.</p>}
          {submitted && !pending && <p role="status">Chưa rõ kết quả: thử lại giữ nguyên nội dung và mã yêu cầu. Kiểm tra lịch sử trước khi tạo yêu cầu khác.</p>}
          <div className="personal-material-actions">
            <button type="button" disabled={pending} onClick={close}>Hủy</button>
            {(error || (hasLinen && !linenRecipients.length)) && !submitted && <button type="button" onClick={() => { setError(""); refresh(n => n + 1); }}>Tải lại vật tư</button>}
            <button type="submit" className="primary" disabled={!canSubmit}>{pending ? "Đang gửi…" : submitted ? "Thử gửi lại" : "Gửi yêu cầu"}</button>
          </div>
        </form>
      </State>
      {error && <AlertPopup tone="error">{error}</AlertPopup>}
    </div>
  </Dialog>;
}
