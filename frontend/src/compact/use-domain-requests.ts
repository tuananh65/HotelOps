import { type Row } from "./api";
import { useAuth } from "./auth";
import { useQuery } from "./ui";
import { usePagedRows } from "./use-paged-rows";
import { linenCoordinationIndex, materialRequestInboxRow } from "./material-request-inbox";

/** Read-only projection: decisions still use each domain's transactional workflow. */
export function useDomainRequests(
  revision: number,
  queue: string,
  search: string,
) {
  const { branch, profile, can } = useAuth();
  const role = (code: string) =>
    profile.roles.some((r) => r.code === code && r.branchId === branch);
  const writeOffAccess =
    (role("STOREKEEPER") && can("STOCK_ISSUE_POST", false)) ||
    role("OPERATION_MANAGER");
  const replacementAccess =
    role("OPERATION_MANAGER") && can("ASSET_MANAGE", false);
  const materialAccess = can("MR_VIEW");
  const materialRequests = usePagedRows(
    materialAccess
      ? `documents?branchId=${branch}&kind=MATERIAL_REQUEST`
      : null,
    revision,
  );
  const writeOffs = useQuery<Row[]>(
    writeOffAccess ? `reusable-inventory/write-offs?branchId=${branch}` : null,
    revision,
  );
  const replacements = useQuery<Row[]>(
    replacementAccess ? `work/replacements?branchId=${branch}` : null,
    revision,
  );
  const missingAssets = useQuery<Row[]>(
    replacementAccess
      ? `work/missing-asset-purchases?branchId=${branch}`
      : null,
    revision,
  );
  const userId = profile.user.fields.userId;
  const materialStorekeeper = profile.roles.some(
    (r) =>
      r.code === "STOREKEEPER" &&
      (r.branchId === branch || r.branchId === null),
  );
  const rows: Row[] = [
    ...(materialRequests.data || []).map((document) =>
      materialRequestInboxRow(document, {
        userId,
        canCreate: can("MR_CREATE"),
        canApprove: materialStorekeeper && can("MR_APPROVE_L1", false),
        canFulfill:
          materialStorekeeper &&
          can("MR_FULFILL", false) &&
          can("STOCK_ISSUE_POST", false) &&
          can("INVENTORY_VIEW", false),
      }),
    ),
    ...(missingAssets.data || []).map((r) => ({
      ...r,
      requestKey: `missing-asset:${r.workId}`,
      domain: "missing-assets",
      requestType: "MISSING_ASSET_PURCHASE",
      queueRole: "OPERATION_MANAGER",
      actionable:
        r.canDecide ||
        [
          "ROOM_ISSUE_ASSET_PURCHASE_REQUESTED",
          "ROOM_ISSUE_ASSET_PURCHASE_APPROVED",
          "ROOM_ISSUE_ASSET_DELIVERY_REJECTED",
        ].includes(r.status),
      completed: r.status === "ROOM_ISSUE_INSPECTION_PASSED",
      rejected: [
        "ROOM_ISSUE_ASSET_PURCHASE_REJECTED",
        "ROOM_ISSUE_REJECTED",
      ].includes(r.status),
    })),
    ...(writeOffs.data || []).map((r) => ({
      workId: r.writeOffId,
      requestKey: `write-off:${r.writeOffId}`,
      domain: "write-offs",
      requestType: "REUSABLE_WRITE_OFF",
      title: `Ghi giảm · ${r.name} · ${r.quantity}`,
      status: r.status,
      statusLabel:
        r.status === "APPROVED"
          ? r.physicallyApplied
            ? "Đã ghi giảm"
            : "Đã duyệt · Chờ thủ kho xử lý"
          : undefined,
      queueRole:
        r.status === "PENDING"
          ? "OPERATION_MANAGER"
          : r.status === "APPROVED" && !r.physicallyApplied
            ? "STOREKEEPER"
            : null,
      createdBy: r.createdBy,
      createdAt: r.createdAt,
      decidedAt: r.decidedAt,
      decisionReason: r.decisionReason,
      updatedAt: r.decidedAt || r.createdAt,
      actionable:
        (role("STOREKEEPER") && !!r.canConfirm) ||
        (role("OPERATION_MANAGER") &&
          r.status === "PENDING" &&
          r.createdBy !== userId),
      completed: r.status === "APPROVED" && !!r.physicallyApplied,
      rejected: r.status === "REJECTED",
    })),
    ...(replacements.data || []).map((r) => ({
      ...r,
      requestKey: `replacement:${r.workId}`,
      domain: "replacement",
      requestType: "ASSET_REPLACEMENT",
      queueRole:
        r.status === "REPLACEMENT_CONFIRMED" ? "OPERATION_MANAGER" : null,
      actionable: r.canDecide,
      completed: r.status === "REPLACEMENT_INSTALLED",
      rejected: r.status === "REPLACEMENT_REJECTED",
    })),
  ];
  const term = search.trim().toLocaleLowerCase("vi");
  return {
    isLinenCoordination: linenCoordinationIndex(materialRequests.data || []),
    loading:
      writeOffs.loading ||
      replacements.loading ||
      missingAssets.loading ||
      materialRequests.loading,
    error:
      writeOffs.error ||
      replacements.error ||
      missingAssets.error ||
      materialRequests.error,
    data: rows.filter(
      (r) =>
        (!term ||
          r.title.toLocaleLowerCase("vi").includes(term) ||
          (r.domain === "materials" &&
            (r.number?.toLocaleLowerCase("vi").includes(term) ||
             r.reason?.toLocaleLowerCase("vi").includes(term) ||
             String(r.documentId).includes(term)))) &&
        (queue === "mine"
          ? r.createdBy === userId
          : queue === "action"
            ? r.actionable
            : queue === "completed"
              ? r.completed
              : queue === "rejected"
                ? r.rejected
                : queue === "progress"
                  ? !r.completed && !r.rejected
                  : true),
    ),
    writeOffAccess,
    replacementAccess,
    materialAccess,
  };
}
