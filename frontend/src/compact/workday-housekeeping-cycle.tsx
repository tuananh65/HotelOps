import { useRef, useState } from "react";
import { api, type Row } from "./api";
import { useAuth } from "./auth";
import { AlertPopup } from "./alert-popup";
import { ConfirmationActions, Dialog } from "./ui";
import {
  housekeepingStarts,
  shiftTime,
  workdayMessage,
} from "./workday-scheduling";

export default function WorkdayHousekeepingCycle({
  configuration,
  departmentId,
  roleId,
  close,
  saved,
}: {
  configuration: Row;
  departmentId: number;
  roleId: number;
  close: () => void;
  saved: () => void;
}) {
  const { branch } = useAuth();
  const [config, setConfig] = useState(configuration);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<{ fingerprint: string; operationKey: string } | null>(
    null,
  );
  const templates: Row[] = (config.shifts ?? [])
    .filter(
      (shift: Row) =>
        shift.departmentId === departmentId && shift.roleId === roleId,
    )
    .sort((a: Row, b: Row) => a.startMinute - b.startMinute);
  const existing = templates.filter((shift) => shift.isActive);
  const department = config.departments.find(
    (item: Row) => item.departmentId === departmentId,
  );
  const eligible =
    department &&
    config.departmentRoles.some(
      (link: Row) =>
        link.departmentId === departmentId && link.roleId === roleId,
    );
  const [shifts, setShifts] = useState(() =>
    housekeepingStarts.map((startMinute, index) => {
      const current =
        existing.find((shift) => shift.startMinute === startMinute) ??
        templates.find(
          (shift) =>
            shift.startMinute === startMinute &&
            shift.endMinute === startMinute + 480,
        );
      return {
        name: String(current?.name ?? ["Ca đêm", "Ca sáng", "Ca chiều"][index]),
        startMinute,
        endMinute: startMinute + 480,
        capacity: Number(current?.capacity ?? 1),
      };
    }),
  );
  return (
    <Dialog
      title="Thiết lập 3 ca buồng phòng"
      close={() => {
        if (!pending) close();
      }}
    >
      <p>
        {department?.name} · Ba ca liên tiếp, mỗi ca 8 giờ. Ngày trên lịch là
        ngày bắt đầu ca.
      </p>
      <p>
        Thiết lập mẫu ca không tự phân nhân viên. Khi phân ca, hệ thống cảnh báo
        nếu nhân viên vượt 40 giờ trong tuần.
      </p>
      {!eligible && <p>Bộ phận không còn đủ điều kiện phân ca buồng phòng.</p>}
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (pending || !eligible) return;
          const body = {
            branchId: branch,
            departmentId,
            roleId,
            shifts: shifts.map((shift) => ({
              ...shift,
              name: shift.name.trim(),
            })),
            existingShifts: existing.map((shift) => ({
              shiftId: shift.shiftId,
              rowVersion: shift.rowVersion,
            })),
          };
          if (
            body.shifts.some(
              (shift) =>
                !shift.name ||
                !Number.isInteger(shift.capacity) ||
                shift.capacity < 1 ||
                shift.capacity > 100,
            )
          ) {
            setError("Nhập tên và sức chứa từ 1 đến 100 cho cả ba ca.");
            return;
          }
          const fingerprint = JSON.stringify(body);
          if (attempt.current?.fingerprint !== fingerprint)
            attempt.current = {
              fingerprint,
              operationKey: crypto.randomUUID(),
            };
          setPending(true);
          setError("");
          try {
            await api("workday/housekeeping-cycle", {
              ...body,
              operationKey: attempt.current.operationKey,
            });
            saved();
          } catch (cause) {
            setError(workdayMessage(cause));
          } finally {
            setPending(false);
          }
        }}
      >
        {shifts.map((shift, index) => (
          <fieldset key={index} disabled={pending}>
            <legend>
              Ca {index + 1} · {shiftTime(shift.startMinute)}–
              {shiftTime(shift.endMinute)}
            </legend>
            <label>
              Tên ca {index + 1}
              <input
                required
                maxLength={150}
                value={shift.name}
                onChange={(event) =>
                  setShifts((current) =>
                    current.map((item, i) =>
                      i === index
                        ? { ...item, name: event.target.value }
                        : item,
                    ),
                  )
                }
              />
            </label>
            <label>
              Sức chứa ca {index + 1}
              <input
                type="number"
                min={1}
                max={100}
                step={1}
                required
                value={shift.capacity || ""}
                onChange={(event) =>
                  setShifts((current) =>
                    current.map((item, i) =>
                      i === index
                        ? { ...item, capacity: Number(event.target.value) }
                        : item,
                    ),
                  )
                }
              />
            </label>
          </fieldset>
        ))}
        {roleId && (
          <p>
            Sẽ thay thế {existing.length} mẫu ca đang dùng của bộ phận và đối
            tượng đã chọn. Ca trùng khung giờ được cập nhật tại chỗ. Chỉ có thể
            ngừng mẫu cũ khi các phân công của mẫu đó đã kết thúc.
          </p>
        )}
        {existing.length > 0 && (
          <ul>
            {existing.map((shift) => (
              <li key={shift.shiftId}>
                {shift.name} · {shiftTime(shift.startMinute)}–
                {shiftTime(shift.endMinute)}
              </li>
            ))}
          </ul>
        )}
        {error && (
          <>
            <AlertPopup>{error}</AlertPopup>
            <button
              type="button"
              disabled={pending}
              onClick={async () => {
                setPending(true);
                try {
                  const current = await api(
                    `workday/configuration?branchId=${branch}`,
                  );
                  setConfig(current);
                  attempt.current = null;
                  setError("");
                } catch (cause) {
                  setError(workdayMessage(cause));
                } finally {
                  setPending(false);
                }
              }}
            >
              Tải lại mẫu ca
            </button>
          </>
        )}
        <ConfirmationActions
          pending={pending}
          disabled={!eligible}
          cancel={close}
        />
      </form>
    </Dialog>
  );
}
