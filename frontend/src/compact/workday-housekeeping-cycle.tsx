import { useRef, useState } from "react";
import { api, type Row } from "./api";
import { useAuth } from "./auth";
import { AlertPopup } from "./alert-popup";
import { ConfirmationActions, Dialog } from "./ui";
import { shiftTime, workdayMessage } from "./workday-scheduling";

const defaultShifts = [
  { name: "Ca 1", startMinute: 0, endMinute: 540, capacity: 1 },
  { name: "Ca 2", startMinute: 480, endMinute: 1020, capacity: 1 },
  { name: "Ca 3", startMinute: 960, endMinute: 1500, capacity: 1 },
];

export default function WorkdayHousekeepingCycle({
  configuration,
  close,
  saved,
}: {
  configuration: Row;
  close: () => void;
  saved: () => void;
}) {
  const { branch, profile } = useAuth();
  const [config, setConfig] = useState(configuration);
  const [departmentId, setDepartmentId] = useState("");
  const [roleId, setRoleId] = useState("");
  const [shifts, setShifts] = useState(defaultShifts);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const attempt = useRef<{ fingerprint: string; operationKey: string } | null>(
    null,
  );
  const roles: Row[] = (config.roles ?? []).filter(
    (role: Row) => role.roleCode === "HK_STAFF",
  );
  const departments: Row[] = (config.departments ?? []).filter(
    (department: Row) =>
      roles.some((role) =>
        config.departmentRoles?.some(
          (link: Row) =>
            link.departmentId === department.departmentId &&
            link.roleId === role.roleId,
        ),
      ),
  );
  const eligibleRoles = roles.filter((role) =>
    config.departmentRoles?.some(
      (link: Row) =>
        link.departmentId === Number(departmentId) &&
        link.roleId === role.roleId,
    ),
  );
  const existing: Row[] = (config.shifts ?? []).filter(
    (shift: Row) =>
      shift.isActive &&
      shift.departmentId === Number(departmentId) &&
      shift.roleId === Number(roleId),
  );
  return (
    <Dialog
      title="Thiết lập 3 ca buồng phòng"
      close={() => {
        if (!pending) close();
      }}
    >
      <p>
        Chi nhánh:{" "}
        {profile.branches.find((item) => item.branchId === branch)?.name}
      </p>
      <p>
        Ba mẫu ca phủ đủ 24 giờ. Giao ca 60 phút tại 00:00–01:00, 08:00–09:00 và
        16:00–17:00, gồm lần giao ca qua ngày. 10 phút bàn giao cuối mỗi ca vẫn
        tính riêng.
      </p>
      <p>
        Chỉ thiết lập mẫu ca, không tự phân nhân viên hoặc bảo đảm có người
        trực. Mỗi ca dài 9 giờ; không cảnh báo 8 giờ/ngày cho nhân viên
        buồng phòng, vẫn cảnh báo vượt 40 giờ/tuần khi phân ca. Ngày lịch là ngày bắt đầu ca.
      </p>
      <form
        onSubmit={async (event) => {
          event.preventDefault();
          if (
            pending ||
            !eligibleRoles.some((role) => role.roleId === Number(roleId))
          )
            return;
          const body = {
            branchId: branch,
            departmentId: Number(departmentId),
            roleId: Number(roleId),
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
        <label>
          Bộ phận
          <select
            required
            value={departmentId}
            disabled={pending}
            onChange={(event) => {
              setDepartmentId(event.target.value);
              setRoleId("");
              setError("");
            }}
          >
            <option value="">Chọn bộ phận</option>
            {departments.map((department) => (
              <option
                key={department.departmentId}
                value={department.departmentId}
              >
                {department.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Đối tượng
          <select
            required
            value={roleId}
            disabled={pending || !departmentId}
            onChange={(event) => setRoleId(event.target.value)}
          >
            <option value="">Chọn đối tượng</option>
            {eligibleRoles.map((role) => (
              <option key={role.roleId} value={role.roleId}>
                {role.name}
              </option>
            ))}
          </select>
        </label>
        {!departments.length && (
          <p>
            Chưa có bộ phận và đối tượng buồng phòng đủ điều kiện trong cấu hình
            chi nhánh.
          </p>
        )}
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
            tượng đã chọn. Lịch sử được giữ nguyên. Nếu còn phân công chưa kết
            thúc, hệ thống sẽ từ chối toàn bộ thay đổi.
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
          disabled={
            !roleId ||
            !eligibleRoles.some((role) => role.roleId === Number(roleId))
          }
          cancel={close}
        />
      </form>
    </Dialog>
  );
}
