import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { Empty, State, useQuery } from "./ui";
import {
  dispatchPath,
  dispatchReason,
  dispatchTime,
  type DispatchCandidate,
  type DispatchResult,
} from "./cleaning-dispatch";

export default function CleaningDispatchFields({
  roomId,
  workId,
  parentWorkId,
  name = "assigneeUserId",
  revision,
  pending,
  initialSupport = false,
  onReady,
  onHint,
}: {
  roomId?: number;
  workId?: number;
  parentWorkId?: number;
  name?: string;
  revision: number;
  pending: boolean;
  initialSupport?: boolean;
  onReady: (ready: boolean) => void;
  onHint?: (message: string) => void;
}) {
  const { branch } = useAuth();
  const [duration, setDuration] = useState(30);
  const [support, setSupport] = useState(initialSupport);
  const [retry, refresh] = useState(0);
  const path = dispatchPath({
    branchId: branch,
    roomId,
    workId,
    parentWorkId,
    durationMinutes: duration,
    support,
  });
  useEffect(() => {
    if (pending) return;
    const timer = window.setInterval(() => refresh((n) => n + 1), 30000);
    return () => window.clearInterval(timer);
  }, [pending]);
  return (
    <section
      className="cleaning-dispatch-fields"
      aria-label="Chọn nhân viên theo thời lượng"
    >
      <fieldset className="duration-options" disabled={pending}>
        <legend>Thời lượng dọn từ giờ bắt đầu dự kiến</legend>
        <div>
          {[20, 25, 30].map((minutes) => (
            <label key={minutes}>
              <input
                type="radio"
                name="durationMinutes"
                value={minutes}
                checked={duration === minutes}
                onChange={() => setDuration(minutes)}
                required
              />
              {minutes} phút
            </label>
          ))}
        </div>
      </fieldset>
      <p className="hint">
        Thời gian dự kiến gồm việc đang làm và các phòng đang chờ. Nhân viên
        dành 15 phút cuối ca để trả đồ về kho.
      </p>
      <strong>{support ? "Giao cho nhân viên hỗ trợ khác tầng" : "Giao cho nhân viên phụ trách tầng"}</strong>
      <label className="dispatch-support-choice">
        <input
          type="checkbox"
          checked={support}
          disabled={pending}
          onChange={(event) => setSupport(event.target.checked)}
        />
        Hỗ trợ dọn phòng
      </label>
      {support && (
        <p className="hint">
          Chọn nhân viên phụ trách tầng khác có đủ thời gian dọn thêm phòng
          trước giờ trả đồ.
        </p>
      )}
      <DispatchAssignee
        key={`${path}:${revision}:${retry}`}
        path={path}
        support={support}
        name={name}
        pending={pending}
        onReady={onReady}
        onHint={onHint}
        retry={() => refresh((n) => n + 1)}
      />
      <input type="hidden" name="isCrossFloorSupport" value={String(support)} />
    </section>
  );
}

function workload(person: DispatchCandidate) {
  const count = Number(person.currentWorkId != null) + (person.queuedCount ?? Number(person.nextWorkId != null));
  const remaining = Number.isFinite(person.remainingMinutes)
    ? ` · Còn ${Math.floor(person.remainingMinutes)} phút từ lúc bắt đầu đến giờ trả đồ`
    : "";
  return `${person.floorPair.label} · ${count} việc chưa xong · ${person.shiftName}${remaining}`;
}

