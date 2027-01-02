import { useEffect, useRef, useState } from "react";
import {
  action,
  api,
  ApiError,
  fields,
  message,
  sessionToken,
  timestamp,
  type Row,
} from "./api";
import { ConfirmationActions, State, useQuery, personName } from "./ui";
import "./cleaning-completion-report.css";
import CleaningMaterialReportTable from "./cleaning-material-report-table";
import CleaningMaterialChecklist, {
  materialIssue,
  useCleaningMaterials,
} from "./cleaning-material-checklist";

const steps = ["Vật tư tiêu hao", "Đồ vải", "Ảnh và gửi"];

type DraftPhoto = {
  key: string;
  file: File;
  url: string;
  attachmentId?: number;
};
export default function CleaningCompletionReport({
  work,
  room,
  pending,
  busy,
  saved,
  cancel,
  canContinueAfterShift = false,
  maintenanceOutcome,
  failedAssetIds,
}: {
  failedAssetIds?: number[];
  maintenanceOutcome?: "complete" | "unrepairable";
  work: Row;
  room?: string;
  canContinueAfterShift?: boolean;
  pending: boolean;
  busy: (value: boolean) => void;
  saved: () => void;
  cancel: () => void;
}) {
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const locked = useRef(false);
  const draft = useRef<DraftPhoto[]>([]);
  const operationKey = useRef(crypto.randomUUID());
  const checklist = useCleaningMaterials(
    maintenanceOutcome ? null : work.workId,
  );
  const materials = checklist.submission;
  const [step, setStep] = useState(1);
  const [validate, setValidate] = useState(false);
  const [comment, setComment] = useState("");
  const [photoError, setPhotoError] = useState("");
  const [failedPhoto, setFailedPhoto] = useState<string | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const [uncertain, setUncertain] = useState(false);
  const submitted = useRef<object | null>(null);
  const disabled = pending || uncertain;
  const showPhotos = !!maintenanceOutcome || step === 3;

  function goTo(next: number, showIssues = false) {
    setStep(next);
    setValidate(showIssues);
    setError("");
    if (!form.current) return;
    requestAnimationFrame(() => {
      const invalid =
        showIssues &&
        form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      if (invalid) {
        invalid.focus({ preventScroll: true });
        invalid.scrollIntoView({ block: "center" });
      } else if (form.current) {
        form.current.querySelector("h2")?.focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: "instant" });
      }
    });
  }

  function checkStep() {
    if (!checklist.ready) return false;
    for (const current of [1, 2]) {
      if (current > step) break;
      const purpose = current === 1 ? "CONSUMABLE" : "LINEN";
      if (
        checklist.lines.some(
          (line) => line.row.purpose === purpose && materialIssue(line),
        )
      ) {
        goTo(current, true);
        return false;
      }
    }
    if (step === 3) return true;
    goTo(step + 1);
    return false;
  }

  useEffect(
    () => () => {
      draft.current.forEach((photo) => URL.revokeObjectURL(photo.url));
    },
    [],
  );
  useEffect(() => {
    if (!maintenanceOutcome && (error || photoError)) {
      form.current?.querySelector('[role="alert"]')?.scrollIntoView({ block: "center" });
    }
  }, [error, photoError, maintenanceOutcome]);
  function update(next: DraftPhoto[]) {
    draft.current = next;
    setPhotos(next);
    setFailedPhoto(null);
    setPhotoError("");
  }
  function select(files: FileList | null, replace?: string) {
    if (!files?.length || locked.current || disabled) return;
    const selected = Array.from(files);
    const invalid = selected.find(
      (file) =>
        !["image/png", "image/jpeg"].includes(file.type) ||
        file.size <= 0 ||
        file.size > 10485760,
    );
    if (invalid) {
      setFailedPhoto(null);
      setPhotoError(
        `Tệp ${invalid.name} không hợp lệ. Chọn ảnh PNG hoặc JPEG, dung lượng lớn hơn 0 và tối đa 10 MB.`,
      );
      return;
    }
    const added = selected.map((file) => ({
      key: crypto.randomUUID(),
      file,
      url: URL.createObjectURL(file),
    }));
    const previous = draft.current;
    previous
      .filter((photo) => photo.key === replace)
      .forEach((photo) => URL.revokeObjectURL(photo.url));
    update([...previous.filter((photo) => photo.key !== replace), ...added]);
    operationKey.current = crypto.randomUUID();
    setError("");
  }
  return (
    <form
      ref={form}
      noValidate={!maintenanceOutcome}
      className={
        maintenanceOutcome ? "action-form" : "action-form cleaning-completion"
      }
      data-cleaning-continuation={canContinueAfterShift ? "true" : undefined}
      onSubmit={async (event) => {
        event.preventDefault();
        if (locked.current || pending) return;
        if (!maintenanceOutcome && !submitted.current && !checkStep()) return;
        if (!draft.current.length) {
          setPhotoError(
            maintenanceOutcome
              ? "Cần ít nhất một ảnh bằng chứng kết quả sửa chữa."
              : "Cần ít nhất một ảnh phòng sau khi dọn.",
          );
          return;
        }
        const note = maintenanceOutcome
          ? String(new FormData(event.currentTarget).get("reason") || "").trim()
          : comment.trim();
        if (maintenanceOutcome === "unrepairable" && !note) {
          setError("Vui lòng ghi lý do không thể sửa.");
          return;
        }
        if (failedAssetIds && !failedAssetIds.length) {
          setError("Chọn đồ vật không thể sửa.");
          return;
        }
        locked.current = true;
        busy(true);
        setError("");
        setPhotoError("");
        setFailedPhoto(null);
        try {
          for (const [index, photo] of draft.current.entries()) {
            if (photo.attachmentId) continue;
            setProgress(`Đang tải ảnh ${index + 1}/${draft.current.length}…`);
            const body = new FormData();
            body.set("branchId", String(work.branchId));
            body.set("workId", String(work.workId));
            body.set("file", photo.file);
            const uploaded = await api("evidence", body);
            const attachmentId = Number(uploaded.fields?.attachmentId);
            if (!Number.isSafeInteger(attachmentId) || attachmentId <= 0)
              throw new Error("Invalid attachment response");
            photo.attachmentId = attachmentId;
          }
          setProgress("Đang gửi báo cáo hoàn thành…");
          submitted.current ??= action(work.rowVersion, {
            operationKey: operationKey.current,
            reason: note || null,
            attachmentIds: draft.current.map((photo) => photo.attachmentId),
            ...(!maintenanceOutcome ? { materialReport: materials } : {}),
            ...(failedAssetIds && { assetIds: failedAssetIds }),
          });
          await api(
            `work/${work.workId}/actions/${maintenanceOutcome || "complete"}`,
            submitted.current,
          );
          if (!maintenanceOutcome) checklist.clear();
          saved();
        } catch (failure) {
          const failedUpload = draft.current.find((photo) => !photo.attachmentId);
          if (failedUpload && !maintenanceOutcome) {
            setFailedPhoto(failedUpload.key);
            setPhotoError(message(failure));
            return;
          }
          if (submitted.current) {
            if (
              failure instanceof ApiError &&
              failure.status >= 400 &&
              failure.status < 500
            ) {
              submitted.current = null;
              setUncertain(false);
              operationKey.current = crypto.randomUUID();
              if (!maintenanceOutcome) {
                if (failure.code.startsWith("LINEN_")) goTo(2, true);
                else if (
                  failure.code.startsWith("CLEANING_MATERIAL_") ||
                  failure.code === "INVALID_USAGE_QUANTITIES"
                ) {
                  goTo(1, true);
                  checklist.reload();
                }
              }
            } else setUncertain(true);
          }
          setError(message(failure));
        } finally {
          locked.current = false;
          busy(false);
          setProgress("");
        }
      }}
    >
      {!maintenanceOutcome && (
        <header className="completion-header">
          <div>
            <h2 tabIndex={-1}>{steps[step - 1]}</h2>
            <span>
              {room && `Phòng ${room} · `}Bước {step}/3
            </span>
          </div>
          <div className="completion-progress" aria-hidden="true">
            {steps.map((name, index) => (
              <span key={name} data-active={index < step} />
            ))}
          </div>
        </header>
      )}
      {uncertain && (
        <p role="status">
          Chưa rõ kết quả. Thử gửi lại để kiểm tra cùng báo cáo và tránh ghi
          trùng.
        </p>
      )}
      {error && (
        <p className="completion-error" role="alert">
          {error}
        </p>
      )}
      {!showPhotos && (
        <CleaningMaterialChecklist
          key={step}
          materials={checklist}
          linen={step === 2}
          validate={validate}
          disabled={disabled}
        />
      )}
      {showPhotos && (
        <>
          {maintenanceOutcome && (
            <p>
              {maintenanceOutcome === "unrepairable"
                ? "Không thể sửa: gửi ảnh và kết luận để trưởng đội xác nhận, sau đó chuyển quản lý vận hành xử lý thay thế."
                : "Gửi ảnh minh chứng kết quả sửa chữa. Với sự cố phòng, trưởng đội bảo trì xác nhận lần cuối để đóng sự cố."}
            </p>
          )}
          <label
            className={maintenanceOutcome ? undefined : "completion-picker"}
          >
            {maintenanceOutcome
              ? "Ảnh hoàn thành (bắt buộc)"
              : photos.length
                ? "Thêm ảnh phòng"
                : "Chọn ảnh phòng sau khi dọn"}
            <small>
              Ít nhất 1 ảnh PNG hoặc JPEG, tối đa 10 MB mỗi ảnh. Ảnh được tải
              lên khi xác nhận.
            </small>
            <input
              type="file"
              accept="image/png,image/jpeg"
              aria-invalid={photoError && !failedPhoto ? true : undefined}
              aria-describedby={
                photoError && !failedPhoto ? "completion-photo-error" : undefined
              }
              capture={maintenanceOutcome ? "environment" : undefined}
              multiple
              disabled={disabled}
              onChange={(event) => {
                select(event.target.files);
                event.target.value = "";
              }}
            />
          </label>
          {photoError && !failedPhoto && (
            <p
              className="completion-error"
              id="completion-photo-error"
              role="alert"
            >
              {photoError}
            </p>
          )}
          {photos.length > 0 && (
            <div className="cleaning-photo-grid">
              {photos.map((photo) => (
                <figure key={photo.key}>
                  <img
                    src={photo.url}
                    alt={`Ảnh đã chọn: ${photo.file.name}`}
                  />
                  <figcaption>{photo.file.name}</figcaption>
                  {failedPhoto === photo.key && (
                    <p className="completion-error" role="alert">
                      Chưa tải được ảnh này. {photoError}
                    </p>
                  )}
                  <div className="cleaning-photo-actions">
                    <label>
                      Thay ảnh
                      <input
                        type="file"
                        accept="image/png,image/jpeg"
                        disabled={disabled}
                        onChange={(event) => {
                          select(event.target.files, photo.key);
                          event.target.value = "";
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        URL.revokeObjectURL(photo.url);
                        update(
                          draft.current.filter(
                            (item) => item.key !== photo.key,
                          ),
                        );
                        operationKey.current = crypto.randomUUID();
                      }}
                    >
                      Xóa ảnh
                    </button>
                  </div>
                </figure>
              ))}
            </div>
          )}
          {maintenanceOutcome !== "complete" && (
            <label>
              {maintenanceOutcome === "unrepairable"
                ? "Lý do không thể sửa (bắt buộc)"
                : "Ghi chú hoàn thành (không bắt buộc)"}
              <textarea
                name="reason"
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                required={maintenanceOutcome === "unrepairable"}
                maxLength={2000}
                disabled={disabled}
              />
            </label>
          )}
          {progress && <p role="status">{progress}</p>}
        </>
      )}
      {maintenanceOutcome ? (
        <ConfirmationActions
          pending={pending}
          disabled={!photos.length}
          cancel={cancel}
        />
      ) : (
        <footer className="completion-nav">
          <button
            type="button"
            className="back-navigation"
            disabled={disabled}
            onClick={() => (step === 1 ? cancel() : goTo(step - 1))}
          >
            Quay lại
          </button>
          <button
            type="submit"
            className="primary"
            disabled={
              pending ||
              (!uncertain &&
                (!checklist.ready || (step === 3 && !photos.length)))
            }
          >
            {step < 3
              ? "Tiếp tục"
              : uncertain
                ? "Thử gửi lại"
                : pending
                  ? "Đang gửi…"
                  : "Xác nhận hoàn thành"}
          </button>
        </footer>
      )}
    </form>
  );
}

