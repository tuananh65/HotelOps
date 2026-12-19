import { useEffect, useState } from "react";
import { message } from "./api";
import { useQuery } from "./ui";

type Quantity = number | "";
type MaterialRow = {
  itemId: number;
  code: string;
  name: string;
  unit: string;
  purpose: "CONSUMABLE" | "LINEN";
  reference: number | null;
  available: number;
  recorded: number;
  roomQuantity?: number;
  recoverable?: number;
};
type Preview = {
  userId: number;
  workId: number;
  assignmentId: number;
  executionStartedAt: string;
  version: string;
  lines: MaterialRow[];
};
type Answer = {
  itemId: number;
  actual: Quantity;
  checked: boolean;
  reason: string | null;
  recoveredDirty?: Quantity;
  recoveredDamaged?: Quantity;
  linenAction?: string | null;
};
type Line = { row: MaterialRow; answer: Answer };
type Issue = { field: keyof Answer; text: string };

function needsReason(answer: Answer) {
  return (
    answer.linenAction === "ADD" ||
    (answer.linenAction === "REPLACE" &&
      answer.actual !==
        Number(answer.recoveredDirty) + Number(answer.recoveredDamaged))
  );
}

function validQuantity(q: Quantity | undefined) {
  return (
    typeof q === "number" &&
    Number.isInteger(q) &&
    q >= 0 &&
    q <= 99999999999999
  );
}

export function materialIssue(
  { row, answer }: Line,
  requireCheck = true,
): Issue | undefined {
  const { actual, recoveredDirty, recoveredDamaged, linenAction } = answer;
  const quantityMessage = "Nhập số nguyên từ 0 trở lên.";
  if (!validQuantity(actual)) return { field: "actual", text: quantityMessage };
  if (row.recorded > 0 && actual !== 0)
    return {
      field: "actual",
      text: "Đã ghi dùng trước đó. Nhập 0 hoặc đối soát trước khi ghi thêm.",
    };
  if (Number(actual) > row.available)
    return {
      field: "actual",
      text: `Không đủ vật tư. Chỉ còn ${row.available} ${row.unit}.`,
    };
  if (row.purpose === "LINEN") {
    if (!validQuantity(recoveredDirty))
      return { field: "recoveredDirty", text: quantityMessage };
    if (!validQuantity(recoveredDamaged))
      return { field: "recoveredDamaged", text: quantityMessage };
    const recovered = Number(recoveredDirty) + Number(recoveredDamaged);
    const limit = row.recoverable ?? 0;
    if (recovered > limit)
      return {
        field:
          Number(recoveredDirty) > limit
            ? "recoveredDirty"
            : "recoveredDamaged",
        text: `Tổng bẩn và hỏng là ${recovered}. Chỉ được thu hồi tối đa ${limit} ${row.unit}.`,
      };
    switch (linenAction) {
      case "LEGACY":
        return {
          field: "linenAction",
          text: "Cần quản lý đối soát số dư tại phòng. Báo thiếu hoặc hỏng qua Sự cố phòng.",
        };
      case "FIRST":
        if (row.roomQuantity)
          return {
            field: "linenAction",
            text: "Phòng đã có đồ vải. Chọn thay thế hoặc bổ sung.",
          };
        if (recovered)
          return {
            field: "linenAction",
            text: "Đặt lần đầu không kèm thu hồi đồ cũ.",
          };
        if (!actual)
          return { field: "actual", text: "Nhập số lượng sạch đặt lần đầu." };
        break;
      case "REPLACE":
        if (!actual)
          return {
            field: "actual",
            text: "Nhập số lượng sạch đặt mới để thay thế.",
          };
        if (!recovered)
          return {
            field: "recoveredDirty",
            text: "Nhập lượng bẩn hoặc hỏng đã thu hồi khi thay thế.",
          };
        break;
      case "ADD":
        if (recovered)
          return {
            field: "linenAction",
            text: "Khi có thu hồi, chọn thay thế hoặc chỉ thu hồi.",
          };
        if (!actual)
          return { field: "actual", text: "Nhập số lượng sạch bổ sung." };
        break;
      case "RECOVER":
        if (actual)
          return {
            field: "actual",
            text: "Khi chỉ thu hồi, số lượng sạch đặt mới phải bằng 0.",
          };
        if (!recovered)
          return {
            field: "recoveredDirty",
            text: "Nhập số lượng bẩn hoặc hỏng đã thu hồi.",
          };
        break;
      default:
        if (actual || recovered || linenAction)
          return {
            field: "linenAction",
            text: "Chọn thao tác phù hợp với số lượng đã nhập.",
          };
    }
    if (needsReason(answer) && !answer.reason?.trim())
      return {
        field: "reason",
        text:
          linenAction === "ADD"
            ? "Nhập lý do bổ sung."
            : "Ghi lý do số đặt mới khác số thu hồi.",
      };
  }
  if (requireCheck && !answer.checked)
    return { field: "checked", text: "Đánh dấu đã kiểm tra mục này." };
}

