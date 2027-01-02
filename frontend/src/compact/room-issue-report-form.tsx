import { useState } from "react";
import type { Row } from "./api";
import { categoryLabels } from "./inventory-categories";

type Props = {
  objects: Row;
  types: Row[];
  reception: boolean;
  supervisor?: boolean;
  pending: boolean;
  cleaningWorkId: number | null;
  submit: (type: Row, lines: Row[], note: string, severityId: number | null, title: string, photo: string | null) => void;
};

// Reception chooses who handles the issue: spares and other issues go to housekeeping, room assets to maintenance.
const receptionTypes: Record<string, string> = { MISSING: "Sự cố tài sản", BROKEN: "Sự cố kỹ thuật" };

export default function RoomIssueReportForm({
  objects,
  types,
  reception,
  supervisor = false,
  pending,
  cleaningWorkId,
  submit,
}: Props) {
  const [typeId, setTypeId] = useState("");
  const [category, setCategory] = useState<"asset" | "reusable" | "general">("asset");
  const [severity, setSeverity] = useState("");
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [note, setNote] = useState("");
  const [title, setTitle] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const activeTypes = types.filter((t) => t.isActive);
  const availableTypes: Row[] = reception
    ? Object.entries(receptionTypes).flatMap(([kind, name]) =>
        activeTypes.filter((t) => t.kind === kind).slice(0, 1).map((t) => ({ ...t, name })))
    : activeTypes;
  const type = availableTypes.find((t) => String(t.referenceId) === typeId);
  // General reports use the branch's damage type without attaching an object.
  const generalType = type?.kind === "BROKEN" ? type : availableTypes.find((t) => t.kind === "BROKEN");
  const missing = type?.kind === "MISSING";
  const general = category === "general";
  const supervisorAsset = supervisor && category === "asset";
  const receptionMissing = reception && missing;
  const showSeverity = (receptionMissing || (!missing && !supervisorAsset && category !== "reusable")) && !!objects.severities?.length;
  const assets = (
    missing ? objects.missingAssets || [] : objects.assets || []
  ).map((item: Row) => ({
    ...item,
    key: `asset:${item.assetId}`,
    code: item.assetCode,
    quantity: 1,
  }));
  const spares: Row[] = supervisor || receptionMissing ? objects.roomSpareItems || [] : [];
  const reportable: Row[] = (missing ? objects.missingReusableItems : objects.reusableItems) || [];
  const spareIds = new Set(spares.map((item) => item.itemId));
  const reusable: Row[] = [
    ...reportable.filter((item) => !spareIds.has(item.itemId)),
    ...spares.map((item, index) => {
      const recorded = reportable.find((row) => row.itemId === item.itemId);
      return { ...item, ...recorded, firstSpare: index === 0, generalIssue: !recorded };
    }),
  ].map((item: Row) => ({ ...item, key: `item:${item.itemId}` }));
  const rows: Row[] = general ? [] : category === "asset" ? assets : reusable;
  const chosen = rows.filter((row) => selected[row.key] !== undefined);
  const reportsSpare = chosen.some((row) => row.generalIssue);
  function readPhoto(file?: File) {
    setPhoto(null);
    setPhotoError("");
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type) || !file.size || file.size > 10485760) {
      setPhotoError("Chọn ảnh JPEG hoặc PNG, tối đa 10 MB.");
      return;
    }
    setReading(true);
    const reader = new FileReader();
    reader.onloadend = () => {
      setReading(false);
      const encoded = typeof reader.result === "string" && reader.result.split(",")[1];
      if (encoded) setPhoto(encoded);
      else setPhotoError("Không đọc được ảnh. Vui lòng chọn lại.");
    };
    reader.readAsDataURL(file);
  }
  const valid = general ? note.trim().length > 0 :
    chosen.length > 0 &&
    chosen.every((row) => {
      const quantity = Number(selected[row.key]);
      return (
        Number.isSafeInteger(quantity) &&
        quantity > 0 &&
        (!row.assetId || quantity === 1) &&
        (row.maxReportableQuantity == null ||
          quantity <= Number(row.maxReportableQuantity))
      );
    });
  function changeType(value: string) {
    setSeverity("");
    setSelected({});
    if (value === "general" && generalType) {
      setTypeId(String(generalType.referenceId));
      setCategory("general");
      return;
    }
    setTypeId(value);
    const nextType = availableTypes.find((t) => String(t.referenceId) === value);
    if (reception) {
      setCategory(nextType?.kind === "MISSING" ? "reusable" : "asset");
      return;
    }
    const nextAssets = nextType?.kind === "MISSING" ? objects.missingAssets : objects.assets;
    setCategory(nextAssets?.length ? "asset" : "reusable");
  }
  function choose(key: string, checked: boolean) {
    setSelected((previous) => {
      const next = { ...previous };
      if (checked) next[key] = "1";
      else delete next[key];
      return next;
    });
  }
  return (
    <form
      className="room-report-form"
      data-cleaning-continuation={cleaningWorkId ? "true" : undefined}
      onSubmit={(event) => {
        event.preventDefault();
        if (!type || !valid || pending || reading || photoError) return;
        submit(
          type,
          general ? [{ assetId: null, itemId: null, quantity: 1, generalIssue: true }] : chosen.map((row) => ({
            assetId: row.assetId || null,
            itemId: row.assetId ? null : row.itemId,
            quantity: Number(selected[row.key]),
            ...(row.generalIssue && { generalIssue: true }),
          })),
          note.trim(),
          showSeverity && severity ? Number(severity) : null,
          title.trim(),
          photo,
        );
      }}
    >
      <p>
        <strong>Phòng {objects.code}</strong>
        {objects.isOccupied != null && (objects.isOccupied ? " · Đang có khách" : " · Chưa có khách nhận phòng")}
      </p>
      {objects.isOccupied && !reception && (
        <p role="alert">Phòng đang có khách. Báo lễ tân để liên hệ khách và phối hợp chuyển phòng nếu cần.</p>
      )}
      <fieldset disabled={pending || reading}>
        <label>
          Loại báo cáo
          <select
            required
            value={general ? "general" : typeId}
            onChange={(event) => changeType(event.target.value)}
          >
            <option value="">Chọn loại báo cáo</option>
            {availableTypes.map((t) => (
              <option key={t.referenceId} value={t.referenceId}>
                {t.name}
              </option>
            ))}
            {generalType && <option value="general">{reception ? "Sự cố khác" : "Sự cố khác trong phòng"}</option>}
          </select>
        </label>
        {!availableTypes.length && (
          <p>Quản lý vận hành cần bật loại báo cáo trước.</p>
        )}
        {type && (
          <>
            {!reception && !missing && !supervisorAsset && (
              <p className="room-report-guidance">
                Phòng sẽ bị chặn khi gửi báo cáo. Với sự cố cần sửa chữa, trưởng đội bảo trì xác nhận kết quả sửa thành công.
              </p>
            )}
            {general ? (
              <p>Ghi rõ vị trí và sự cố như rò nước, điện hoặc cửa. Không cần chọn tài sản hay vật tư.</p>
            ) : !reception && (
              <div
                className="room-report-categories"
                role="group"
                aria-label="Nhóm đồ vật"
              >
                <button
                  type="button"
                  aria-pressed={category === "reusable"}
                  onClick={() => {
                    setCategory("reusable");
                    setSelected({});
                  }}
                >
                  Vật tư tái sử dụng
                </button>
                <button
                  type="button"
                  aria-pressed={category === "asset"}
                  onClick={() => {
                    setCategory("asset");
                    setSelected({});
                  }}
                >
                  Tài sản trong phòng
                </button>
              </div>
            )}
            {!reception && missing && !(category === "reusable" && spares.length && !reportable.length) && (
              <p className="room-report-guidance">
                {category === "reusable"
                  ? "Chọn khăn, ga hoặc đồ thay thế bị thiếu. Giám sát xác minh trước khi ghi giảm số đồ cũ không thu hồi được; báo cáo không trừ đồ sạch thêm lần nữa."
                  : "Chọn tài sản bị thiếu trong phòng. Sau khi giám sát xác minh, báo cáo được chuyển quản lý vận hành để xử lý mua bổ sung."}
              </p>
            )}
            {!general && <div
              className="room-report-item-list"
              role="group"
              aria-label="Đồ vật cần báo cáo"
            >
              {rows.map((row) => (
                <div
                  className={`room-report-item${selected[row.key] !== undefined ? " is-selected" : ""}`}
                  key={row.key}
                >
                  {row.firstSpare && (
                    <h3 className="room-report-spares">{categoryLabels.ROOM_SPARE}</h3>
                  )}
                  <label className="room-report-item-choice">
                    <input
                      type="checkbox"
                      disabled={row.hasOpenIssue || row.maxReportableQuantity === 0 || pending}
                      checked={selected[row.key] !== undefined}
                      onChange={(event) =>
                        choose(row.key, event.target.checked)
                      }
                    />
                    <span>
                      <strong>{row.name}</strong>
                      {!supervisor && row.code && <small>{row.code}</small>}
                      {row.generalIssue && !receptionMissing && <small>Báo sự cố chung</small>}
                      {row.conditionCode === "FAULTY" && <small>Đang hỏng</small>}
                      {row.hasOpenIssue && <small>Đã có sự cố đang xử lý</small>}
                      {row.maxReportableQuantity != null && (
                        <small>
                          Có thể báo thiếu: {row.maxReportableQuantity}
                        </small>
                      )}
                    </span>
                  </label>
                  {row.assetId ? (
                    <span>1 tài sản</span>
                  ) : (
                    <label className="room-report-quantity">
                      {receptionMissing ? "Số lượng" : missing ? "Số lượng thiếu" : "Số lượng hỏng"}
                      <input
                        aria-label={`Số lượng ${row.name}`}
                        type="number"
                        min="1"
                        step="1"
                        max={row.maxReportableQuantity ?? undefined}
                        disabled={selected[row.key] === undefined || pending}
                        required={selected[row.key] !== undefined}
                        value={selected[row.key] || ""}
                        onChange={(event) =>
                          setSelected((previous) => ({
                            ...previous,
                            [row.key]: event.target.value,
                          }))
                        }
                      />
                    </label>
                  )}
                </div>
              ))}
              {!rows.length && (
                <p className="room-report-empty">
                  {receptionMissing && category === "reusable"
                    ? "Chi nhánh chưa có đồ dùng phòng dự phòng để báo cáo."
                    : missing && category === "reusable"
                    ? "Chưa có vật tư thay thế đủ điều kiện báo thiếu cho công việc này. Liên hệ giám sát để kiểm tra dữ liệu cấp và thay đồ."
                    : "Chưa có tài sản hoặc vật tư thuộc phòng để báo cáo."}
                </p>
              )}
            </div>}
            {reportsSpare && !reception && (
              <p role="status">
                Phiếu sự cố chung sẽ ghi tên và số lượng đồ dùng để giám sát xác minh.
              </p>
            )}
            {showSeverity && (
              <label>
                Mức độ sự cố
                <select required value={severity} onChange={(e) => setSeverity(e.target.value)}>
                  <option value="">Chọn mức độ</option>
                  {objects.severities.map((item: Row) => (
                    <option key={item.referenceId} value={item.referenceId}>{item.name}</option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Tiêu đề sự cố
              <input
                value={title}
                maxLength={200}
                placeholder={chosen.length === 1 ? type.name + " · " + chosen[0].name : "Để trống để tự tạo tiêu đề"}
                onChange={(event) => setTitle(event.target.value)}
              />
            </label>
            <label>
              Mô tả tình trạng{general || type.requireNote ? " (bắt buộc)" : ""}
              <textarea
                value={note}
                required={general || type.requireNote === true}
                maxLength={2000}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Ghi rõ vị trí và tình trạng thực tế…"
              />
            </label>
            <label>
              Ảnh sự cố (JPEG hoặc PNG, tối đa 10 MB)
              <input type="file" accept="image/jpeg,image/png" onChange={(event) => readPhoto(event.target.files?.[0])} />
            </label>
            {(photo || photoError) && (
              <button type="button" onClick={(event) => {
                const input = event.currentTarget.form?.querySelector<HTMLInputElement>('input[type="file"]');
                if (input) input.value = "";
                readPhoto();
              }}>Bỏ ảnh</button>
            )}
            {photoError && <p role="alert">{photoError}</p>}
            <div className="room-report-actions">
              <span>{general ? "Báo sự cố chung của phòng" : `Đã chọn ${chosen.length} loại đồ`}</span>
              <button className="primary" disabled={pending || !valid || reading || !!photoError}>
                Gửi báo cáo
              </button>
            </div>
          </>
        )}
      </fieldset>
    </form>
  );
}