export function EvidencePhoto({ file, caption = true }: { file: Row; caption?: boolean }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";
    setUrl("");
    setError("");
    (async () => {
      try {
        const response = await fetch(`/api/v2/evidence/${file.attachmentId}`, {
          signal: controller.signal,
          headers: { Authorization: `Bearer ${sessionToken()}` },
        });
        if (!response.ok) {
          const failure = await response.json().catch(() => null);
          throw new ApiError(
            response.status,
            failure?.title || `HTTP_${response.status}`,
          );
        }
        const blob = await response.blob();
        if (!controller.signal.aborted) {
          objectUrl = URL.createObjectURL(blob);
          setUrl(objectUrl);
        }
      } catch (failure) {
        if (!controller.signal.aborted) setError(message(failure));
      }
    })();
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [file.attachmentId, attempt]);
  return (
    <figure>
      {url ? (
        <a href={url} target="_blank" rel="noreferrer">
          <img
            src={url}
            alt={file.originalName || "Ảnh bằng chứng hoàn thành"}
          />
        </a>
      ) : error ? (
        <p role="alert">
          {error}{" "}
          <button type="button" onClick={() => retry((value) => value + 1)}>
            Thử lại
          </button>
        </p>
      ) : (
        <p role="status">Đang tải ảnh…</p>
      )}
      {caption && <figcaption>Ảnh minh chứng</figcaption>}
    </figure>
  );
}
export function CleaningReportHistory({ detail, reviewing = false }: { detail: Row; reviewing?: boolean }) {
  const work = detail.work?.fields ?? detail.work;
  const cleaning = ["CLEANING", "REWORK"].includes(work?.kind);
  const photos: Row[] = (detail.attachments || [])
    .map((file: Row) => file.fields || file)
    .filter((file: Row) => ["image/png", "image/jpeg"].includes(file.mimeType));
  const submissions: Row[] = detail.completionReport ? [detail.completionReport] : fields(detail.events);
  const reports = submissions
    .filter((event) =>
      ["COMPLETE", "MAINTENANCE_UNREPAIRABLE"].includes(event.eventType),
    )
    .map((event) => {
      let snapshot: Row = {};
      try {
        snapshot = event.content ?? (
          typeof event.snapshotJson === "string"
            ? JSON.parse(event.snapshotJson)
            : event.snapshotJson || {});
      } catch {
        /* Legacy events may not contain a report snapshot. */
      }
      const candidateIds = snapshot.attachmentIds || snapshot.AttachmentIds;
      const ids: number[] = Array.isArray(candidateIds) ? candidateIds : [];
      return {
        event,
        materials:snapshot.materials,
        execution:snapshot,
        photos: photos.filter((photo) => ids.includes(photo.attachmentId)),
      };
    });
  const grouped = new Set(
    reports.flatMap((report) =>
      report.photos.map((photo) => photo.attachmentId),
    ),
  );
  // A repair shows only the photos its technician submitted, not earlier uploads that were never sent.
  const other = work?.kind === "MAINTENANCE" && grouped.size
    ? []
    : photos.filter((photo) => !grouped.has(photo.attachmentId));
  return (
    <section className="cleaning-report-history">
      <h3>Báo cáo ảnh hoàn thành</h3>
      {reports
        .filter((report) => report.photos.length > 0 || report.materials)
        .map(({ event, photos: images, materials, execution }) => (
          <section key={event.workEventId ?? "current"}>
            <h4>
              {event.eventType === "MAINTENANCE_UNREPAIRABLE"
                ? "Không thể sửa"
                : "Lần gửi"}{" "}
              · {timestamp(event.occurredAt || event.createdAt)}
            </h4>
            {event.reason && <p>{event.reason}</p>}
            {materials && (
              <p>
                Phòng {detail.context?.room || execution.roomId} ·{" "}
                {personName(
                  detail.assignmentDetails?.find(
                    (a: Row) => a.assignmentId === execution.assignmentId,
                  )?.assignee,
                  execution.userId,
                )}
              </p>
            )}
            {materials ? <MaterialReportRows materials={materials} compact={reviewing || !!detail.capabilities?.canRecordPaperInspection}/> : cleaning && <p>Báo cáo này chưa ghi checklist vật tư.</p>}
            <div className="cleaning-photo-grid">
              {images.map((file) => (
                <EvidencePhoto key={file.attachmentId} file={file} caption={false} />
              ))}
            </div>
          </section>
        ))}
      {!!other.length && (
        <section>
          <h4>Ảnh đính kèm chưa gắn báo cáo / ảnh lịch sử</h4>
          <div className="cleaning-photo-grid">
            {other.map((file) => (
              <EvidencePhoto key={file.attachmentId} file={file} caption={false} />
            ))}
          </div>
        </section>
      )}
      {!photos.length && (
        <p className="hint">Chưa có ảnh báo cáo hoàn thành.</p>
      )}
    </section>
  );
}

