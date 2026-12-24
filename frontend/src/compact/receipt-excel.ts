import type { Row } from "./api";
import {
  receiptDate,
  receiptQuantity,
  type ReceiptSelection,
} from "./receipt-lines";

export type ReceiptImportRow = {
  rowNumber: number;
  code: string;
  name: string;
  quantity: string;
  expiresOn: string;
};
export type ReceiptImportSheet = { name: string; rows: ReceiptImportRow[]; error?: string };
export type CheckedReceiptImportRow = ReceiptImportRow & {
  item?: Row;
  errors: string[];
};

const identity = (value: string) =>
  value.normalize("NFC").trim().toLocaleLowerCase("vi");
const headerName = (value: string) =>
  identity(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ");

export function checkReceiptImport(
  rows: ReceiptImportRow[],
  items: Row[],
  selected: ReceiptSelection,
): CheckedReceiptImportRow[] {
  const active = items.filter((item) => item.isActive !== false);
  const checked = rows.map((row): CheckedReceiptImportRow => {
    const errors: string[] = [];
    const code = identity(row.code);
    const name = identity(row.name);
    let matches: Row[] = [];
    if (code)
      matches = active.filter(
        (item) => identity(String(item.code ?? "")) === code,
      );
    else if (name)
      matches = active.filter(
        (item) => identity(String(item.name ?? "")) === name,
      );
    else errors.push("Nhập mã hoặc tên vật tư.");
    if ((code || name) && !matches.length)
      errors.push("Không tìm thấy vật tư đang hoạt động.");
    if (matches.length > 1)
      errors.push(
        "Có nhiều vật tư trùng tên hoặc mã. Dùng mã vật tư duy nhất.",
      );
    const item = matches.length === 1 ? matches[0] : undefined;
    if (item && code && name && identity(String(item.name ?? "")) !== name)
      errors.push("Mã và tên không cùng một vật tư.");
    if (item && !item.baseUnitId) errors.push("Vật tư chưa có đơn vị cơ sở.");
    if (item && selected[item.itemId])
      errors.push(
        "Vật tư đã có trong checklist. Bỏ dòng này hoặc hủy nhập để sửa checklist.",
      );
    if (receiptQuantity(row.quantity) === null)
      errors.push("Số lượng phải lớn hơn 0, tối đa 6 chữ số thập phân.");
    if (receiptDate(row.expiresOn) === null)
      errors.push("Hạn sử dụng không hợp lệ; dùng dd/mm/yyyy hoặc yyyy-mm-dd.");
    return { ...row, item, errors };
  });
  const counts = new Map<number, number>();
  for (const row of checked) {
    if (row.item)
      counts.set(row.item.itemId, (counts.get(row.item.itemId) ?? 0) + 1);
  }
  return checked.map((row) => ({
    ...row,
    errors:
      row.item && counts.get(row.item.itemId)! > 1
        ? [
            ...row.errors,
            "Vật tư bị lặp trong tệp. Giữ một dòng và sửa số lượng nếu cần.",
          ]
        : row.errors,
  }));
}

export function applyReceiptImport(
  rows: CheckedReceiptImportRow[],
  selected: ReceiptSelection,
): ReceiptSelection | null {
  if (!rows.length || rows.some((row) => !row.item || row.errors.length))
    return null;
  const result = { ...selected };
  for (const row of rows) {
    if (result[row.item!.itemId]) return null;
    result[row.item!.itemId] = {
      quantity: String(receiptQuantity(row.quantity)),
      expiresOn: receiptDate(row.expiresOn)!,
    };
  }
  return result;
}

export async function readReceiptWorkbook(
  buffer: ArrayBuffer,
): Promise<ReceiptImportSheet[]> {
  const { default: ExcelJS } = await import("exceljs");
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer);
  } catch {
    throw new Error(
      "Không đọc được tệp .xlsx. Kiểm tra tệp Excel không hỏng hoặc được đặt mật khẩu.",
    );
  }
  const result: ReceiptImportSheet[] = [];
  workbook.eachSheet((sheet) => {
    if (sheet.rowCount === 0) return;
    const headers = new Map<string, number>();
    let headerError = "";
    sheet.getRow(1).eachCell((cell, column) => {
      const key = headerName(cell.text);
      if (!["ma vat tu", "ten vat tu", "so luong", "han su dung"].includes(key))
        return;
      if (headers.has(key))
        headerError = `Trang "${sheet.name}" có cột "${cell.text}" bị lặp.`;
      headers.set(key, column);
    });
    if (
      !headers.has("so luong") ||
      (!headers.has("ma vat tu") && !headers.has("ten vat tu"))
    )
      headerError = `Trang "${sheet.name}": dòng 1 cần cột Mã vật tư hoặc Tên vật tư, và Số lượng. Hạn sử dụng không bắt buộc.`;
    if (headerError) {
      result.push({ name: sheet.name, rows: [], error: headerError });
      return;
    }
    const rows: ReceiptImportRow[] = [];
    sheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const value = (key: string) => {
        const column = headers.get(key);
        if (!column) return "";
        const cell = row.getCell(column);
        if (cell.type === ExcelJS.ValueType.Formula)
          return "[Công thức: thay bằng giá trị]";
        if (cell.value instanceof Date) {
          return Number.isFinite(cell.value.getTime())
            ? cell.value.toISOString().slice(0, 10)
            : "[Ngày không hợp lệ]";
        }
        return cell.text.trim();
      };
      const data = {
        rowNumber,
        code: value("ma vat tu"),
        name: value("ten vat tu"),
        quantity: value("so luong"),
        expiresOn: value("han su dung"),
      };
      if ([data.code, data.name, data.quantity, data.expiresOn].some(Boolean))
        rows.push(data);
    });
    if (rows.length) result.push({ name: sheet.name, rows });
  });
  if (!result.some(sheet => sheet.rows.length))
    throw new Error(result[0]?.error || "Tệp Excel không có dòng vật tư để nhập.");
  return result;
}
