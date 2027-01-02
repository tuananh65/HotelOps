import { wholeStep } from "./whole-number";
import { useState } from "react";
import { api, ApiError, message, type Row } from "./api";
import { AlertPopup } from "./alert-popup";
import { calendarDate } from "./date-display";

export default function BatchAdjustment({
  document,
  plan,
  editable,
  changed,
}: {
  document: Row;
  plan: Row;
  editable: boolean;
  changed: () => void;
}) {
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  if (!plan?.lines?.length) return null;
  const selected = (line: number, batch: number) =>
    plan.selected?.find(
      (s: Row) =>
        (s.LineId ?? s.lineId) === line && (s.BatchId ?? s.batchId) === batch,
    )?.Quantity ??
    plan.selected?.find((s: Row) => s.lineId === line && s.batchId === batch)
      ?.quantity ??
    0;
  return (
    <section>
      <h3>Lô điều chỉnh giảm</h3>
      <p>
        Chọn đúng lô đã kiểm đếm hoặc cần hủy. Hàng hết hạn vẫn giữ trên sổ kho
        cho đến khi phiếu được duyệt độc lập và ghi sổ.
      </p>
      {plan.missingApprover && (
        <p role="alert">Chi nhánh chưa có quản lý vận hành khác người lập đủ quyền duyệt điều chỉnh giảm. Liên hệ quản trị viên để kiểm tra phân quyền.</p>
      )}
      <form
        key={document.rowVersion}
        onSubmit={async (e) => {
          e.preventDefault();
          if (pending) return;
          const data = new FormData(e.currentTarget);
          setPending(true);
          setError("");
          try {
            const lines = plan.lines
              .flatMap((l: Row) =>
                plan.batches
                  .filter((b: Row) => b.itemId === l.itemId)
                  .map((b: Row) => ({
                    lineId: l.lineId,
                    batchId: b.batchId,
                    quantity: Number(
                      data.get(`qty-${l.lineId}-${b.batchId}`) || 0,
                    ),
                  })),
              )
              .filter((l: Row) => l.quantity > 0);
            for (const line of plan.lines) {
              const total = lines
                .filter((entry: Row) => entry.lineId === line.lineId)
                .reduce((sum: number, entry: Row) => sum + entry.quantity, 0);
              if (Number(total.toFixed(6)) !== line.quantity) {
                setError(`${line.name} · Tổng các lô phải bằng số thiếu (${line.quantity}). Đã nhập ${Number(total.toFixed(6))}.`);
                return;
              }
            }
            await api(
              `documents/${document.documentId}/adjustment-batches`,
              {
                rowVersion: document.rowVersion,
                operationKey: crypto.randomUUID(),
                lines,
                reason: data.get("reason"),
              },
              "PUT",
            );
            changed();
          } catch (e) {
            const code = e instanceof ApiError ? e.code : "";
            const errors: Record<string, string> = {
              BATCH_STOCK_INSUFFICIENT: "Lượng giảm vượt tồn khả dụng của lô. Kiểm tra lại từng lô.",
              ADJUSTMENT_BATCH_TOTAL_MISMATCH: "Tổng các lô phải bằng số thiếu của từng vật tư. Tải lại phiếu để kiểm tra.",
              ADJUSTMENT_BATCH_PLAN_INVALID: "Kiểm tra số lượng và các lô đã chọn trước khi lưu.",
              ADJUSTMENT_PLAN_LOCKED: "Phiếu đã được xử lý. Tải lại để xem trạng thái mới.",
            };
            setError(errors[code] || message(e));
          } finally {
            setPending(false);
          }
        }}
      >
        {plan.lines.map((l: Row) => (
          <fieldset disabled={!editable || pending} key={l.lineId}>
            <legend>
              {l.name} — tổng cần giảm: {l.quantity}
            </legend>
            {plan.batches
              .filter((b: Row) => b.itemId === l.itemId)
              .map((b: Row) => (
                <label key={b.batchId}>
                  {b.lotNumber} · Hạn: {calendarDate(b.expiresOn) || "Chưa xác minh"} · Còn:{" "}
                  {b.available}
                  <input
                    name={`qty-${l.lineId}-${b.batchId}`}
                    type="number"
                    min="0"
                    max={b.available}
                    step={wholeStep(l.quantity)}
                    defaultValue={selected(l.lineId, b.batchId)}
                  />
                </label>
              ))}
          </fieldset>
        ))}
        {editable && (
          <>
            <label>
              Lý do / kết quả kiểm đếm
              <textarea name="reason" required maxLength={2000} />
            </label>
            <button disabled={pending}>Lưu các lô trước khi duyệt</button>
          </>
        )}
        {error && <AlertPopup>{error}</AlertPopup>}
      </form>
    </section>
  );
}
