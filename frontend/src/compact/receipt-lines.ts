import type { Row } from "./api";

export type ReceiptSelection = Record<
  number,
  { quantity: string; expiresOn: string }
>;
export type ReceiptLine = {
  itemId: number;
  unitId: number;
  quantity: number;
  expiresOn: string | null;
};

export function receiptQuantity(value: string): number | null {
  const text = value.trim();
  if (!/^\d+(?:[.,]\d{1,6})?$/.test(text)) return null;
  const quantity = Number(text.replace(",", "."));
  return Number.isFinite(quantity) &&
    quantity > 0 &&
    quantity < 1e13
    ? quantity
    : null;
}

export function receiptDate(value: string): string | null {
  if (!value.trim()) return "";
  let text = value.trim();
  const local = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (local)
    text = `${local[3]}-${local[2].padStart(2, "0")}-${local[1].padStart(2, "0")}`;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text.startsWith("0000")) return null;
  const date = new Date(`${text}T00:00:00Z`);
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === text
    ? text
    : null;
}

export function receiptLines(
  selected: ReceiptSelection,
  items: Row[],
): ReceiptLine[] | null {
  const lines: ReceiptLine[] = [];
  for (const [id, entry] of Object.entries(selected)) {
    const item = items.find(
      (candidate) =>
        candidate.itemId === Number(id) && candidate.isActive !== false,
    );
    const quantity = receiptQuantity(entry.quantity);
    const expiresOn = receiptDate(entry.expiresOn);
    if (!item || !item.baseUnitId || quantity === null || expiresOn === null)
      return null;
    lines.push({
      itemId: item.itemId,
      unitId: item.baseUnitId,
      quantity,
      expiresOn: expiresOn || null,
    });
  }
  return lines.length ? lines : null;
}
