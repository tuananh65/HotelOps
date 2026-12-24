import { AlertPopup } from "./alert-popup";
import { useRef, useState } from "react";
import { api, message, type Row } from "./api";
import { useAuth } from "./auth";
import { Dialog } from "./ui";

const quickItems = ["Sàn", "Gương", "Phòng tắm", "Giường", "Vật tư tiêu hao", "Đồ vải"];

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
    [failedItems, setFailedItems] = useState<string[]>([]),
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
  const canPass = !findings.length || can("DEFECT_RESOLVE");
  const inspectionNote = result === "FAIL" && failedItems.length
    ? `Cần làm lại: ${failedItems.join(", ")}. ${note.trim()}`
    : note.trim();
  const invalidNote = inspectionNote.length > 2000 || (result === "FAIL" && !note.trim());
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
          setFailedItems([]);
          key.current = crypto.randomUUID();
        }}
      >
        Kiểm tra phòng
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
              const outcome = result === "FAIL" ? "FAIL" : "PASS";
              if (lock.current || invalidNote || (outcome === "PASS" && !canPass)) return;
              lock.current = true;
              setPending(true);
              setError("");
              try {
                await api(`work/${work.workId}/inspection-result`, {
                  rowVersion: work.rowVersion,
                  inspectionRowVersion: activeInspection?.rowVersion || null,
                  operationKey: key.current,
                  result: outcome,
                  autoAssignRework: outcome === "FAIL" && can("CLEANING_ASSIGN", false),
                  note: inspectionNote || null,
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
            <strong>{room ? `Phòng ${room}` : work.title}</strong>
            {findings.length > 0 && (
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
            {result === "FAIL" && (
              <fieldset disabled={pending}>
                <legend>Hạng mục cần làm lại (không bắt buộc)</legend>
                <div className="actions">
                  {quickItems.map((item) => (
                    <label className="completion-check" key={item}>
                      <input
                        type="checkbox"
                        checked={failedItems.includes(item)}
                        onChange={(event) => setFailedItems(event.target.checked
                          ? [...failedItems, item]
                          : failedItems.filter((value) => value !== item))}
                      />
                      {item}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
            <label>
              {result === "FAIL" ? "Lý do không đạt (bắt buộc)" : "Ghi chú (không bắt buộc)"}
              <textarea
                name="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={pending}
                maxLength={2000}
                required={result === "FAIL"}
              />
            </label>
            {inspectionNote.length > 2000 && (
              <p role="alert">Rút gọn lý do và hạng mục xuống tối đa 2.000 ký tự.</p>
            )}
            {result === "FAIL" && can("CLEANING_ASSIGN", false) && (
              <p className="hint">Tự giao dọn lại nếu có người phù hợp trong ca. Nếu thiếu người, chọn giao thủ công sau khi lưu.</p>
            )}
            {error && <AlertPopup>{error}</AlertPopup>}
            <div className="actions">
              <button type="button" disabled={pending} onClick={() => setOpen(false)}>Hủy</button>
              <button type="button" className={result === "FAIL" ? "back-navigation" : undefined} disabled={pending} onClick={(event) => {
                setResult(result === "FAIL" ? "" : "FAIL");
                setError("");
                if (result !== "FAIL") event.currentTarget.form?.querySelector("textarea")?.focus();
              }}>
                {result === "FAIL" ? "Quay lại" : "Không đạt"}
              </button>
              <button type="submit" className="primary" disabled={pending || invalidNote || (result !== "FAIL" && !canPass)}>
                {pending ? "Đang lưu…" : result === "FAIL" ? "Lưu không đạt" : "Đạt"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
