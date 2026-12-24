import { useState } from "react";
import { api, ApiError, message, timestamp, type Row } from "./api";
import { EvidencePhoto } from "./cleaning-completion-report";
import { AlertPopup } from "./alert-popup";
import { Badge, State, useQuery, Empty, Dialog } from "./ui";
const labels: Record<string, string> = {
  NONE: "Chưa có đề xuất",
  REPLACEMENT_PROPOSED: "Chờ giám sát xác nhận",
  REPLACEMENT_CONFIRMED: "Chờ OM xử lý",
  REPLACEMENT_APPROVED: "Đã đồng ý thay mới",
  REPLACEMENT_REJECTED: "Đề xuất bị từ chối",
  REPLACEMENT_INSTALLED: "Đã thay mới — chờ giám sát buồng phòng kiểm tra",
};

export function ReplacementPanel({
  id,
  showHistory,
  onSaved,
  installation = false,
}: {
  id: number;
  showHistory: boolean;
  onSaved?: () => void;
  installation?: boolean;
}) {
  const [revision, bump] = useState(0),
    [error, setError] = useState(""),
    [pending, setPending] = useState(false),
    [retry, setRetry] = useState<Row | null>(null),
    [rejecting, setRejecting] = useState(false),
    [approving, setApproving] = useState(false);
  const q = useQuery<Row>(`work/${id}/replacement`, revision);
  const d = q.data;
  const locked = pending || !!retry;
  return (
    <section className="panel">
      <h3>Đề xuất thay mới thiết bị</h3>
      <State {...q}>
        {d && (
          <>
            <p><Badge value={d.state} text={labels[d.state]} /></p>
            {d.technicianReason && (
              <section>
                <strong>Không sửa được — đề xuất thay</strong>
                <p>{d.technicianReason}</p>
                <small>{[d.technician, timestamp(d.reportedAt)].filter(Boolean).join(" · ")}</small>
                <div className="cleaning-photo-grid">
                  {d.photos?.map((attachmentId: number) => (
                    <EvidencePhoto key={attachmentId} file={{ attachmentId }} />
                  ))}
                </div>
              </section>
            )}
            {!showHistory && d.state === "REPLACEMENT_REJECTED" && d.history.at(-1)?.reason && (
              <p>Lý do từ chối: {d.history.at(-1).reason}</p>
            )}
            {showHistory && d.history.map((h: Row, index: number) => {
              let snapshot: Row = {};
              try {
                snapshot = JSON.parse(h.snapshotJson || "{}");
              } catch {
                /* Old history remains readable. */
              }
              return (
                <div key={index}>
                  <strong>{labels[h.eventType] || h.eventType}</strong>
                  <small>{[h.actor, timestamp(h.occurredAt)].filter(Boolean).join(" · ")}</small>
                  {h.reason && <p>{h.reason}</p>}
                  {snapshot.Plan && <p>Phương án: {snapshot.Plan}</p>}
                  {snapshot.PurchaseDocumentNumber && (
                    <p>
                      Nhà cung cấp: {snapshot.SupplierName}
                      <br />
                      Chi phí: {snapshot.PurchaseCostVnd.toLocaleString("vi-VN")} VND
                      <br />
                      Chứng từ mua: {snapshot.PurchaseDocumentNumber}
                    </p>
                  )}
                  {snapshot.AssetRowVersion && (
                    <p>
                      Số máy: {snapshot.PreviousSerialNumber || "Chưa ghi"} → {snapshot.SerialNumber || "Chưa ghi"}
                      <br />
                      Bảo hành đến: {snapshot.PreviousWarrantyUntil || "Chưa ghi"} → {snapshot.WarrantyUntil || "Chưa ghi"}
                    </p>
                  )}
                  {snapshot.ReplacementAssetId && (
                    <p>Đã ghi nhận tài sản thay thế.</p>
                  )}
                </div>
              );
            })}
            {error && <AlertPopup>{error}</AlertPopup>}
            {(d.canPropose || d.canConfirm || d.canDecide || d.canInstall) && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (pending) return;
                  const form = new FormData(e.currentTarget);
                  const button = (e.nativeEvent as SubmitEvent)
                    .submitter as HTMLButtonElement | null;
                  if (!button?.value || (button.value === "approve" && !approving)) return;
                  const value = (key: string) => String(form.get(key) ?? "").trim();
                  const purchase = button.value === "install" && d.assetRowVersion;
                  const purchaseCostVnd = Number(value("purchaseCostVnd"));
                  if (button.value === "reject" && !value("reason"))
                    return setError("Nhập lý do từ chối.");
                  if (purchase && !retry) {
                    if (!value("supplierName")) return setError("Nhập tên nhà cung cấp.");
                    if (!Number.isSafeInteger(purchaseCostVnd) || purchaseCostVnd <= 0)
                      return setError("Nhập chi phí mua bằng số nguyên dương (VND).");
                    if (!value("purchaseDocumentNumber")) return setError("Nhập mã hoặc số chứng từ mua.");
                    if (!value("reason")) return setError("Nhập ghi chú lắp đặt.");
                  }
                  const body = retry ?? {
                    rowVersion: d.rowVersion,
                    operationKey: crypto.randomUUID(),
                    reason: form.get("reason"),
                    plan: form.get("plan"),
                    ...(purchase ? {
                      assetRowVersion: d.assetRowVersion,
                      supplierName: value("supplierName"),
                      purchaseCostVnd,
                      purchaseDocumentNumber: value("purchaseDocumentNumber"),
                      serialNumber: value("serialNumber") || null,
                      warrantyUntil: form.get("warrantyUntil") || null,
                    } : {}),
                    replacementAssetId: form.get("asset") ? Number(form.get("asset")) : null,
                  };
                  setPending(true);
                  setError("");
                  try {
                    await api(`work/${id}/replacement/${button.value}`, body);
                    setRetry(null);
                    bump((x) => x + 1);
                    onSaved?.();
                    if (button.value === "approve")
                      location.hash = `assets?replacement=${id}`;
                  } catch (error) {
                    if (purchase && error instanceof ApiError && (!error.status || error.status >= 500)) {
                      setRetry(body);
                      setError("Chưa xác định được kết quả. Thử lại với thông tin đã gửi.");
                      return;
                    }
                    setRetry(null);
                    if (error instanceof ApiError && error.code === "INVALID_ASSET_WARRANTY")
                      setError("Hạn bảo hành phải từ ngày mua trở đi.");
                    else if (error instanceof ApiError && error.code === "DUPLICATE_ASSET_SERIAL")
                      setError("Số máy đã được đăng ký. Kiểm tra số máy của thiết bị mới.");
                    else setError(message(error));
                  } finally {
                    setPending(false);
                  }
                }}
              >
                {!d.canInstall && (!d.canDecide || rejecting) && (
                  <label>
                    {d.canPropose
                      ? "Kết luận không thể sửa / lý do đề xuất"
                      : d.canDecide
                        ? "Lý do từ chối"
                        : "Kết quả xử lý / lý do"}
                    <textarea
                      name="reason"
                      defaultValue={d.canPropose ? d.technicianReason : ""}
                      required
                      maxLength={2000}
                      disabled={pending}
                    />
                  </label>
                )}
                {d.canPropose && (
                  <label>
                    Phương án thay mới
                    <textarea
                      name="plan"
                      required
                      maxLength={2000}
                      disabled={pending}
                    />
                  </label>
                )}
                {d.canInstall && installation && d.assetRowVersion && (
                  <>
                    <label>
                      Nhà cung cấp
                      <input name="supplierName" required maxLength={200} disabled={locked} />
                    </label>
                    <label>
                      Chi phí mua (VND)
                      <input type="number" name="purchaseCostVnd" inputMode="numeric" required min={1} max={Number.MAX_SAFE_INTEGER} step={1} disabled={locked} />
                    </label>
                    <label>
                      Mã hoặc số chứng từ mua
                      <input name="purchaseDocumentNumber" required maxLength={100} disabled={locked} />
                    </label>
                    <label>
                      Số máy mới
                      <input name="serialNumber" maxLength={100} disabled={locked} />
                    </label>
                    <label>
                      Bảo hành đến
                      <input type="date" name="warrantyUntil" disabled={locked} />
                    </label>
                    <p>Để trống số máy hoặc hạn bảo hành để giữ thông tin hiện tại.</p>
                  </>
                )}
                {d.canInstall && installation && (
                  <label>
                    Ghi chú lắp đặt. Chỉ xác nhận khi đã nhận và lắp thiết bị.
                    <textarea name="reason" required maxLength={2000} disabled={locked} />
                  </label>
                )}
                <div className="actions">
                  {d.canPropose && (
                    <button value="propose" disabled={pending}>
                      Gửi OM yêu cầu thay thế
                    </button>
                  )}
                  {d.canConfirm && (
                    <button value="confirm" disabled={pending}>
                      Xác nhận, gửi OM
                    </button>
                  )}
                  {d.canDecide && !rejecting && !approving && (
                    <button type="button" className="primary" onClick={() => setApproving(true)} disabled={pending}>
                      Đồng ý thay mới
                    </button>
                  )}
                  {approving && d.canDecide && (
                    <>
                    <p>Xác nhận duyệt mua cho {d.title}? Ghi nhận lắp đặt riêng sau khi nhận hàng.</p>
                    <button type="button" className="back-navigation" disabled={pending} onClick={() => setApproving(false)}>Quay lại</button>
                    <button
                      value="approve"
                      className="primary"
                      disabled={pending}
                    >
                      Xác nhận duyệt mua
                    </button>
                    </>
                  )}
                  {d.canDecide && !rejecting && !approving ? (
                    <button
                      type="button"
                      className="danger"
                      onClick={() => setRejecting(true)}
                      disabled={pending}
                    >
                      Từ chối
                    </button>
                  ) : (
                    (d.canConfirm || (d.canDecide && rejecting)) && (
                      <button
                        value="reject"
                        className="danger"
                        disabled={pending}
                      >
                        Xác nhận từ chối
                      </button>
                    )
                  )}
                  {rejecting && (
                    <button
                      className="back-navigation"
                      type="button"
                      onClick={() => setRejecting(false)}
                      disabled={pending}
                    >
                      Quay lại
                    </button>
                  )}
                  {d.canInstall && installation && (
                    <button
                      value="install"
                      className="primary"
                      disabled={pending}
                    >
                      {retry ? "Thử lại xác nhận lắp đặt" : "Xác nhận đã thay và gửi kiểm tra"}
                    </button>
                  )}
                  {d.canInstall && !installation && (
                    <a
                      className="button-link"
                      href={`#assets?replacement=${id}`}
                    >
                      Mở tài sản để thay mới
                    </a>
                  )}
                </div>
              </form>
            )}
          </>
        )}
      </State>
    </section>
  );
}

export default function ReplacementQueue({ branch }: { branch: number }) {
  const [id, setId] = useState<number | null>(
      () =>
        Number(
          new URLSearchParams(location.hash.split("?")[1]).get("replacement"),
        ) || null,
    ),
    [revision, bump] = useState(0);
  const q = useQuery<Row[]>(`work/replacements?branchId=${branch}`, revision);
  return (
    <section className="panel">
      <h3>Đề xuất thay tài sản</h3>
      <State {...q}>
        {q.data?.length ? (
          q.data.map((w) => (
            <button key={w.workId} onClick={() => setId(w.workId)}>
              {w.title} · <Badge value={w.status} text={labels[w.status]} />
            </button>
          ))
        ) : (
          <Empty>Chưa có đề xuất được giám sát xác nhận.</Empty>
        )}
      </State>
      {id && (
        <Dialog title="Xử lý đề xuất thay tài sản" close={() => setId(null)}>
          <ReplacementPanel id={id} showHistory={false} onSaved={() => bump((x) => x + 1)} />
        </Dialog>
      )}
    </section>
  );
}
