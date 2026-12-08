# Scout Compact UI — chu kỳ 3 ca HK

Ngày: 07/12/2026. Phạm vi chỉ đọc frontend và ghi báo cáo; không sửa code, chạy browser hoặc thay dữ liệu.

## Kết luận

Đề xuất `00:00–09:00`, `08:00–17:00`, `16:00–01:00 (ngày hôm sau)` tương ứng `(0,540)`, `(480,1020)`, `(960,1500)`. `WorkDate` là ngày bắt đầu. Phép kiểm tra Node xác nhận mỗi ca 540 phút, ba khoảng giao nhau đều 60 phút, không thiếu phút nào trong chu kỳ 1440 phút. Đây là độ phủ của **mẫu ca**, không bảo đảm có nhân viên ở mọi thời điểm.

Màn hình hiện đọc giờ từ API, không hard-code ba mốc trong roster. Đổi nhãn đơn thuần không thay lịch thật. Cần hỗ trợ EndMinute vượt 1440 và thao tác cấu hình cả bộ ca; giữ nguyên mẫu có lịch sử theo quyết định UX 06/12.

## Bằng chứng và điểm cần thay đổi

| File / vị trí | Hiện trạng / tác động |
|---|---|
| `docs/ui/compact-ux.md:3–20` | Giao ca HK 60 phút; bàn giao riêng 10 phút chỉ trừ một lần; giữ giờ mẫu đã có lịch sử; phân cặp tầng bằng ID thực; ca tự có hiệu lực theo múi giờ chi nhánh. |
| `frontend/src/compact/workday-scheduling.ts:10` | `shiftTime(1500)` trả `25:00`; cần formatter dùng giờ modulo 1440 kèm nhãn ngày tiếp theo. Thông báo `INVALID_SHIFT_DEFINITION` vẫn nói kết thúc trong cùng ngày. |
| `frontend/src/compact/workday.tsx:19,350,458` | Có formatter `time` trùng logic; roster và lịch cá nhân đều sẽ hiện `25:00`. Nên dùng chung formatter với cấu hình/phân công. |
| `frontend/src/compact/shift-time-picker.tsx:16–48` | Giờ bắt đầu chỉ 0–23; giờ kết thúc tối đa 24:00, khóa phút khi giờ=24. Không nhập được 1500; initial value 25 không có option tương ứng. |
| `frontend/src/compact/workday-settings.tsx` | Tạo/sửa từng ca, đọc `workday/configuration`, ghi POST/PUT `workday/shifts`; parse hidden HH:mm thành phút. Predecessor cùng bộ phận/role, loại chính ca; không có cấu hình nguyên chu kỳ. Mẫu có lịch sử gửi lại start/end gốc. Nhãn giờ nằm ở bảng, aria-label xóa, popup xóa và dropdown ca trước. |
| `frontend/src/compact/workday-floor-pairs.ts:33` | `successorStart = endMinute - 60`; 1500 cho 1440, không phải 00:00 ngày kế tiếp. Chu kỳ phải xử lý modulo và offset ngày, không chỉ kiểm tra tuyến tính một cặp ca. |
| `frontend/src/compact/workday.tsx:79–93,342–423` | Nhóm roster theo departmentId:roleId, lọc active hoặc showHistorical, hiển thị đúng assignment có WorkDate bằng cột ngày; giữ cấu trúc này. Số `occupied/capacity` không phải kiểm tra phủ 24h. |
| `frontend/src/compact/workday.tsx:122,224,399–406` | Personal dailyAssignments chỉ bằng WorkDate ngày chọn; active banner tách riêng. Ca qua đêm từ hôm trước có thể vẫn active nhưng danh sách hôm nay báo chưa được phân ca. Nút phân ca chỉ cho ngày hôm nay/tương lai; không tự mở phân ca hồi tố chỉ vì overnight. |
| `frontend/src/compact/workday-assignment.tsx:56–62,170–172,182–202` | Chọn ngày/tuần/tháng theo ngày bắt đầu, lọc ngày đã qua; gửi workDates, userIds, floorAssignments, hoursAcknowledgements. Header cần nhãn overnight; giữ ngày bắt đầu trong payload. |
| `frontend/src/compact/workday-assignment.tsx:447–480` | Cảnh báo hiện hành 8h/ngày, 40h/tuần với token xác nhận. Ca 9h sẽ phát sinh cảnh báo; không tự đổi giới hạn hoặc coi 60 phút giao ca là thời gian không làm việc. |
| `frontend/src/compact/api.ts:28–82,351–358` | Wrapper truyền JSON, không chặn endMinute >1440. Không cần refactor wrapper. `dateKey` và timestamp dùng múi giờ trình duyệt; roster có today/currentMinute từ API. Tính coverage nên theo ngày/giờ chi nhánh từ server, không dựa local Date của browser. |
| `frontend/src/compact/operations-configuration.tsx:33,86–90` | Tab Ca làm việc thuộc `#configuration?tab=shifts`, gate SHIFT_MANAGE; quay lại `#workday`. |
| `frontend/src/compact/workday.tsx:165–175` | OM đi tới tab cấu hình; người quản lý khác mở WorkdaySettings nội bộ với nút quay lại. Dùng chung component, không thêm menu mới. |

