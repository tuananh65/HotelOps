import { AlertPopup } from "./alert-popup";
import { useEffect, useState } from "react";
import { action, api, type Row } from "./api";
import { useAuth } from "./auth";
import PageTitle from "./page-title";
import { Badge, ConfirmationActions, Dialog, Empty, State, useQuery } from "./ui";
import {
  audienceKey,
  hoursText,
  protectedCycles,
  shiftConfigurationConflicts,
  shiftAudiences,
  shiftTime,
  workdayMessage,
} from "./workday-scheduling";
import "./workday.css";
import ShiftTimePicker from "./shift-time-picker";
import WorkdayHousekeepingCycle from "./workday-housekeeping-cycle";

export default function WorkdaySettings({
  close,
  initialAudience = "",
  initialHistory = false,
}: {
  close?: (audience: string, history: boolean) => void;
  initialAudience?: string;
  initialHistory?: boolean;
}) {
  const { branch, can } = useAuth();
  const [revision, refresh] = useState(0);
  const [editor, setEditor] = useState<Row | null>(null);
  const [removing, setRemoving] = useState<Row | null>(null);
  const [audience, setAudience] = useState(initialAudience);
  const [showInactive, setShowInactive] = useState(initialHistory);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const query = useQuery(
    can("SHIFT_MANAGE") ? `workday/configuration?branchId=${branch}` : null,
    revision,
  );
  useEffect(() => {
    setEditor(null);
    setRemoving(null);
    setAudience(initialAudience);
    setShowInactive(initialHistory);
    setError("");
    setNotice("");
  }, [branch, initialAudience, initialHistory]);
  const roleOptions = (query.data?.roles ?? []).filter(
    (r: Row) =>
      r.roleCode !== "OPERATION_MANAGER" &&
      editor?.departmentId &&
      query.data?.departmentRoles?.some(
        (link: Row) =>
          link.departmentId === editor.departmentId && link.roleId === r.roleId,
      ),
  );
  const allShifts: Row[] = query.data?.shifts ?? [];
  const audiences = shiftAudiences(allShifts);
  const target = allShifts.find((s) => audienceKey(s) === audience);
  const selected = target ? audience : "";
  const canCreateForTarget =
    target &&
    target.roleCode !== "OPERATION_MANAGER" &&
    query.data?.roles.some((role: Row) => role.roleId === target.roleId) &&
    query.data?.departmentRoles?.some(
      (link: Row) => audienceKey(link) === selected,
    );
  const cycles = protectedCycles(allShifts);
  const shifts = allShifts
    .filter(
      (s) =>
        (showInactive || s.isActive) &&
        (!selected || audienceKey(s) === selected),
    )
    .sort(
      (a, b) =>
        a.department?.localeCompare(b.department, "vi") ||
        a.departmentId - b.departmentId ||
        a.roleId - b.roleId ||
        a.startMinute - b.startMinute ||
        a.endMinute - b.endMinute,
    );
  const selectedRole = roleOptions.find(
    (r: Row) => r.roleId === editor?.roleId,
  );
  const housekeepingRole =
    (selectedRole?.roleCode ?? editor?.roleCode) === "HK_STAFF";
  const fixedCycle = Boolean(
    editor?.shiftId && cycles.has(audienceKey(editor)),
  );
  const locked = editor?.hasHistory || fixedCycle;
  const editingCycle = !editor?.shiftId && housekeepingRole;
  if (!can("SHIFT_MANAGE"))
    return <Empty>Bạn chưa có quyền cấu hình ca tại chi nhánh này.</Empty>;
  return (
    <section className="workday-settings">
      <PageTitle>
        <h1>Cấu hình ca làm việc</h1>
      </PageTitle>
      <div className="page-heading workday-controls">
        <label className="workday-audience">
          Đối tượng
          <select
            value={selected}
            disabled={!audiences.length}
            onChange={(event) => setAudience(event.target.value)}
          >
            <option value="">Tất cả đối tượng</option>
            {audiences.map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <div className="toolbar">
          {close && (
            <button
              className="back-navigation"
              onClick={() => close(selected, showInactive)}
            >
              Quay lại lịch
            </button>
          )}
          <button
            className="primary"
            disabled={!query.data || query.loading}
            onClick={() => {
              setError("");
              setEditor({
                ...(target &&
                  canCreateForTarget && {
                    departmentId: target.departmentId,
                    roleId: target.roleId,
                  }),
                name: "",
                startMinute: 480,
                endMinute: 960,
                capacity: 1,
                isActive: true,
              });
            }}
          >
            {canCreateForTarget && target?.roleCode === "HK_STAFF"
              ? "Cấu hình 3 ca"
              : "Tạo ca"}
          </button>
        </div>
      </div>
      <label className="workday-check">
        <input
          type="checkbox"
          checked={showInactive}
          onChange={(e) => setShowInactive(e.target.checked)}
        />
        Hiện ca đã xóa / ngừng sử dụng
      </label>
      {shiftConfigurationConflicts(shifts).map((conflict, index) => (
        <p role="alert" key={index}>{conflict}. Kiểm tra lịch đã phân trước khi ngừng ca thừa.</p>
      ))}
      {target?.roleCode === "HK_STAFF" && !cycles.has(selected) ? (
        <p role="status">
          Cần đủ ba ca 8 giờ để phân lịch mới. Chọn Cấu hình 3 ca để bổ sung ca
          còn thiếu.
        </p>
      ) : target?.roleCode === "HK_STAFF" ? (
        <p>
          Ba ca liên tiếp, mỗi ca 8 giờ. Chọn Sửa để đổi tên và sức chứa từng
          ca.
        </p>
      ) : (
        <p>
          Ca đã có lịch sử giữ nguyên bộ phận, đối tượng và giờ. Chỉ ngừng ca
          sau khi xử lý các phân công chưa kết thúc.
        </p>
      )}
      {notice && <AlertPopup tone="success">{notice}</AlertPopup>}
      <State {...query} retry={() => refresh((x) => x + 1)}>
        {!shifts.length ? (
          <Empty>
            {showInactive ? "Chưa có ca làm việc." : "Chưa có ca đang sử dụng."}
          </Empty>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Ca</th>
                  <th>Bộ phận / đối tượng</th>
                  <th>Giờ</th>
                  <th>Số người</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {shifts.map((s: Row) => (
                  <tr key={s.shiftId}>
                    <td data-label="Ca">{s.name}</td>
                    <td data-label="Bộ phận / đối tượng">
                      {s.department} · {s.role}
                      {s.roleCode === "OPERATION_MANAGER" && (
                        <small>Chỉ xem lịch sử hoặc ngừng sử dụng</small>
                      )}
                    </td>
                    <td data-label="Giờ">
                      <span>
                        {shiftTime(s.startMinute)}–{shiftTime(s.endMinute)}
                        <small>{hoursText(s.endMinute - s.startMinute)}</small>
                      </span>
                    </td>
                    <td data-label="Số người">{s.capacity}</td>
                    <td data-label="Trạng thái">
                      <Badge value={s.isActive ? "ACTIVE" : "INACTIVE"} text={s.isActive ? "Đang dùng" : "Đã ngừng"} />
                    </td>
                    <td data-label="Thao tác">
                      <div className="shift-actions">
                        {s.roleCode !== "OPERATION_MANAGER" && (
                          <button
                            aria-label={`Sửa ${s.name}`}
                            onClick={() => {
                              setError("");
                              setEditor(s);
                            }}
                          >
                            Sửa
                          </button>
                        )}
                        {s.isActive && (
                          <button
                            className="shift-delete"
                            aria-label={`Xóa ca ${s.name} ${shiftTime(s.startMinute)}–${shiftTime(s.endMinute)}`}
                            onClick={() => {
                              setError("");
                              setNotice("");
                              setRemoving(s);
                            }}
                          >
                            Xóa ca
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </State>
      {removing && (
        <Dialog
          className="confirmation-popup"
          title="Xóa ca làm việc"
          close={() => {
            if (!pending) setRemoving(null);
          }}
        >
          <p>
            <strong>{removing.name}</strong> · {shiftTime(removing.startMinute)}
            –{shiftTime(removing.endMinute)}
          </p>
          <p>
            {removing.department} · {removing.role}
          </p>
          <p>
            Ca sẽ ngừng sử dụng và không thể phân công mới. Lịch sử ca đã làm
            được giữ nguyên. Chỉ xóa được khi không còn phân công chưa kết thúc.
          </p>
          {removing.roleCode === "HK_STAFF" && (
            <p>
              Sau khi xóa, bạn cần thiết lập lại đủ 3 ca buồng phòng trước khi
              phân lịch mới cho nhóm này.
            </p>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (pending) return;
              setPending(true);
              setError("");
              try {
                await api(
                  `workday/shifts/${removing.shiftId}`,
                  action(removing.rowVersion, {
                    branchId: branch,
                    departmentId: removing.departmentId,
                    roleId: removing.roleId,
                    name: removing.name,
                    startMinute: removing.startMinute,
                    endMinute: removing.endMinute,
                    capacity: removing.capacity,
                    isActive: false,
                  }),
                  "PUT",
                );
                setRemoving(null);
                setNotice(
                  "Đã xóa ca khỏi danh sách đang sử dụng. Lịch sử được giữ nguyên.",
                );
                refresh((x) => x + 1);
              } catch (err) {
                setError(workdayMessage(err));
                refresh((x) => x + 1);
              } finally {
                setPending(false);
              }
            }}
          >
            {error && <AlertPopup>{error}</AlertPopup>}
            <ConfirmationActions
              pending={pending}
              cancel={() => setRemoving(null)}
            />
          </form>
        </Dialog>
      )}
      {editor && editingCycle && query.data && (
        <WorkdayHousekeepingCycle
          configuration={query.data}
          departmentId={editor.departmentId}
          roleId={editor.roleId}
          close={() => setEditor(null)}
          saved={() => {
            if (selected) setAudience(audienceKey(editor));
            setEditor(null);
            setNotice("Đã lưu ba ca buồng phòng.");
            refresh((x) => x + 1);
          }}
        />
      )}
      {editor && !editingCycle && (
        <Dialog
          title={editor.shiftId ? "Sửa ca làm việc" : "Tạo ca làm việc"}
          close={() => {
            if (!pending) setEditor(null);
          }}
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (pending) return;
              const form = new FormData(e.currentTarget);
              const minutes = (name: string) => {
                const [h, m] = String(form.get(name)).split(":").map(Number);
                return h * 60 + m;
              };
              const startMinute =
                editor.hasHistory || housekeepingRole
                  ? editor.startMinute
                  : minutes("start");
              const endMinute =
                editor.hasHistory || housekeepingRole
                  ? editor.endMinute
                  : minutes("end");
              if (
                !Number.isInteger(startMinute) ||
                !Number.isInteger(endMinute) ||
                startMinute < 0 ||
                startMinute >= 1440 ||
                endMinute <= startMinute ||
                endMinute - startMinute > 1440
              ) {
                setError(
                  "Giờ kết thúc phải sau giờ bắt đầu và ca không dài quá 24 giờ. Chọn ngày hôm sau nếu ca qua đêm.",
                );
                return;
              }
              setPending(true);
              setError("");
              try {
                await api(
                  editor.shiftId
                    ? `workday/shifts/${editor.shiftId}`
                    : "workday/shifts",
                  action(editor.rowVersion ?? "", {
                    branchId: branch,
                    name: String(form.get("name")).trim(),
                    departmentId: locked
                      ? editor.departmentId
                      : Number(form.get("departmentId")),
                    roleId: locked ? editor.roleId : Number(form.get("roleId")),
                    startMinute,
                    endMinute,
                    capacity: Number(form.get("capacity")),
                    isActive: fixedCycle ? editor.isActive : form.has("active"),
                  }),
                  editor.shiftId ? "PUT" : "POST",
                );
                if (selected) setAudience(audienceKey(editor));
                setEditor(null);
                setNotice("Đã lưu cấu hình ca.");
                refresh((x) => x + 1);
              } catch (err) {
                setError(workdayMessage(err));
                refresh((x) => x + 1);
              } finally {
                setPending(false);
              }
            }}
          >
            <label>
              Bộ phận
              <select
                name="departmentId"
                required
                value={editor.departmentId ?? ""}
                onChange={(e) =>
                  setEditor({
                    ...editor,
                    departmentId: Number(e.target.value),
                    roleId: undefined,
                  })
                }
                disabled={pending || locked}
              >
                <option value="" disabled>
                  Chọn bộ phận
                </option>
                {editor.departmentId &&
                  !query.data?.departments.some(
                    (d: Row) => d.departmentId === editor.departmentId,
                  ) && (
                    <option value={editor.departmentId}>
                      {editor.department} (đã ngừng)
                    </option>
                  )}
                {query.data?.departments.map((d: Row) => (
                  <option key={d.departmentId} value={d.departmentId}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Đối tượng
              <select
                name="roleId"
                required
                value={editor.roleId ?? ""}
                onChange={(e) =>
                  setEditor({
                    ...editor,
                    roleId: Number(e.target.value),
                  })
                }
                disabled={pending || locked || !editor.departmentId}
              >
                <option value="" disabled>
                  Chọn đối tượng
                </option>
                {editor.roleId &&
                  !roleOptions.some((r: Row) => r.roleId === editor.roleId) && (
                    <option value={editor.roleId}>
                      {editor.role} (không còn đủ điều kiện)
                    </option>
                  )}
                {roleOptions.map((r: Row) => (
                  <option key={r.roleId} value={r.roleId}>
                    {r.name}
                  </option>
                ))}
              </select>
              {!editor.departmentId && (
                <small>Chọn bộ phận trước khi chọn đối tượng.</small>
              )}
              {editor.departmentId &&
                !roleOptions.length &&
                !editor.hasHistory && (
                  <small>
                    Bộ phận chưa có đối tượng đang hoạt động đủ điều kiện nhận
                    ca.
                  </small>
                )}
            </label>
            <label>
              Tên ca
              <input
                name="name"
                required
                maxLength={150}
                defaultValue={editor.name}
                disabled={pending}
              />
            </label>
            <ShiftTimePicker
              name="start"
              label="Bắt đầu"
              minutes={editor.startMinute}
              disabled={pending || editor.hasHistory || housekeepingRole}
            />
            <ShiftTimePicker
              name="end"
              label="Kết thúc"
              minutes={editor.endMinute}
              allowMidnight
              disabled={pending || editor.hasHistory || housekeepingRole}
            />
            <label>
              Sức chứa
              <input
                type="number"
                name="capacity"
                min={1}
                max={100}
                required
                defaultValue={editor.capacity}
                disabled={pending}
              />
            </label>
            <label className="workday-check">
              <input
                type="checkbox"
                name="active"
                defaultChecked={editor.isActive}
                disabled={pending || fixedCycle}
              />
              Đang dùng
            </label>
            {fixedCycle ? (
              <p>
                Giữ đủ ba ca 8 giờ liên tiếp. Bạn có thể sửa tên và sức chứa của
                ca.
              </p>
            ) : (
              editor.hasHistory && (
                <p>
                  Đã có phân công; bộ phận, đối tượng và giờ được khóa để giữ
                  lịch sử.
                </p>
              )
            )}
            <button className="primary" disabled={pending}>
              Lưu ca
            </button>
            {error && <AlertPopup>{error}</AlertPopup>}
          </form>
        </Dialog>
      )}
    </section>
  );
}
