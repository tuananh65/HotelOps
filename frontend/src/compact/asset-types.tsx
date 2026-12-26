import { useRef, useState } from "react";
import { api, message, type Row } from "./api";
import { Badge, Dialog, State, useQuery } from "./ui";
import { AlertPopup } from "./alert-popup";

export function suggestAssetTypeCode(name: string) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "D")
    .toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean).map(word => word[0]).join("").slice(0, 60);
}
export default function AssetTypes({ branch, close, created, createOnly = false }: {
  branch: number; close: () => void; created?: (row: Row) => void; createOnly?: boolean;
}) {
  const [revision, refresh] = useState(0), query = useQuery(`assets/types?branchId=${branch}`, revision, false);
  const canManage = query.data?.canManage;
  const [editing, edit] = useState<Row | null>(createOnly ? {} : null);
  const [name, setName] = useState(""), [code, setCode] = useState(""), [manualCode, setManualCode] = useState(false);
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  const lock = useRef(false);
  async function save(row: Row, active = true) {
    if (lock.current) return;
    lock.current = true; setPending(true); setError("");
    try {
      const result = await api<Row>(`catalog/references${row.referenceId ? `/${row.referenceId}` : ""}`, {
        fields: { kind: "ASSET_TYPE", code: row.code, name: row.name, isActive: active },
        ...(row.referenceId ? { rowVersion: row.rowVersion } : {}),
      }, row.referenceId ? "PUT" : "POST");
      refresh(n => n + 1); edit(null); created?.(result.fields);
      if (createOnly) close();
    } catch (e) { setError(message(e)); }
    finally { lock.current = false; setPending(false); }
  }
  return <Dialog title={createOnly ? "Thêm loại tài sản" : "Loại tài sản"} close={() => { if (!pending) close(); }}>
    <State {...query}>
      {!createOnly && <>
        {canManage && <button onClick={() => { edit({}); setName(""); setCode(""); setManualCode(false); }}>Thêm loại tài sản</button>}
        <div className="table-scroll">
          <table className="mobile-records">
            <thead>
              <tr>
                <th>Mã loại</th>
                <th>Tên loại tài sản</th>
                <th>Trạng thái</th>
                <th>Tài sản tại chi nhánh</th>
                {canManage && <th>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {query.data?.items.map((row: Row) => (
                <tr key={row.referenceId}>
                  <td data-label="Mã loại">{row.code}</td>
                  <td data-label="Tên loại tài sản">{row.name}</td>
                  <td data-label="Trạng thái"><Badge value={row.isActive ? "ACTIVE" : "INACTIVE"} text={row.isActive ? "Đang dùng" : "Đã ngừng"} /></td>
                  <td data-label="Tài sản tại chi nhánh">{row.assetCount}</td>
                  {canManage && (
                    <td data-label="Thao tác">
                      <button disabled={pending} onClick={() => { edit(row); setName(row.name); setCode(row.code); setManualCode(true); }}>Sửa tên</button>
                      <button disabled={pending} onClick={() => void save(row, !row.isActive)}>{row.isActive ? "Ngừng sử dụng" : "Kích hoạt"}</button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </>}
      {editing && canManage && <form onSubmit={e => { e.preventDefault(); void save({ ...editing, name: name.trim(), code: code.trim() }, editing.isActive ?? true); }}>
        <label>Tên loại tài sản<input required maxLength={150} value={name} disabled={pending} onChange={e => { setName(e.target.value); if (!manualCode) setCode(suggestAssetTypeCode(e.target.value)); }} /></label>
        <label>Mã loại tài sản<input required maxLength={60} pattern="[A-Za-z0-9][A-Za-z0-9_-]*" value={code} disabled={pending || !!editing.referenceId} onChange={e => { setCode(e.target.value.toUpperCase()); setManualCode(true); }} /></label>
        <div className="toolbar"><button type="button" disabled={pending} onClick={() => createOnly ? close() : edit(null)}>Hủy</button><button className="primary" disabled={pending}>Lưu loại tài sản</button></div>
      </form>}
    </State>
    {error && <AlertPopup>{error}</AlertPopup>}
  </Dialog>;
}
