# HotelOps sub-agent verification: reviewer

Ngày: 26/11/2026, Asia/Bangkok. Runtime: AgentKit 3.2.0, MCP stdio.

Lượt đầu bị BLOCKED do sandbox setup refresh. Lượt tiếp theo phân tích snapshot do coordinator cung cấp; không thay quyền và không thực thi kiểm thử.

Không phát hiện vấn đề chặn trong bốn snapshot. Quyền sở hữu file được giới hạn theo phân công; scout cấm sửa file, reviewer cấm sửa mã ứng dụng, frontend cấm tự đổi hợp đồng backend.

Có hai điểm cần lưu ý:

- [hotelops-backend.toml](F:/Hotelops2/.codex/agents/hotelops-backend.toml) bắt buộc đọc `HotelOpsCompactDbContext` cho mọi nhiệm vụ backend. Nên yêu cầu xác định DbContext thực sự của tính năng để tránh bỏ sót backend ngoài Compact.
- Các giới hạn đường dẫn, bảo mật và không chồng lấn trong cả bốn file là **chỉ dẫn prompt**, không bảo đảm cách ly hệ điều hành. Snapshot không khai báo sandbox; không thể kết luận quyền thực tế chỉ từ chúng.

[frontend](F:/Hotelops2/.codex/agents/hotelops-frontend.toml), [reviewer](F:/Hotelops2/.codex/agents/hotelops-reviewer.toml) và [scout](F:/Hotelops2/.codex/agents/hotelops-scout.toml) có ranh giới nhiệm vụ rõ. Yêu cầu báo kiểm chứng và giới hạn hỗ trợ báo cáo có thể đối chiếu; reviewer phân biệt trạng thái kiểm tra rõ nhất.

Status: DONE_WITH_CONCERNS
Summary: Đã rà soát đầy đủ bốn snapshot; không dùng công cụ hoặc sửa file. Build/test: Not Run theo yêu cầu.
Concerns/Blockers: Chưa xác minh file trên đĩa hoặc sandbox thực tế; lưu ý phạm vi DbContext ở trên.

## Đối chiếu của coordinator

Giữ định hướng Compact: Program.cs chỉ gọi CompactHost.RunAsync; CompactHost đăng ký HotelOpsCompactDbContext và chỉ nhận controller namespace Compact. Nhận xét về backend ngoài Compact chưa có bằng chứng để đổi quy tắc. Nếu nhiệm vụ tương lai đổi startup, phải khảo sát lại owner.

Giới hạn sandbox được ghi trong docs/coordination/hotelops-subagents.md; không coi quy ước chỉ đọc là sandbox OS riêng.
