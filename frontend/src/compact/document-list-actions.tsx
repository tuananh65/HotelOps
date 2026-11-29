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
