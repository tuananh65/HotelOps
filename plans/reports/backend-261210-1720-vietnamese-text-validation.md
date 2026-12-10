# Compact backend — văn bản tiếng Việt và độ dài tối thiểu

Status: DONE

## Kết quả

- `Output.Reason` nhận văn bản sau trim có ít nhất một ký tự có nội dung và tối đa 2.000 ký tự; chấp nhận `Hủy` và `A`, vẫn từ chối null/rỗng/toàn khoảng trắng và quá dài. Đây là validator dùng chung cho các lý do hủy/từ chối/đảo/ngừng và ghi chú xử lý của Compact.
- Bỏ `MinimumLength=10` ở lý do đặt lại mật khẩu; bỏ `MinimumLength=1` dư thừa ở tên/tiêu đề, giữ `Required` và giới hạn tối đa.
- Thông báo `Required`/`StringLength` của bảy trường được sửa dùng tiếng Việt.
- Không đổi mật khẩu, token, collection minimum, quy tắc định dạng/domain, quyền, generated entities, schema, dữ liệu hay các chỉnh sửa OM trước đó.
- Giữ mã lỗi `REASON_REQUIRES_10_TO_2000_CHARACTERS` theo yêu cầu tương thích mã lỗi, dù tên mã là lịch sử. Frontend cần dùng thông báo tiếng Việt mới, không suy nghĩa độ dài từ tên mã này.
- Yêu cầu hiện tại thay thế ngưỡng 10 của GBR-012 trong SRS draft; không áp dụng lại ngưỡng cũ.

## Tệp

1. `src/HotelOps.Api/Compact/Infrastructure/ApiSupport.cs`
2. `src/HotelOps.Api/Compact/Contracts/AccountManagement.cs`
3. `src/HotelOps.Api/Compact/Contracts/AccountRequests.cs`
4. `src/HotelOps.Api/Compact/Contracts/Common.cs`
5. `src/HotelOps.Api/Compact/Contracts/InternalRequestTypeRequest.cs`
6. `src/HotelOps.Api/Compact/Contracts/RoomIssueRequests.cs`
7. `tests/HotelOps.Compact.Tests/TextValidationTests.cs` (mới)

## Kiểm chứng

Lệnh:

```powershell
dotnet test tests/HotelOps.Compact.Tests/HotelOps.Compact.Tests.csproj --filter FullyQualifiedName~TextValidationTests --artifacts-path .artifacts/text-validation-tests -p:UseAppHost=false --verbosity minimal
```

- Build dự án API/test: Passed; không có warning được in ra.
- Test tập trung: Passed — 16 passed, 0 failed, 0 skipped.
- Bao phủ: lý do ngắn, trim, Unicode whitespace, 2.000/2.001 ký tự, bảy DTO có required/max và nhận một ký tự, mật khẩu 8–128 và token 64 giữ nguyên.
- `git diff --check` trên các tệp backend/test: Passed.
- Lần chạy sandbox đầu không đọc được `%APPDATA%/NuGet/NuGet.Config`; chạy lại với quyền mở rộng được phép đã thành công. Không phải lỗi mã nguồn.
- Full solution build/test do controller phụ trách; chưa chạy trong delegate.
- API HTTP thực tế: chưa thực thi; test kiểm tra trực tiếp validator dịch vụ và validation attributes của constructor DTO.
- SQL/database: chưa thực thi, không ghi dữ liệu; không thay truy vấn/schema.
- Không có JavaScript được sửa; `node --check` không áp dụng cho C#.

## Rà soát thông báo tiếng Anh

- `ErrorMiddleware` trả `title=code` cho lỗi nghiệp vụ: đây là mã máy, giữ nguyên. `frontend/src/compact/api.ts` dùng bảng dịch và fallback tiếng Việt, không hiển thị `ApiException.Message`.
- Model validation mặc định của ASP.NET còn có title tiếng Anh và thông báo attributes mặc định ở các trường chưa sửa (email, điện thoại, row version, token/password, ghi chú/description khác). `api.ts` không hiển thị `errors` hoặc title thô; với HTTP 400 dùng fallback tiếng Việt. Các trường sửa ở lượt này đã có thông báo tiếng Việt rõ nghĩa trong payload.
- Không tìm thấy ngưỡng tối thiểu lớn hơn một còn lại trên văn bản người dùng trong Contracts/Infrastructure/Services sau thay đổi; phần còn lại là mật khẩu, token, kích thước mảng/bytes và định dạng kỹ thuật được giữ nguyên.

Không có câu hỏi chưa giải quyết trong phạm vi backend.
