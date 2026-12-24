import { useRef, useState } from "react";
import { api, message, type Row } from "./api";
import { Dialog } from "./ui";
import ReceiptMaterialChecklist from "./receipt-material-checklist";
import { receiptLines, type ReceiptSelection } from "./receipt-lines";

export default function ReceiptMaterialPicker({
  doc,
  items,
  references,
  existing,
  close,
  changed,
}: {
  doc: Row;
  items: Row[];
  references: Row[];
  existing: Row[];
  close: () => void;
  changed: () => void;
}) {
  const [selected, setSelected] = useState<ReceiptSelection>({});
  const [saved, setSaved] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const guard = useRef(false);
  const version = useRef(doc.rowVersion);
  const choices = items.filter(
    (item) =>
      item.isActive !== false &&
      !existing.some((line) => line.itemId === item.itemId) &&
      !saved.includes(item.itemId),
  );
  const lines = receiptLines(selected, choices);

  async function save() {
    if (guard.current || !lines || uncertain || importing) return;
    guard.current = true;
    setBusy(true);
    setError("");
    try {
      for (const line of lines) {
        const result = await api(`documents/${doc.documentId}/lines`, {
          rowVersion: version.current,
          ...line,
          unitCost: null,
          sourceLineId: null,
        });
        version.current = result.document.fields.rowVersion;
        setSaved((old) => [...old, line.itemId]);
        setSelected((old) => {
          const next = { ...old };
          delete next[line.itemId];
          return next;
        });
      }
      changed();
      close();
    } catch (e) {
      setUncertain(true);
      setError(
        `${message(e)} Những dòng đã lưu được giữ lại. Đóng và mở lại để kiểm tra dữ liệu trước khi thêm tiếp.`,
      );
      changed();
    } finally {
      guard.current = false;
      setBusy(false);
    }
  }

  return (
    <Dialog title="Chọn vật tư nhập kho" close={close} closeDisabled={busy}>
      <form
        className="receipt-picker-form"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <ReceiptMaterialChecklist
          items={choices}
          references={references}
          selected={selected}
          onChange={setSelected}
          disabled={busy || uncertain}
          onImportStateChange={setImporting}
        />
        {error && (
          <p className="receipt-error" role="alert">
            {error}
          </p>
        )}
        <div className="actions">
          <button
            className="primary"
            disabled={busy || !lines || uncertain || importing}
          >
            {busy ? "Đang lưu…" : `Thêm ${Object.keys(selected).length} vật tư`}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
