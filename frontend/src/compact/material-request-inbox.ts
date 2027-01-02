import { type Row } from "./api";
import { documentTitle, materialStatusLabel } from "./inventory-document-model";

export type MaterialRequestAccess = {
  userId: number;
  canCreate: boolean;
  canApprove: boolean;
  canFulfill: boolean;
};

/** Inbox projection only; document detail remains responsible for transactional actions. */
export function materialRequestInboxRow(
  document: Row,
  access: MaterialRequestAccess,
): Row {
  const owner = document.createdBy === access.userId;
  const rejected = ["REJECTED", "CANCELLED"].includes(document.status);
  const completed =
    !rejected &&
    (["COMPLETED", "REMAINDER_CLOSED"].includes(document.status) ||
      // The requester still has to count what the storekeeper handed over.
      (document.status === "FULLY_ISSUED" && !document.workRequest && !document.awaitingReceipt) ||
      !!document.closedAt);
  const preparing = ["DRAFT", "NEEDS_INFORMATION"].includes(document.status);
  const approving = document.status === "PENDING_APPROVAL";
  const fulfilling = ["APPROVED", "PARTIALLY_ISSUED"].includes(document.status);
  const statusLabels: Record<string, string> = {
    DRAFT: "Bản nháp",
    NEEDS_INFORMATION: "Cần bổ sung thông tin",
    PENDING_APPROVAL: "Chờ duyệt",
    APPROVED: "Đã duyệt · Chờ cấp phát",
    PARTIALLY_ISSUED: "Đã cấp một phần",
    FULLY_ISSUED: "Đã cấp đủ",
    COMPLETED: "Hoàn tất",
    REMAINDER_CLOSED: "Đã đóng phần còn lại",
    REJECTED: "Đã từ chối",
    CANCELLED: "Đã hủy",
  };
  return {
    ...document,
    requestKey: `document:${document.documentId}`,
    domain: "materials",
    requestType: "MATERIAL_REQUEST",
    title: documentTitle(document),
    number: document.documentNo,
    statusLabel: materialStatusLabel(document.status, document, owner)
      ?? statusLabels[document.status],
    queueRole:
      !completed && !rejected && (approving || fulfilling)
        ? "STOREKEEPER"
        : null,
    queueLabel:
      !completed && !rejected && preparing ? "Người tạo yêu cầu" : undefined,
    updatedAt:
      document.rejectedAt ||
      document.closedAt ||
      document.postedAt ||
      document.approvedAt ||
      document.createdAt,
    actionable:
      !completed &&
      !rejected &&
      ((preparing && owner && access.canCreate) ||
        (approving && !owner && access.canApprove) ||
        (fulfilling && access.canFulfill)),
    completed,
    rejected,
  };
}

/** Keep the actual linen document and hide only its generated handover work. */
export function linenCoordinationIndex(documents: Row[]) {
  const links = new Map<number, { document: Row; legacy: boolean }>();
  for (const document of documents) {
    for (const part of document.submission || []) {
      // Older submissions can store the link only on the first document.
      if (part.resource !== "work" || !part.documentId) continue;
      if (part.purpose === "LINEN") links.set(part.id, { document, legacy: false });
      else if (!part.purpose && !links.has(part.id)) links.set(part.id, { document, legacy: true });
    }
  }
  if (!links.size) return undefined;
  return (work: Row) => {
    const link = links.get(work.workId);
    if (!link || link.document.branchId !== work.branchId || link.document.createdBy !== work.createdBy) return false;
    return !link.legacy || /^Yêu cầu đồ vải\s*[-–—]\s*phối hợp bàn giao$/iu.test(work.title?.trim());
  };
}

/** Group only records already visible in this queue, using the original submission links. */
export function groupMaterialSubmissions(rows: Row[]): Row[] {
  const byId = new Map(rows.filter((r) => r.domain === "materials").map((r) => [r.documentId, r]));
  const byWork = new Map(rows.filter((r) => r.requestType === "GENERAL_INTERNAL_REQUEST" && !r.structured)
    .map((r) => [r.workId, r]));
  const grouped = new Map<Row, Row>();
  const submissions = [...byId.values()].sort((a, b) => (b.submission?.length || 0) - (a.submission?.length || 0));
  for (const row of submissions) {
    if (grouped.has(row)) continue;
    if (!row.submission?.length) continue;
    const members: Row[] = [];
    for (const part of row.submission) {
      const doc = byId.get(part.resource === "document" ? part.id : part.documentId);
      if (!doc || doc.branchId !== row.branchId || doc.createdBy !== row.createdBy) continue;
      members.push(doc);
      if (part.resource !== "work") continue;
      const work = byWork.get(part.id);
      if (work && work.branchId === row.branchId && work.createdBy === row.createdBy) members.push(work);
    }
    if (members.length < 2 || !members.includes(row)) continue;
    // The main link and queue must point at the document still awaiting action.
    const documents = members.filter((member) => member.domain === "materials");
    const pending = documents.find((doc) => doc.status === "PENDING_APPROVAL")
      || documents.find((doc) => !doc.completed && !doc.rejected);
    const primary = pending || row;
    const group: Row = { ...primary, members };
    const sameStatus = documents.filter((doc) => doc.status === primary.status).length;
    if (sameStatus < documents.length) {
      group.statusLabel = pending
        ? `${primary.statusLabel} (${sameStatus}/${documents.length} phiếu)`
        : [...new Set(documents.map((doc) => doc.statusLabel))].join(" · ");
    } else if (!pending && members.some((member) =>
      member.requestType === "GENERAL_INTERNAL_REQUEST" &&
      !["CLOSED", "COMPLETED", "CANCELLED", "REJECTED"].includes(member.status)
    )) {
      group.statusLabel = `${primary.statusLabel} · Còn việc phối hợp`;
    }
    group.actionable = members.some((member) => member.actionable);
    group.completed = members.every((member) => member.completed);
    group.rejected = documents.every((doc) => doc.rejected);
    for (const member of members) grouped.set(member, group);
  }
  return Array.from(new Set(rows.map((row) => grouped.get(row) || row)));
}

/** A source work link alone may be maintenance; only an actual workflow row represents it. */
export function materialRequestRepresented(document: Row, workflows: Row[]) {
  return workflows.some(
    (request) =>
      request.structured &&
      ((document.sourceWorkId != null &&
        request.workId === document.sourceWorkId) ||
        (request.documentId != null &&
          request.documentId === document.documentId)),
  );
}
