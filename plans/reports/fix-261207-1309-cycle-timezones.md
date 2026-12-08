# Sửa tương thích múi giờ trong cycle SQL

Status: DONE

## Kết quả

Nguyên nhân đã xác nhận: API dùng `TimeZoneInfo.FindSystemTimeZoneById`, còn SQL `AT TIME ZONE` nhận tên Windows. Bản cycle ban đầu chỉ chuyển hai tên IANA Việt Nam/Bangkok, nên những tên được API chấp nhận như Asia/Tokyo và America/New_York gây SQL 9820.

`TR_workday_floor_scope` nay dùng **598 tên IANA/alias → 139 múi giờ Windows** từ Unicode CLDR release-48. Bao gồm tên hiện hành và alias như Asia/Saigon, Asia/Kolkata/Calcutta, Europe/Kyiv/Kiev, Japan, US/Eastern, UTC/Etc/UTC/Zulu. Tên Windows được ưu tiên nhận trực tiếp từ `sys.time_zone_info`. Tên lạ hoặc tên Windows chưa được SQL Server cài đặt bị từ chối rõ ràng bằng 51962 trước khi tính overlap; không đoán UTC.

Nguồn chính thức đã lưu nguyên nội dung, kèm Unicode LICENSE:

- [CLDR windowsZones.xml](https://github.com/unicode-org/cldr/blob/release-48/common/supplemental/windowsZones.xml), SHA256 LF-normalized `9cf3db6a31fb382fee21b70be6feba1e82766b0fcd06e6261fb7936a73e537ff`.
- [CLDR BCP47 timezone.xml](https://github.com/unicode-org/cldr/blob/release-48/common/bcp47/timezone.xml), SHA256 LF-normalized `54ce7d9f1d385101e24356df7d48ae62cf2acc4421378da60a4007d2488c1aad`.

Generator kiểm hash nguồn, phát hiện mapping mâu thuẫn, giữ mọi mapping windowsZones và mở rộng từng nhóm alias BCP47 có mapping. Chạy offline: `node deployment/generate-cycle-timezones.mjs`; kiểm tra không ghi: thêm `--check`.

Chỉ dùng table variable bên trong trigger; không thêm table, migration hoặc object bền vững. Resolve các branch thuộc lịch không CANCELLED của nhân viên đang được insert/reactivate; cập nhật trạng thái đã live không cần chuyển múi giờ. Các guard lịch sử/provenance, trigger khác và toàn bộ đoạn apply/idempotency của patch được đối chiếu bằng script và giữ nguyên sau chuẩn hóa LF. Frozen dispatch patch không sửa. Các count contract vẫn 57 tables / 237 FK / 119 CHECK / 44 triggers.

## File thay đổi

- Sửa `database/patches/20261207_housekeeping_cycle.sql`.
- Thêm `deployment/generate-cycle-timezones.mjs`.
- Thêm `deployment/tests/cycle-timezones.test.mjs`.
- Thêm `database/timezones/windowsZones.xml`, `database/timezones/timezone.xml`, `database/timezones/LICENSE`.
- Báo cáo này; helper/SQL phục vụ kiểm chứng và bàn giao đặt trong `.artifacts/`, không nằm trên đường deploy.

## Kiểm chứng đã thực thi

- `node --check` generator và test: **Passed**.
- Generator `--check`: **Passed**, tái sinh đúng 598 mapping / 139 target.
- Timezone tests: **Passed 4/4**; kiểm coverage toàn bộ nguồn, alias các vùng, xung đột và nội dung patch.
- Migration tests: **Passed 10/10**.
- SQL Server localhost/master, truy vấn chỉ đọc `.artifacts/cycle-timezone-probe.sql`: **Passed**. Cả 139 Windows target tồn tại; 12 tên/alias mẫu có offset đúng ngày 2026-12-07; Tokyo ca 16:00–01:00 và New York ca 00:00–02:00 chạm biên không overlap, đổi giờ kết thúc New York thành 03:00 phát hiện overlap. Unknown/Zone không resolve thành bất kỳ Windows zone nào.
- `.artifacts/cycle-timezone-upgrade-preflight.sql` trên clone, chỉ đọc: **Passed**, `OLD_CLONE_DEFINITION_MATCHES`. Định nghĩa cũ khớp chính xác snapshot được dùng để chuẩn bị upgrade.
- C# build / dotnet tests: **Not Run**, không sửa C#.
- API và DML qua trigger mới: **Not Run trong lượt này**; integration controller thực hiện sau khi áp dụng clone. Không tuyên bố đã kiểm thử insert/reactivate thực tế trên trigger mới.
- Không thay đổi bất kỳ database nào, không commit/push/deploy. Development giữ nguyên.

## Bàn giao nâng cấp clone đang dùng body cũ

Patch giữ exact-definition guard: chạy patch mới trực tiếp trên clone có marker 1.0.0/body hai-zone cũ sẽ bị từ chối đúng thiết kế. Không nới guard để tiếp nhận body khác.

Đã chuẩn bị **`.artifacts/cycle-timezone-clone-upgrade.sql`**, chưa thực thi. Script chỉ chấp nhận DB `HotelOpsCompactCycleTest20261207`, yêu cầu marker cycle 1.0.0/count contract, khóa `HotelOps.Workday`, đối chiếu toàn bộ definition cũ hoặc mới và chỉ ALTER `dbo.TR_workday_floor_scope` trong transaction. Chạy lại khi đã có body mới là no-op. Script kiểm definition và SET options sau ALTER. Không rewrite dữ liệu, không sửa marker/check/trigger khác.

Controller chỉ chạy sau khi integration tester dừng transaction:

```powershell
sqlcmd -S localhost -E -C -d HotelOpsCompactCycleTest20261207 -i .artifacts/cycle-timezone-clone-upgrade.sql -b
```

Sau đó chạy lại normal cycle patch hai lần qua renderer hiện có để xác nhận exact-definition idempotency; chạy regression SQL/API với Asia/Tokyo, America/New_York/US/Eastern, Windows name, UTC và unknown name. Không dùng helper này cho Development hoặc production; đây là chỉnh sửa clone rehearsal của patch chưa phát hành.

## Giới hạn

Mapping là snapshot CLDR release-48; múi giờ/alias mới phát sinh ngoài snapshot hoặc Windows target chưa được máy SQL cài đặt bị fail closed, cần cập nhật nguồn và review lại. Windows mapping dùng quy tắc thời gian của SQL Server; không thay đổi semantics DST/historical-time hiện có của hệ thống trong lượt sửa tương thích tên này.

Unresolved questions: none.
