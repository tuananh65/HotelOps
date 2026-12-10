# Sub-agent cho HotelOps

Yêu cầu người dùng ngày 26/11/2026: luôn dùng AgentKit và sub-agent khi thực hiện công việc cho dự án. Coordinator nạp skill `ak-agentkit`, chọn workflow phù hợp và giao ít nhất một nhiệm vụ có ích, có phạm vi rõ ràng cho sub-agent. Ưu tiên native delegation khi runtime cung cấp; coordinator vẫn chịu trách nhiệm kiểm chứng kết quả.

## Các vai trò đã cấu hình

Cấu hình thuộc dự án trong [.codex/agents](../../.codex/agents), theo định dạng [custom agents của Codex](https://learn.chatgpt.com/docs/agent-configuration/subagents).

| Agent | Nhiệm vụ | Quyền sửa theo quy ước |
| --- | --- | --- |
| `hotelops-scout` | Tìm file, truy vết luồng chạy, xác định phạm vi | Không sửa file |
| `hotelops-backend` | ASP.NET Core, EF Core, xử lý nghiệp vụ và test backend | Chỉ file được giao |
| `hotelops-frontend` | React/TypeScript, Compact UI và test frontend | Chỉ file được giao |
| `hotelops-reviewer` | Review độc lập, kiểm tra hợp đồng và bằng chứng test | Không sửa code ứng dụng |

Các agent không đặt model riêng; dùng cấu hình runtime hiện hành. Đây là chỉ dẫn vai trò, không phải cơ chế cô lập quyền hệ điều hành. Quyền thực thi vẫn do runtime và chính sách phiên kiểm soát.

## Cách sử dụng trong Codex

Mở phiên Codex mới tại `F:\Hotelops2` để nạp cấu hình project. Ví dụ:

> Dùng hotelops-scout khảo sát luồng đăng nhập, rồi dùng hotelops-reviewer kiểm tra các rủi ro dựa trên code. Chỉ đọc, không sửa file.

Khi có nhiệm vụ triển khai, coordinator giao đường dẫn file cụ thể cho backend/frontend, sau đó thu kết quả và kiểm chứng. Chỉ chạy song song khi không trùng quyền sở hữu file. Các agent không tự giao tiếp nhiệm vụ cho agent khác.

Mỗi nhiệm vụ cần: kết quả mong muốn, file cần đọc, file được sửa, tiêu chí nghiệm thu, ràng buộc, cwd, ngôn ngữ, múi giờ và nơi báo cáo. Dùng tiếng Việt, múi giờ `Asia/Bangkok`, work context `F:/Hotelops2`, reports `plans/reports/`.

Không tự commit/push/deploy. Không đưa secrets hoặc dữ liệu database vào prompt. Trước mọi thay đổi dữ liệu/schema đã được cho phép phải backup database. Không chạy migration hoặc seed để kiểm tra agent.

## Kiểm tra runtime

```powershell
& "$env:USERPROFILE\bin\ak.exe" codex-agent-runtime serve --list-only
```

AgentKit 3.2.0 phát hiện các file project khi repo được Codex tin cậy. Thiết lập local hiện tại thêm mục trust cho chính `F:\Hotelops2` vào cấu hình người dùng; không lưu credentials trong repo. AgentKit MCP đã đăng ký từ bước cài AgentKit.

Các tên MCP được runtime công bố: `agent_hotelops-scout`, `agent_hotelops-backend`, `agent_hotelops-frontend`, `agent_hotelops-reviewer`; mỗi công cụ nhận `prompt`. Chỉ gọi nếu công cụ thực sự có trong catalog phiên. Nếu phiên chưa nạp MCP, mở phiên mới; không suy diễn rằng tạo TOML đồng nghĩa đã chạy agent.

## Giới hạn được kiểm chứng trên máy này

Cập nhật 27/11/2026: phiên hiện tại có công cụ native `collaboration.spawn_agent`. Đã dùng các sub-agent riêng để sửa backend/frontend và kiểm thử SQL/browser, với phạm vi file rõ ràng. Lệnh shell mặc định vẫn có thể gặp lỗi helper; các lệnh được cơ chế phê duyệt của runtime cho phép đã chạy thành công. Bằng chứng từng nhiệm vụ nằm trong reports; không suy ra khả năng của MCP từ kết quả native này.

Runtime đã phát hiện 4 agent project và nhận lệnh dispatch qua MCP stdio. Các lượt khảo sát/review đọc file trực tiếp gặp lỗi `helper_unknown_error: setup refresh had errors` trước khi PowerShell thực thi. Cách tiếp tục đã dùng: coordinator đọc các file không chứa secrets, cung cấp snapshot trực tiếp để agent phân tích không gọi tools. Cách này không chứng minh sub-agent tự sửa file hoặc tự chạy test được.

Báo cáo kiểm chứng đặt ở [plans/reports](../../plans/reports). Khi gặp lỗi tương tự, giữ nguyên quyền sandbox, ghi rõ giới hạn và đổi cách cung cấp ngữ cảnh; không lặp lại cùng lệnh lỗi hoặc tuyên bố test đã pass.
