export const documentNames: Record<string, string> = {
  RECEIPT: "Nhập kho",
  ISSUE: "Xuất kho",
  RETURN: "Trả vật tư",
  TRANSFER: "Chuyển kho",
  TRANSFER_RECEIPT: "Nhận chuyển kho",
  TRANSFER_REQUEST: "Đề nghị chuyển kho",
  MATERIAL_REQUEST: "Yêu cầu vật tư",
  STOCKTAKE: "Kiểm kê",
  ADJUSTMENT: "Điều chỉnh",
  REVERSAL: "Đảo giao dịch",
  REPLENISHMENT: "Bổ sung vật tư",
  REUSABLE_ISSUE: "Bàn giao vật tư tái sử dụng",
  REUSABLE_RETURN: "Thu hồi vật tư tái sử dụng",
};
export function documentNumber(doc: Record<string, any>) {
  return !doc.documentNo || /^[a-f0-9]{32}$/i.test(doc.documentNo)
    ? `#${doc.documentId}`
    : doc.documentNo;
}
const eventNames: Record<string, string> = {
  BATCH_ADJUSTMENT_SELECTED: "Đã chọn lô điều chỉnh",
  SUBMIT: "Đã gửi duyệt",
  CANCEL: "Đã hủy phiếu",
  REJECT: "Đã từ chối",
  "REQUEST-INFORMATION": "Đề nghị bổ sung thông tin",
  ISSUE_CONFIRMED: "Đã xác nhận cấp phát",
  CLOSE: "Đã đóng phiếu",
};
export function inventoryEvents(rows: Record<string, any>[]) {
  return rows.map((row) => ({ ...row, eventType: eventNames[row.eventType] || row.eventType }));
}

export const documentTitle = (doc: Record<string, any>) => {
  if (doc.kind === "RECEIPT")
    return [documentNames.RECEIPT, documentNumber(doc), doc.supplierName || doc.reason].filter(Boolean).join(" · ");
  if (doc.kind === "MATERIAL_REQUEST" && doc.requester)
    return [doc.requester, doc.shiftName, documentNumber(doc)].filter(Boolean).join(" · ");
  return `${documentNames[doc.kind] || "Chứng từ"}${doc.supplierName ? ` · ${doc.supplierName}` : doc.reason ? ` · ${doc.reason}` : ` #${doc.documentId}`}`;
};
export const documentPermission: Record<string, string> = {
  RECEIPT: "STOCK_RECEIPT_POST",
  ISSUE: "STOCK_ISSUE_POST",
  RETURN: "STOCK_RETURN_POST",
  TRANSFER: "STOCK_TRANSFER_POST",
  TRANSFER_RECEIPT: "STOCK_TRANSFER_POST",
  TRANSFER_REQUEST: "STOCK_TRANSFER_POST",
  MATERIAL_REQUEST: "MR_CREATE",
  STOCKTAKE: "STOCKTAKE_PERFORM",
  ADJUSTMENT: "STOCK_ADJUST_POST",
  REVERSAL: "STOCK_REVERSE",
  REPLENISHMENT: "REPLENISHMENT_CREATE",
};
export function documentRoute(kind: string) {
  return kind === "MATERIAL_REQUEST"
    ? "fulfillment"
    : kind === "REPLENISHMENT"
      ? "replenishment"
      : ["STOCKTAKE", "ADJUSTMENT", "REVERSAL"].includes(kind)
        ? "stocktaking"
        : "transactions";
}
export const documentHref = (doc: Record<string, any>) =>
  `#${documentRoute(doc.kind)}?kind=${doc.kind}&id=${doc.documentId}`;
export const inventoryGroups = {
  transactions: ["RECEIPT", "ISSUE", "RETURN", "TRANSFER", "TRANSFER_RECEIPT"],
  fulfillment: ["MATERIAL_REQUEST"],
  stocktaking: ["STOCKTAKE", "ADJUSTMENT", "REVERSAL"],
  replenishment: ["REPLENISHMENT"],
  history: Object.keys(documentNames),
};
export type InventoryGroup = keyof typeof inventoryGroups;
