import { useEffect, useState } from "react";
import { dateKey, timestamp } from "./api";
import { AlertPopup } from "./alert-popup";
import { Empty, State, useQuery } from "./ui";
import UsePersonalMaterial from "./use-personal-material";
import CleanLinenCustody from "./clean-linen-custody";
import {
  activeHousekeepingShift,
  type WorkdaySnapshot,
} from "./shift-reminders";
import MaterialHandovers, {
  MaterialReturns,
  RequestMaterialReturn,
  RequestReusableReturn,
} from "./material-handovers";
import {
  supplyQuantity,
  type SupplyAllocation,
  type SupplyLedger,
  type SupplyBalance,
} from "./supply-api";

type BalanceProps = {
  branch: number;
  userId: number;
  assignmentIds: number[];
  activeId?: number;
  pendingReturnIds?: number[];
  revision: number;
  currentShift?: boolean;
};

export default function ShiftSupplyBalances(props: BalanceProps) {
  return props.currentShift ? (
    <CurrentShiftBalances {...props} />
  ) : (
    <HistoricalBalances {...props} />
  );
}

function CurrentShiftBalances({ branch, userId, revision }: BalanceProps) {
  const [refresh, setRefresh] = useState(0);
  const [calendarDate] = useState(dateKey);
  const [using, setUsing] = useState<SupplyBalance | null>(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    const reload = () => setRefresh((value) => value + 1);
    const events = [
      "focus",
      "compact:notification-change",
      "compact:shift-required",
      "compact:materials-changed",
    ];
    events.forEach((event) => window.addEventListener(event, reload));
    return () =>
      events.forEach((event) => window.removeEventListener(event, reload));
  }, []);
  const workday = useQuery<WorkdaySnapshot>(
    `workday?branchId=${branch}&date=${calendarDate}`,
    revision + refresh,
  );
  const active = activeHousekeepingShift(workday.data);
  const pending = workday.data?.pendingReconciliations ?? [];
  const query = useQuery<SupplyAllocation[]>(
    active
      ? `supplies/allocations?branchId=${branch}&userId=${userId}&assignmentId=${active.assignmentId}`
      : null,
    revision + refresh,
  );
  const rows = (query.data || []).filter(
    (row) =>
      row.assignmentId === active?.assignmentId && row.status !== "CLOSED",
  );
  const consumables = rows.flatMap((row) =>
    row.items.filter((item) => item.remaining > 0 || item.used > 0 || item.returned > 0),
  );
  const linenCodes=["LIN-SHEET","LIN-PILLOWCASE","DEMO-ITEM-3","LIN-BLANKET","LIN-PILLOW","P0-FILL-FACETOWEL"];
  const reusable = rows.flatMap((row) =>
    (row.reusableItems || []).filter((item) => !linenCodes.includes(item.code)),
  );
  useEffect(() => {
    setUsing(null);
  }, [active?.assignmentId]);
  return (
    <section aria-label="Vật tư đang giữ trong ca">
      {notice && <AlertPopup tone="success">{notice}</AlertPopup>}
      {active && (
        <MaterialHandovers
          key={`handovers-${active.assignmentId}`}
          branch={branch}
          revision={revision + refresh}
          saved={() => {
            setNotice("Đã xác nhận thực nhận và cập nhật số lượng đang giữ.");
            window.dispatchEvent(new Event("compact:materials-changed"));
          }}
        />
      )}
      <State {...workday} retry={() => setRefresh((value) => value + 1)}>
        {pending.map((shift) => (
          <PendingShiftBalances
            key={shift.assignmentId}
            branch={branch}
            userId={userId}
            shift={shift}
            revision={revision + refresh}
            reload={() => setRefresh((value) => value + 1)}
          />
        ))}
        {!active ? (
          !pending.length && <Empty>
            Chưa có ca buồng phòng đang làm. Danh sách vật tư của tôi đang
            trống.
          </Empty>
        ) : (
          <State {...query} retry={() => setRefresh((value) => value + 1)}>
            <p>{active.name} · Vật tư đang giữ trong ca</p>
            {!consumables.length && !reusable.length ? (
              <Empty>Chưa có vật tư đang giữ trong ca này.</Empty>
            ) : (
              <div className="table-scroll">
                <table className="request-stock">
                  <thead>
                    <tr>
                      <th>Vật tư</th>
                      <th>Đầu ca</th>
                      <th>Bổ sung</th>
                      <th>Đã dùng</th>
                      <th>Đã trả</th>
                      <th>Còn giữ</th>
                      <th>Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {consumables.map((item) => (
                      <tr key={`balance-${item.balanceId}`}>
                        <td>{item.name}</td>
                        <td data-label="Đầu ca">{supplyQuantity(item.initialIssued)}</td>
                        <td data-label="Bổ sung">{supplyQuantity(item.additionalIssued)}</td>
                        <td data-label="Đã dùng">{supplyQuantity(item.used)}</td>
                        <td data-label="Đã trả">{supplyQuantity(item.returned)}</td>
                        <td data-label="Còn giữ">{supplyQuantity(item.remaining)}</td>
                        <td>
                          {!["DEMO-ITEM-2","P0-FILL-BODYWASH","P0-FILL-TOOTHBRUSH","P0-FILL-TOOTHPASTE","DEMO-ITEM-4","P0-FILL-TOILETPAPER"].includes(item.code) ? <button
                            disabled={item.available <= 0}
                            onClick={() => {
                              setNotice("");
                              setUsing(item);
                            }}
                          >
                            Ghi nhận sử dụng
                          </button> : <span>Ghi tại checklist phòng</span>}
                        </td>
                      </tr>
                    ))}
                    {reusable.map((item) => (
                      <tr key={`reusable-${item.positionId}`}>
                        <td>
                          {item.name}
                          <small>Vật tư tái sử dụng</small>
                        </td>
                        <td data-label="Đầu ca">{item.initialIssued != null && supplyQuantity(item.initialIssued)}</td>
                        <td data-label="Bổ sung">{item.additionalIssued != null && supplyQuantity(item.additionalIssued)}</td>
                        <td data-label="Đã dùng">{item.used != null && supplyQuantity(item.used)}</td>
                        <td data-label="Đã trả">{item.returned != null && supplyQuantity(item.returned)}</td>
                        <td data-label="Còn giữ">{supplyQuantity(item.quantity)}</td>
                        <td>{item.quantity > 0 && "Chờ thủ kho đếm khi kết ca"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </State>
        )}
      </State>
      {active && <CleanLinenCustody key={active.assignmentId} branch={branch} assignmentId={active.assignmentId} revision={revision+refresh}/>}
      {using && active && (
        <UsePersonalMaterial
          balance={using}
          close={() => setUsing(null)}
          saved={() => {
            setUsing(null);
            setNotice("Đã ghi nhận sử dụng vật tư.");
          }}
        />
      )}
    </section>
  );
}

function PendingShiftBalances({ branch, userId, shift, revision, reload }: {
  branch: number;
  userId: number;
  shift: { assignmentId: number; name: string };
  revision: number;
  reload: () => void;
}) {
  const query = useQuery<SupplyAllocation[]>(
    `supplies/allocations?branchId=${branch}&userId=${userId}&assignmentId=${shift.assignmentId}`,
    revision,
  );
  const items = (query.data ?? [])
    .filter((row) => row.branchId === branch && row.userId === userId &&
      row.assignmentId === shift.assignmentId && row.status !== "CLOSED")
    .flatMap((row) => [
      ...row.items.map((item) => ({
        id: `balance-${item.balanceId}`,
        name: item.name,
        quantity: item.remaining,
      })),
      ...(row.reusableItems ?? []).map((item) => ({
        id: `position-${item.positionId}`,
        name: item.name + (item.status === "DIRTY" ? " (bẩn)" : item.status === "DAMAGED" ? " (hỏng)" : ""),
        quantity: item.quantity,
      })),
    ])
    .filter((item) => item.quantity > 0);
  return (
    <State {...query} retry={reload}>
      {items.length > 0 ? (
        <>
          <h3>{shift.name} · Vật tư chờ thủ kho kiểm đếm</h3>
          <table className="request-stock" aria-label={`Vật tư chờ trả · ${shift.name}`}>
            <thead><tr><th>Vật tư</th><th>Còn phải trả</th></tr></thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td data-label="Còn phải trả">{supplyQuantity(item.quantity)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : <Empty>Không còn vật tư chờ trả trong {shift.name}.</Empty>}
      <button type="button" onClick={reload}>Tải lại số dư</button>
    </State>
  );
}

function HistoricalBalances({
  branch,
  userId,
  assignmentIds,
  activeId,
  pendingReturnIds = [],
  revision,
}: BalanceProps) {
  const [refresh, setRefresh] = useState(0);
  const query = useQuery<SupplyAllocation[]>(
    `supplies/allocations?branchId=${branch}&userId=${userId}`,
    revision + refresh,
  );
  const rows = (query.data || []).filter(
    (row) =>
      assignmentIds.includes(row.assignmentId) ||
      row.status !== "CLOSED" ||
      row.assignmentId === activeId ||
      pendingReturnIds.includes(row.assignmentId),
  );
  return (
    <details className="panel">
      <summary>Vật tư của tôi · Nhận, sử dụng và hoàn trả</summary>
      <MaterialHandovers
        key={`handovers-${branch}-${userId}`}
        branch={branch}
        revision={revision + refresh}
        saved={() => setRefresh((value) => value + 1)}
      />
      <MaterialReturns
        key={`returns-${branch}-${userId}`}
        branch={branch}
        revision={revision + refresh}
      />
      <State {...query} retry={() => setRefresh((value) => value + 1)}>
        {rows.map((row) => (
          <Allocation
            key={row.allocationId}
            allocation={row}
            pendingReturn={pendingReturnIds.includes(row.assignmentId)}
            active={row.assignmentId === activeId && row.status !== "CLOSED"}
            revision={revision + refresh}
            saved={() => setRefresh((value) => value + 1)}
          />
        ))}
        {!rows.length && <p>Chưa có lượt cấp vật tư trong các ca đang xem.</p>}
      </State>
    </details>
  );
}
function Allocation({
  allocation,
  active,
  pendingReturn,
  revision,
  saved,
}: {
  allocation: SupplyAllocation;
  active: boolean;
  pendingReturn: boolean;
  revision: number;
  saved: () => void;
}) {
  const [showHistory, setShowHistory] = useState(false);
  const heldReusable = allocation.reusableItems?.filter((item) => item.quantity > 0);
  const history = useQuery<SupplyLedger[]>(
    showHistory
      ? `supplies/allocations/${allocation.allocationId}/history`
      : null,
    revision,
  );
  const kinds: Record<string, string> = {
    INITIAL: "Cấp đầu ca",
    ADDITIONAL: "Cấp bổ sung",
    RESERVE: "Giữ chỗ cũ",
    RELEASE: "Giải phóng giữ chỗ",
    USE: "Tiêu hao",
    RETURN: "Hoàn trả",
  };
  return (
    <section>
      <h3>Vật tư ca{allocation.createdAt && ` · ${timestamp(allocation.createdAt)}`}</h3>
      {allocation.status !== "CLOSED" && allocation.returnDueAt && (
        <p>
          Lịch hoàn trả cũ: {timestamp(allocation.returnDueAt)}. Vật tư cần được
          thủ kho đối soát thực tế.
        </p>
      )}
      <p>
        {allocation.status === "CLOSED"
          ? ["Đã đóng lượt cấp", timestamp(allocation.closedAt)].filter(Boolean).join(" · ")
          : pendingReturn
            ? "Ca đã kết thúc · Còn vật tư cần đối soát với thủ kho"
            : active
              ? "Ca đang hoạt động"
              : "Lượt cấp chưa đóng"}
      </p>
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Vật tư</th>
              <th>Đã nhận</th>
              <th>Đã dùng</th>
              <th>Đã trả</th>
              <th>Còn giữ</th>
              <th>Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {allocation.items.map((item) => (
              <tr key={item.balanceId}>
                <td data-label="Vật tư">{item.name}</td>
                <td data-label="Đã nhận">
                  {supplyQuantity(item.initialIssued + item.additionalIssued)}
                </td>
                <td data-label="Đã dùng">{supplyQuantity(item.used)}</td>
                <td data-label="Đã trả">{supplyQuantity(item.returned)}</td>
                <td data-label="Còn giữ">{supplyQuantity(item.remaining)}</td>
                <td data-label="Thao tác">
                  {allocation.status !== "CLOSED" && (
                    <RequestMaterialReturn balance={item} saved={saved} />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!!heldReusable?.length && (
        <ul>
          {heldReusable.map((item) => (
            <li key={item.positionId}>
              {item.name}: {supplyQuantity(item.quantity)} ·{" "}
              {(
                {
                  STAFF_HOLDING: "Đồ sạch đang giữ",
                  DIRTY: "Đồ đã dùng, chưa khả dụng",
                  DAMAGED: "Đồ hỏng, chưa khả dụng",
                } as Record<string, string>
              )[item.status] || item.status}
              <RequestReusableReturn
                branch={allocation.branchId}
                item={item}
                saved={saved}
              />
            </li>
          ))}
        </ul>
      )}
      {active && (
        <p>
          <a href="#documents">Yêu cầu bổ sung vật tư trong giờ ca</a>
        </p>
      )}
      <button
        type="button"
        aria-expanded={showHistory}
        onClick={() => setShowHistory((value) => !value)}
      >
        Lịch sử vật tư
      </button>
      {showHistory && (
        <State {...history}>
          <ol>
            {(history.data || []).map((entry) => (
              <li key={entry.ledgerId}>
                {entry.occurredAt && `${timestamp(entry.occurredAt)} · `}
                {kinds[entry.kind] || entry.kind} ·{" "}
                {allocation.items.find((item) => item.itemId === entry.itemId)
                  ?.name || "Vật tư"}
                : {supplyQuantity(entry.quantity)}
              </li>
            ))}
          </ol>
          {!history.data?.length && <p>Chưa có giao dịch.</p>}
        </State>
      )}
    </section>
  );
}
