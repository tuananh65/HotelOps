# Review fixes — chờ bàn giao backend

Status: BLOCKED

13:51 +07:00: chưa có `backend-261127-1332-missing-items.md`; theo phân quyền chưa sửa các file backend do agent backend sở hữu.

- Đã sửa `src/HotelOps.Api/Compact/Security/ShiftCommandFilter.cs`: batch bind CleaningWorkId và dùng cùng CanFinishExisting / branch check với single.
- Đã ghi hợp đồng frontend sớm ở `backend-261127-1332-review-fix-contract.md`.
- `dotnet build HotelOps.slnx --artifacts-path .artifacts/missing-review-build --no-restore`: Passed, incremental 0 warning/error. Compile đầu qua test có CS8629 tại StaffSupplyService.Reusable.cs:30 đang do backend sở hữu.
- `dotnet test ... --filter FullyQualifiedName~CleaningContinuationPolicyTests`: Passed 14.
- `dotnet test HotelOps.slnx --artifacts-path .artifacts/missing-review-build --no-build --no-restore`: Passed 288, skipped 22 SQL, failed 0.
- Chưa cấu hình/ghi database. Không stop runtime, không git mutation.
- Node check không liên quan C#: lần đầu gọi nhầm package.json rồi file eslint không tồn tại; đã chạy `node --check frontend/tests/cleaning-progress.test.mjs` thành công. Không sửa JavaScript.

13:57 +07:00: báo cáo completion signal vẫn chưa tồn tại sau nhiều lần kiểm tra. Không sửa các file backend do worker khác sở hữu. Cần giao lại phần còn lại sau khi `backend-261127-1332-missing-items.md` tồn tại.

File bổ sung đã sửa: `tests/HotelOps.Compact.Tests/CleaningContinuationPolicyTests.cs` (single/batch không có blanket exemption). Chạy lại narrow suite: Passed 16/16.

Phần chưa thực hiện: delivery/inspection closure, capability sau từ chối mua, createdBy/updatedAt queue, legacy discrepancy guard cuối cùng. Backend worker đã tự sửa Unicode và thêm `RoomUnavailable` để trừ discrepancy; helper hiện vẫn bỏ qua BROKEN CLOSED trong khi guard thủ công không bỏ qua. Khuyến nghị chặn automatic placement khi `RoomUnavailable > 0` và tính cả BROKEN CLOSED chưa DAMAGE đủ, đúng contract đã gửi.

Closure dự kiến đã được parent ủy quyền: module `WorkService.MissingAssetDelivery.cs`; `record-delivery` được thêm vào exception OM của `ActRoomIssue`, dispatch trong `ActVerifiedMissing`; event `ROOM_ISSUE_ASSET_DELIVERED` ghi ReplacementAssetId + PayloadHash; `inspection-pass/fail` xác minh độc lập, pass kiểm tra lại tài sản hiện hữu GOOD/FAIR đúng loại/branch/room và asset cũ đã rời room, fail chuyển `ASSET_DELIVERY_REJECTED`. Không gọi `RecordDomainTransition` bằng OM vì method chủ động cấm OM; giữ flow ACCEPTED tới khi HK inspection. Cần ngăn dùng cùng replacement asset cho hai báo mất. Không tạo chứng từ/stock/asset giả.

Không còn process test/sleep do nhiệm vụ này khởi chạy. Kết quả build/tests trên chỉ áp dụng phần đã viết; chưa xác minh phần pending. Không có câu hỏi nghiệp vụ mới, chỉ cần bàn giao file ownership.
