# Hồi quy fixture housekeeping

Status: DONE_WITH_CONCERNS

Worker cập nhật16 file test và thêm DispatchRegressionFixture.cs. Chỉ mở guard tới đúng hai clone FinalDB, gán cặp tầng và provenance hợp lệ cho fixture, tạo mẫu HK mới giao nhau60 phút. Không sửa assertion nghiệp vụ, sản phẩm, schema, trigger hoặc lịch sử. Helper chạy tường minh, không chặn SaveChanges.

## Kiểm chứng của worker

| Lượt | Passed | Failed | Skipped | Evidence |
| --- | ---: | ---: | ---: | --- |
| V3 chính | 72 | 1 | 0 | v3-regression-first.trx |
| V3 liên quan và timeout | 12 | 4 | 1 | v3-regression-related.trx |
| Fixture mẫu ca | 4 | 1 | 0 | v3-regression-fixture-recheck.trx |
| Deadlock chạy riêng | 1 | 0 | 0 | v3-regression-timeout-recheck.trx |

Evidence và log cùng tên ở artifacts/housekeeping-dispatch-20261206/. Tổng hợp kết quả mới nhất theo tên test:88 Passed,1 legacy Skipped, gồm7 concurrency V3 Passed. Đây là tổng hợp nhiều lượt.

- Guard tên clone cũ và fixture thiếu tầng làm WorkdayStartsWithoutAllocationAndRepeatedSynchronizationNeverMovesStock thất bại ban đầu; sau sửa fixture Passed.
- Bốn ca SupervisorHandover/MissingAssetClosure/MaintenanceExecution cần mẫu HK mới và tầng/provenance; sau sửa cả bốn Passed.
- MaintenanceFailedIndependentInspectionReopensActualRepairAndAcceptsAdditionalUse gặp SQL timeout ở Access.Allows/WorkService.Load, dòng test86. Chạy riêng Passed, không tăng timeout hoặc sửa assertion.
- ShiftEligibilityIdleOrderAndSupervisorHandoverAreEnforcedInSql gặp deadlock1205 ở RequireWorkMutation, dòng test96. Trước đó Passed và chạy riêng cuối Passed. Có phiên EFCore khác còn transaction trên clone; chưa thu đủ đồ thị deadlock, không khẳng định đã loại mọi rủi ro tranh chấp.
- ConsumableRefillRejectsPartialIssueAndRecordsFullIssueOnce Skipped do fixture legacy dùng biến môi trường riêng. Không bật nguồn NormSql cũ.

Build project Passed; lượt compile cuối không có warning compiler/analyzer. Warning xUnit2031 ban đầu đã sửa. git diff --check và node --check Passed. Worker không chạy toàn solution/HTTP để tránh chạy trùng. Controller sau đó kiểm chứng backend472 Passed/16 Skipped/0 Failed và HTTP/browser Passed; xem [summary cuối](summary-261206-housekeeping-dispatch.md). Giữ nguyên các log thất bại trước đó.

## File thay đổi

Trong tests/HotelOps.Compact.Tests/:

- DispatchRegressionFixture.cs (mới).
- InternalRequestConfigurationDatabaseTests.cs.
- MaintenanceExecutionDatabaseTests.cs.
- MissingAssetClosureTests.cs.
- MissingItemsDatabaseTests.cs.
- Note2511DatabaseTests.cs.
- Note2511MaintenanceDatabaseTests.cs.
- Note2511TransferDatabaseTests.cs.
- SupervisorHandoverDatabaseTests.cs.
- V3ConcurrencyTests.cs.
- V3HoldingsTests.cs.
- V3IntegrationTests.cs.
- V3ReceiptBatchIntegrityTests.cs.
- V3ReusableHoldingDisplayTests.cs.
- V3ReworkMaterialTests.cs.
- V3WorkUseTests.cs.
- WorkdayCandidateTests.cs.

SQL chỉ dùng HotelOpsCompactDispatchTest202612062008 (rollback) và HotelOpsCompactDispatchTest20261206200802 (concurrency có commit), kiểm marker1.0.0. Không dùng clone transactional cho concurrency. Không sửa HousekeepingDispatch* hoặc HousekeepingScheduling* của worker khác, không dừng session/runner khác. Worker không commit/push/deploy.

Ghi chú xuất bản: sửa lỗi mã hóa tiếng Việt của báo cáo trước khi đưa lên Git; giữ nguyên số liệu và giới hạn kiểm chứng.