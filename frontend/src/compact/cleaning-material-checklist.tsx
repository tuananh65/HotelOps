import { Fragment, useEffect, useState } from "react";
import { BedDouble, Layers, RectangleHorizontal } from "lucide-react";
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

function linenAnswer(row: MaterialRow, answer: Answer): Answer {
  const changed = Number(answer.actual);
  const damaged = Number(answer.recoveredDamaged);
  let linenAction: string | null = null;
  if (changed > 0) linenAction = row.roomQuantity ? "REPLACE" : "FIRST";
  else if (damaged > 0) linenAction = "RECOVER";
  return {
    ...answer,
    linenAction,
    recoveredDirty:
      linenAction === "REPLACE" ? Math.max(0, changed - damaged) : 0,
    reason: null,
  };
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
  const { actual, recoveredDamaged } = answer;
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
    if (!validQuantity(recoveredDamaged))
      return { field: "recoveredDamaged", text: quantityMessage };
    const limit = row.recoverable ?? 0;
    if (Number(recoveredDamaged) > limit)
      return {
        field: "recoveredDamaged",
        text: `Chỉ có thể thu hỏng tối đa ${limit} ${row.unit} trong phòng.`,
      };
    if (row.roomQuantity && Number(actual) > limit)
      return {
        field: "actual",
        text: `Chỉ có thể thay tối đa ${limit} ${row.unit} trong phòng.`,
      };
    if (actual && Number(recoveredDamaged) > actual)
      return {
        field: "recoveredDamaged",
        text: "Số thu hỏng không được vượt số thay. Nhập Thay bằng 0 nếu chỉ thu hỏng.",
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
    const answer: Answer = {
      itemId: row.itemId,
      actual: quantity(prev?.actual),
      checked: prev?.checked === true,
      reason: null,
    };
    if (row.purpose !== "LINEN") return answer;
    answer.recoveredDamaged = quantity(prev?.recoveredDamaged);
    const derived = linenAnswer(row, answer);
    // Older drafts can describe a different movement with the same two counts.
    if (
      prev &&
      (prev.linenAction !== derived.linenAction ||
        prev.recoveredDirty !== derived.recoveredDirty ||
        prev.reason)
    ) {
      derived.checked = false;
    }
    return derived;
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
  const update = (items: number | number[], change: Partial<Answer>) => {
    const ids = new Set(Array.isArray(items) ? items : [items]);
    setDraft(
      (current) =>
        current && {
          ...current,
          answers: current.answers.map((answer) => {
            if (!ids.has(answer.itemId)) return answer;
            const row = data?.lines.find(
              (item) => item.itemId === answer.itemId,
            );
            const next = { ...answer, ...change };
            return row?.purpose === "LINEN" ? linenAnswer(row, next) : next;
          }),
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
  const [showEmpty, setShowEmpty] = useState(false);
  const group = lines.filter(
    ({ row }) => row.purpose === (linen ? "LINEN" : "CONSUMABLE"),
  );
  const empty = group.filter(
    ({ row, answer }) =>
      row.available === 0 &&
      !row.recorded &&
      !row.roomQuantity &&
      !row.recoverable &&
      answer.actual === 0 &&
      !answer.linenAction &&
      (!linen ||
        (answer.recoveredDirty === 0 && answer.recoveredDamaged === 0)),
  );
  const checkedEmpty = empty.filter(({ answer }) => answer.checked).length;
  const needsReview = validate && checkedEmpty < empty.length;
  const revealEmpty = showEmpty || needsReview;
  useEffect(() => {
    if (needsReview) setShowEmpty(true);
  }, [needsReview]);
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
  const checkedCount = group.filter(({ answer }) => answer.checked).length;
  const allChecked = checkedCount === group.length;
  const bulkLabel = allChecked ? "Bỏ tích tất cả" : "Tích tất cả";
  const toggleGroup = () =>
    update(
      group.map(({ row }) => row.itemId),
      { checked: !allChecked },
    );
  const title = linen ? "Đồ vải" : "Vật tư tiêu hao";

  return (
    <>
      <div className="completion-instructions">
        {linen ? (
          group.some(({ row }) => row.roomQuantity) && (
            <span>Nhập tổng số món đã thay vào cột Thay. Nếu chỉ thu đồ hỏng, nhập 0 ở cột Thay và ghi số lượng vào cột Thu hỏng.</span>
          )
        ) : (
          <span>Nhập số thực dùng. Giữ 0 nếu không dùng.</span>
        )}
        <div className="completion-bulk">
          {linen && empty.length !== group.length && (
            <button type="button" onClick={suggestCombo} disabled={disabled}>
              <Layers size={17} aria-hidden="true" />
              Thay đủ 1 combo
            </button>
          )}
          {!linen && (
            <button type="button" disabled={disabled} onClick={toggleGroup}>
              {bulkLabel}
            </button>
          )}
          <strong aria-live="polite">
            Đã kiểm {checkedCount}/{group.length}
          </strong>
        </div>
      </div>
      {empty.length > 0 && (
        <button
          type="button"
          disabled={disabled || needsReview}
          aria-expanded={revealEmpty}
          onClick={() => setShowEmpty(!showEmpty)}
        >
          {revealEmpty ? "Thu gọn" : "Hiện thêm"} {empty.length} mục có số dư 0
          · Đã kiểm {checkedEmpty}/{empty.length}
        </button>
      )}
      <table
        className={linen ? "completion-linen" : "completion-consumables"}
        aria-label={title}
      >
        <thead>
          <tr>
            <th scope="col">
              {linen ? (
                <label className="completion-check">
                  <input
                    type="checkbox"
                    aria-label={bulkLabel}
                    ref={(input) => {
                      if (input)
                        input.indeterminate = checkedCount > 0 && !allChecked;
                    }}
                    checked={allChecked}
                    disabled={disabled}
                    onChange={toggleGroup}
                  />
                  {title}
                </label>
              ) : (
                title
              )}
            </th>
            <th scope="col">{linen ? "Thay" : "Thực dùng"}</th>
            {linen && <th scope="col">Thu hỏng</th>}
          </tr>
        </thead>
        <tbody>
          {group.map((line) => {
            if (!revealEmpty && empty.includes(line)) return null;
            const { row, answer } = line;
            const issue = materialIssue(line, validate || answer.checked);
            const id = `material-error-${row.itemId}`;
            const validity = (field: keyof Answer) =>
              issue?.field === field
                ? { "aria-invalid": true, "aria-describedby": id }
                : {};
            const change = (patch: Partial<Answer>) =>
              update(row.itemId, patch);
            const Icon =
              row.code === "LIN-SHEET"
                ? BedDouble
                : row.code === "LIN-PILLOWCASE"
                  ? RectangleHorizontal
                  : Layers;

            function quantity(
              field: "actual" | "recoveredDamaged",
              label: string,
            ) {
              const value = answer[field] ?? "";
              const name = linen ? `${label} ${row.name}` : row.name;
              return (
                <div className="completion-quantity">
                  <button
                    type="button"
                    aria-label={`Giảm ${name}`}
                    disabled={disabled || !value}
                    onClick={() =>
                      change({ [field]: Math.max(0, Number(value) - 1) })
                    }
                  >
                    −
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="0"
                    step="1"
                    required
                    disabled={disabled}
                    aria-label={`${label} ${row.name}`}
                    {...validity(field)}
                    value={value}
                    onChange={(e) =>
                      change({
                        [field]:
                          e.target.value === "" ? "" : e.target.valueAsNumber,
                      })
                    }
                  />
                  <button
                    type="button"
                    aria-label={`Tăng ${name}`}
                    disabled={disabled}
                    onClick={() => change({ [field]: Number(value) + 1 })}
                  >
                    +
                  </button>
                </div>
              );
            }

            return (
              <Fragment key={row.itemId}>
                <tr>
                  <td>
                    <label className="completion-check">
                      <input
                        type="checkbox"
                        aria-label={`Đã kiểm tra ${row.name}`}
                        {...validity("checked")}
                        checked={answer.checked}
                        disabled={disabled}
                        onChange={(e) => change({ checked: e.target.checked })}
                      />
                      {linen && <Icon size={20} aria-hidden="true" />}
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
                  </td>
                  <td>{quantity("actual", linen ? "Thay" : "Thực tế")}</td>
                  {linen && <td>{quantity("recoveredDamaged", "Thu hỏng")}</td>}
                </tr>
                {(row.recorded > 0 || issue) && (
                  <tr>
                    <td colSpan={linen ? 3 : 2}>
                      {row.recorded > 0 && (
                        <small>
                          Đã ghi dùng {row.recorded} {row.unit}. Cần đối soát
                          trước khi ghi thêm.
                        </small>
                      )}
                      {issue && (
                        <p className="completion-error" role="alert" id={id}>
                          {issue.text}
                        </p>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <div className="completion-tools">
        <a href="#my-materials">Vật tư của tôi</a>
        <button type="button" onClick={reload} disabled={disabled}>
          Tải lại số dư
        </button>
      </div>
    </>
  );
}
