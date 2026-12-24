import { useEffect, useMemo, useRef, useState } from "react";
import type { Row } from "./api";
import { matchesMaterial, searchText } from "./inventory-search";
import {
  applyReceiptImport,
  checkReceiptImport,
  readReceiptWorkbook,
  type ReceiptImportSheet,
} from "./receipt-excel";
import {
  receiptDate,
  receiptQuantity,
  type ReceiptSelection,
} from "./receipt-lines";
import "./receipt-materials.css";

type Props = {
  items: Row[];
  references: Row[];
  selected: ReceiptSelection;
  onChange: (selection: ReceiptSelection) => void;
  disabled?: boolean;
  onImportStateChange: (pending: boolean) => void;
};

export default function ReceiptMaterialChecklist({
  items,
  references,
  selected,
  onChange,
  disabled = false,
  onImportStateChange,
}: Props) {
  const [search, setSearch] = useState("");
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [sheets, setSheets] = useState<ReceiptImportSheet[]>([]);
  const [sheetIndex, setSheetIndex] = useState(0);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const readId = useRef(0);
  useEffect(
    () => () => {
      readId.current += 1;
    },
    [],
  );
  const choices = items.filter((item) => item.isActive !== false);
  const entries = Object.keys(selected);
  const current = sheets[sheetIndex];
  const checked = useMemo(
    () => checkReceiptImport(current?.rows ?? [], choices, selected),
    [current, items, selected],
  );
  const errorCount = checked.filter((row) => row.errors.length).length;
  const term = searchText(search);
  const filtered = choices.filter(
    (item) =>
      (!selectedOnly || selected[item.itemId]) &&
      matchesMaterial(term, item.name, item.code),
  );
  const blocked = disabled || reading;

  async function readFile(file: File) {
    const id = ++readId.current;
    setError("");
    setNotice("");
    if (!/\.xlsx$/i.test(file.name)) {
      setError("Chỉ nhận tệp Excel .xlsx.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Tệp Excel tối đa 10 MB. Chia tệp thành các phần nhỏ hơn.");
      return;
    }
    setReading(true);
    onImportStateChange(true);
    try {
      const next = await readReceiptWorkbook(await file.arrayBuffer());
      if (id !== readId.current) return;
      setSheets(next);
      setSheetIndex(next.findIndex(sheet => sheet.rows.length > 0));
    } catch (e) {
      if (id !== readId.current) return;
      setError(e instanceof Error ? e.message : "Không đọc được tệp Excel.");
      onImportStateChange(sheets.length > 0);
    } finally {
      if (id === readId.current) setReading(false);
    }
  }

  function closePreview() {
    setSheets([]);
    setError("");
    onImportStateChange(false);
  }

  function editRow(
    rowNumber: number,
    field: "code" | "name" | "quantity" | "expiresOn",
    value: string,
  ) {
    setSheets((old) =>
      old.map((sheet, index) =>
        index !== sheetIndex
          ? sheet
          : {
              ...sheet,
              rows: sheet.rows.map((row) =>
                row.rowNumber !== rowNumber ? row : { ...row, [field]: value },
              ),
            },
      ),
    );
  }

  function update(id: number, field: "quantity" | "expiresOn", value: string) {
    if (!selected[id]) return;
    onChange({ ...selected, [id]: { ...selected[id], [field]: value } });
  }

  return (
    <section className="receipt-materials" aria-label="Vật tư nhập kho">
      <div className="receipt-tools">
        <strong>
          Vật tư nhập kho{" "}
          <span className="receipt-count">Đã chọn {entries.length}</span>
        </strong>
        <button
          type="button"
          disabled={blocked}
          onClick={() => input.current?.click()}
        >
          {reading ? "Đang đọc Excel…" : "Nhập Excel .xlsx"}
        </button>
        <input
          ref={input}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden
          aria-label="Tệp Excel nhập kho"
          disabled={blocked}
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void readFile(file);
          }}
        />
      </div>
      <details className="receipt-help">
        <summary>Hướng dẫn nhập Excel</summary>
        <p>
          Dòng 1 đặt tên cột: <strong>Mã vật tư</strong> hoặc{" "}
          <strong>Tên vật tư</strong>, <strong>Số lượng</strong>,{" "}
          <strong>Hạn sử dụng</strong> (có thể để trống).
        </p>
        <p>
          Mỗi vật tư một dòng, dùng đơn vị cơ sở trong checklist. Số lượng phải
          lớn hơn 0; ngày dùng ô ngày Excel, dd/mm/yyyy hoặc yyyy-mm-dd. Dùng mã
          nếu nhiều vật tư trùng tên. Công thức phải được chuyển thành giá trị.
        </p>
        <p>
          Tệp tối đa 10 MB. Nếu có nhiều trang tính, chọn một trang để nhập; các
          trang còn lại không được tự gộp. Dữ liệu chỉ được đưa vào checklist
          sau khi bạn kiểm tra và áp dụng.
        </p>
      </details>
      {error && (
        <p className="receipt-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="receipt-note" role="status">
          {notice}
        </p>
      )}
      {current ? (
        <section aria-label="Xem trước Excel" className="receipt-preview">
          <div className="receipt-tools">
            <label>
              Trang tính
              <select
                value={sheetIndex}
                disabled={blocked}
                onChange={(event) => setSheetIndex(Number(event.target.value))}
              >
                {sheets.map((sheet, index) => (
                  <option key={sheet.name} value={index}>
                    {sheet.name}
                  </option>
                ))}
              </select>
            </label>
            <span role="status">
              {checked.length} dòng · {errorCount} dòng cần sửa
            </span>
          </div>
          {current.error ? <p className="receipt-error" role="alert">{current.error}</p> :
            <p className="receipt-note">Sửa hoặc bỏ các dòng sai trước khi áp dụng.</p>}
          <div className="receipt-table-scroll">
            <table className="receipt-table receipt-import-table">
              <thead>
                <tr>
                  <th>Dòng</th>
                  <th>Vật tư</th>
                  <th>Số lượng</th>
                  <th>Hạn sử dụng</th>
                  <th>Kiểm tra</th>
                </tr>
              </thead>
              <tbody>
                {checked.map((row) => (
                  <tr key={row.rowNumber} data-invalid={row.errors.length > 0}>
                    <td data-label="Dòng">{row.rowNumber}</td>
                    <td data-label="Vật tư">
                      <input
                        aria-label={`Mã vật tư dòng ${row.rowNumber}`}
                        placeholder="Mã vật tư"
                        value={row.code}
                        disabled={blocked}
                        onChange={(e) =>
                          editRow(row.rowNumber, "code", e.target.value)
                        }
                      />
                      <input
                        aria-label={`Tên vật tư dòng ${row.rowNumber}`}
                        placeholder="Tên vật tư"
                        value={row.name}
                        disabled={blocked}
                        onChange={(e) =>
                          editRow(row.rowNumber, "name", e.target.value)
                        }
                      />
                      {row.item && (
                        <small>
                          {row.item.name} ·{" "}
                          {
                            references.find(
                              (unit) =>
                                unit.referenceId === row.item!.baseUnitId,
                            )?.name
                          }
                        </small>
                      )}
                    </td>
                    <td data-label="Số lượng">
                      <input
                        inputMode="decimal"
                        aria-label={`Số lượng dòng ${row.rowNumber}`}
                        value={row.quantity}
                        disabled={blocked}
                        onChange={(e) =>
                          editRow(row.rowNumber, "quantity", e.target.value)
                        }
                      />
                    </td>
                    <td data-label="Hạn sử dụng">
                      <input
                        aria-label={`Hạn sử dụng dòng ${row.rowNumber}`}
                        placeholder="dd/mm/yyyy"
                        value={row.expiresOn}
                        disabled={blocked}
                        onChange={(e) =>
                          editRow(row.rowNumber, "expiresOn", e.target.value)
                        }
                      />
                    </td>
                    <td data-label="Kiểm tra">
                      {row.errors.length ? (
                        <ul className="receipt-error">
                          {row.errors.map((message) => (
                            <li key={message}>{message}</li>
                          ))}
                        </ul>
                      ) : (
                        <small>Hợp lệ</small>
                      )}
                      <button
                        type="button"
                        disabled={blocked}
                        aria-label={`Bỏ dòng ${row.rowNumber}`}
                        onClick={() =>
                          setSheets((old) =>
                            old.map((sheet, index) =>
                              index !== sheetIndex
                                ? sheet
                                : {
                                    ...sheet,
                                    rows: sheet.rows.filter(
                                      (entry) =>
                                        entry.rowNumber !== row.rowNumber,
                                    ),
                                  },
                            ),
                          )
                        }
                      >
                        Bỏ dòng
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="actions">
            <button
              type="button"
              className="primary"
              disabled={blocked || errorCount > 0 || !checked.length}
              onClick={() => {
                const next = applyReceiptImport(checked, selected);
                if (!next) return;
                onChange(next);
                setNotice(
                  `Đã đưa ${checked.length} vật tư vào checklist. Kiểm tra số lượng và hạn dùng trước khi lưu.`,
                );
                setSearch("");
                setSelectedOnly(true);
                closePreview();
              }}
            >
              Áp dụng {checked.length} dòng
            </button>
            <button type="button" disabled={blocked} onClick={closePreview}>
              Hủy nhập Excel
            </button>
          </div>
        </section>
      ) : (
        <>
          <div className="receipt-filters">
            <label>
              Tìm vật tư
              <input
                type="search"
                value={search}
                disabled={blocked}
                placeholder="Tên hoặc mã vật tư"
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
            <label className="receipt-check">
              <input
                type="checkbox"
                checked={selectedOnly}
                onChange={(e) => setSelectedOnly(e.target.checked)}
              />
              Chỉ xem đã chọn
            </label>
          </div>
          <div className="receipt-table-scroll">
            <table className="receipt-table">
              <thead>
                <tr>
                  <th>Chọn</th>
                  <th>Vật tư / đơn vị</th>
                  <th>Số lượng</th>
                  <th>Hạn sử dụng</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const entry = selected[item.itemId];
                  const quantity = entry
                    ? receiptQuantity(entry.quantity)
                    : null;
                  const dateInvalid =
                    entry && receiptDate(entry.expiresOn) === null;
                  return (
                    <tr key={item.itemId} data-selected={!!entry}>
                      <td data-label="Chọn">
                        <label className="receipt-check">
                          <input
                            type="checkbox"
                            aria-label={`Chọn ${item.name}`}
                            checked={!!entry}
                            disabled={blocked || !item.baseUnitId}
                            onChange={(e) => {
                              const next = { ...selected };
                              if (e.target.checked)
                                next[item.itemId] = {
                                  quantity: "1",
                                  expiresOn: "",
                                };
                              else delete next[item.itemId];
                              onChange(next);
                            }}
                          />
                        </label>
                      </td>
                      <td data-label="Vật tư / đơn vị">
                        <strong>{item.name}</strong>
                        <small>
                          {[
                            item.code,
                            references.find(
                              (unit) => unit.referenceId === item.baseUnitId,
                            )?.name,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </small>
                        {!item.baseUnitId && (
                          <small className="receipt-error">
                            Chưa có đơn vị cơ sở
                          </small>
                        )}
                      </td>
                      <td data-label="Số lượng">
                        <div className="receipt-quantity">
                          <button
                            type="button"
                            aria-label={`Giảm số lượng ${item.name}`}
                            disabled={
                              blocked ||
                              !entry ||
                              quantity === null ||
                              quantity <= 1
                            }
                            onClick={() =>
                              update(
                                item.itemId,
                                "quantity",
                                String(Math.round((quantity! - 1) * 1e6) / 1e6),
                              )
                            }
                          >
                            −
                          </button>
                          <input
                            aria-label={`Số lượng ${item.name}`}
                            type="number"
                            min="0.000001"
                            step="0.000001"
                            inputMode="decimal"
                            required={!!entry}
                            value={entry?.quantity ?? ""}
                            disabled={blocked || !entry}
                            aria-invalid={!!entry && quantity === null}
                            onChange={(e) =>
                              update(item.itemId, "quantity", e.target.value)
                            }
                          />
                          <button
                            type="button"
                            aria-label={`Tăng số lượng ${item.name}`}
                            disabled={blocked || !entry}
                            onClick={() =>
                              update(
                                item.itemId,
                                "quantity",
                                String(
                                  Math.round(((quantity ?? 0) + 1) * 1e6) / 1e6,
                                ),
                              )
                            }
                          >
                            +
                          </button>
                        </div>
                        {!!entry && quantity === null && (
                          <small className="receipt-error">
                            Nhập số lớn hơn 0, tối đa 6 chữ số thập phân.
                          </small>
                        )}
                      </td>
                      <td data-label="Hạn sử dụng">
                        <input
                          aria-label={`Hạn sử dụng ${item.name}`}
                          type="date"
                          min="0001-01-01"
                          max="9999-12-31"
                          value={entry?.expiresOn ?? ""}
                          disabled={blocked || !entry}
                          aria-invalid={!!dateInvalid}
                          onChange={(e) =>
                            update(item.itemId, "expiresOn", e.target.value)
                          }
                        />
                        {dateInvalid && (
                          <small className="receipt-error">
                            Ngày không hợp lệ.
                          </small>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {!filtered.length && (
            <p className="receipt-note">
              {!choices.length
                ? "Không còn vật tư để thêm. Sửa các dòng đã có trong chi tiết phiếu."
                : "Không có vật tư khớp bộ lọc."}
            </p>
          )}
        </>
      )}
    </section>
  );
}
