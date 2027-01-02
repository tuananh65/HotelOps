import type { Row } from "./api";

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
  return !doc.documentNo || /^(?:RU-)?[a-f0-9]{32}$/i.test(doc.documentNo)
    ? `#${doc.documentId}`
    : doc.documentNo;
}

/** Code of the request a stock document was made for; one without a request keeps its own. */
export function requestNumber(doc: Record<string, any>) {
  if (doc.request) return documentNumber(doc.request);
  if (doc.kind === "STAFF_ISSUE") return doc.sourceDocumentId ? `#${doc.sourceDocumentId}` : "—";
  return documentNumber(doc);
}

/** Maintenance and start-of-shift requests name each step from the side of the person reading it. */
export const technicianMaterialLabels: Record<string, string> = {
  DRAFT: "Nháp",
  PENDING_APPROVAL: "Chờ duyệt",
  NEEDS_INFORMATION: "Cần bổ sung",
  APPROVED: "Chờ cấp đồ",
  FULLY_ISSUED: "Đã cấp, chờ nhận",
  COMPLETED: "Hoàn tất",
};
const storekeeperMaterialLabels: Record<string, string> = {
  ...technicianMaterialLabels,
  PENDING_APPROVAL: "Chờ xử lý",
  NEEDS_INFORMATION: "Chờ nhân viên bổ sung",
  APPROVED: "Cần soạn hàng",
  FULLY_ISSUED: "Đã xuất, chờ nhận",
};
export function materialStatusLabel(
  status: string,
  request: { initial?: boolean | null; workRequest?: boolean; awaitingReceipt?: boolean | null } | undefined,
  own = false,
) {
  if (!request?.workRequest && !request?.initial) return undefined;
  // Start-of-shift requests counted before the last step was recorded stay FULLY_ISSUED.
  if (!request.workRequest && status === "FULLY_ISSUED" && !request.awaitingReceipt)
    return request.awaitingReceipt === false ? technicianMaterialLabels.COMPLETED : undefined;
  return (own ? technicianMaterialLabels : storekeeperMaterialLabels)[status];
}
export function documentItemName(...sources: (Record<string, any> | undefined)[]) {
  for (const item of sources) {
    const name = item?.name?.trim();
    if (name && name !== item?.code) return name;
  }
  return "Chưa có tên vật tư";
}

export function materialRequestProgress(status: string, lines: Row[], fulfillment: Row[]) {
  const byLine = new Map(fulfillment.map(row => [row.lineId, row]));
  const progress = new Map<number, { issued: number; remaining: number }>();
  for (const line of lines) {
    const row = byLine.get(line.lineId);
    const factor = line.conversionFactor ?? row?.conversionFactor ?? 1;
    const issued = (row?.issuedBaseQty ?? 0) / factor;
    // The warehouse view measures the approved balance, which is zero before approval.
    const remaining = status === "PENDING_APPROVAL"
      ? Math.max(0, (line.requestedQty ?? line.actualQty ?? row?.requestedQty ?? 0) - issued)
      : (row?.missingBaseQty ?? 0) / factor;
    progress.set(line.lineId, { issued, remaining });
  }
  return progress;
}

export const documentTitle = (doc: Record<string, any>) => {
  if (["TRANSFER_REQUEST", "TRANSFER", "TRANSFER_RECEIPT"].includes(doc.kind))
    return [
      `${documentNames[doc.kind]} ${documentNumber(doc)}`,
      [doc.sourceWarehouse, doc.destinationWarehouse].filter(Boolean).join(" → "),
      doc.creator,
    ].filter(Boolean).join(" · ");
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
