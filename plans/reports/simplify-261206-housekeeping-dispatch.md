# Simplification pass — housekeeping dispatch frontend

Đã rà soát đúng phạm vi được giao:

- `frontend/src/compact/cleaning-dispatch.ts`
- `frontend/src/compact/cleaning-dispatch-fields.tsx`
- `frontend/src/compact/cleaning-dispatch-board.tsx`
- `frontend/src/compact/workday-floor-pairs.ts`
- `frontend/src/compact/workday-assignment.tsx`
- `frontend/src/compact/workday-settings.tsx`
- `frontend/src/compact/work.tsx`

## Thay đổi

Chỉ sửa `frontend/src/compact/workday-assignment.tsx`:

- Gom điều kiện cho phép gửi form phân ca thành `canSubmit`, dùng chung cho guard của `onSubmit` và trạng thái `disabled` của nút xác nhận. Việc này loại bỏ hai bản sao của cùng một tập điều kiện, tránh hai đường gửi form lệch nhau khi quy tắc thay đổi.
- Chỉ tra tên nhân viên một lần cho mỗi ô nhân viên/ngày, rồi dùng lại cho nhãn hiển thị và `aria-label`.

Không sửa sáu file còn lại vì không có sự lặp hoặc độ phức tạp mới nào đủ rõ để biện minh cho thêm abstraction. Contract API, payload `floorAssignments`, điều kiện cặp tầng, UX đã chấp nhận và mọi interface được giữ nguyên.

## Kiểm chứng

- `npm.cmd run typecheck`: Passed.
- `node --check tests/compact-workday-floor-pairs.test.mjs`: Passed.
- `npx.cmd prettier --check src/compact/workday-assignment.tsx`: Passed sau khi căn lại đúng format.
- `git diff --check -- frontend/src/compact/workday-assignment.tsx`: Passed.
- Không chạy lại bộ Compact test vì controller đang chạy bộ test đó; không dừng hay can thiệp process của controller.
- Không sửa backend, SQL, test hoặc frontend ngoài phạm vi; không commit/push/deploy.

Status: DONE
Summary: Loại bỏ điều kiện submit bị lặp và tra cứu tên bị lặp trong màn phân ca, giữ nguyên toàn bộ hành vi và contract.