function readStoredAnswers(key: string): Answer[] {
  try {
    const stored = JSON.parse(sessionStorage.getItem(key) || "[]");
    if (Array.isArray(stored)) return stored;
  } catch {
    /* The form also works without browser storage. */
  }
  return [];
}

function matchAnswers(data: Preview, saved: Answer[]) {
  return data.lines.map((row): Answer => {
    const prev = saved.find((a) => a?.itemId === row.itemId);
    const quantity = (value?: Quantity) =>
      typeof value === "number" || value === "" ? value : 0;
    return {
      itemId: row.itemId,
      actual: quantity(prev?.actual),
      checked: prev?.checked === true,
      reason:
        typeof prev?.reason === "string" ? prev.reason.slice(0, 2000) : null,
      ...(row.purpose === "LINEN"
        ? {
            recoveredDirty: quantity(prev?.recoveredDirty),
            recoveredDamaged: quantity(prev?.recoveredDamaged),
            linenAction: prev?.linenAction || null,
          }
        : {}),
    };
  });
}

export function useCleaningMaterials(workId: number | null) {
  const [revision, refresh] = useState(0);
  const preview = useQuery<Preview>(
    workId ? `work/${workId}/material-checklist` : null,
    revision,
    false,
  );
  const [draft, setDraft] = useState<{ key: string; answers: Answer[] } | null>(
    null,
  );
  const data = preview.data;
  const key = data
    ? `hotelops.material-draft:${data.userId}:${data.workId}:${data.assignmentId}:${data.executionStartedAt}`
    : "";
  useEffect(() => {
    if (!data || preview.loading) return;
    setDraft((current) => {
      const answers =
        current?.key === key ? current.answers : readStoredAnswers(key);
      return { key, answers: matchAnswers(data, answers) };
    });
  }, [data, key, preview.loading]);
  useEffect(() => {
    if (!draft || draft.key !== key) return;
    try {
      sessionStorage.setItem(key, JSON.stringify(draft.answers));
    } catch {
      /* Keep the in-memory draft. */
    }
  }, [draft, key]);
  const lines: Line[] = [];
  if (data && draft?.key === key) {
    for (const row of data.lines) {
      const answer = draft.answers.find((item) => item.itemId === row.itemId);
      if (answer) lines.push({ row, answer });
    }
  }
  const ready =
    !!data &&
    !preview.loading &&
    !preview.error &&
    lines.length > 0 &&
    lines.length === data.lines.length;
  const update = (id: number, change: Partial<Answer>) => {
    setDraft(
      (current) =>
        current && {
          ...current,
          answers: current.answers.map((answer) =>
            answer.itemId === id ? { ...answer, ...change } : answer,
          ),
        },
    );
  };
  return {
    lines,
    ready,
    update,
    loading: preview.loading || (!!data && draft?.key !== key),
    error: preview.error,
    reload: () => refresh((n) => n + 1),
    submission: ready
      ? { version: data.version, lines: lines.map(({ answer }) => answer) }
      : null,
    clear: () => {
      try {
        sessionStorage.removeItem(key);
      } catch {
        /* Optional storage. */
      }
    },
  };
}

type ChecklistProps = {
  materials: ReturnType<typeof useCleaningMaterials>;
  linen: boolean;
  validate: boolean;
  disabled: boolean;
};

