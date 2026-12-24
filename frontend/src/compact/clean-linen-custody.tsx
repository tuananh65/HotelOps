import { useState } from "react";
import { type Row } from "./api";
import { State, useQuery } from "./ui";

export default function CleanLinenCustody({branch,assignmentId,revision}:{branch:number;assignmentId:number;revision:number}) {
  const [retry,setRetry]=useState(0);
  const query=useQuery(`supplies/linen-custody?branchId=${branch}&assignmentId=${assignmentId}`,revision+retry);
  const rows:Row[]=query.data?.items || [];
  const remaining=(code:string)=>rows.find(r=>r.code===code)?.remaining || 0;
  const combos=Math.min(Math.floor(remaining("LIN-SHEET")),Math.floor(remaining("LIN-PILLOWCASE")/2),Math.floor(remaining("DEMO-ITEM-3")/2));
  return <section aria-label="Đồ vải sạch"><h3>Đồ vải sạch</h3><State {...query} retry={()=>setRetry(n=>n+1)}>
    {query.data && <><p>Còn đủ tối đa {combos} combo 1 ga / 2 vỏ gối / 2 khăn tắm. Đây không phải định mức bắt buộc cho mỗi phòng.</p>
      <table className="request-stock"><thead><tr><th>Đồ vải</th><th>Đã bàn giao</th><th>Đã đặt</th><th>Đã trả</th><th>Sạch khả dụng</th></tr></thead><tbody>
        {rows.map(r=><tr key={r.itemId}>
          <td>{r.name}{r.unverifiedQuantity>0 && <small role="status">Số dư chưa xác minh: {r.unverifiedQuantity}. Cần đối soát nguồn bàn giao.</small>}</td>
          <td data-label="Đã bàn giao">{r.received}</td>
          <td data-label="Đã đặt">{r.placed}</td>
          <td data-label="Đã trả">{r.returned}</td>
          <td data-label="Sạch khả dụng">{r.unverifiedQuantity>0 ? "Chưa xác minh" : r.remaining}</td>
        </tr>)}
      </tbody></table><p>Chỉ tính bàn giao có chứng từ và liên kết đúng ca. Số dư cũ thiếu nguồn bàn giao chưa được tính là đồ sạch khả dụng.</p></>}
  </State></section>;
}