export function MaterialReportRows({ materials, compact = false }: { materials: Row; compact?: boolean }) {
  const rows: Row[] = materials.preview?.Lines ?? materials.preview?.lines ?? [];
  const answers: Row[] = materials.answers ?? [];
  const lines = answers.map((answer) => {
    const itemId = answer.ItemId ?? answer.itemId;
    const row = rows.find((r) => (r.ItemId ?? r.itemId) === itemId);
    return {
      itemId,
      name: row?.Name ?? row?.name,
      unit: row?.Unit ?? row?.unit,
      purpose: row?.Purpose ?? row?.purpose,
      checked: answer.Checked ?? answer.checked,
      actual: answer.Actual ?? answer.actual,
      recoveredDirty: answer.RecoveredDirty ?? answer.recoveredDirty,
      recoveredDamaged: answer.RecoveredDamaged ?? answer.recoveredDamaged,
    };
  }).filter((line) => {
    if (!compact || line.actual !== 0 || !line.checked) return true;
    if (line.purpose === "CONSUMABLE") return false;
    return line.purpose !== "LINEN" || line.recoveredDirty !== 0 || line.recoveredDamaged !== 0;
  });
  if (!lines.length && answers.length)
    return <p>Đã kiểm tra. Không phát sinh sử dụng vật tư hoặc thu hồi đồ vải.</p>;
  return (
    <>
      <CleaningMaterialReportTable lines={lines.filter((line) => line.purpose !== "LINEN")} />
      <CleaningMaterialReportTable lines={lines.filter((line) => line.purpose === "LINEN")} linen />
    </>
  );
}
export function RelatedCleaningReport({ workId, reviewing }: { workId: number; reviewing?: boolean }) {
  const [revision, refresh] = useState(0);
  const detail = useQuery(`work/${workId}`, revision);
  return (
    <State {...detail} retry={() => refresh((value) => value + 1)}>
      {detail.data && (
        <section>
          <h3>{detail.data.work.fields.title}</h3>
          <CleaningReportHistory detail={detail.data} reviewing={reviewing} />
        </section>
      )}
    </State>
  );
}