function DispatchAssignee({
  path,
  support,
  name,
  pending,
  onReady,
  onHint,
  retry,
}: {
  path: string | null;
  support: boolean;
  name: string;
  pending: boolean;
  onReady: (ready: boolean) => void;
  onHint?: (message: string) => void;
  retry: () => void;
}) {
  const query = useQuery<DispatchResult>(path);
  const [selection, setSelection] = useState<{
    data: DispatchResult;
    userId: number;
  } | null>(null);
  const data = !query.loading && !query.error ? query.data : undefined;
  const pool = data?.candidates.filter((person) => person.isSupport === support) ?? [];
  const candidates = pool.filter((person) => !person.unavailableReason);
  const idle = candidates.filter((person) => !person.isBusy);
  const selected = support
    ? selection?.data === data
      ? candidates.find((person) => person.userId === selection?.userId)
      : undefined
    : (idle[0] ?? candidates[0]);
  const hint = !path ? "Chọn phòng trước khi phân công."
    : query.loading ? "Đang kiểm tra nhân viên trong ca…"
    : query.error ? "Chưa tải được nhân viên. Hãy thử lại."
    : !candidates.length ? data?.rejectionReasons.map((reason) => reason.message).join(" ") ||
      "Không có nhân viên đủ điều kiện trong ca."
    : "Chọn nhân viên hỗ trợ để xác nhận.";
  useEffect(() => {
    onReady(!!selected);
    onHint?.(selected ? "" : hint);
  }, [selected, onReady, onHint, hint]);
  useEffect(() => () => onReady(false), [onReady]);
  return (
    <>
      <input type="hidden" name={name} value={selected?.userId ?? ""} />
      {!path ? (
        <Empty>Chọn phòng hoặc công việc gốc trước khi tìm nhân viên.</Empty>
      ) : (
        <State {...query} retry={retry}>
          {support && (
            <label>
              Nhân viên hỗ trợ khác tầng
              <select
                required
                value={selected?.userId ?? ""}
                disabled={pending || query.loading || !!query.error}
                onChange={(event) =>
                  data &&
                  setSelection({ data, userId: Number(event.target.value) })
                }
              >
                <option value="">Chọn nhân viên</option>
                {candidates.map((person) => (
                  <option key={person.userId} value={person.userId}>
                    {person.fullName} · {person.employeeCode} ·{" "}
                    {workload(person)} ·{" "}
                    {person.isBusy
                      ? "Đang bận — có thể nhận việc tiếp theo"
                      : "Đang rảnh"} · Đủ thời gian trong ca{" "}
                    · {dispatchTime(person.expectedStartAt, data!.timeZone)} →{" "}
                    {dispatchTime(person.expectedEndAt, data!.timeZone)}
                  </option>
                ))}
              </select>
            </label>
          )}
          {selected && (
            <p role="status">
              <strong>
                {name === "userId" && "Người nhận mới: "}
                {selected.fullName} · {selected.employeeCode}
              </strong>
              {!support && " · Tự chọn nhân viên phụ trách"}
              {support && " · Người hỗ trợ khác tầng"}
              <br />
              {selected.isBusy
                ? "Đang bận — có thể nhận việc tiếp theo"
                : "Đang rảnh"}
              {" · Đủ thời gian trong ca"}<br />
              {workload(selected)} (kết ca lúc{" "}
              {dispatchTime(selected.shiftEndAt, data!.timeZone)})<br />
              Bắt đầu dự kiến:{" "}
              {dispatchTime(selected.expectedStartAt, data!.timeZone)} · Kết
              thúc dự kiến:{" "}
              {dispatchTime(selected.expectedEndAt, data!.timeZone)}
            </p>
          )}
          {!candidates.length && (
            <Empty>
              Không có nhân viên phù hợp cho phòng và thời lượng này.
            </Empty>
          )}
          {pool.filter((person) => person.unavailableReason).map((person) => (
            <p key={person.userId} className="hint">
              {person.fullName} · {person.employeeCode} · {dispatchReason(person.unavailableReason!)}
            </p>
          ))}
          {data?.excludedCandidates?.map((person) => (
            <p key={person.userId} className="hint">
              {person.fullName} · {person.employeeCode} · {person.message}
            </p>
          ))}
          {data?.rejectionReasons.filter((reason) =>
            !data.excludedCandidates?.some((person) => person.code === reason.code)
          ).map((reason) => (
            <p className="hint" key={reason.code}>
              {reason.message}
              {reason.count > 0 ? ` (${reason.count} người)` : ""}
            </p>
          ))}
        </State>
      )}
    </>
  );
}
