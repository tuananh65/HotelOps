# Xác minh cuối hai phát hiện housekeeping dispatch

## Kết luận

**Cả hai phát hiện đã được giải quyết trong mã hiện tại. Không còn blocker có bằng chứng trong đúng phạm vi hai phát hiện.** Kết luận này là đối chiếu mã và nội dung regression; không thay thế kết quả chạy suite cuối của phiên chính.

## 1. Hỗ trợ khác tầng khi tái phân công — RESOLVED

- `WorkService.Dispatch.cs:65` loại đúng `exceptWorkId` khỏi tải đang chiếm chỗ; `:114-128` đưa đúng work mục tiêu vào queue theo phòng/turnover, giữ `PriorityId`, `CreatedAt` và thứ tự priority → arrival → room. Các assignment khác vẫn chịu bộ lọc active assignment. Vòng lặp một lần mỗi phòng không thêm target trùng lặp.
- `:257-264` truyền cùng `workId` cho snapshot và queue, áp thời lượng được chọn trước khi forecast, rồi quyết định support từ chính target và chặn overlap.
- `:287-297` đánh giá lại candidate bằng cùng evaluator. Đường ghi `WorkService.cs:321-325,389-402` gọi lại trước khi kết thúc assignment cũ, dưới transaction hiện có và lock workday → supply; chỉ ghi provenance mới sau khi gate thành công. Việc cặp gốc có lại sức chứa khiến support bị từ chối khi submit.
- Regression đã đọc: `SupportReassignmentUsesHypotheticalTargetAndPersistsNewProvenance`, `ReassignmentSupportIsRejectedDuringOverlapOnReadAndWrite`, `StaleSupportReassignmentIsRejectedAfterOriginalPairBecomesAvailable`, `ReassignmentForecastUsesSelectedDurationAndCountsTargetExactlyOnce`, `ReassignmentRetainsQueueArrivalAndDoesNotRequeueOtherAssignments`.
- Thứ tự priority được xác minh trực tiếp tại `:126-128`; regression arrival kiểm tra target không bị đẩy xuống cuối hàng chờ. Không suy diễn rằng đã có test độc lập cho mọi biến thể priority.

## 2. Personal current/next sau ca — RESOLVED

- `WorkService.Dispatch.cs:138-173` đọc own active cleaning/rework theo actor và branch, độc lập với trạng thái attendance/giờ ca, kể cả accepted next. Các work ID vẫn được evaluator trả về khi overdue hoặc không còn đủ điều kiện nhận việc.
- Cặp tầng được khôi phục từ `WorkAssignment.WorkdayAssignmentId` → duty của chính actor trong cùng branch và các floor ID đã ghi (`:150-169`). Không suy cặp từ phòng được hỗ trợ hay thứ tự ghép tầng hiện tại. Legacy null/floorless không được tự gán provenance; các truy vấn đều read-only.
- `:180-206` giới hạn waiting rooms theo các cặp đã xác định, chỉ trả staff của chính actor, không trả unmapped rooms và luôn tắt yêu cầu assistance trên personal board.
- `DispatchState` vẫn giữ điều kiện duty WORKING và `Start <= now < End` (`:40,60`); `EvaluateDispatch` vẫn chỉ chọn từ `snapshot.Staff` (`:270`). Personal projection không đưa người hết ca vào danh sách nhận assignment mới.
- Regression đã đọc: `PersonalBoardKeepsOvertimeCurrentAndAcceptedNextWithOnlyRecordedFloorScope`, `OvertimeSupportWorkKeepsOriginalDutyPairRatherThanSupportedRoomFloor`, `LegacyPersonalWorkKeepsIdsWithoutInventingFloorProvenance`. Các assertion bao phủ current/accepted next, ENDED duty, scope phòng, không lộ staff khác, hết ca không được chọn và legacy row/version không đổi.

## Kiểm chứng và giới hạn

- Chỉ tạo báo cáo này; không sửa product/test/SQL.
- `node --check deployment/render-migration.mjs`: **Passed** (exit 0), chỉ xác minh cú pháp script triển khai, không xác minh hành vi C#.
- Build: **Not Run**, theo phân công phiên chính thực hiện.
- Automated tests / API / database: **Not Run** trong lượt review này; chỉ đọc tám regression và đường triển khai liên quan. Phiên chính cần ghi kết quả suite cuối trên revision bàn giao.
- Không có câu hỏi chưa giải quyết trong phạm vi hai phát hiện.

Status: DONE
Summary: Hai blocker cũ đã được giải quyết theo mã và regression hiện có; không phát hiện blocker còn lại trong phạm vi được giao.
Concerns/Blockers: Chưa tự chạy build, regression SQL/API; phiên chính chịu trách nhiệm kiểm chứng thực thi cuối.
