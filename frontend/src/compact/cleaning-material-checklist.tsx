import { useEffect, useState } from "react";
import { type Row } from "./api";
import { State, useQuery } from "./ui";

export type MaterialAnswer = { itemId: number; actual: number; checked: boolean; reason: string | null; recoveredDirty?: number; recoveredDamaged?: number; linenAction?: string | null };
export type MaterialSubmission = { version: string; lines: MaterialAnswer[] };

export default function CleaningMaterialChecklist({ workId, disabled = false, changed }: {
  workId: number; disabled?: boolean; changed?: (value: MaterialSubmission | null) => void;
}) {
  const [revision, refresh] = useState(0);
  const preview = useQuery(`work/${workId}/material-checklist`,revision,false);
  const [draft, setDraft] = useState<MaterialAnswer[]>([]), [loadedKey, setLoadedKey] = useState("");
  const data = preview.data;
  const key = data ? `hotelops.material-draft:${data.userId}:${data.workId}:${data.assignmentId}:${data.executionStartedAt}` : "";
  useEffect(() => {
    if (!key || !data) { changed?.(null); return; }
    let saved: MaterialAnswer[] = [];
    try { saved = JSON.parse(sessionStorage.getItem(key) || "[]"); } catch { /* Draft is optional. */ }
    const next = data.lines.map((r: Row) => {
      const previous = Array.isArray(saved) ? saved.find(v => v.itemId === r.itemId) : null;
      return {itemId:r.itemId,actual:typeof previous?.actual === "number" ? previous.actual : 0,checked:previous?.checked === true,reason:previous?.reason || null,
        ...(r.purpose === "LINEN" ? {recoveredDirty:previous?.recoveredDirty || 0,recoveredDamaged:previous?.recoveredDamaged || 0,linenAction:previous?.linenAction || null} : {})};
    });
    setDraft(next);setLoadedKey(key);
  }, [key]);
  useEffect(() => {
    if (!data || loadedKey !== key || preview.loading || preview.error) { changed?.(null);return; }
    try { sessionStorage.setItem(key,JSON.stringify(draft)); } catch { /* Server remains authoritative. */ }
    changed?.({version:data.version,lines:draft});
  }, [draft,data,key,loadedKey,preview.loading,preview.error,changed]);
  const update = (id:number, value:Partial<MaterialAnswer>) => setDraft(rows => rows.map(r => r.itemId === id ? {...r,...value} : r));
  return <section aria-label="Vật tư thực tế của phòng"><h3>Vật tư thực tế của phòng</h3>
    <p>Đánh dấu sau khi kiểm tra; số lượng 0 hợp lệ. Chỉ ghi sổ khi gửi hoàn thành thành công.</p>
    <State {...preview} retry={() => refresh(n => n+1)}>{data && <fieldset style={{minWidth:0,maxWidth:"100%"}} disabled={disabled || loadedKey !== key}>
      <button type="button" onClick={() => setDraft(rows => rows.map(r => {
        const code=data.lines.find((l:Row) => l.itemId===r.itemId)?.code;
        return ["LIN-SHEET","LIN-PILLOWCASE","DEMO-ITEM-3"].includes(code) ? {...r,actual:code === "LIN-SHEET" ? 1 : 2,checked:false} : r;
      }))}>Thay đủ 1 combo</button>
      <small>Gợi ý 1 ga, 2 vỏ gối, 2 khăn tắm sạch. Lượng đồ cũ thu hồi nhập riêng, không tự lấy bằng lượng đặt mới.</small>
      {[["CONSUMABLE","Vật tư tiêu hao cần bổ sung"],["LINEN","Đồ vải sạch cần thay"]].map(([purpose,title]) => <section key={purpose}><h4>{title}</h4>
        <div className="table-scroll" role="region" aria-label={`Bảng ${title}`} tabIndex={0}><table><thead><tr><th>Đã kiểm tra</th><th>Vật tư</th><th>Khả dụng</th><th>Thực tế</th></tr></thead><tbody>
          {data.lines.filter((r:Row) => r.purpose === purpose).map((row:Row) => {
            const answer=draft.find(a=>a.itemId===row.itemId);
            return <tr key={row.itemId}><td><input style={{width:18,height:18,minHeight:18}} type="checkbox" aria-label={`Đã kiểm tra ${row.name}`} checked={answer?.checked || false} onChange={e=>update(row.itemId,{checked:e.target.checked})}/></td>
              <td>{row.name}<small>{row.reference == null ? "Chưa có định mức phòng được xác minh" : `Tham chiếu: ${row.reference} ${row.unit}`}</small>{row.recorded>0 && <small>Đã có ghi dùng trước: {row.recorded}. Cần đối soát trước khi ghi thêm.</small>}</td>
              <td>{row.available} {row.unit}</td><td><button type="button" aria-label={`Giảm ${row.name}`} onClick={()=>update(row.itemId,{actual:Math.max(0,(answer?.actual || 0)-1)})}>−</button>
                <input aria-label={`Thực tế ${row.name}`} type="number" min="0" step="1" required value={answer?.actual ?? 0} onChange={e=>update(row.itemId,{actual:Number(e.target.value)})}/>
                <button type="button" aria-label={`Tăng ${row.name}`} onClick={()=>update(row.itemId,{actual:(answer?.actual || 0)+1})}>+</button>
                {(answer?.actual || 0)>row.available && <small role="alert">Không đủ vật tư khả dụng.</small>}
              </td></tr>;
          })}
        </tbody></table></div><small>Có thể cuộn ngang bảng để xem và nhập lượng thực tế.</small>
        {purpose === "LINEN" && data.lines.filter((r:Row)=>r.purpose==="LINEN").map((row:Row)=>{
          const answer=draft.find(a=>a.itemId===row.itemId);
          const recovered=(answer?.recoveredDirty || 0)+(answer?.recoveredDamaged || 0);
          return <fieldset key={row.itemId} style={{minWidth:0}}><legend>Thu hồi {row.name}</legend>
            <p>Đã ghi tại phòng: {row.roomQuantity ?? 0} {row.unit}; có thể thu hồi: {row.recoverable ?? 0} {row.unit}.</p>
            <label>Thao tác {row.name}<select aria-label={`Thao tác ${row.name}`} value={answer?.linenAction || ""} required={!!answer?.actual || recovered>0} onChange={e=>update(row.itemId,{linenAction:e.target.value || null})}>
              <option value="">Không thay đổi</option><option value="FIRST">Đặt lần đầu, phòng chưa có vị trí đã ghi</option><option value="REPLACE">Thay đồ đã ghi tại phòng</option>
              <option value="ADD">Bổ sung thêm vào phòng</option><option value="RECOVER">Chỉ thu hồi đồ cũ</option><option value="LEGACY">Đồ thực tế chưa có số dư để đối soát</option>
            </select></label>
            <label>Thu hồi bẩn {row.name}<input type="number" min="0" step="1" required value={answer?.recoveredDirty ?? 0} onChange={e=>update(row.itemId,{recoveredDirty:Number(e.target.value)})}/></label>
            <label>Thu hồi hỏng {row.name}<input type="number" min="0" step="1" required value={answer?.recoveredDamaged ?? 0} onChange={e=>update(row.itemId,{recoveredDamaged:Number(e.target.value)})}/></label>
            {(answer?.linenAction === "ADD" || answer?.linenAction === "REPLACE" && answer.actual !== recovered) && <label>Lý do chênh lệch {row.name}<input required maxLength={2000} value={answer?.reason || ""} onChange={e=>update(row.itemId,{reason:e.target.value})}/></label>}
            {recovered>(row.recoverable ?? 0) && <p role="alert">Lượng thu hồi vượt số dư phòng có thể thu hồi.</p>}
            {answer?.linenAction === "LEGACY" && <p role="alert">Cần quản lý đối soát đồ thực tế chưa được ghi nhận trước khi ghi chuyển. Báo thiếu/hỏng qua luồng sự cố hiện có.</p>}
          </fieldset>;
        })}
      </section>)}
      <a href="#my-materials">Mở Vật tư của tôi để yêu cầu bổ sung</a>
      <button type="button" onClick={()=>refresh(n=>n+1)}>Tải lại số dư</button>
    </fieldset>}</State>
  </section>;
}