## Đề xuất UI tối thiểu

1. Thêm thao tác **Thiết lập 3 ca buồng phòng** trong WorkdaySettings theo quyền SHIFT_MANAGE và phạm vi branch/department/role đang có. Một dialog trình bày cả ba dòng giờ cố định theo đề xuất, tên và sức chứa từng ca; ghi rõ giao ca `00:00–01:00`, `08:00–09:00`, `16:00–17:00`. Một lần xác nhận lưu bộ ca, không yêu cầu tạo nối ba ca rời.
2. Hiển thị rõ đây là thiết lập mẫu, chưa phân nhân viên. Không tự cấp vai trò, không hard-code roleId/branchId, không lấy capacity làm số người thật. Duy trì flow chọn nhân viên, từng ngày, cặp tầng và xác nhận vượt giờ hiện hành.
3. Dùng một formatter chung cho roster, lịch cá nhân, popup phân công, bảng cấu hình, predecessor và aria-label. `1500` thành `01:00 (ngày hôm sau)`; giữ hỗ trợ đọc lịch sử `1440` là `24:00` hoặc `00:00 (ngày hôm sau)` theo một quy ước thống nhất. Tránh nhãn kỹ thuật `25:00`.
4. Nếu giữ form tạo ca tùy chỉnh, giờ kết thúc cần chọn giờ 00–23 và ngày kết thúc (cùng ngày/ngày hôm sau), serialize phút tuyệt đối. Không cho phép giá trị input âm, không hữu hạn, hoặc duration ngoài contract backend. Form lịch sử vẫn khóa giờ.
5. Ngày trên ô roster và payload giữ nghĩa ngày bắt đầu. Header/popup ghi chú ngắn “Ngày lịch là ngày bắt đầu ca”. Lịch cá nhân nên hiện ca đang tiếp diễn từ hôm trước với nhãn rõ, hoặc ít nhất thay empty message khi active overnight đang có; không chuyển WorkDate để giải quyết hiển thị.
6. Hiển thị cảnh báo mẫu chưa đúng chu kỳ tách khỏi cảnh báo lịch chưa có người. Giữ bộ lọc đối tượng, tuần, lịch sử ca đã ngừng, popup xác nhận, giao diện mobile và flow quay lại.

## API contract tối thiểu đề xuất (chưa tồn tại, cần backend chốt)

- Giữ startMinute/endMinute là số nguyên phút kể từ 00:00 của WorkDate; ca đề xuất kết thúc ở 1500. Không wrap endMinute thành 60 trong storage/API. Response giữ đủ roleCode/requiresFloorPair và current branch date/time.
- Một command cấu hình chu kỳ HK nguyên tử theo branch/department/role thực, với ba định nghĩa, operationKey và concurrency token hoặc row versions các mẫu bị ảnh hưởng. Backend xác thực đủ ba ca, phủ 24h, mỗi giao ca đúng 60 phút kể cả ca cuối sang đầu hôm sau; trả toàn bộ bộ ca sau lưu.
- Không gọi POST từng ca từ FE rồi coi thành công khi mới tạo được một phần. Lặp operationKey phải an toàn. Lỗi giữ dialog và dữ liệu để retry; chỉ refresh roster sau thành công.
- Mẫu có lịch sử không đổi giờ. Nếu mẫu cũ còn PLANNED/WORKING, phải trả xung đột/impact rõ thay vì tự vô hiệu hóa hoặc tự dịch chuyển phân công. Cần cơ chế chuyển đổi đã được controller xác nhận để roster mới có đúng ba ca mà vẫn giữ lịch sử. FE không thể tự giải quyết bằng ẩn ca cũ đang còn phân công.
- Cảnh báo staffing nên do API tính từ phân công thực theo branch/audience và khoảng thời gian tuyệt đối, có dữ liệu ngày trước đầu tuần để tính đoạn qua đêm. Có thể bổ sung metadata coverage vào response workday: trạng thái mẫu, khoảng chưa có người và số ca chưa phân theo ngày. Đây là đề xuất contract, không phải field đã tồn tại.
- Không kết luận “có người trực” chỉ vì có PLANNED hoặc mẫu active. Nếu chỉ tính lịch dự kiến, nhãn phải là “độ phủ lịch đã phân”. Với trực thực tế, phải theo khả năng hoạt động/trạng thái do server cung cấp; CANCELLED/expiredWithoutStart không phải có người trực. Không có định mức người/tầng thì chỉ báo không có ai, không suy đoán số nhân sự đủ.

