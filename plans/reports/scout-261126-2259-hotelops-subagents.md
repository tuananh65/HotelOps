# HotelOps sub-agent verification: scout

Ngày: 26/11/2026, Asia/Bangkok. Runtime: AgentKit 3.2.0, MCP stdio.

Lượt đầu bị BLOCKED do sandbox setup refresh. Lượt tiếp theo phân tích snapshot do coordinator cung cấp; không thay quyền và không thực thi kiểm thử.

Phân tích snapshot xác nhận backend và frontend đều khởi động từ Compact; đây không phải kiểm chứng trực tiếp trên đĩa.

- [Program.cs](F:/Hotelops2/src/HotelOps.Api/Program.cs): gọi `CompactHost.RunAsync(args)` làm điểm vào backend.
- [CompactHost.cs](F:/Hotelops2/src/HotelOps.Api/Compact/CompactHost.cs): `RunAsync` đăng ký `HotelOpsCompactDbContext`, chạy `SchemaGate.Validate`, rồi ánh xạ controllers, `/health` và hub thông báo. `CompactControllersOnly.PopulateFeature` chỉ giữ controllers thuộc namespace `HotelOps.Api.Compact.Controllers`. SPA fallback chỉ được bật khi có `index.html`, loại trừ `/api` và phương thức ngoài GET/HEAD.
- [main.tsx](F:/Hotelops2/frontend/src/main.tsx): `createRoot` render `App` nhập từ `./compact/app` trong `React.StrictMode`. Snapshot chưa chứa định nghĩa các route bên trong `App`.
- [package.json](F:/Hotelops2/frontend/package.json): các lệnh test có sẵn, chạy tại `frontend` bằng `npm run <tên>`, gồm: `test`, `test:e2e`, `test:compact`, `test:compact:ci`, `test:compact:department-head`, `test:compact:operations-manager`, `test:compact:housekeeping-staff`, `test:compact:storekeeper`, `test:compact:ux`, `test:compact:e2e`, `test:compact:visual`, `test:compact:states`. Chúng dùng Node test runner, script Node hoặc Playwright.
- [HotelOps.Compact.Tests.csproj](F:/Hotelops2/tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj): dự án test `net10.0`, dùng xUnit và tham chiếu API; snapshot không khai báo lệnh chạy test backend.

Status: DONE

Summary: Đã đối chiếu năm snapshot, xác định điểm vào và danh mục lệnh test. Không chạy test/build, gọi công cụ hay ghi file báo cáo.

Concerns/Blockers: Chưa xác minh trạng thái trên đĩa, route chi tiết hoặc người sở hữu module.
