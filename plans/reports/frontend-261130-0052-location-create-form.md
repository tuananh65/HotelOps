# Form thêm tầng và khu vực

- Quyết định cuối: bỏ tầng xen kẽ; chỉ thêm trên tầng cao nhất hoặc dưới tầng thấp nhất. Không thay schema hoặc số phòng hiện có.
- Popup chọn tầng/khu vực rồi hiện trường tương ứng; loại tầng thường/thượng/hầm dùng dropdown. Chọn trên khóa dưới và ngược lại; thượng chỉ trên, hầm chỉ dưới. Khu vực nhập tên và chọn tầng hoặc khu vực chung.
- Cây vị trí sắp tầng tăng dần theo số, khu vực chung phía sau.

## Files

- `frontend/src/compact/location-create-form.tsx` (mới)
- `frontend/src/compact/catalog.tsx`
- `frontend/src/compact/structure-tree.tsx`
- `frontend/tests/location-create-form.mjs` (mới)
- `docs/ui/compact-ux.md`

## Kiểm chứng

- Frontend build: Passed (`npm.cmd run build`); còn hai cảnh báo PURE annotation của SignalR.
- Browser regression: Passed (`node tests/location-create-form.mjs`): thượng trên tầng 8, hầm dưới tầng 1, khóa phía đối diện, không có lựa chọn tầng giữa, khu vực và tầng cha, giữ dữ liệu khi lưu lỗi, chi nhánh chưa có tầng, thứ tự cây.
- Browser test chặn API bằng fixture; chưa xác minh thao tác tạo mới trên API/database thực tế. Không sửa backend/database trong thay đổi này.
- Không commit, merge hoặc push.
