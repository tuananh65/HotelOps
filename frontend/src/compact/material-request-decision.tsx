import { useRef, useState } from "react";
import { AlertPopup } from "./alert-popup";
import { action, api, ApiError, message, type Row } from "./api";
import { useAuth } from "./auth";
import { p0Errors } from "./p0-error-messages";
import { ConfirmPopup } from "./ui";
import { documentNumber } from "./inventory-document-model";

type Decision = {
  command: "approve-and-issue" | "reject";
  payload: ReturnType<typeof action>;
};

export default function MaterialRequestDecision({
  detail,
  disabled,
  refresh,
}: {
  detail?: Row;
  disabled: boolean;
  refresh: () => void;
}) {
  const { profile, branch } = useAuth();
  const [decision, setDecision] = useState<Decision | null>(null);
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const locked = useRef(false);
  const doc = detail?.document.fields;
  const eligible =
    doc?.kind === "MATERIAL_REQUEST" &&
    doc.status === "PENDING_APPROVAL" &&
    doc.branchId === branch &&
    doc.createdBy !== profile.user.fields.userId &&
    !doc.closedAt &&
    !doc.postedAt &&
    !doc.approvedAt &&
    !doc.approvedBy &&
    !!doc.rowVersion &&
    detail?.lines?.length > 0;
  const canIssue = eligible && detail?.canApproveAndIssue === true;
  const canReject = eligible && detail?.canApprove === true;
  const rejecting = decision?.command === "reject";
  const changed =
    decision &&
    (decision.payload.rowVersion !== doc?.rowVersion ||
      !(rejecting ? canReject : canIssue));

  function open(command: Decision["command"]) {
    setReason("");
    setError("");
    setDecision({ command, payload: action(doc.rowVersion) });
  }

  function reload() {
    setDecision(null);
    refresh();
    window.dispatchEvent(new Event("compact:materials-changed"));
  }

  async function confirm() {
    if (!decision || changed || disabled || locked.current) return;
    if (rejecting && !reason.trim()) return;
    locked.current = true;
    setPending(true);
    setError("");
    try {
      await api(
        `documents/${doc.documentId}/actions/${decision.command}`,
        rejecting
          ? { ...decision.payload, reason: reason.trim() }
          : decision.payload,
      );
      setNotice(
        rejecting
          ? "Đã từ chối yêu cầu vật tư."
          : "Đã duyệt, xuất đủ vật tư và trừ tồn kho.",
      );
      reload();
    } catch (e) {
      const code = e instanceof ApiError ? e.code.split(":")[0] : "";
      if (
        [
          "STALE_ROW_VERSION",
          "INVALID_DOCUMENT_TRANSITION",
          "DOCUMENT_ALREADY_APPROVED",
          "OPERATION_ALREADY_APPLIED",
        ].includes(code)
      ) {
        setError(
          "Phiếu đã thay đổi. Hãy kiểm tra lại trạng thái và số lượng trước khi tiếp tục.",
        );
        reload();
      } else {
        setError(
          !rejecting && code === "ACTIVE_SHIFT_REQUIRED"
            ? "Phiếu vẫn chờ duyệt, kho chưa bị trừ. Kiểm tra ca làm của Thủ kho và ca nhận vật tư của nhân viên."
            : p0Errors[code] || message(e),
        );
        if (e instanceof ApiError && (e.status === 403 || e.status === 404))
          reload();
      }
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  return (
    <>
      {notice && <AlertPopup tone="success">{notice}</AlertPopup>}
      {error && !decision && <AlertPopup tone="error">{error}</AlertPopup>}
      {(canIssue || canReject) && !notice && (
        <div className="toolbar">
          {canIssue && (
            <button
              className="primary"
              disabled={disabled || pending}
              onClick={() => open("approve-and-issue")}
            >
              Duyệt
            </button>
          )}
          {canReject && (
            <button
              disabled={disabled || pending}
              onClick={() => open("reject")}
            >
              Từ chối
            </button>
          )}
        </div>
      )}
      {decision && (
        <ConfirmPopup
          title={rejecting ? "Từ chối yêu cầu vật tư" : "Duyệt và xuất kho"}
          pending={pending}
          disabled={disabled || !!changed || (rejecting && !reason.trim())}
          cancel={() => {
            if (locked.current) return;
            setDecision(null);
            setError("");
          }}
          confirm={confirm}
        >
          {rejecting ? (
            <label>
              Lý do từ chối
              <textarea
                name="reason"
                required
                maxLength={2000}
                disabled={pending}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </label>
          ) : (
            <>
              <p>Khi bạn duyệt phiếu {documentNumber(doc)}, hệ thống sẽ xuất đủ vật tư theo yêu cầu và trừ tồn kho ngay.</p>
              <ul>
                {detail?.lines?.map(({ fields: line }: Row) => {
                  const item = detail.inventory?.lines?.find((i: Row) => i.lineId === line.lineId)
                    || detail.history?.lines?.find((i: Row) => i.lineId === line.lineId);
                  const quantity = line.requestedQty ?? line.actualQty;
                  return <li key={line.lineId}>
                    {item?.name || `Vật tư #${line.itemId}`} · Xin {quantity} {item?.unit}
                    {item?.availableQty != null && (
                      <strong> · Kho còn {item.availableQty} {item.unit} có thể cấp
                        {quantity > item.availableQty && " · Không đủ để xuất toàn bộ"}
                      </strong>
                    )}
                  </li>;
                })}
              </ul>
            </>
          )}
          {changed && !pending ? (
            <p role="alert">
              Phiếu hoặc quyền xử lý đã thay đổi. Đóng hộp xác nhận để kiểm tra
              lại.
            </p>
          ) : (
            error && <AlertPopup tone="error">{error}</AlertPopup>
          )}
        </ConfirmPopup>
      )}
    </>
  );
}
