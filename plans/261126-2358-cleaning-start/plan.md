# Dọn logic ca và sửa bắt đầu dọn phòng

Yêu cầu: luôn dùng AgentKit/sub-agent; xóa logic bắt đầu ca thủ công còn dư; sửa lỗi bấm bắt đầu dọn phòng. Không đổi schema hoặc tự hoàn tất công việc thật.

Chẩn đoán đã chứng minh: user 427 đang có interval mở cho work 690/phòng 101; bắt đầu work 692/phòng 106 vi phạm UX_work_intervals_user_id. Frontend vẫn bật nút và thông báo chung DUPLICATE_RECORD. Test hồi quy trên SQL đã tái hiện đúng lỗi trước sửa.

- [x] AgentKit và sub-agent khảo sát callsites legacy.
- [x] Sao lưu local/test database và tái hiện lỗi.
- [ ] Xóa endpoint/helper bắt đầu ca thủ công và cập nhật callers/test/docs.
- [ ] Kiểm tra một timer trước cấp vật tư; UI dẫn tới công việc đang chạy.
- [ ] Test SQL gồm bị chặn và bắt đầu thành công; build/test/browser; review.

Tiêu chí: ca tự có hiệu lực, không còn API start ca; bắt đầu công việc mới trong ca hợp lệ chạy thành công khi không bận; đang bận phải có thông báo cụ thể và đường mở việc đang chạy, không phát sinh dữ liệu dở dang.
