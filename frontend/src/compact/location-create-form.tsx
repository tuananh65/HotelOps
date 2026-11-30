import { useState } from "react";
import type { Row } from "./api";
import { AlertPopup } from "./alert-popup";
import { State } from "./ui";
import { useCatalogRows } from "./use-catalog-rows";

export default function LocationCreateForm({
  branch,
  pending,
  error,
  submit,
}: {
  branch: number;
  pending: boolean;
  error: string;
  submit: (form: HTMLFormElement) => void;
}) {
  const query = useCatalogRows("locations", branch);
  const [kind, setKind] = useState("");
  const [direction, setDirection] = useState("");
  const floors = (query.data || [])
    .filter((r) => r.kind === "FLOOR")
    .sort((a, b) => Number(a.floorNumber) - Number(b.floorNumber));
  const lowest = floors[0],
    highest = floors.at(-1);
  const invalidFloors = floors.some((r) => !Number.isInteger(r.floorNumber));
  const number = floors.length
    ? direction === "ABOVE"
      ? Number(highest!.floorNumber) + 1
      : Number(lowest.floorNumber) - 1
    : 1;
  const floorName = number >= 1 ? `Tầng ${number}` : `Tầng B${1 - number}`;
  const duplicate = (query.data || []).some(
    (r) =>
      String(r.name).toLocaleLowerCase("vi") ===
      floorName.toLocaleLowerCase("vi"),
  );
  const floorReady =
    !invalidFloors &&
    (!floors.length || !!direction) &&
    !duplicate &&
    number >= -2147483648 &&
    number <= 2147483647;
  const describe = (floor: Row) =>
    `${floor.name}${floor.isActive === false ? " (ngừng sử dụng)" : ""}`;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (
          pending ||
          !kind ||
          query.loading ||
          query.error ||
          (kind === "FLOOR" && !floorReady)
        )
          return;
        submit(e.currentTarget);
      }}
    >
      <label>
        Thêm mới
        <select
          name="kind"
          required
          value={kind}
          disabled={pending}
          onChange={(e) => {
            setKind(e.target.value);
            setDirection("");
          }}
        >
          <option value="">Chọn tầng hoặc khu vực</option>
          <option value="FLOOR">Thêm tầng</option>
          <option value="AREA">Thêm khu vực</option>
        </select>
      </label>
      <State {...query}>
        {kind === "FLOOR" && (
          <>
            {floors.length > 0 ? (
              <>
                <label>
                  Ở trên tầng
                  <select
                    aria-label="Ở trên tầng"
                    value={
                      direction === "ABOVE" ? String(highest!.locationId) : ""
                    }
                    disabled={pending || invalidFloors || direction === "BELOW"}
                    onChange={(e) =>
                      setDirection(e.target.value ? "ABOVE" : "")
                    }
                  >
                    <option value="">Chọn tầng phía dưới tầng mới</option>
                    <option value={highest!.locationId}>
                      {describe(highest!)}
                    </option>
                  </select>
                </label>
                <label>
                  Ở dưới tầng
                  <select
                    aria-label="Ở dưới tầng"
                    value={
                      direction === "BELOW" ? String(lowest.locationId) : ""
                    }
                    disabled={pending || invalidFloors || direction === "ABOVE"}
                    onChange={(e) =>
                      setDirection(e.target.value ? "BELOW" : "")
                    }
                  >
                    <option value="">Chọn tầng phía trên tầng mới</option>
                    <option value={lowest.locationId}>
                      {describe(lowest)}
                    </option>
                  </select>
                </label>
                <p>
                  Chỉ thêm trên tầng cao nhất hoặc dưới tầng thấp nhất. Để đổi
                  phía, bỏ lựa chọn hiện tại trước.
                </p>
              </>
            ) : (
              <p>Chi nhánh chưa có tầng. Tầng này sẽ là tầng đầu tiên.</p>
            )}
            {invalidFloors && (
              <p role="alert">
                Có tầng chưa được xác định số tầng. Cần cập nhật trước khi thêm
                tầng mới.
              </p>
            )}
            {(!floors.length || direction) && (
              <p>
                Tầng sẽ tạo: <strong>{floorName}</strong>
              </p>
            )}
            {duplicate && (!floors.length || direction) && (
              <p role="alert">
                Tên tầng này đã tồn tại. Vui lòng tải lại danh sách tầng và kiểm
                tra.
              </p>
            )}
            <input type="hidden" name="name" value={floorName} />
            <input type="hidden" name="floorNumber" value={number} />
            <input type="hidden" name="parentLocationId" value="" />
          </>
        )}
        {kind === "AREA" && (
          <>
            <label>
              Tên khu vực
              <input name="name" required maxLength={150} disabled={pending} />
            </label>
            <label>
              Thuộc tầng
              <select
                name="parentLocationId"
                required
                defaultValue=""
                disabled={pending}
              >
                <option value="" disabled>
                  Chọn tầng
                </option>
                {floors
                  .filter((r) => r.isActive !== false)
                  .map((r) => (
                    <option key={r.locationId} value={r.locationId}>
                      {r.name}
                    </option>
                  ))}
              </select>
            </label>
            <input type="hidden" name="floorNumber" value="" />
            {!floors.some((r) => r.isActive !== false) && (
              <p role="alert">
                Cần tạo tầng đang hoạt động trước khi thêm khu vực.
              </p>
            )}
          </>
        )}
        <input type="hidden" name="isActive" value="on" />
      </State>
      {error && <AlertPopup tone="error">{error}</AlertPopup>}
      <button
        className="primary"
        disabled={
          pending ||
          !kind ||
          query.loading ||
          !!query.error ||
          (kind === "FLOOR" && !floorReady)
        }
      >
        Lưu
      </button>
    </form>
  );
}
