import type { Row } from "./api";

export default function CleaningMaterialReportTable({
  lines,
  linen = false,
  showReference = false,
}: {
  lines: Row[];
  linen?: boolean;
  showReference?: boolean;
}) {
  if (!lines.length) return null;
  const quantityLabel = linen ? "Thay" : "Thực tế";
  return (
    <div className="table-scroll">
      <table className="mobile-records" aria-label={linen ? "Đồ vải" : "Vật tư tiêu hao"}>
        <thead>
          <tr>
            <th>Vật tư</th>
            {showReference && <th>Tham chiếu khi báo cáo</th>}
            <th>Đã kiểm tra</th>
            <th>{quantityLabel}</th>
            {linen && <th>Thu hỏng</th>}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.itemId}>
              <td data-label="Vật tư">
                <span>
                  {line.name || `#${line.itemId}`}
                  {linen && line.actual === 0 && line.recoveredDirty > 0 && line.recoveredDamaged != null && (
                    <small style={{ display: "block" }}>
                      Đã thu về {line.recoveredDirty + line.recoveredDamaged} {line.unit}
                    </small>
                  )}
                </span>
              </td>
              {showReference && (
                <td data-label="Tham chiếu khi báo cáo">
                  {line.reference == null ? "Chưa có định mức" : `${line.reference} ${line.unit}`}
                </td>
              )}
              <td data-label="Đã kiểm tra">{line.checked ? "Đã kiểm tra" : "Chưa kiểm tra"}</td>
              <td data-label={quantityLabel}>{line.actual} {line.unit}</td>
              {linen && (
                <td data-label="Thu hỏng">
                  {line.recoveredDamaged == null
                    ? "Báo cáo cũ chưa ghi thu hồi"
                    : <>{line.recoveredDamaged} {line.unit}</>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
