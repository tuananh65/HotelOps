import { useState } from "react";
import { api, ApiError, message, timestamp, type Row } from "./api";
import { EvidencePhoto } from "./cleaning-completion-report";
import { AlertPopup } from "./alert-popup";
import { Badge, State, useQuery, Empty, Dialog, label } from "./ui";

export function ReplacementPanel({
  id,
  showHistory,
  showReport = true,
  onSaved,
  installation = false,
}: {
  id: number;
  showHistory: boolean;
  /** Off where the technician's report is already on screen. */
  showReport?: boolean;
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
  return (
    <section className="panel">
      <h3>Đề xuất thay mới thiết bị</h3>
      <State {...q}>
        {d && (
          <>
            <p><Badge value={d.state} text={d.state === "NONE" ? "Chưa có đề xuất" : undefined} /></p>
            {!!d.assetNames?.length && (
              <p>Thiết bị cần thay: <strong>{d.assetNames.join(", ")}</strong></p>
            )}
            {showReport && d.technicianReason && (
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
            {!showHistory && d.state === "REPLACEMENT_REJECTED" && (d.rejectionReason ?? d.history.at(-1)?.reason) && (
              <p>Lý do từ chối: {d.rejectionReason ?? d.history.at(-1)?.reason}</p>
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
                  <strong>{label(h.eventType)}</strong>
                  <small>{[h.actor, timestamp(h.occurredAt)].filter(Boolean).join(" · ")}</small>
                  {h.reason && <p>{h.reason}</p>}
                  {snapshot.Plan && <p>Phương án: {snapshot.Plan}</p>}
                  {snapshot.PurchaseDocumentNumber && snapshot.PurchaseCostVnd && (
                    <p>
                      Nhà cung cấp: {snapshot.SupplierName}
                      <br />
                      Chi phí: {snapshot.PurchaseCostVnd.toLocaleString("vi-VN")} VND
                      <br />
                      Chứng từ mua: {snapshot.PurchaseDocumentNumber}
                    </p>
                  )}
                  {(snapshot.PreviousSerialNumber !== snapshot.SerialNumber || snapshot.PreviousWarrantyUntil !== snapshot.WarrantyUntil) && (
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
                  if (button.value === "reject" && !value("reason"))
                    return setError("Nhập lý do từ chối.");
                  const body = retry ?? {
                    rowVersion: d.rowVersion,
                    operationKey: crypto.randomUUID(),
                    reason: form.get("reason"),
                    plan: form.get("plan"),
                    ...(purchase ? { assetRowVersion: d.assetRowVersion } : {}),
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
                      setError("Chưa xác định được kết quả. Vui lòng thử lại.");
                      return;
                    }
                    setRetry(null);
                    setError(message(error));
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
              {w.title} · <Badge value={w.status} />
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
