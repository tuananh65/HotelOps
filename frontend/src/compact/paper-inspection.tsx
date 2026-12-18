import { AlertPopup } from "./alert-popup";
import { useRef, useState } from "react";
import { api, message, type Row } from "./api";
import { useAuth } from "./auth";
import { ConfirmationActions, Dialog } from "./ui";

export default function PaperInspection({
  work,
  room,
  related,
  reviews,
  saved,
}: {
  work: Row;
  room?: string;
  related: Row[];
  reviews: Row[];
  saved: () => void;
}) {
  const { can } = useAuth();
  const [open, setOpen] = useState(false),
    [result, setResult] = useState(""),
    [note, setNote] = useState(""),
    [pending, setPending] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false),
    key = useRef(crypto.randomUUID());
  const activeInspection = related.find(
    (r) =>
      r.kind === "INSPECTION" &&
      !["PASSED", "FAILED", "CANCELLED"].includes(r.status),
  );
  const findings = reviews
    .flatMap((r) => r.findings || [])
    .filter((f) => f.status === "OPEN");
  const reworks = related.filter(
    (r) =>
      r.kind === "REWORK" &&
      !["COMPLETED", "FAILED", "CANCELLED"].includes(r.status),
  );
  const lastFailure = Math.max(
    0,
    ...reviews
      .filter((r) => r.result === "FAIL")
      .map((r) => new Date(r.verifiedAt).getTime()),
  );
  const ready =
    reworks.every((r) => r.status === "PENDING_REINSPECTION") &&
    (work.status !== "REWORK_REQUIRED" ||
      reworks.some(
        (r) => r.completedAt && new Date(r.completedAt).getTime() > lastFailure,
      ));
  const canSave = result === "FAIL" ? !!note.trim() :
    result === "PASS" && (!findings.length || can("DEFECT_RESOLVE"));
  if (!can("INSPECTION_PERFORM") || !ready) return null;
  return (
    <>
      <button
        className="primary"
        onClick={() => {
          setOpen(true);
          setError("");
          setResult("");
          setNote("");
          key.current = crypto.randomUUID();
        }}
      >
        Xác nhận hoàn thành
      </button>
      {open && (
        <Dialog
          title="Ghi kết quả kiểm tra phòng"
          close={() => !pending && setOpen(false)}
        >
          <p>
            Kiểm tra thực tế theo checklist giấy, sau đó ghi kết quả trên hệ
            thống.
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!canSave || lock.current) return;
              lock.current = true;
              setPending(true);
              setError("");
              try {
                await api(`work/${work.workId}/inspection-result`, {
                  rowVersion: work.rowVersion,
                  inspectionRowVersion: activeInspection?.rowVersion || null,
                  operationKey: key.current,
                  result,
                  note: note.trim() || null,
                });
                setOpen(false);
                saved();
              } catch (err) {
                setError(message(err));
              } finally {
                lock.current = false;
                setPending(false);
              }
            }}
          >
            <label>
              Kết quả
              <select
                aria-label="Kết quả"
                required
                value={result}
                disabled={pending}
                onChange={(e) => setResult(e.target.value)}
              >
                <option value="" disabled>Chọn kết quả kiểm tra</option>
                <option value="PASS">Đạt</option>
                <option value="FAIL">Không đạt — cần làm lại</option>
              </select>
            </label>
            {result === "PASS" && findings.length > 0 && (
              <>
                <p>Các lỗi cần xác nhận đã khắc phục:</p>
                <ul>
                  {findings.map((f, i) => (
                    <li key={i}>{f.description}</li>
                  ))}
                </ul>
                {!can("DEFECT_RESOLVE") && (
                  <p role="alert">
                    Bạn chưa có quyền xác nhận khắc phục lỗi. Người có quyền cần
                    xử lý lỗi trước khi xác nhận Đạt.
                  </p>
                )}
              </>
            )}
            <label>
              Ghi chú
              {result === "FAIL"
                ? " (bắt buộc khi không đạt)"
                : " (không bắt buộc)"}
              <textarea
                name="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={pending}
                maxLength={2000}
                required={result === "FAIL"}
              />
            </label>
            <strong aria-live="polite">
              {room ? `Phòng ${room}` : work.title} · {result === "PASS" ? "Đạt" : result === "FAIL" ? "Không đạt" : "Chưa chọn kết quả"}
            </strong>
            {error && <AlertPopup>{error}</AlertPopup>}
            <ConfirmationActions confirmLabel="Lưu kết quả" pending={pending}
              disabled={!canSave} cancel={() => setOpen(false)} />
          </form>
        </Dialog>
      )}
    </>
  );
}
