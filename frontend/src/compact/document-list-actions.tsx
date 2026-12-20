import { type Row } from "./api";
import { useQuery } from "./ui";

export default function DocumentListActions({
  document,
  enabled,
  pending,
  revision,
  run,
}: {
  document: Row;
  enabled: boolean;
  pending: boolean;
  revision: number;
  run: (document: Row, action: string) => void;
}) {
  const candidate =
    enabled &&
    !document.postedAt &&
    ["DRAFT", "IN_PROGRESS", "APPROVED", "COUNTED"].includes(document.status);
  const detail = useQuery(
    candidate ? `documents/${document.documentId}` : null,
    revision,
    false,
  );
  const context = detail.data?.inventory;
  if (!candidate || !context || detail.error) return null;
  return (
    <>
      {document.kind === "STOCKTAKE" && context.canEdit && document.status === "IN_PROGRESS" &&
        detail.data.lines.length > 0 && detail.data.lines.every((line: Row) => line.fields.countedQty != null) && (
          <button disabled={pending || detail.loading} onClick={() => run(document, "count")}>Chốt kiểm kê</button>
        )}
      {context.canPost && detail.data.lines.length > 0 && (
        <button
          className="document-post"
          disabled={pending || detail.loading}
          onClick={() => run(document, "post")}
        >
          Xác nhận ghi sổ
        </button>
      )}
      {context.canEdit &&
        ["DRAFT", "IN_PROGRESS"].includes(document.status) && (
          <button
            className="document-cancel"
            disabled={pending || detail.loading}
            onClick={() => run(document, "cancel")}
          >
            Hủy bản nháp
          </button>
        )}
    </>
  );
}