## Kiểm thử cần bổ sung

- Unit formatter: 0, 540, 1020, 1440, 1500; range ca 3 có nhãn ngày sau; successor 1500 vòng về 0; không trừ thêm 10 phút.
- Unit chu kỳ: đúng ba ca và ba giao ca 60, phủ 1440; reject thiếu/thừa ca, hở cuối/ngày đầu, overlap 59/61. Không lấy tổng duration=1620 làm bằng chứng đủ coverage.
- Browser cấu hình: một lần lưu cả bộ, payload 540/1020/1500 đúng; lỗi/409/retry; không đổi giờ mẫu có lịch sử; không ghi gì khi cancel; quyền/branch và role-department giữ nguyên.
- Roster: ba dòng active đúng, ô vẫn gắn WorkDate bắt đầu; ca 16:00 hôm Chủ nhật đến 01:00 thứ Hai; cuối tháng/năm; nhãn popup và aria-label đồng nhất; showHistorical giữ lịch cũ.
- Staffing: ba mẫu đủ nhưng assignments rỗng => cảnh báo chưa phân, không gán người; thiếu riêng ca 2 => khoảng thiếu thực; ca trước tuần phủ đầu tuần; CANCELLED/expiredWithoutStart không tính trực. Lỗi tải dữ liệu không giả báo hết người.
- Personal: 00:30 có active ca ngày trước; không báo trái ngược “chưa được phân ca” mà bỏ mất overnight; 01:00 hết khoảng vận hành theo server. Không đưa lại nút bắt đầu ca.
- Assignment: ca 9h vẫn xác nhận giới hạn giờ, token thay đổi phải xác nhận lại; floor assignment bắt buộc; không bỏ điều kiện eligibility vì 60 phút overlap.

## Kiểm thử hiện có và xác minh lần scout này

- `frontend/tests/compact-workday-filter.mjs:23–33`: fixture dùng 3 ca 8h cho mọi nhóm; hiện kiểm bộ lọc, 3 dòng, phân ca và responsive 1440/768/375, chưa kiểm cycle overnight.
- `frontend/tests/compact-workday-scheduling.mjs:251–301`: kiểm history lock, chọn department-role, tạo 16:00–24:00; còn kiểm nhiều người/ngày, giờ vượt, retry, holiday. Cần giữ case cũ cho nhóm khác và thêm case HK, không thay toàn bộ fixture sang HK.
- `frontend/tests/compact-workday-floor-pairs.test.mjs:97–99`: successor chỉ kiểm cùng ngày; có rendered browser test cho cặp tầng và giữ giờ lịch sử. Mở rộng case wrap và nhãn ngày sau.
- `node --check` cả ba file trên: Passed. Đây chỉ là kiểm cú pháp, không chạy test assertions/browser.
- Phép kiểm tra độc lập bằng Node: durations `[540,540,540]`, overlaps `[60,60,60]`, uncoveredMinutes `0`.
- Build ứng dụng: Not Run (scout không sửa source). Browser/API/database: Not Run theo phạm vi giao. Không xác nhận dữ liệu live hoặc screenshot thực tế.

## Còn cần chốt ở bước triển khai

- Cách chuyển mẫu/PLANNED cũ sang bộ ba mới và thời điểm hiệu lực; không được phá lịch sử hoặc vô hiệu hóa ca còn mở chỉ để đạt ba dòng.
- Quy tắc backend về phân bổ số giờ ca đêm vào ngày/tuần cảnh báo hiện hành cần được rà soát trước khi đổi; không âm thầm sửa ngưỡng 8h/40h.

Status: DONE
Summary: Đã xác định toàn bộ điểm nhập/hiển thị giờ Compact, navigation và kiểm thử liên quan; đề xuất một thao tác cấu hình chu kỳ và phân biệt độ phủ mẫu với lịch nhân sự.
Concerns/Blockers: Chưa xác minh live API/DB; chuyển đổi mẫu cũ có phân công cần backend/controller quyết định.
