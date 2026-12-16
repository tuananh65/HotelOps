import { useRef, useState } from "react";
import { action, api, ApiError, type Row } from "./api";
import { AlertPopup } from "./alert-popup";
import { ConfirmPopup } from "./ui";
import { supplyMessage } from "./supply-api";

export default function ConfirmPersonalIssue({
  doc,
  allowed,
  saved,
  linen = false,
}: {
  doc: Row;
  allowed: boolean;
  saved: () => void;
  linen?: boolean;
}) {
  const [payload, setPayload] = useState<ReturnType<typeof action> | null>(
    null,
  );
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  async function confirm() {
    if (!payload || locked.current) return;
    locked.current = true;
    setPending(true);
    setError("");
    try {
      await api(`documents/${doc.documentId}/actions/confirm-issue`, payload);
      setPayload(null);
      window.dispatchEvent(new Event("compact:materials-changed"));
      saved();
    } catch (error) {
      const shortage =
        error instanceof ApiError &&
        ["STOCK_INSUFFICIENT", "BATCH_AVAILABLE_INSUFFICIENT"].includes(
          error.code.split(":")[0],
        );
      setError(
        shortage
          ? "Kho không đủ vật tư khả dụng để xuất. Kiểm tra tồn kho và lô hàng trước khi thử lại."
          : supplyMessage(error),
      );
    } finally {
      locked.current = false;
      setPending(false);
    }
  }
  return (
    <>
      {allowed && (
        <button
          className="primary"
          onClick={() => {
            setError("");
            setPayload(action(doc.rowVersion));
          }}
        >
          {linen ? "Xác nhận bàn giao đồ vải sạch" : "Xác nhận xuất kho"}
        </button>
      )}
      {payload && (
        <ConfirmPopup
          title={linen ? "Xác nhận bàn giao đồ vải sạch" : "Xác nhận xuất kho"}
          pending={pending}
          cancel={() => {
            if (!locked.current) setPayload(null);
          }}
          confirm={confirm}
        >
          <p>
            Xuất toàn bộ lượng đã duyệt, trừ tồn kho và cộng ngay vào vật tư của
            nhân viên trong ca.
          </p>
          {error && <AlertPopup tone="error">{error}</AlertPopup>}
        </ConfirmPopup>
      )}
    </>
  );
}
