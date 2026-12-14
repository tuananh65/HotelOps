import { type Row } from "./api";
import { documentTitle } from "./inventory-document-model";

type MaterialRequestAccess = {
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
    (["FULLY_ISSUED", "REMAINDER_CLOSED"].includes(document.status) ||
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
    statusLabel: statusLabels[document.status],
    queueRole:
      !completed && !rejected && (approving || fulfilling)
        ? "STOREKEEPER"
        : null,
    queueLabel:
      !completed && !rejected && preparing ? "Người tạo yêu cầu" : undefined,
    updatedAt:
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
