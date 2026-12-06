import { useEffect, useState } from "react";
import { useAuth } from "./auth";
import { Empty, State, useQuery } from "./ui";
import {
  dispatchPath,
  dispatchTime,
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
}: {
  roomId?: number;
  workId?: number;
  parentWorkId?: number;
  name?: string;
  revision: number;
  pending: boolean;
  initialSupport?: boolean;
  onReady: (ready: boolean) => void;
}) {
  const { branch } = useAuth();
  const [duration, setDuration] = useState(30);
  const [support, setSupport] = useState(initialSupport);
  const [selection, setSelection] = useState<{
    path: string | null;
    userId: number;
  } | null>(null);
  const [retry, refresh] = useState(0);
  const path = dispatchPath({
    branchId: branch,
    roomId,
    workId,
    parentWorkId,
    durationMinutes: duration,
    support,
  });
  const query = useQuery<DispatchResult>(path, revision + retry);
  const selected =
    !query.loading && !query.error && selection?.path === path
      ? query.data?.candidates.find(
          (person) => person.userId === selection.userId,
        )
      : undefined;
  useEffect(() => {
    setSelection(null);
  }, [path, revision, retry]);
  useEffect(() => {
    onReady(!!selected);
  }, [selected, onReady]);
  useEffect(() => () => onReady(false), [onReady]);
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
                onChange={() => {
                  setSelection(null);
                  setDuration(minutes);
                }}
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
      {!roomId ? (
        <Empty>Chọn phòng hoặc công việc gốc trước khi tìm nhân viên.</Empty>
      ) : (
        <State
          {...query}
          retry={() => {
            setSelection(null);
            refresh((n) => n + 1);
          }}
        >
          {support && (
            <p role="status">
              Đang tìm hỗ trợ ngoài cặp tầng. Phạm vi tầng phụ trách ban đầu giữ
              nguyên.
            </p>
          )}
          {query.data?.overlapActive && (
            <p>
              Đang giao ca 60 phút: xét cả hai ca cùng cặp tầng nếu còn đủ thời
              gian; chưa mở hỗ trợ khác tầng.
            </p>
          )}
          <label>
            Nhân viên đủ điều kiện
            <select
              name={name}
              required
              value={selected?.userId ?? ""}
              disabled={pending || query.loading || !!query.error}
              onChange={(e) =>
                setSelection({ path, userId: Number(e.target.value) })
              }
            >
              <option value="">Chọn nhân viên</option>
              {query.data?.candidates.map((person) => (
                <option key={person.userId} value={person.userId}>
                  {person.fullName} · {person.employeeCode} · {person.shiftName}{" "}
                  ·{" "}
                  {person.isBusy
                    ? "Đang bận — có thể nhận việc tiếp theo"
                    : "Đang rảnh"}{" "}
                  · {dispatchTime(person.expectedStartAt, query.data!.timeZone)}{" "}
                  → {dispatchTime(person.expectedEndAt, query.data!.timeZone)}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <p role="status">
              {selected.floorPair.label} · {selected.shiftName} (đến{" "}
              {dispatchTime(selected.shiftEndAt, query.data!.timeZone)})<br />
              Bắt đầu dự kiến:{" "}
              {dispatchTime(selected.expectedStartAt, query.data!.timeZone)} ·
              Kết thúc dự kiến:{" "}
              {dispatchTime(selected.expectedEndAt, query.data!.timeZone)}
            </p>
          )}
          {!query.data?.candidates.length && (
            <Empty>
              Không có nhân viên phù hợp cho phòng và thời lượng này.
              {query.data?.rejectionReasons.map((reason) => (
                <p key={reason.code}>
                  {reason.message}
                  {reason.count > 0 ? ` (${reason.count} người)` : ""}
                </p>
              ))}
            </Empty>
          )}
          {support && (
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setSelection(null);
                setSupport(false);
              }}
            >
              Tìm trong cặp tầng phụ trách
            </button>
          )}
          {!support &&
            query.data?.canRequestAssistance &&
            !query.data.overlapActive && (
              <button
                type="button"
                disabled={pending}
                onClick={() => {
                  setSelection(null);
                  setSupport(true);
                }}
              >
                Ưu tiên — tìm nhân viên hỗ trợ
              </button>
            )}
        </State>
      )}
      <input type="hidden" name="isCrossFloorSupport" value={String(support)} />
    </section>
  );
}
