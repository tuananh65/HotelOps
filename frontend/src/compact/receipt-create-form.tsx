import { useRef, useState } from "react";
import type { Row } from "./api";
import ReceiptMaterialChecklist from "./receipt-material-checklist";
import { receiptLines, type ReceiptSelection } from "./receipt-lines";

type Props = {
  branchId: number;
  options: Row;
  pending: boolean;
  cancel: () => void;
  submit: (path: string, body: Row, method?: string) => Promise<unknown>;
};

export default function ReceiptCreateForm({
  branchId,
  options,
  pending,
  cancel,
  submit,
}: Props) {
  const [operationKey] = useState(() => crypto.randomUUID());
  const [selected, setSelected] = useState<ReceiptSelection>({});
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const guard = useRef(false);
  const [destination, setDestination] = useState(
    options.warehouses.length === 1
      ? String(options.warehouses[0].warehouseId)
      : "",
  );
  const lines = receiptLines(selected, options.items);
  const tooMany = Object.keys(selected).length > 100;
  const disabled = pending || saving;
  const validWarehouse = options.warehouses.some(
    (warehouse: Row) => String(warehouse.warehouseId) === destination,
  );

  return (
    <form
      className="receipt-create-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (guard.current || disabled || importing || tooMany || !lines || !validWarehouse)
          return;
        const data = new FormData(event.currentTarget);
        const delivery = String(data.get("delivery") ?? "").trim();
        const note = String(data.get("reason") ?? "").trim();
        guard.current = true;
        setSaving(true);
        setError("");
        try {
          await submit("documents/receipts", {
            branchId,
            destinationWarehouseId: Number(destination),
            supplierName: String(data.get("supplierName") ?? "").trim() || null,
            reason: delivery
              ? [`Phiếu giao: ${delivery}`, note].filter(Boolean).join("\n")
              : note || null,
            operationKey,
            lines,
          });
        } catch (e) {
          setError(
            e instanceof Error
              ? e.message
              : "Chưa lưu được phiếu nhập. Dữ liệu đã nhập vẫn được giữ lại.",
          );
        } finally {
          guard.current = false;
          setSaving(false);
        }
      }}
    >
      <fieldset disabled={disabled} className="receipt-header-fields">
        <label>
          Kho nhận
          <select
            name="destinationWarehouseId"
            required
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
          >
            <option value="">Chọn kho</option>
            {options.warehouses.map((warehouse: Row) => (
              <option key={warehouse.warehouseId} value={warehouse.warehouseId}>
                {warehouse.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nhà cung cấp
          <input name="supplierName" maxLength={200} />
        </label>
        <label>
          Số phiếu giao (lưu trong ghi chú)
          <input name="delivery" maxLength={100} />
        </label>
        <label>
          Ghi chú
          <textarea name="reason" maxLength={1880} />
        </label>
      </fieldset>
      <ReceiptMaterialChecklist
        items={options.items}
        references={options.references}
        selected={selected}
        onChange={setSelected}
        disabled={disabled}
        onImportStateChange={setImporting}
      />
      <p className="receipt-note">
        Khi lưu, hệ thống ghi sổ một phiếu nhập kho cho tất cả vật tư đã chọn.
      </p>
      {tooMany && <p className="receipt-error" role="alert">Chọn tối đa 100 vật tư mỗi phiếu nhập.</p>}
      {error && (
        <p className="receipt-error" role="alert">
          {error}
        </p>
      )}
      <div className="actions">
        <button
          className="primary"
          disabled={disabled || importing || tooMany || !lines || !validWarehouse}
        >
          {disabled ? "Đang lưu…" : "Lưu phiếu nhập"}
        </button>
        <button type="button" disabled={disabled} onClick={cancel}>
          Hủy
        </button>
      </div>
    </form>
  );
}
