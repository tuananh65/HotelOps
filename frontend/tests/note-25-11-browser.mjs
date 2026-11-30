import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
const browser = await chromium.launch({ channel: "msedge", headless: true });
const results = [];
const profile = {
  user: { fields: { userId: 427, fullName: "Nhân viên kiểm thử" } },
  branches: [{ branchId: 413, name: "Chi nhánh kiểm thử" }],
  roles: [{ code: "HK_STAFF", branchId: 413 }],
  grants: [{ code: "ATTENDANCE_RECORD", branchId: 413, dataScope: "OWN" }],
  memberships: [],
  requiresPasswordChange: false,
};
const base = "http://127.0.0.1:5173/tests/note-25-11-harness.html";
async function test(name, run) {
  const page = await browser.newPage();
  await page.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "component-fixture"),
  );
  await page.route("**/api/v2/auth/me", (r) => r.fulfill({ json: profile }));
  try {
    await run(page);
    results.push({ name, result: "PASS" });
  } catch (error) {
    results.push({ name, result: "FAIL", error: error.message });
  } finally {
    await page.close();
  }
}
try {
  await test("Toast trùng chỉ hiển thị một lần", async (p) => {
    await p.goto(base + "?mode=duplicate");
    await expect(p.locator(".alert-popup:visible")).toHaveCount(1);
  });
  await test("Toast tự đóng sau 5 giây", async (p) => {
    await p.goto(base + "?mode=toast");
    await expect(p.getByText("Đã lưu thành công")).toBeVisible();
    await expect(p.locator(".alert-popup")).toBeHidden({ timeout: 6500 });
  });
  await test("Toast đóng thủ công", async (p) => {
    await p.goto(base + "?mode=toast");
    await p.getByRole("button", { name: "Đóng thông báo" }).click();
    await expect(p.locator(".alert-popup")).toBeHidden();
  });
  await test("Confirmation không tự đóng", async (p) => {
    await p.goto(base + "?mode=confirm");
    await expect(p.getByRole("dialog")).toBeVisible();
    await p.waitForTimeout(5300);
    await expect(p.getByRole("dialog")).toBeVisible();
    await p.getByRole("button", { name: "Hủy", exact: true }).click();
    await expect(p.getByText("Đã đóng")).toBeVisible();
  });
  await test("Thống kê ca Ngày Tuần Tháng dữ liệu riêng", async (p) => {
    await p.route("**/api/v2/workday/personal-summary?*", (r) =>
      r.fulfill({
        json: {
          timezone: "Asia/Ho_Chi_Minh",
          updatedAt: "2026-11-25T12:00:00Z",
          periods: ["DAY", "WEEK", "MONTH"].map((period, i) => ({
            period,
            from: "2026-11-25",
            to: "2026-11-25",
            completedShifts: i + 1,
            workedHours: (i + 1) * 8,
            workingShifts: 1,
          })),
        },
      }),
    );
    await p.goto(base + "?mode=attendance");
    await expect(p.locator(".attendance-hours strong")).toHaveText("16");
    await p.getByRole("button", { name: "Ngày", exact: true }).click();
    await expect(p.locator(".attendance-hours strong")).toHaveText("8");
    await p.getByRole("button", { name: "Tháng", exact: true }).click();
    await expect(p.locator(".attendance-hours strong")).toHaveText("24");
  });
  await test("Lịch tuần đúng người và điều hướng tuần", async (p) => {
    let reads = 0;
    await p.route("**/api/v2/workday?*", (r) => {
      reads++;
      return r.fulfill({
        json: {
          weekStart: "2026-11-23",
          shifts: [
            {
              shiftId: 1,
              name: "Ca của tôi",
              startMinute: 480,
              endMinute: 960,
            },
            {
              shiftId: 2,
              name: "Ca người khác",
              startMinute: 480,
              endMinute: 960,
            },
          ],
          assignments: [
            {
              assignmentId: 1,
              userId: 427,
              shiftId: 1,
              workDate: "2026-11-25",
              status: "PLANNED",
            },
            {
              assignmentId: 2,
              userId: 428,
              shiftId: 2,
              workDate: "2026-11-25",
              status: "PLANNED",
            },
          ],
        },
      });
    });
    await p.goto(base + "?mode=calendar");
    await expect(p.getByText("Ca của tôi", { exact: true })).toBeVisible();
    await expect(p.getByText("Ca người khác", { exact: true })).toHaveCount(0);
    await expect(p.locator(".personal-week-calendar > section")).toHaveCount(7);
    await p.getByRole("button", { name: "Tuần trước" }).click();
    await expect.poll(() => reads).toBe(2);
    await p.getByRole("button", { name: "Tuần sau" }).click();
    await expect.poll(() => reads).toBe(3);
  });
  await test("Ngoài ca khóa lệnh nhưng vẫn xem; ca bắt đầu/kết thúc cập nhật", async (p) => {
    let allowed = false;
    await p.route("**/api/v2/workday/command-access?*", (r) =>
      r.fulfill({ json: { canOperate: allowed } }),
    );
    await p.goto(base + "?mode=guard");
    await expect(
      p.getByRole("button", { name: "Gửi hoàn thành" }),
    ).toBeDisabled();
    await expect(p.getByRole("button", { name: "Xem chi tiết" })).toBeEnabled();
    await expect(
      p.getByRole("button", { name: "Hủy", exact: true }),
    ).toBeEnabled();
    allowed = true;
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(
      p.getByRole("button", { name: "Gửi hoàn thành" }),
    ).toBeEnabled();
    allowed = false;
    await p.evaluate(() =>
      window.dispatchEvent(new Event("compact:shift-required")),
    );
    await expect(
      p.getByRole("button", { name: "Gửi hoàn thành" }),
    ).toBeDisabled();
  });
  console.log(
    JSON.stringify(
      {
        suite:
          "Note25_11 real React/browser with mocked API; not database integration",
        results,
      },
      null,
      2,
    ),
  );
  if (results.some((r) => r.result === "FAIL")) process.exitCode = 1;
} finally {
  await browser.close();
}
