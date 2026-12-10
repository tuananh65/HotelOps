# Sửa test Structure Back/refresh — 30/11/2026

Status: DONE

## Nguyên nhân và bằng chứng

- Lỗi gốc: `'' !== '2'` tại `frontend/tests/structure-tree-browser.test.mjs:232` trước sửa. Log toàn bộ suite có sẵn: `artifacts/fixes-261130/frontend-all-final.log:3864` (3828 pass, 1 fail, 1 skip).
- Tái hiện độc lập trước sửa: từ `frontend/`, chạy `node --test --test-name-pattern='096 composed' tests/structure-tree-browser.test.mjs`: **0 pass, 1 fail**, đúng assertion trên (exit 1).
- `frontend/src/hotel/BranchStructureTree.tsx:55` khởi tạo branch từ URL; dòng 75 tải `/api/branches/structure-options` bất đồng bộ; dòng 207 và select phía dưới chỉ dựng options/kích hoạt combobox khi response thuộc session hiện tại. Trước đó select chỉ có option rỗng, nên `inputValue()` đọc ngay sẽ trả chuỗi rỗng. Test được đổi từ textbox sang dropdown nhưng vẫn dùng assertion đọc một lần như textbox.
- Thí nghiệm trình duyệt giữ response structure-options rồi chủ động trả response hợp lệ có sẵn trong helper: trước trả `{id:'structure-branch',value:'',disabled:true,options:['']}`; sau trả `{id:'structure-branch',value:'2',disabled:false,options:['','1','2','42']}`. Cả hai đều ở heading Cấu trúc khách sạn. Thí nghiệm **1 pass, 0 fail**, chứng minh race tải options, không phải fixture sai hay bắt nhầm control Users. Không sửa helper để thực hiện thí nghiệm.

## Thay đổi thuộc lượt này

- `frontend/tests/structure-tree-browser.test.mjs`: import Playwright `expect`; kiểm tra `toHaveValue('2', {timeout:6000})` chờ đúng giá trị URL, giữ giới hạn timeout hiện tại của harness. Bấm Xem cấu trúc trực tiếp thay vì chọn lại branch 2, để thao tác test không che mất lỗi preselection nếu xảy ra.
- `plans/reports/test-261130-1440-structure-back.md`: báo cáo này.
- Giữ toàn bộ assertion Back, refresh, cây cũ bị ẩn, GET-only; helper tiếp tục kiểm tra GET/credentials/cache sau refresh. Không thay production, helper, database hoặc các chỉnh sửa có trước của tác nhân khác.

## Kiểm chứng

| Lệnh (cwd frontend) | Kết quả |
| --- | --- |
| `node --check tests/structure-tree-browser.test.mjs` | Passed, exit 0 |
| `node --test --test-name-pattern='096 composed' tests/structure-tree-browser.test.mjs` | Passed: 1/1, fail 0, skip 0, exit 0 |
| `node --test tests/structure-tree-browser.test.mjs` | Passed: 14/14, fail 0, skip 0, exit 0; 47.36 giây |
| `git diff --check -- frontend/tests/structure-tree-browser.test.mjs` (cwd root) | Passed; Git nhắc LF sẽ đổi thành CRLF khi Git chạm file |

Tổng kết output cuối lần chạy toàn file:

```text
ℹ tests 14
ℹ suites 0
ℹ pass 14
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 47360.4281
```

Build frontend/.NET: Not Run (chỉ sửa test JavaScript; syntax check Passed). API/DB thật: Not Run; kiểm chứng qua harness offline hiện hữu. Không chạy lại suite 157 file, không restart runtime và không thao tác Git ghi.

## Tiến trình và giới hạn

Các tiến trình Node kiểm chứng đều kết thúc. Browser/page tạo bởi harness được đóng qua `after(browser.close)` và `finally(page.close)`; không khởi động dev server hoặc tiến trình nền riêng. Không có lỗi còn lại trong file test được giao.

Lần thử ghi log riêng bằng Tee-Object vào artifacts bị hệ điều hành từ chối quyền ghi; không nâng quyền hay đổi ACL. Bằng chứng trước sửa nằm ở log suite gốc được dẫn phía trên; kết quả kiểm chứng mới được ghi nguyên summary trong báo cáo này và output tool của phiên.

Câu hỏi chưa giải quyết: không có.

