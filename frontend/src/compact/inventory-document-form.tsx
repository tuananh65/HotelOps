import { wholeStep } from "./whole-number";
import { Fragment, useState } from "react";
import ReceiptCreateForm from "./receipt-create-form";
import { useAuth } from "./auth";
import { action, type Row } from "./api";
import { calendarDate } from "./date-display";
import { ConfirmationActions, State, useQuery } from "./ui";
import { documentNames, documentNumber } from "./inventory-document-model";

type Props = {
  form: { type: string; line?: Row; target?: string };
  kind: string;
  doc?: Row;
  context?: Row;
  lines: Row[];
  options: Row;
  pending: boolean;
  cancel: () => void;
  submit: (path: string, body: Row, method?: string) => Promise<unknown>;
};
export default function InventoryDocumentForm({
  form,
  kind,
  doc,
  context,
  lines,
  options,
  pending,
  cancel,
  submit,
}: Props) {
  const { branch } = useAuth();
  const [key] = useState(() => crypto.randomUUID());
  const [itemId, setItem] = useState(
    form.line?.itemId || options.items[0]?.itemId || 0,
  );
  const [quantity, setQuantity] = useState(String(form.line?.actualQty ?? 1));
  const [selectedWarehouse, setWarehouse] = useState(
    doc?.sourceWarehouseId ||
      doc?.destinationWarehouseId ||
      options.warehouses[0]?.warehouseId ||
      0,
  );
  const receivingTransfer =
    form.type === "derive" && form.target === "TRANSFER_RECEIPT";
  const warehouseId = receivingTransfer
    ? doc?.destinationWarehouseId
    : selectedWarehouse;
  const stockBranch = receivingTransfer
    ? doc?.destinationBranchId ?? doc?.branchId
    : branch;
  const stock = useQuery<Row[]>(
    stockBranch && (!receivingTransfer || warehouseId)
      ? `insights/stock?branchId=${stockBranch}`
      : null,
  );
  const [quantities, setQuantities] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      (context?.lines || []).map((l: Row) => [
        l.lineId,
        String(l.remaining[form.target!] ?? 0),
      ]),
    ),
  );
  const actualKind = doc?.kind || kind;
  const baseItem = options.items.find((i: Row) => i.itemId === itemId);
  const unit = options.references.find(
    (u: Row) => u.referenceId === (form.line?.unitId || baseItem?.baseUnitId),
  );
  const balance =
    stock.data?.find(
      (r) =>
        r.warehouseId === Number(warehouseId) && r.itemId === Number(itemId),
    )?.baseQty ?? (stock.data ? 0 : null);
  const outgoing = ["ISSUE", "TRANSFER"].includes(actualKind);
  const factor = Number(form.line?.conversionFactor || 1);
  const after =
    balance === null
      ? null
      : balance + Number(quantity) * factor * (outgoing ? -1 : 1);
  const selectWarehouse = (
    name: string,
    title: string,
    value?: string | number,
    onChange?: (value: string) => void,
  ) => (
    <label>
      {title}
      <select
        name={name}
        value={value}
        defaultValue={value === undefined ? "" : undefined}
        required
        onChange={(e) => onChange?.(e.target.value)}
      >
        <option value="">Chọn kho</option>
        {options.warehouses.map((w: Row) => (
          <option key={w.warehouseId} value={w.warehouseId}>
            {w.name}
          </option>
        ))}
      </select>
    </label>
  );
  if (form.type === "create" && kind === "RECEIPT")
    return <ReceiptCreateForm branchId={branch} options={options} pending={pending} cancel={cancel} submit={submit} />;
  if (form.type === "create")
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const reason = String(data.get("reason") || "").trim();
          submit("documents", {
            branchId: branch,
            kind,
            operationKey: key,
            sourceWarehouseId: kind === "STOCKTAKE"
              ? Number(data.get("sourceWarehouseId"))
              : null,
            destinationWarehouseId: kind === "REPLENISHMENT"
              ? Number(data.get("destinationWarehouseId"))
              : null,
            supplierName: data.get("supplierName") || null,
            expectedOn: data.get("expectedOn") || null,
            reason: reason || null,
          });
        }}
      >
        {kind === "STOCKTAKE" &&
          selectWarehouse(
            "sourceWarehouseId",
            "Kho xuất / kiểm kê",
            warehouseId,
            (v) => setWarehouse(Number(v)),
          )}
        {kind === "REPLENISHMENT" && selectWarehouse("destinationWarehouseId", "Kho nhận")}
        {kind === "REPLENISHMENT" && (
          <label>
            Nhà cung cấp
            <input name="supplierName" maxLength={200} />
          </label>
        )}
        {kind === "REPLENISHMENT" && (
          <label>
            Ngày dự kiến
            <input name="expectedOn" type="date" />
          </label>
        )}
        <label>
          Lý do
          <textarea name="reason" maxLength={2000} required />
        </label>
        <button className="primary" disabled={pending}>
          Tạo bản nháp
        </button>
      </form>
    );
  if (form.type === "derive") {
    const target = form.target!;
    const balances =
      receivingTransfer && (stock.loading || stock.error) ? undefined : stock.data;
    const eligible =
      context?.lines.filter((l: Row) => l.remaining[target] > 0) || [];
    const incomingByItem = new Map<number, number>();
    if (receivingTransfer) {
      for (const line of lines) {
        const incoming = Number(quantities[line.lineId] || 0) * line.conversionFactor;
        incomingByItem.set(line.itemId, (incomingByItem.get(line.itemId) ?? 0) + incoming);
      }
    }
    const invalid =
      !eligible.some((l: Row) => Number(quantities[l.lineId]) > 0) ||
      eligible.some(
        (l: Row) =>
          !Number.isFinite(Number(quantities[l.lineId])) ||
          Number(quantities[l.lineId]) < 0 ||
          Number(quantities[l.lineId]) > l.remaining[target],
      );
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          submit(`documents/${doc!.documentId}/derive`, {
            rowVersion: doc!.rowVersion,
            operationKey: key,
            kind: target,
            warehouseId: Number(data.get("warehouseId")) || null,
            reason: data.get("reason"),
            lines: eligible
              .filter((l: Row) => Number(quantities[l.lineId]) > 0)
              .map((l: Row) => ({
                lineId: l.lineId,
                quantity: Number(quantities[l.lineId]),
                ...(target === "RECEIPT" && {
                  expiresOn: data.get(`expiresOn-${l.lineId}`) || null,
                }),
              })),
          });
        }}
      >
        <p>
          Tạo {documentNames[target].toLowerCase()} từ {documentNumber(doc!)}. Bản
          nháp chưa thay đổi tồn kho.
        </p>
        {target === "ISSUE" && context?.receivingRoom && (
          <section className="panel">
            <strong>Địa điểm cấp đồ dùng bền</strong>
            <p>{context.receivingRoom}</p>
          </section>
        )}
        {((target === "ISSUE" && !doc?.sourceWarehouseId) ||
          (target === "RECEIPT" && !doc?.destinationWarehouseId)) &&
          selectWarehouse("warehouseId", "Kho thực hiện", warehouseId, (v) =>
            setWarehouse(Number(v)),
          )}
        {eligible.map((l: Row) => {
          const source = lines.find((s) => s.lineId === l.lineId)!;
          const current =
            balances?.find(
              (s) =>
                s.warehouseId === Number(warehouseId) &&
                s.itemId === source.itemId,
            )?.baseQty ?? (balances && !receivingTransfer ? 0 : null);
          const change = incomingByItem.get(source.itemId) ??
            Number(quantities[l.lineId]) * source.conversionFactor;
          const predicted =
            current === null
              ? null
              : current + change *
                  (target === "ISSUE" || target === "TRANSFER"
                    ? -1
                    : target === "ADJUSTMENT"
                      ? Math.sign(source.countedQty - source.expectedQty)
                      : target === "REVERSAL"
                        ? ["RECEIPT", "RETURN", "TRANSFER_RECEIPT"].includes(
                            actualKind,
                          )
                          ? -1
                          : 1
                        : 1);
          return (
            <Fragment key={l.lineId}>
              <label>
                {l.name} · {l.unit}
                <small>
                  Còn được xử lý: {l.remaining[target]} {l.unit}
                  {current !== null
                    ? ` · Tồn cơ sở: ${current} → ${predicted}`
                    : ""}
                  {receivingTransfer &&
                    current === null &&
                    (stock.loading
                      ? " · Đang tải tồn kho nhận…"
                      : " · Chưa có dữ liệu tồn kho nhận.")}
                </small>
                <input
                  type="number"
                  min={0}
                  max={l.remaining[target]}
                  step={wholeStep(l.remaining[target])}
                  required
                  readOnly={["ADJUSTMENT", "REVERSAL"].includes(target)}
                  value={quantities[l.lineId]}
                  onChange={(e) =>
                    setQuantities({ ...quantities, [l.lineId]: e.target.value })
                  }
                />
              </label>
              {target === "RECEIPT" && (
                <label>
                  Hạn sử dụng · {l.name}
                  <input
                    name={`expiresOn-${l.lineId}`}
                    type="date"
                    disabled={Number(quantities[l.lineId]) <= 0}
                  />
                </label>
              )}
            </Fragment>
          );
        })}
        <label>
          Lý do
          <textarea name="reason" required maxLength={2000} />
        </label>
        {["ADJUSTMENT", "RETURN", "REVERSAL"].includes(target) && (
          <p>Bản nháp cần được người khác duyệt trước khi ghi sổ.</p>
        )}
        <button className="primary" disabled={pending || invalid}>
          {target === "TRANSFER" ? "Tạo bản nháp" : "Tạo chứng từ liên kết"}
        </button>
      </form>
    );
  }
  if (form.type === "line")
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          submit(
            `documents/${doc!.documentId}/lines${form.line ? `/${form.line.lineId}` : ""}`,
            {
              rowVersion: doc!.rowVersion,
              itemId,
              unitId: form.line?.unitId || baseItem.baseUnitId,
              quantity:
                actualKind === "STOCKTAKE"
                  ? form.line?.actualQty || 1
                  : Number(quantity),
              unitCost: form.line?.unitCost ?? null,
              countedQty:
                actualKind === "STOCKTAKE"
                  ? Number(data.get("countedQty"))
                  : null,
              sourceLineId: form.line?.sourceLineId || null,
              ...(actualKind === "RECEIPT" && {
                expiresOn: data.get("expiresOn") || null,
              }),
            },
            form.line ? "PUT" : "POST",
          );
        }}
      >
        <label>
          Vật tư
          <select
            value={itemId}
            disabled={!!form.line}
            onChange={(e) => setItem(Number(e.target.value))}
            required
          >
            {options.items.map((i: Row) => (
              <option key={i.itemId} value={i.itemId}>
                {i.code} · {i.name}
              </option>
            ))}
          </select>
        </label>
        {actualKind !== "STOCKTAKE" && (
          <>
            <label>
              Số lượng · {unit?.name}
              <input
                type="number"
                min={1}
                step="1"
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </label>
          </>
        )}
        {actualKind === "RECEIPT" && (
          <label>
            Hạn sử dụng
            <input name="expiresOn" type="date" defaultValue={form.line?.expiresOn || ""} />
          </label>
        )}
        {actualKind === "STOCKTAKE" && (
          <label>
            Số lượng thực đếm · {unit?.name}
            <input
              name="countedQty"
              type="number"
              min={0}
              step={1}
              required
              defaultValue={form.line?.countedQty ?? 0}
            />
          </label>
        )}
        {balance !== null && actualKind !== "STOCKTAKE" && (
          <p>
            Tồn cơ sở hiện tại: {balance} · Dự kiến sau ghi sổ: {after}
          </p>
        )}
        {!!stock.error && (
          <p>Chưa tải được tồn hiện tại. Backend sẽ kiểm tra khi ghi sổ.</p>
        )}
        <button
          className="primary"
          disabled={
            pending || !baseItem || (outgoing && after !== null && after < 0)
          }
        >
          Lưu vật tư
        </button>
      </form>
    );
  const differences = lines.filter(line => line.countedQty != null && line.expectedQty != null)
    .map(line => line.countedQty - line.expectedQty).filter(delta => delta !== 0);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit(
          `documents/${doc!.documentId}/actions/${form.type}`,
          action(doc!.rowVersion, {
            operationKey: key,
            reason: new FormData(e.currentTarget).get("reason") || null,
          }),
        );
      }}
    >
      <p>
        {form.type === "post"
          ? "Ghi sổ sẽ cập nhật tồn kho. Chứng từ đã ghi sổ không được sửa trực tiếp."
          : form.type === "approve"
            ? "Kiểm tra số lượng và chứng từ nguồn trước khi duyệt. Người ghi sổ phải khác người duyệt."
            : form.type === "close"
              ? "Đóng yêu cầu sẽ ngừng tiếp nhận phần còn lại."
              : "Xác nhận thay đổi trạng thái chứng từ."}
      </p>
      {form.type === "count" && (
        <p role="status">
          Đã đếm {lines.length} dòng · {differences.length} dòng chênh lệch ·
          Thừa +{differences.reduce((total, delta) => total + Math.max(0, delta), 0).toLocaleString("vi-VN", {maximumFractionDigits: 6})} ·
          Thiếu −{differences.reduce((total, delta) => total + Math.max(0, -delta), 0).toLocaleString("vi-VN", {maximumFractionDigits: 6})}
        </p>
      )}
      {form.type === "post" && (
        <State {...stock}>
          <div>
            {lines.map((line) => {
              const info = context?.lines.find(
                (l: Row) => l.lineId === line.lineId,
              );
              const delta =
                line.actualQty *
                line.conversionFactor *
                (outgoing
                  ? -1
                  : actualKind === "ADJUSTMENT"
                    ? Math.sign(
                        (line.countedQty || 0) - (line.expectedQty || 0),
                      )
                    : 1);
              return (
                <p key={line.lineId}>
                  {info?.name} · {line.actualQty} {info?.unit}
                  {actualKind === "RECEIPT" && line.expiresOn && ` · Hạn sử dụng: ${calendarDate(line.expiresOn)}`}
                  {info?.balance != null &&
                  !["REVERSAL", "ADJUSTMENT"].includes(actualKind)
                    ? ` · Tồn cơ sở: ${info.balance} → ${info.balance + delta}`
                    : ""}
                </p>
              );
            })}
          </div>
        </State>
      )}
      <label>
        Lý do / ghi chú
        <textarea
          name="reason"
          maxLength={2000}
          required={["cancel", "close", "reject"].includes(form.type)}
        />
      </label>
      <ConfirmationActions pending={pending} cancel={cancel} />
    </form>
  );
}
