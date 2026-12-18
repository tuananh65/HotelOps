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
        Lịch dự kiến tính sau công việc đang làm; dành riêng 10 phút cuối ca để
        bàn giao.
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
          Chọn nhân viên ngoài cặp tầng phụ trách, đang rảnh hoặc chỉ có một
          việc dọn tầng mình đã bắt đầu. Việc chưa bắt đầu không đủ điều kiện
          nhận hỗ trợ. Mỗi người chỉ nhận một việc hỗ trợ chưa hoàn thành tại
          một thời điểm; cặp tầng phụ trách giữ nguyên.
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
  const count = [person.currentWorkId, person.nextWorkId].filter((id) => id != null).length;
  const remaining = Number.isFinite(person.remainingMinutes)
    ? ` · Còn ${Math.floor(person.remainingMinutes)} phút từ lúc bắt đầu đến mốc bàn giao`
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
  const chooseOverlap = !!data?.overlapActive && idle.length >= 2;
  const manual = support || chooseOverlap;
  const choices = support ? candidates : idle;
  const selected = manual
    ? selection?.data === data
      ? choices.find((person) => person.userId === selection?.userId)
      : undefined
    : (idle[0] ?? candidates[0]);
  const hint = !path ? "Chọn phòng trước khi phân công."
    : query.loading ? "Đang kiểm tra nhân viên trong ca…"
    : query.error ? "Chưa tải được nhân viên. Hãy thử lại."
    : !candidates.length ? data?.rejectionReasons.map((reason) => reason.message).join(" ") ||
      "Không có nhân viên đủ điều kiện trong ca."
    : support ? "Chọn nhân viên hỗ trợ để xác nhận."
    : "Chọn nhân viên trong giờ giao ca để xác nhận.";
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
          {!support && chooseOverlap && (
            <p>
              Đang giao ca 60 phút: cả hai nhân viên phụ trách đều rảnh và đủ
              thời gian. Chọn người của ca trước hoặc ca sau.
            </p>
          )}
          {manual && (
            <label>
              {support
                ? "Nhân viên hỗ trợ khác tầng"
                : "Nhân viên trong giờ giao ca"}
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
                {choices.map((person) => (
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
              {!manual && " · Tự chọn nhân viên phụ trách"}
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
