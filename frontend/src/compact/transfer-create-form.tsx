import { useState, type ComponentProps } from "react";
import { fields, type Row } from "./api";
import { useAuth } from "./auth";
import InventoryDocumentForm from "./inventory-document-form";
import { State, useQuery } from "./ui";

type Props = Pick<ComponentProps<typeof InventoryDocumentForm>, "options" | "pending" | "submit" | "cancel"> & {
  revision?: number;
};

export default function TransferCreateForm({ options, pending, submit, cancel, revision = 0 }: Props) {
  const { branch } = useAuth();
  const local: Row[] = options.warehouses;
  const [operationKey] = useState(() => crypto.randomUUID());
  const [sourceId, setSource] = useState<number>(local[0]?.warehouseId ?? 0);
  const [destinationId, setDestination] = useState(0);
  const [selectedId, setSelected] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const reload = () => setRefresh(value => value + 1);
  const catalog = useQuery<{ warehouses: Row[]; requests: Row[] }>(
    `documents/transfer-destinations?branchId=${branch}`, revision + refresh,
  );
  const source = local.find(w => w.warehouseId === sourceId);
  const remote = catalog.data?.warehouses ?? [];
  const destinations = [...local, ...remote].filter(w => w.warehouseId !== sourceId);
  const destination = destinations.find(w => w.warehouseId === destinationId);
  const crossBranch = remote.some(w => w.warehouseId === destinationId);
  const requests = (catalog.data?.requests ?? []).filter(r =>
    r.sourceWarehouseId === sourceId && r.destinationWarehouseId === destinationId &&
    r.destinationBranchId === destination?.branchId,
  );
  const request = requests.length === 1 ? requests[0] : requests.find(r => r.documentId === selectedId);
  const detail = useQuery(crossBranch && request ? `documents/${request.documentId}` : null, revision + refresh);
  const doc = detail.data?.document?.fields;
  const inventory = detail.data?.inventory;
  const eligible = doc && doc.documentId === request?.documentId && doc.kind === "TRANSFER_REQUEST" &&
    source && doc.branchId === branch && doc.sourceWarehouseId === sourceId &&
    doc.destinationBranchId === destination?.branchId && doc.destinationWarehouseId === destinationId &&
    doc.status === "APPROVED" && doc.approvedBy && !doc.closedAt &&
    inventory?.derivations.includes("TRANSFER") && inventory.lines.some((line: Row) => line.remaining.TRANSFER > 0);

  return (
    <div className="transfer-create">
      <label>
        Kho xuất
        <select disabled={pending} value={source?.warehouseId ?? ""} onChange={e => {
          setSource(Number(e.target.value));
          setDestination(0);
          setSelected(0);
        }}>
          {!source && <option value="">Chọn kho</option>}
          {local.map(w => <option key={w.warehouseId} value={w.warehouseId}>{w.name}</option>)}
        </select>
      </label>
      <label>
        Kho nhận
        <select disabled={pending || !source} value={destination?.warehouseId ?? ""} onChange={e => {
          setDestination(Number(e.target.value));
          setSelected(0);
        }}>
          <option value="">Chọn kho</option>
          {destinations.map(w => <option key={w.warehouseId} value={w.warehouseId}>{w.name}</option>)}
        </select>
      </label>
      <State {...catalog} retry={reload}>
        {crossBranch ? (
          <>
            {requests.length ? (
              <label>
                Đề nghị đã duyệt
                <select value={request?.documentId ?? ""} disabled={pending} onChange={e => setSelected(Number(e.target.value))}>
                  {requests.length > 1 && <option value="">Chọn đề nghị</option>}
                  {requests.map(r => (
                    <option key={r.documentId} value={r.documentId}>#{r.documentId}{r.reason && ` · ${r.reason}`}</option>
                  ))}
                </select>
              </label>
            ) : (
              <p role="status">
                Chưa có đề nghị đã duyệt còn số lượng để chuyển. Quản lý bên nhận cần lập đề nghị và quản lý bên xuất duyệt.
              </p>
            )}
            <State {...detail} retry={reload}>
              {eligible ? (
                <InventoryDocumentForm
                  key={`${doc.documentId}-${doc.rowVersion}`}
                  form={{ type: "derive", target: "TRANSFER" }}
                  kind="TRANSFER" doc={doc} context={inventory} lines={fields(detail.data.lines)}
                  options={options} pending={pending} submit={submit} cancel={cancel}
                />
              ) : (
                <>
                  {request && <p role="status">Đề nghị này đã hết số lượng hoặc không còn đủ điều kiện chuyển.</p>}
                  <button className="primary" disabled>Tạo bản nháp</button>
                  <button type="button" disabled={pending} onClick={reload}>Tải lại đề nghị</button>
                </>
              )}
            </State>
          </>
        ) : (
          <form onSubmit={event => {
            event.preventDefault();
            if (!source || !destination || pending) return;
            const data = new FormData(event.currentTarget);
            submit("documents", {
              branchId: branch, kind: "TRANSFER", operationKey,
              sourceWarehouseId: sourceId, destinationWarehouseId: destinationId,
              reason: String(data.get("reason")).trim(),
            });
          }}>
            <label>Lý do<textarea name="reason" maxLength={2000} required /></label>
            <button className="primary" disabled={pending || !source || !destination}>Tạo bản nháp</button>
          </form>
        )}
      </State>
    </div>
  );
}
