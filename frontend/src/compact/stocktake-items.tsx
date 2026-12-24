import { useState } from "react";
import { matchesMaterial, searchText } from "./inventory-search";
import { api, message, type Row } from "./api";
import { AlertPopup } from "./alert-popup";
import { Dialog, useQuery } from "./ui";

export function compareStocktakeItems(a: Row, b: Row) {
  const byCategory = (a.categoryName || "Chưa phân nhóm").localeCompare(b.categoryName || "Chưa phân nhóm", "vi");
  return byCategory || (a.name || "").localeCompare(b.name || "", "vi", { numeric: true });
}

export function StocktakeItems({
  doc,
  items,
  existing,
  close,
  saved,
}: {
  doc: Row;
  items: Row[];
  existing: Row[];
  close: () => void;
  saved: () => void;
}) {
  const [selected, setSelected] = useState<number[]>([]),
    [search, setSearch] = useState("");
  const [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const stock = useQuery<Row[]>(`insights/stock?branchId=${doc.branchId}`);
  const warehouse = (stock.data || []).filter(
    (row) => row.warehouseId === doc.sourceWarehouseId &&
      !existing.some((line) => line.itemId === row.itemId),
  );
  const [category, setCategory] = useState("");
  const categories = new Map(warehouse.map((row) => [
    String(row.categoryId ?? "other"), row.categoryName || "Chưa phân nhóm",
  ]));
  const groups = new Map(warehouse.map((row) => [row.itemId, row.categoryName]));
  const term = searchText(search);
  const choices = items.filter(
    (i) =>
      !existing.some((l) => l.itemId === i.itemId) &&
      (!category || warehouse.some((row) => row.itemId === i.itemId && String(row.categoryId ?? "other") === category)) &&
      matchesMaterial(term, i.name, i.code),
  ).map<Row>((item) => ({ ...item, categoryName: groups.get(item.itemId) })).sort(compareStocktakeItems);
  return (
    <Dialog title="Chọn vật tư kiểm kê" close={() => !pending && close()}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (pending || !selected.length) return;
          setPending(true);
          setError("");
          try {
            let version = doc.rowVersion;
            for (let offset = 0; offset < selected.length; offset += 100) {
              const result = await api(`documents/${doc.documentId}/stocktake-items`, {
                rowVersion: version,
                itemIds: selected.slice(offset, offset + 100),
              });
              version = result.fields.rowVersion;
            }
            saved();
          } catch (e) {
            setError(`${message(e)} Đóng và tải lại phiếu để kiểm tra các dòng đã thêm trước khi tiếp tục.`);
          } finally {
            setPending(false);
          }
        }}
      >
        <div className="toolbar">
          <button type="button" disabled={pending || !warehouse.length} onClick={() => {
            setCategory("");
            setSearch("");
            setSelected(warehouse.map((row) => row.itemId));
          }}>Nạp toàn bộ kho ({warehouse.length})</button>
          <label>Nhóm vật tư
            <select disabled={pending} value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Tất cả nhóm</option>
              {Array.from(categories, ([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          </label>
          <button type="button" disabled={pending || !category} onClick={() => {
            setSearch("");
            setSelected(warehouse.filter((row) => String(row.categoryId ?? "other") === category).map((row) => row.itemId));
          }}>Nạp theo nhóm</button>
          <button type="button" disabled={pending || !selected.length} onClick={() => setSelected([])}>Bỏ chọn</button>
        </div>
        {!!stock.error && <p role="alert">{message(stock.error)}</p>}
        <label>
          Tìm vật tư
          <input value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <div className="table-scroll">
          <table className="mobile-records">
            <thead>
              <tr>
                <th>Chọn</th>
                <th>Vật tư</th>
              </tr>
            </thead>
            <tbody>
              {choices.map((i) => (
                <tr key={i.itemId}>
                  <td data-label="Chọn">
                    <input
                      type="checkbox"
                      disabled={pending}
                      aria-label={`Chọn ${i.name}`}
                      checked={selected.includes(i.itemId)}
                      onChange={(e) =>
                        setSelected((old) =>
                          e.target.checked
                            ? [...old, i.itemId]
                            : old.filter((id) => id !== i.itemId),
                        )
                      }
                    />
                  </td>
                  <td data-label="Vật tư">
                    {i.code} · {i.name}
                    <small>{i.categoryName || "Chưa phân nhóm"}</small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {error && <AlertPopup>{error}</AlertPopup>}
        <div className="actions">
          <button
            className="primary"
            disabled={pending || !selected.length}
          >
            Thêm {selected.length} vật tư
          </button>
          <button type="button" disabled={pending} onClick={close}>
            Hủy
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function StocktakeCount({
  doc,
  line,
  pending,
  submit,
}: {
  doc: Row;
  line: Row;
  pending: boolean;
  submit: (path: string, body: Row, method?: string) => Promise<void>;
}) {
  const [value, setValue] = useState(String(line.countedQty ?? ""));
  return (
    <form
      className="toolbar"
      onSubmit={(e) => {
        e.preventDefault();
        if (pending || value === "" || Number(value) === line.countedQty) return;
        void submit(
          `documents/${doc.documentId}/lines/${line.lineId}`,
          {
            rowVersion: doc.rowVersion,
            itemId: line.itemId,
            unitId: line.unitId,
            quantity: line.actualQty,
            unitCost: null,
            sourceLineId: line.sourceLineId,
            countedQty: Number(value),
          },
          "PUT",
        );
      }}
    >
      <input
        aria-label="Số lượng thực đếm"
        type="number"
        min="0"
        step="0.000001"
        required
        disabled={pending}
        onBlur={(event) => {
          if (event.currentTarget.validity.valid) event.currentTarget.form?.requestSubmit();
        }}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <button
        disabled={pending || value === "" || Number(value) === line.countedQty}
      >
        Lưu
      </button>
    </form>
  );
}