export default function CleaningMaterialChecklist({
  materials,
  linen,
  validate,
  disabled,
}: ChecklistProps) {
  const { ready, lines, loading, error, update, reload } = materials;
  const group = lines.filter(
    ({ row }) => row.purpose === (linen ? "LINEN" : "CONSUMABLE"),
  );
  function suggestCombo() {
    for (const { row } of group) {
      if (["LIN-SHEET", "LIN-PILLOWCASE", "DEMO-ITEM-3"].includes(row.code))
        update(row.itemId, {
          actual: row.code === "LIN-SHEET" ? 1 : 2,
          checked: false,
        });
    }
  }
  if (loading) return <p role="status">Đang tải số dư vật tư…</p>;
  if (!ready)
    return (
      <div role="alert" className="completion-error">
        {error ? message(error) : "Chưa có dữ liệu vật tư cho lượt dọn này."}
        <button type="button" onClick={reload} disabled={disabled}>
          Thử lại
        </button>
      </div>
    );
  if (!group.length)
    return <p>Không có {linen ? "đồ vải" : "vật tư tiêu hao"} cần kiểm tra.</p>;
  return (
    <>
      <div className="completion-instructions">
        <span>
          {linen
            ? "Nhập riêng số đặt mới và số thu hồi."
            : "Nhập số thực dùng. Giữ 0 nếu không dùng."}
        </span>
        <strong aria-live="polite">
          Đã kiểm {group.filter(({ answer }) => answer.checked).length}/
          {group.length}
        </strong>
      </div>
      {linen && (
        <div className="completion-combo">
          <button type="button" onClick={suggestCombo} disabled={disabled}>
            Thay đủ 1 combo
          </button>
          <small>1 ga, 2 vỏ gối, 2 khăn tắm sạch</small>
        </div>
      )}
      <div className={linen ? "completion-linen" : "completion-consumables"}>
        {group.map(({ row, answer }) => {
          const issue = materialIssue(
            { row, answer },
            validate || answer.checked,
          );
          const id = `material-error-${row.itemId}`;
          const validity = (field: keyof Answer) =>
            issue?.field === field
              ? { "aria-invalid": true, "aria-describedby": id }
              : {};
          const change = (patch: Partial<Answer>) => update(row.itemId, patch);
          function quantity(
            field: "actual" | "recoveredDirty" | "recoveredDamaged",
            label: string,
          ) {
            return (
              <input
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                required
                aria-label={`${label} ${row.name}`}
                {...validity(field)}
                value={answer[field] ?? ""}
                onChange={(e) =>
                  change({
                    [field]:
                      e.target.value === "" ? "" : e.target.valueAsNumber,
                  })
                }
              />
            );
          }
          return (
            <fieldset
              key={row.itemId}
              disabled={disabled}
              className="completion-line"
              aria-label={row.name}
              data-invalid={issue ? "true" : undefined}
            >
              <div className="completion-line-head">
                <label className="completion-check">
                  <input
                    type="checkbox"
                    aria-label={`Đã kiểm tra ${row.name}`}
                    {...validity("checked")}
                    checked={answer.checked}
                    onChange={(e) => change({ checked: e.target.checked })}
                  />
                  <span>
                    {row.name}
                    <small>
                      Còn {row.available} {row.unit}
                      {!linen &&
                        row.reference != null &&
                        ` · Gợi ý\u00a0${row.reference}`}
                    </small>
                  </span>
                </label>
                {linen ? (
                  <small>
                    Trong phòng {row.roomQuantity ?? 0}
                    <br />
                    Có thể thu {row.recoverable ?? 0}
                  </small>
                ) : (
                  <div className="completion-quantity">
                    <button
                      type="button"
                      aria-label={`Giảm ${row.name}`}
                      disabled={!answer.actual}
                      onClick={() =>
                        change({
                          actual: Math.max(0, Number(answer.actual) - 1),
                        })
                      }
                    >
                      −
                    </button>
                    {quantity("actual", "Thực tế")}
                    <button
                      type="button"
                      aria-label={`Tăng ${row.name}`}
                      onClick={() =>
                        change({ actual: Number(answer.actual) + 1 })
                      }
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
              {row.recorded > 0 && (
                <small>
                  Đã ghi dùng {row.recorded} {row.unit}. Cần đối soát trước khi
                  ghi thêm.
                </small>
              )}
              {linen && (
                <>
                  <select
                    aria-label={`Thao tác ${row.name}`}
                    {...validity("linenAction")}
                    value={answer.linenAction || ""}
                    onChange={(e) =>
                      change({ linenAction: e.target.value || null })
                    }
                  >
                    <option value="">Không thay đổi</option>
                    <option value="FIRST">Đặt lần đầu</option>
                    <option value="REPLACE">Thay đồ tại phòng</option>
                    <option value="ADD">Bổ sung thêm</option>
                    <option value="RECOVER">Chỉ thu hồi</option>
                    <option value="LEGACY">Cần đối soát số dư</option>
                  </select>
                  <div className="completion-counts">
                    <label>Đặt sạch{quantity("actual", "Thực tế")}</label>
                    <label>
                      Thu bẩn{quantity("recoveredDirty", "Thu hồi bẩn")}
                    </label>
                    <label>
                      Thu hỏng{quantity("recoveredDamaged", "Thu hồi hỏng")}
                    </label>
                  </div>
                  {needsReason(answer) && (
                    <label>
                      {answer.linenAction === "ADD"
                        ? "Lý do bổ sung"
                        : "Lý do chênh lệch"}
                      <input
                        aria-label={`Lý do chênh lệch ${row.name}`}
                        {...validity("reason")}
                        maxLength={2000}
                        value={answer.reason || ""}
                        onChange={(e) => change({ reason: e.target.value })}
                      />
                    </label>
                  )}
                </>
              )}
              {issue && (
                <p className="completion-error" role="alert" id={id}>
                  {issue.text}
                </p>
              )}
            </fieldset>
          );
        })}
      </div>
      <div className="completion-tools">
        <a href="#my-materials">Vật tư của tôi</a>
        <button type="button" onClick={reload} disabled={disabled}>
          Tải lại số dư
        </button>
      </div>
    </>
  );
}
