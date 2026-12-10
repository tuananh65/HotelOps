# Kho và yêu cầu nội bộ

Người dùng yêu cầu sửa cảnh báo đỏ, gộp lịch sử cấp vào chứng từ, bỏ danh mục thủ kho và cấu hình tuyến yêu cầu cho OM. SQL cho thấy ba mặt hàng chưa phân loại và không có lô. Sau giải thích, người dùng chọn tạm bỏ; đã backup và deactivate, giữ nguyên sổ tồn/lịch sử. Người dùng cho phép sửa workspace main hiện tại, không thao tác Git.

Chứng từ cấp dùng dữ liệu cấp thật, bảo toàn 60 dòng trong 14 nhóm qua kiểm chứng HTTP. Cấu hình OM tận dụng SettingsJson, kiểm tra bộ phận/vai trò gửi và mô tả bắt buộc ở server. Các luồng cấp vật tư cố định không bị thay đổi. Browser thật kiểm tra thủ kho/OM; test SQL trên clone dùng rollback. Chi tiết và giới hạn: [báo cáo](../reports/implementation-261127-1506-stock-requests.md).
