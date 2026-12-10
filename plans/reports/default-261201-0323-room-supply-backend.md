# Backend cấp vật dụng phòng

Status: DONE_WITH_CONCERNS

Đã thêm chế độ SupplyRequest tùy chọn, mặc định false để giữ báo mất cũ. Batch chuyển đúng cờ xuống từng yêu cầu. Danh mục supplyItems lấy vật tư hoạt động, đơn vị hoạt động và phân loại theo chi nhánh; dùng REUSABLE/ASSET vì schema không có DURABLE. Không thay schema hoặc tạo asset serial.

Contract: room-issue objects có supplyItems { itemId, name, classification, unitId, unitName }; create/batch gửi supplyRequest:true; detail có info.supplyRequest và canConfirmSupply; actions dùng confirm-supply { rowVersion, operationKey, quantity, warehouseId, note? }. Quantity phải bằng đúng lượng yêu cầu, returnedQuantity=0. Xác nhận cần STOREKEEPER, MR_FULFILL, STOCK_ISSUE_POST, MR_APPROVE_L1 và ca hợp lệ. Yêu cầu không ghi giảm kho. Thủ kho xem/nhận thông báo cùng chi nhánh; confirm đi qua DocumentService.Post hiện có với nguồn MATERIAL_REQUEST độc lập, ghi tồn kho và reusable custody cùng transaction. Lặp cùng operationKey trả kết quả cũ; khác key bị version/stage/post guards chặn. Supply không bị cộng vào bằng chứng báo mất cũ.

Files sửa: Contracts/RoomIssueRequests.cs; Services/WorkService.RoomIssues.cs, WorkService.MissingItems.cs, WorkService.RoomIssueActions.cs, WorkService.RoomIssueConfig.cs, WorkService.ReusableIncidents.cs, RoomIssueQuantityRules.cs.
Files mới: Services/WorkService.RoomSupply.cs; Services/DocumentService.RoomSupply.cs; tests/HotelOps.Compact.Tests/RoomSupplyRequestContractTests.cs.

Validation: dotnet build HotelOps.slnx --no-restore PASS, 0 warnings/errors. Focused tests 37 PASS. Full dotnet test HotelOps.slnx --no-restore: 328 PASS, 31 SKIP, 0 FAIL. Node --check scripts used for bounded text edits PASS. git diff --check PASS (line-ending conversion notices only).

Limitations: Không có SQL fixture được cấu hình; 31 database/integration tests bị skip. Chưa chạy API thực tế hoặc xác nhận transaction/concurrency trên SQL Server. Không động production, không commit/push. Cần integration owner kiểm chứng UI + SQL request/no decrement, exact supply/once, insufficient stock rollback, cross-branch, on-duty và duplicate confirm.
