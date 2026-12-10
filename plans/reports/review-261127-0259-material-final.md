# Final targeted review — simplified materials

Status: DONE

Không phát hiện blocker cụ thể còn lại trong phạm vi ba phát hiện trước.

## Đối chiếu phát hiện

1. **Đã sửa — UI hoàn tất công việc cũ.** `StaffSupplyService.Assessment.cs` trả `LegacyCompletionAllowed` từ START contract cũ, tách khỏi `Confirmed`. `room-material-verification.tsx` chuyển readiness bằng `confirmed || legacyCompletionAllowed`; `work.tsx` nhận callback theo workId để mở nút hoàn tất. Thông báo đối soát riêng vẫn hiện, không giả xác nhận.
2. **Đã sửa — bằng chứng USE cũ thiếu/sai.** `StaffSupplyService.Completion.cs` kiểm tra hợp đồng mới trước nhánh lịch sử; lịch sử hợp lệ được nhận diện bởi `HasValidHistoricalConsumption`. Bằng chứng cũ không đầy đủ đi vào `LEGACY_RECONCILIATION_PENDING`, chỉ ghi audit, không thay reservation/balance/ledger. Công việc mới vẫn cần xác nhận. `HistoricalSupplyEvidenceTests` bao phủ thiếu, thiếu một phần, dư và orphan USE; `LegacyCleaningShiftDatabaseTests` kiểm tra trường hợp CONSUMED thiếu USE và readiness riêng, cùng kiểm tra custody/version không đổi cho công việc cũ.
3. **Đã sửa — báo thiếu khi chưa có reservation.** `RoomIssueQuantityRules.AssessedOutstanding` hỗ trợ công việc chưa có reservation: lấy norm từ snapshot allocation hiện hành hoặc cấu hình nếu chưa có allocation, trừ USE đã có. Đây là giới hạn trên cho số lượng báo thực tế, không tạo stocktake hoặc giữ chỗ. Có guard không mở lại norm sau confirmation và không thêm item vào tập custody cũ. Caller giữ khóa supply, kiểm tra quyền/ngữ cảnh và trừ báo thiếu trước đó. `TaskSupplyDatabaseTests` thực thi truy vấn fallback và đối chiếu với norm trước confirmation.

## Kiểm chứng và giới hạn

- Đã đọc source dịch vụ, UI, CSS, caller báo sự cố và ba tệp kiểm thử được giao. Các test xác nhận zero/partial/full, retry, rollback, integer-only, shortage và new-work completion gate hiện diện.
- Chỉ tạo báo cáo này; không sửa source, database, branch hoặc process.
- Build/test: không chạy lại trong lượt review theo chỉ dẫn bảo toàn API đang chạy. Controller cung cấp kết quả build 0 warnings, backend 239 passed / 10 skipped, frontend 19 passed; đây là bằng chứng được chuyển giao, không phải lệnh reviewer tự chạy.
- API/browser/SQL: không chạy độc lập trong lượt này. Browser refill do agent khác kiểm tra; kết quả đó cần được controller tổng hợp.
- `node --check`: không áp dụng; không tạo/sửa module JavaScript, các tệp frontend được đọc là TSX/CSS.

Concerns/Blockers: Không có blocker cụ thể được xác lập trong phạm vi review. Không suy rộng thành bảo đảm toàn bộ hệ thống hoặc thay thế kiểm thử trình duyệt đang chạy.
