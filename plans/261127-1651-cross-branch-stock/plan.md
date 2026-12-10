# Kho chi nhánh khác và nhập hàng sau duyệt

## Phạm vi và tiêu chí
- OM xem bảng kho chi nhánh khác cùng cột tồn cơ sở, có thể cấp, đơn vị và tối thiểu; tìm/lọc/phân trang, chỉ xem và tạo yêu cầu điều chuyển.
- Bỏ hai liên kết duyệt trên màn tồn kho.
- OM không cần phân ca; giữ quyền và phạm vi chi nhánh, giữ điều kiện ca của thủ kho.
- Tái hiện và sửa lỗi nhận hàng sau duyệt; giữ kiểm tra số còn được nhận, chống trùng và giao dịch nguyên tử.
- Không thay schema, không tự ghi nhận lô hàng thật, không commit/push.

## Tiến độ
- [x] Chẩn đoán và kiểm tra nguồn dữ liệu.
- [x] Sửa UI và dịch vụ liên quan.
- [x] Kiểm thử SQL/API và giao diện, build.
- [x] Rà soát, tài liệu và bàn giao.

## Yêu cầu bổ sung
- Nút Thay thế ngay tại dòng tài sản đã được OM duyệt; xác nhận đưa hồ sơ hiện tại về Tốt và gửi giám sát kiểm tra, không chọn tài sản khác.
