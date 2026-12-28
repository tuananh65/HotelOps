import { useEffect, useState } from "react";
import { matchesMaterial, searchText } from "./inventory-search";
import { api, message, timestamp, type Row } from "./api";
import { useAuth } from "./auth";
import { canViewDetailHistory } from "./detail-history";
import { calendarDate, instant } from "./date-display";
import { Badge, Dialog, Empty, Pager, State, useQuery } from "./ui";
import { AlertPopup } from "./alert-popup";
import LocalDateTimeField from "./local-date-time-field";
import "./inventory-button-colors.css";

function receiptMinute(value?: string) {
  if (!value) return "";
  return new Date(instant(value) + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

function receiptUtc(minute: string, original?: string) {
  // Keep SQL subsecond precision when only the batch metadata changed.
  if (original && minute === receiptMinute(original)) {
    const utcSeconds = new Date(instant(original)).toISOString().slice(0, 19);
    const fraction = original.match(/\.\d+/)?.[0] ?? "";
    return utcSeconds + fraction + "Z";
  }
  return new Date(minute + "+07:00").toISOString();
}

const classes: Record<string, string> = {
  CONSUMABLE: "Tiêu hao",
  REUSABLE: "Tái sử dụng",
  ASSET: "Tài sản",
  UNCLASSIFIED: "Chưa phân loại",
};
const statuses: Record<string, string> = {
  READY: "Đã xác minh",
  LEGACY_REVIEW: "Cần đối soát dữ liệu cũ",
  QUARANTINED: "Cách ly / chờ xác minh",
  EXPIRED: "Hết hạn",
};
const expiry: Record<string, string> = {
  REQUIRED: "Bắt buộc hạn dùng (FEFO)",
  NONE: "Không có hạn dùng (FIFO)",
  UNKNOWN: "Chưa xác định — chưa được cấp",
};
export default function InventoryLifecycle({
  branch,
  configuration = false,
}: {
  branch: number;
  configuration?: boolean;
}) {
  const { can, profile } = useAuth();
  const [revision, bump] = useState(0),
    [edit, setEdit] = useState<Row | null>(null),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const [page, setPage] = useState(1),
    [search, setSearch] = useState("");
  const [history, setHistory] = useState<Row | null>(null),
    [historyPage, setHistoryPage] = useState(1);
  const [notice, setNotice] = useState<{
    text: string;
    sequence: number;
  } | null>(null);
  useEffect(() => {
    setPage(1);
    setSearch("");
    setEdit(null);
    setHistory(null);
    setError("");
  }, [branch, configuration]);
  const query = useQuery(
    `inventory-lifecycle/${configuration ? "profiles" : "batches"}?branchId=${branch}${configuration ? "" : `&page=${page}&pageSize=25&search=${encodeURIComponent(search)}`}`,
    revision,
  );
  const showHistory = !configuration && canViewDetailHistory(profile.roles, branch);
  const historyQuery = useQuery(
    showHistory && history
      ? `inventory-lifecycle/batches/${history.batchId}/history?page=${historyPage}&pageSize=25`
      : null,
    revision,
  );
  const editable = configuration
    ? can("ROOM_SUPPLY_CONFIG", false) &&
      profile.roles.some(
        (r) => r.code === "OPERATION_MANAGER" && r.branchId === branch,
      )
    : can("INVENTORY_VIEW", false) &&
      profile.roles.some(
        (r) => r.code === "STOREKEEPER" && r.branchId === branch,
      );
  const term = searchText(search);
  const profiles: Row[] = configuration
    ? (query.data || []).filter((r: Row) =>
        matchesMaterial(term, r.name, r.code),
      )
    : [];
  const total = configuration ? profiles.length : query.data?.total || 0;
  const currentPage = configuration
    ? Math.min(page, Math.max(1, Math.ceil(total / 25)))
    : page;
  const rows: Row[] = configuration
    ? profiles.slice((currentPage - 1) * 25, currentPage * 25)
    : query.data?.items || [];
  useEffect(() => {
    if (
      !query.loading &&
      query.data &&
      !configuration &&
      page > Math.max(1, Math.ceil(total / 25))
    )
      setPage(Math.max(1, Math.ceil(total / 25)));
  }, [query.loading, query.data, configuration, page, total]);
  return (
    <section>
      <h2>
        {configuration
          ? "Phân loại và chính sách hạn dùng"
          : "Lô vật tư và hạn sử dụng"}
      </h2>
      {notice && (
        <AlertPopup key={notice.sequence} tone="success">
          {notice.text}
        </AlertPopup>
      )}
      <p>
        {configuration
          ? "Phân biệt tiêu hao, vật tư tái sử dụng và tài sản. Đổi loại hàng đã có giao dịch cần đối soát số dư."
          : "Chỉ lô đã xác minh, còn hạn và không bị cách ly mới được tính vào lượng có thể cấp. Lô cũ không tự được gán hạn dùng."}
      </p>
      <label>
        {configuration ? "Tìm vật tư" : "Tìm vật tư, mã lô hoặc kho"}
        <input
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </label>
      <State {...query}>
        <div className="table-scroll">
          <table className="mobile-records">
            <thead>
              <tr>
                <th>Vật tư</th>
                {configuration ? (
                  <>
                    <th>Phân loại</th>
                    <th>Hạn sử dụng</th>
                  </>
                ) : (
                  <>
                    <th>Lô / Kho</th>
                    <th>Hạn dùng</th>
                    <th>Tại kho / Có thể cấp</th>
                    <th>Nhân viên đang giữ</th>
                    <th>Trạng thái</th>
                  </>
                )}
                <th>Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.batchId || row.itemId}>
                  <td data-label="Vật tư">{row.name || row.item}</td>
                  {configuration ? (
                    <>
                      <td data-label="Phân loại">
                        {classes[row.classification]}
                      </td>
                      <td data-label="Hạn sử dụng">
                        {expiry[row.expiryPolicy]}
                      </td>
                    </>
                  ) : (
                    <>
                      <td data-label="Lô / Kho">
                        {row.lotNumber}
                        {row.warehouse && <small>{row.warehouse}</small>}
                        {row.receivedAt && <small>Nhập: {timestamp(row.receivedAt, false, "Asia/Ho_Chi_Minh")}</small>}
                      </td>
                      <td data-label="Hạn dùng">
                        {calendarDate(row.expiresOn) || "Chưa có"}
                        {row.expiring && <small>Sắp hết hạn</small>}
                      </td>
                      <td data-label="Tại kho / Có thể cấp">
                        {row.warehouseQuantity} / {row.available}
                      </td>
                      <td data-label="Nhân viên đang giữ">
                        {row.staffQuantity}
                      </td>
                      <td data-label="Trạng thái">
                        <Badge
                          value={row.expired ? "EXPIRED" : row.status}
                          text={row.expired ? statuses.EXPIRED : statuses[row.status]}
                        />
                      </td>
                    </>
                  )}
                  <td data-label="Thao tác">
                    {showHistory && (
                      <button
                        className="inventory-action inventory-history"
                        onClick={() => {
                          setHistory(row);
                          setHistoryPage(1);
                        }}
                      >
                        Lịch sử lô
                      </button>
                    )}
                    {editable && (
                      <button
                        className={
                          configuration
                            ? undefined
                            : "inventory-action inventory-verify"
                        }
                        onClick={() => {
                          setEdit(row);
                          setError("");
                        }}
                      >
                        {configuration ? "Cấu hình" : "Xác minh lô"}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <Empty>Không tìm thấy vật tư phù hợp.</Empty>}
        <Pager
          page={currentPage}
          total={total}
          pageSize={25}
          onPage={setPage}
        />
      </State>
      {showHistory && history && (
        <Dialog
          title={`Lịch sử lô ${history.lotNumber}`}
          close={() => setHistory(null)}
        >
          <p>{[history.item, history.warehouse].filter(Boolean).join(" · ")}</p>
          <State {...historyQuery}>
            <div className="table-scroll">
              <table className="mobile-records">
                <thead>
                  <tr>
                    <th>Thời điểm</th>
                    <th>Nơi ghi nhận</th>
                    <th>Số lượng</th>
                    <th>Tham chiếu</th>
                  </tr>
                </thead>
                <tbody>
                  {(historyQuery.data?.items || []).map((r: Row) => (
                    <tr key={r.entryId}>
                      <td data-label="Thời điểm">{timestamp(r.occurredAt)}</td>
                      <td data-label="Nơi ghi nhận">
                        {(
                          { WAREHOUSE: "Kho", STAFF: "Nhân viên" } as Record<
                            string,
                            string
                          >
                        )[r.kind] || r.kind}
                      </td>
                      <td data-label="Số lượng">{r.quantity}</td>
                      <td data-label="Tham chiếu">
                        {r.movementId
                          ? `Giao dịch kho #${r.movementId}`
                          : r.ledgerId
                            ? `Sổ vật tư #${r.ledgerId}`
                            : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {historyQuery.data?.total === 0 && (
              <Empty>Chưa có biến động của lô.</Empty>
            )}
            <Pager
              page={historyPage}
              total={historyQuery.data?.total || 0}
              pageSize={25}
              onPage={setHistoryPage}
            />
          </State>
        </Dialog>
      )}
      {edit && (
        <Dialog
          title={
            configuration
              ? `Cấu hình ${edit.name}`
              : `Xác minh ${edit.lotNumber}`
          }
          close={() => {
            if (!pending) setEdit(null);
          }}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (pending) return;
              setPending(true);
              setError("");
              setNotice(null);
              const f = new FormData(e.currentTarget);
              try {
                const body = configuration
                  ? {
                      branchId: branch,
                      itemId: edit.itemId,
                      rowVersion: edit.rowVersion,
                      classification: f.get("classification"),
                      expiryPolicy: f.get("expiryPolicy"),
                      reason: f.get("reason"),
                    }
                  : {
                      rowVersion: edit.rowVersion,
                      lotNumber: f.get("lotNumber"),
                      receivedAt: receiptUtc(String(f.get("receivedAt")), edit.receivedAt),
                      expiresOn: f.get("expiresOn") || null,
                      status: f.get("status"),
                      reason: f.get("reason"),
                    };
                const result = await api(
                  configuration
                    ? "inventory-lifecycle/profiles"
                    : `inventory-lifecycle/batches/${edit.batchId}`,
                  body,
                  "PUT",
                );
                if (!configuration && result.status !== edit.status)
                  setNotice({
                    text: `${edit.item} · ${body.lotNumber}: đã đổi trạng thái từ “${statuses[edit.status] || edit.status}” sang “${statuses[result.status] || result.status}”.`,
                    sequence: revision + 1,
                  });
                setEdit(null);
                bump((x) => x + 1);
              } catch (error) {
                setError(message(error));
              } finally {
                setPending(false);
              }
            }}
          >
            {configuration ? (
              <>
                <label>
                  Phân loại
                  <select
                    name="classification"
                    defaultValue={edit.classification}
                  >
                    {Object.entries(classes).map(([code, label]) => (
                      <option key={code} value={code}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Chính sách hạn dùng
                  <select name="expiryPolicy" defaultValue={edit.expiryPolicy}>
                    {Object.entries(expiry).map(([code, label]) => (
                      <option key={code} value={code}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <>
                <label>
                  Mã lô thực tế
                  <input
                    name="lotNumber"
                    required
                    maxLength={100}
                    defaultValue={edit.lotNumber}
                  />
                </label>
                <LocalDateTimeField
                  label="Thời điểm nhập thực tế"
                  name="receivedAt"
                  required
                  defaultValue={receiptMinute(edit.receivedAt)}
                />
                <label>
                  Hạn dùng
                  <input
                    name="expiresOn"
                    type="date"
                    required={edit.expiryPolicy === "REQUIRED"}
                    defaultValue={edit.expiresOn || ""}
                  />
                </label>
                <label>
                  Trạng thái
                  <select
                    name="status"
                    defaultValue={
                      edit.status === "LEGACY_REVIEW"
                        ? "QUARANTINED"
                        : edit.status
                    }
                  >
                    <option value="READY">Đã xác minh, được cấp</option>
                    <option value="QUARANTINED">Cách ly</option>
                    <option value="EXPIRED">Hết hạn</option>
                  </select>
                </label>
              </>
            )}
            <label>
              Căn cứ xác minh / lý do
              <textarea name="reason" required maxLength={2000} />
            </label>
            <button className="primary" disabled={pending}>
              Lưu
            </button>
          </form>
          {error && <AlertPopup>{error}</AlertPopup>}
        </Dialog>
      )}
    </section>
  );
}
