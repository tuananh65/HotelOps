import { useRef, useState } from "react";
import { api, message, type Row } from "./api";
import { Dialog } from "./ui";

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
  const [selected, setSelected] = useState<Record<number, string>>({});
  const [saved, setSaved] = useState<number[]>([]);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [uncertain, setUncertain] = useState(false);
  const guard = useRef(false);
  const version = useRef(doc.rowVersion);
  const choices = items.filter(
    (i) =>
      i.isActive !== false &&
      !existing.some((l) => l.itemId === i.itemId) &&
      !saved.includes(i.itemId),
  );
  const entries = Object.entries(selected);
  const invalid =
    !entries.length ||
    entries.some(
      ([, qty]) => !Number.isSafeInteger(Number(qty)) || Number(qty) < 1,
    );
  async function save() {
    if (guard.current || invalid || uncertain) return;
    guard.current = true;
    setBusy(true);
    setError("");
    try {
      for (const [id, quantity] of entries) {
        const item = items.find((i) => i.itemId === Number(id))!;
        const result = await api(`documents/${doc.documentId}/lines`, {
          rowVersion: version.current,
          itemId: item.itemId,
          unitId: item.baseUnitId,
          quantity: Number(quantity),
          unitCost: null,
          sourceLineId: null,
        });
        version.current = result.document.fields.rowVersion;
        setSaved((old) => [...old, item.itemId]);
        setSelected((old) => {
          const next = { ...old };
          delete next[item.itemId];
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
    <Dialog
      title="Chọn vật tư nhập kho"
      close={() => {
        if (!busy) close();
      }}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label>
          Tìm vật tư
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <div className="table-scroll">
          <table className="mobile-records">
            <thead>
              <tr>
                <th>Chọn</th>
                <th>Vật tư</th>
                <th>Số lượng</th>
              </tr>
            </thead>
            <tbody>
              {choices
                .filter((i) =>
                  `${i.name} ${i.code}`
                    .toLocaleLowerCase("vi")
                    .includes(search.toLocaleLowerCase("vi")),
                )
                .map((i) => (
                  <tr key={i.itemId}>
                    <td data-label="Chọn">
                      <input
                        type="checkbox"
                        disabled={busy || uncertain}
                        aria-label={`Chọn ${i.name}`}
                        checked={selected[i.itemId] !== undefined}
                        onChange={(e) =>
                          setSelected((old) => {
                            const next = { ...old };
                            if (e.target.checked) next[i.itemId] = "1";
                            else delete next[i.itemId];
                            return next;
                          })
                        }
                      />
                    </td>
                    <td data-label="Vật tư">
                      {i.name}
                      <small>
                        {
                          references.find((u) => u.referenceId === i.baseUnitId)
                            ?.name
                        }
                      </small>
                    </td>
                    <td data-label="Số lượng">
                      <input
                        aria-label={`Số lượng ${i.name}`}
                        type="number"
                        min="1"
                        step="1"
                        required={selected[i.itemId] !== undefined}
                        disabled={
                          busy || uncertain || selected[i.itemId] === undefined
                        }
                        value={selected[i.itemId] ?? ""}
                        onChange={(e) =>
                          setSelected((old) => ({
                            ...old,
                            [i.itemId]: e.target.value,
                          }))
                        }
                      />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
        {!choices.length && (
          <p>
            Đã thêm tất cả vật tư. Bạn có thể sửa số lượng trong chi tiết phiếu.
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="actions">
          <button className="primary" disabled={busy || invalid || uncertain}>
            Thêm {entries.length} vật tư
          </button>
          <button type="button" disabled={busy} onClick={close}>
            Đóng
          </button>
        </div>
      </form>
    </Dialog>
  );
}
