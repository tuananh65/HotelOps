# Rà soát cuối vòng đời vật tư theo ca — 14/12/2026

Status: DONE

Summary: Không phát hiện blocker cụ thể mới trong phạm vi mã/SQL đã đọc. Bốn phát hiện của `independent-lifecycle-review.md` đã được sửa tại nguồn; kết luận này không thay thế kết quả chạy fixture của controller.

## Bốn vấn đề trước đây

1. **Actor thủ kho được giữ đúng.** `StaffSupplyService.Receipt.cs:126` vẫn ghi `ActorUserId=actor.Id`. Ngoại lệ SQL tại `20261214_shift_material_lifecycle.sql:87` kiểm tra thủ kho đúng chi nhánh, đang hoạt động, là `posted_by`, request được duyệt và provenance `PersonalMaterialRequest` khớp assignment. Không giả danh người nhận.
2. **Hoàn reusable có đầy đủ liên kết trước khi post.** `StaffSupplyService.Reusable.cs:138` ghi intent theo movement key trước khi gọi accounting; `ReusableAccounting.cs:68` tạo `SupplyStockDocument` và lưu `DocumentLineId` của movement trước bước POSTED ở dòng 75. Cả hai guard SQL tại dòng 138 và 192 nhận `REUSABLE_RETURN`, đối chiếu movement HANDOVER, người giữ, item, lượng, nguồn/đích, operation key và intent. Không dựa vào số dư nguồn sau khi đã chuyển hết.
3. **Không di chuyển write-off đã áp dụng.** `StaffSupplyService.Reusable.cs:122` dùng `ReusableAccounting.ReservedWriteOffs`; helper tại `ReusableAccounting.cs:9` loại movement WRITE_OFF đã có theo proposal key hoặc audit của lệnh cũ, đồng thời giữ điều kiện source position. Đề xuất đã xác nhận nằm lại vị trí lịch sử nên không bị biến thành chưa áp dụng.
4. **Mẫu ca retired vẫn hoàn tất được.** SQL USE/return kiểm tra assignment WORKING và quyền HK hiện hành, không bắt `shift.is_active=1`. `RecordPersonalUse` vẫn yêu cầu WORKING trước `AllocationActive(...allowFinishing:true)`, và `ActiveShift` chỉ cho mẫu inactive sau giờ kết thúc theo timezone chi nhánh. Cấp mới vẫn giữ yêu cầu active trong `CreditPersonalIssue`. Luồng kết ca không thêm hạn chót theo giờ mẫu.

## Đồng thời, retry và số dư

- `Atomic` (`Infrastructure/ApiSupport.cs:48`) mở transaction Serializable; các thao tác confirm-issue, generic post, dùng cá nhân và end lấy cùng application lock trước khi đọc số dư/mutation. Workday end lấy Workday rồi StaffSupplies, hoàn vật tư trước khi ghi ENDED (`WorkdayService.cs:117`). Các luồng dùng/issue không cần lấy lại Workday lock.
- Confirm-issue, generic personal post, personal use và workday end kiểm tra replay trước stale row version. Personal use so khớp payload; request khác key bị chặn bởi row version/trạng thái/remaining mới. Post issue và cộng custody/batch cùng transaction, không để lại xuất kho thành công nhưng cộng nhân viên thất bại.
- Personal use giảm holding và batch, không tạo thêm stock movement. End giải phóng reservation chưa dùng, hoàn `SupplyMath.Remaining`, giữ `Used`; hoàn batch về đúng nguồn và giữ trạng thái expired/quarantined (`StockBatchAccounting.cs:58`). Dirty/damaged reusable không đổi thành READY; write-off chưa áp dụng đi theo phần custody vật lý. Thiếu xác minh vẫn chặn end.
- HK WORKING vẫn hiện tại dù quá giờ; `ShiftExpiryService` không tự kết HK đang làm. Trang hiện tại chỉ query allocation của active assignment, bỏ CLOSED và số lượng bằng không (`frontend/src/compact/shift-supply-balances.tsx:61`). Lịch sử không bị xóa. Pooled reusable chỉ được trình bày ở allocation mở mới nhất; return không quét custody của allocation mới hơn.
- Bản vá kiểm tra preimage/postimage, giữ guard enabled/trusted, áp dụng bốn contract trong một transaction và từ chối rollback CHECK cũ nếu đã có work-free USE.

## Kiểm chứng và giới hạn

- Build: Not Run. Tests: Not Run. API/database execution: Not Run trong lượt review này theo phân công tránh contention fixture.
- Controller thông báo 9 issue SQL tests đã Passed và đang chạy use/end; reviewer không tự nhận đã chạy hoặc xác minh log các test đó.
- Các test mới có replay tuần tự, stale balance, thiếu tồn, dùng quá lượng, sai owner/ca đã kết và hoàn ca; chưa thấy test hai request đồng thời, retired template qua SQL, hoặc confirmed-write-off history rồi hoàn phần còn lại trong hai file test vòng đời được đọc. Đây là giới hạn bằng chứng, không phải blocker mã đã chứng minh.
- Chỉ tạo báo cáo này; không sửa production, chạy SQL, build/test, server, commit hoặc push. Quyết định áp dụng Development vẫn phụ thuộc fixture pass theo phê duyệt người dùng.

Unresolved questions: Không có câu hỏi nghiệp vụ mới.
