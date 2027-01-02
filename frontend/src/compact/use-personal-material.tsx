import { remainderRange } from "./whole-number";
import { useRef, useState } from "react";
import { api, ApiError } from "./api";
import { AlertPopup } from "./alert-popup";
import { ConfirmationActions, Dialog } from "./ui";
import {
  supplyMessage,
  supplyQuantity,
  type SupplyBalance,
} from "./supply-api";

export default function UsePersonalMaterial({
  balance,
  close,
  saved,
}: {
  balance: SupplyBalance;
  close: () => void;
  saved: () => void;
}) {
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [frozen, setFrozen] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const payload = useRef<{
    rowVersion: string;
    operationKey: string;
    quantity: number;
    note: string | null;
  } | null>(null);
  return (
    <Dialog
      title={`Ghi nhận sử dụng · ${balance.name}`}
      close={() => {
        if (!locked.current) close();
      }}
    >
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (locked.current) return;
          const value = Number(quantity);
          if (
            !payload.current &&
            (!Number.isFinite(value) || value <= 0 || value > balance.available)
          ) {
            setError(
              "Số lượng sử dụng phải lớn hơn 0 và không vượt lượng khả dụng.",
            );
            return;
          }
          payload.current ??= {
            rowVersion: balance.rowVersion,
            operationKey: crypto.randomUUID(),
            quantity: value,
            note: note.trim() || null,
          };
          locked.current = true;
          setPending(true);
          setFrozen(true);
          setError("");
          try {
            await api(
              `supplies/balances/${balance.balanceId}/use`,
              payload.current,
            );
            window.dispatchEvent(new Event("compact:materials-changed"));
            saved();
          } catch (error) {
            setError(supplyMessage(error));
            if (
              error instanceof ApiError &&
              error.status >= 400 &&
              error.status < 500
            ) {
              payload.current = null;
              setFrozen(false);
            }
          } finally {
            locked.current = false;
            setPending(false);
          }
        }}
      >
        <p>
          Có thể sử dụng: {supplyQuantity(balance.available)}. Ghi nhận sẽ giảm
          lượng vật tư còn giữ.
        </p>
        <label>
          Số lượng đã dùng
          <input
            type="number"
            required
            {...remainderRange(balance.available)}
            value={quantity}
            disabled={frozen}
            onChange={(event) => setQuantity(event.target.value)}
          />
        </label>
        <label>
          Ghi chú
          <textarea
            maxLength={2000}
            value={note}
            disabled={frozen}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        {frozen && !pending && (
          <p>
            Chưa xác định kết quả. Xác nhận lại sẽ gửi đúng số lượng đã nhập,
            tránh ghi nhận hai lần.
          </p>
        )}
        <ConfirmationActions pending={pending} cancel={close} />
        {error && <AlertPopup tone="error">{error}</AlertPopup>}
      </form>
    </Dialog>
  );
}
