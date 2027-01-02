import { useState } from "react";
import CleaningCompletionReport from "./cleaning-completion-report";
import type { Row } from "./api";

export default function MaintenanceResultReport({
  work,
  pending,
  busy,
  saved,
  cancel,
  canReplace,
  assets,
}: {
  work: Row;
  pending: boolean;
  busy: (value: boolean) => void;
  saved: () => void;
  cancel: () => void;
  canReplace: boolean;
  /** Items on a report about several; the technician marks which ones cannot be repaired. */
  assets?: Row[] | null;
}) {
  const [failed, setFailed] = useState<number[]>([]);
  const [outcome, setOutcome] = useState<"complete" | "unrepairable">(
    "complete",
  );
  return (
    <div className="maintenance-result-report">
      <fieldset disabled={pending} className="maintenance-result-options">
        <legend>Kết quả sửa chữa</legend>
        <label>
          <input
            type="radio"
            name="maintenance-outcome"
            value="complete"
            checked={outcome === "complete"}
            onChange={() => setOutcome("complete")}
          />
          Sửa thành công
        </label>
        <label>
          <input
            type="radio"
            name="maintenance-outcome"
            value="unrepairable"
            disabled={!canReplace}
            checked={outcome === "unrepairable"}
            onChange={() => setOutcome("unrepairable")}
          />
          Không thể sửa
        </label>
        {!canReplace && (
          <p>
            Công việc chưa gắn tài sản cần thay mới. Liên hệ trưởng đội bảo trì
            để kiểm tra thông tin tài sản.
          </p>
        )}
      </fieldset>
      {outcome === "unrepairable" && !!assets?.length && (
        <fieldset disabled={pending} className="maintenance-result-options">
          <legend>Đồ vật không thể sửa</legend>
          {assets.map((asset) => (
            <label key={asset.assetId}>
              <input
                type="checkbox"
                checked={failed.includes(asset.assetId)}
                onChange={(event) => setFailed((previous) => event.target.checked
                  ? [...previous, asset.assetId]
                  : previous.filter((id) => id !== asset.assetId))}
              />
              {asset.name}
            </label>
          ))}
        </fieldset>
      )}
      <CleaningCompletionReport
        key={outcome}
        work={work}
        maintenanceOutcome={outcome}
        failedAssetIds={outcome === "unrepairable" && assets?.length ? failed : undefined}
        pending={pending}
        busy={busy}
        saved={saved}
        cancel={cancel}
      />
    </div>
  );
}
