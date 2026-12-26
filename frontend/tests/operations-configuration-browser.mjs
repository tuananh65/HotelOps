import { browserArtifactPath } from "./browser-artifacts.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, expect } from "@playwright/test";

const origin = process.env.CONFIG_UI_ORIGIN || "http://127.0.0.1:5174";
assert(["127.0.0.1", "localhost"].includes(new URL(origin).hostname));
const browser = await chromium.launch({ channel: "msedge", headless: true });
const out = browserArtifactPath("configuration-validation");
const housekeepingRoles = [
  { roleId: 2, roleCode: "HK_STAFF", name: "Nhân viên buồng phòng" },
  {
    roleId: 3,
    roleCode: "HOUSEKEEPING_SUPERVISOR",
    name: "Giám sát buồng phòng",
  },
];
const housekeepingShifts = housekeepingRoles.flatMap((role) =>
  [0, 480, 960].map((startMinute, index) => ({
    shiftId: role.roleId * 10 + index,
    departmentId: 1,
    department: "Buồng phòng",
    role: role.name,
    roleId: role.roleId,
    roleCode: role.roleCode,
    name: `${role.name} · ${["đêm", "sáng", "chiều"][index]}`,
    startMinute,
    endMinute: startMinute + 480,
    capacity: role.roleCode === "HK_STAFF" ? 4 : 1,
    isActive: true,
    rowVersion: `shift-${role.roleId}-${index}`,
  })),
);
fs.mkdirSync(out, { recursive: true });
const errors = [],
  requests = [];
try {
  for (const restricted of [false, true]) {
    const shifts = housekeepingShifts.map((shift) => ({ ...shift }));
    let shiftActive = true,
      blockRemoval = false,
      shiftWrites = 0;
    const permissions = restricted
      ? ["SHIFT_MANAGE"]
      : [
          "SHIFT_MANAGE",
          "ROOM_SUPPLY_CONFIG",
          "IR_VIEW",
          "ASSET_VIEW",
          "INCIDENT_VIEW",
        ];
    const context = await browser.newContext({
      viewport: { width: 1440, height: 1000 },
      ignoreHTTPSErrors: true,
    });
    await context.addInitScript(() =>
      sessionStorage.setItem(
        "hotelops.compact.session",
        "configuration-fixture",
      ),
    );
    await context.route("**/api/v2/**", async (route) => {
      const url = new URL(route.request().url()),
        path = url.pathname.replace("/api/v2/", "");
      if (path === "realtime/notifications/negotiate")
        return route.fulfill({ status: 503, json: {} });
      assert(
        ["GET", "PUT"].includes(route.request().method()),
        "Only intercepted fixture reads/shift updates allowed",
      );
      requests.push({
        path,
        branch: url.searchParams.get("branchId"),
        restricted,
      });
      let json = {};
      if (path === "auth/me")
        json = {
          user: { fields: { userId: 1, fullName: "OM kiểm thử" } },
          branches: [
            { branchId: 1, name: "Chi nhánh thử" },
            { branchId: 2, name: "Chi nhánh thứ hai" },
          ],
          roles: [1, 2].map((branchId) => ({
            code: "OPERATION_MANAGER",
            branchId,
          })),
          grants: [1, 2].flatMap((branchId) =>
            permissions.map((code) => ({
              code,
              branchId,
              dataScope: "BRANCH",
            })),
          ),
          memberships: [],
          requiresPasswordChange: false,
        };
      else if (
        path === "workday/shifts/22" &&
        route.request().method() === "PUT"
      ) {
        const body = route.request().postDataJSON();
        const retiring = shifts.find((shift) => shift.shiftId === 22);
        assert.equal(body.isActive, false);
        assert.equal(body.roleId, retiring.roleId);
        assert.equal(body.name, retiring.name);
        assert.equal(body.capacity, retiring.capacity);
        assert.equal(body.rowVersion, retiring.rowVersion);
        retiring.isActive = false;
        json = { fields: retiring };
      } else if (
        path === "workday/shifts/21" &&
        route.request().method() === "PUT"
      ) {
        const body = route.request().postDataJSON();
        assert.equal(body.roleId, 2);
        assert.equal(body.departmentId, 1);
        assert.equal(body.isActive, true);
        assert.equal(body.startMinute, 480);
        assert.equal(body.endMinute, 960);
        assert.equal(body.capacity, 5);
        assert.equal(body.rowVersion, "shift-2-1");
        json = { fields: { ...body, shiftId: 21 } };
      } else if (
        path === "workday/shifts/1" &&
        route.request().method() === "PUT"
      ) {
        shiftWrites++;
        const body = route.request().postDataJSON();
        assert.equal(body.branchId, 1);
        if (!body.isActive && blockRemoval) {
          await route.fulfill({
            status: 409,
            json: { title: "SHIFT_HAS_OPEN_ASSIGNMENTS" },
          });
          return;
        }
        shiftActive = body.isActive;
        json = { fields: { ...body, shiftId: 1 } };
      } else if (path === "workday")
        json = {
          canManage: true,
          shifts,
          assignments: [],
          weekStart: "2026-11-23",
          today: "2026-11-24",
        };
      else if (path === "workday/calendar") json = { markers: [], notice: "" };
      else if (path === "workday/configuration")
        json = {
          shifts: [
            ...shifts.slice().reverse(),
            {
              shiftId: 1,
              name: "Ca sáng",
              department: "Buồng phòng",
              departmentId: 1,
              role: "Nhân viên",
              roleId: 1,
              startMinute: 480,
              endMinute: 960,
              capacity: 2,
              isActive: shiftActive,
              rowVersion: "AAAAAAAAAAE=",
            },
          ],
          departments: [{ departmentId: 1, name: "Buồng phòng" }],
          roles: [{ roleId: 1, name: "Nhân viên" }, ...housekeepingRoles],
          departmentRoles: [1, 2, 3].map((roleId) => ({
            departmentId: 1,
            roleId,
          })),
        };
      else if (path === "workspace/options")
        json = {
          departments: [],
          items: [],
          warehouses: [{ warehouseId: 1, name: "Kho chi nhánh" }],
          references: [],
        };
      else if (
        path === "supplies/configuration" ||
        path === "inventory-lifecycle/profiles" ||
        path === "assets" ||
        path === "work/room-issue-types"
      )
        json = [];
      else if (path === "work/internal-request-types") json = { items: [] };
      else if (path.startsWith("notifications")) json = { items: [], total: 0 };
      await route.fulfill({ json });
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(`${origin}/#workday`);
    const audience = page.locator(".workday-audience select");
    const cycleGuidance = page.getByText(/Cần đủ ba ca 8 giờ/);
    const assignShift = page.locator(".calendar .add-shift");
    await audience.selectOption("1:2");
    await expect(
      page.getByRole("button", {
        name: "Phân Nhân viên buồng phòng · sáng ngày 2026-11-25",
      }),
    ).toBeVisible();
    await expect(cycleGuidance).toHaveCount(0);
    await audience.selectOption("1:3");
    await page.locator("#week-date").fill("2026-11-25");
    await page
      .getByRole("button", { name: "Cấu hình ca", exact: true })
      .click();
    await expect(page.locator(".workday-settings select")).toHaveValue("1:3");
    const times = page.locator('.workday-settings td[data-label="Giờ"]');
    await expect(times).toHaveText(
      [
        "00:00–08:00 8 giờ",
        "08:00–16:00 8 giờ",
        "16:00–00:00 (ngày hôm sau) 8 giờ",
      ],
      { useInnerText: true },
    );
    await expect(page.locator(".shift-delete")).toHaveCount(3);
    await page.getByRole("button", { name: "Tạo ca", exact: true }).click();
    await expect(page.locator('dialog select[name="roleId"]')).toHaveValue("3");
    await page.keyboard.press("Escape");
    await audience.selectOption("1:2");
    await expect(page.locator(".shift-delete")).toHaveCount(3);
    await page
      .getByRole("button", { name: "Sửa Nhân viên buồng phòng · sáng" })
      .click();
    await expect(page.locator('dialog input[name="active"]')).toBeDisabled();
    await expect(page.locator('dialog input[name="capacity"]')).toBeEnabled();
    await page.locator('dialog input[name="capacity"]').fill("5");
    await page.getByRole("button", { name: "Lưu ca", exact: true }).click();
    await expect(page.getByText("Đã lưu cấu hình ca.")).toBeVisible();
    assert.ok(requests.some((request) => request.path === "workday/shifts/21"));
    await page
      .getByRole("button", { name: /^Xóa ca Nhân viên buồng phòng · chiều/ })
      .click();
    await expect(page.getByRole("dialog")).toContainText(
      "thiết lập lại đủ 3 ca",
    );
    await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await expect(page.locator(".shift-delete")).toHaveCount(2);
    await expect(cycleGuidance).toBeVisible();
    await page.getByRole("button", { name: "Cấu hình 3 ca" }).click();
    await expect(page.getByLabel("Sức chứa ca 3")).toHaveValue("4");
    await expect(page.getByLabel("Tên ca 3")).toHaveValue(
      "Nhân viên buồng phòng · chiều",
    );
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Quay lại lịch" }).click();
    await expect(page.locator("#week-date")).toHaveValue("2026-11-25");
    await expect(audience).toHaveValue("1:2");
    await expect(cycleGuidance).toContainText("Cấu hình 3 ca");
    await expect(page.locator(".calendar tbody tr")).toHaveCount(2);
    await expect(assignShift).toHaveCount(0);
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(cycleGuidance).toBeVisible();
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "No page overflow with incomplete housekeeping cycle at 375px",
    );
    await page.setViewportSize({ width: 1440, height: 1000 });
    await audience.selectOption("1:3");
    await expect(cycleGuidance).toHaveCount(0);
    await expect(
      page.getByRole("button", {
        name: "Phân Giám sát buồng phòng · sáng ngày 2026-11-25",
      }),
    ).toBeVisible();
    await audience.selectOption("1:2");
    await page
      .getByRole("button", { name: "Cấu hình ca", exact: true })
      .click();
    await page.locator(".workday-settings select").selectOption("");
    await page
      .getByRole("button", { name: "Xóa ca Ca sáng 08:00–16:00", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toContainText(
      "Lịch sử ca đã làm được giữ nguyên",
    );
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Hủy", exact: true })
      .click();
    assert.equal(shiftWrites, 0);
    blockRemoval = true;
    await page
      .getByRole("button", { name: "Xóa ca Ca sáng 08:00–16:00", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Xác nhận", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toContainText(
      "Ca còn phân công chưa kết thúc",
    );
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Hủy", exact: true })
      .click();
    blockRemoval = false;
    await page
      .getByRole("button", { name: "Xóa ca Ca sáng 08:00–16:00", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Xác nhận", exact: true })
      .click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Sửa Ca sáng", exact: true }),
    ).toHaveCount(0);
    await page
      .getByRole("checkbox", {
        name: "Hiện ca đã xóa / ngừng sử dụng",
        exact: true,
      })
      .check();
    await expect(page.getByText("Đã ngừng", { exact: true })).toHaveCount(2);
    await page
      .getByRole("button", { name: "Sửa Ca sáng", exact: true })
      .click();
    await page
      .getByRole("checkbox", { name: "Đang dùng", exact: true })
      .check();
    await page.getByRole("button", { name: "Lưu ca", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(
      /#configuration\?tab=shifts&branch=1&date=2026-11-25&audience=1%3A2$/,
    );
    await expect(page.locator(".topbar h1")).toHaveText("Cấu hình");
    await expect(page.locator(".topbar h1")).toHaveCount(1);
    const tabs = page.getByRole("navigation", {
      name: "Nhóm cấu hình",
      exact: true,
    });
    await expect(tabs.getByRole("link")).toHaveCount(restricted ? 1 : 4);
    await expect(
      page.getByRole("button", { name: "Sửa Ca sáng" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Tạo ca", exact: true }).click();
    await expect(
      page.getByRole("dialog").getByRole("combobox", { name: /^Đối tượng/ }),
    ).toBeDisabled();
    await page
      .getByRole("dialog")
      .locator('select[name="departmentId"]')
      .selectOption("1");
    await expect(
      page.getByRole("dialog").getByRole("combobox", { name: /^Đối tượng/ }),
    ).toBeEnabled();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Quay lại lịch" }).click();
    await expect(page).toHaveURL(
      /#workday\?branch=1&date=2026-11-25&audience=1%3A2&history=1$/,
    );
    await expect(page.locator(".calendar tbody tr")).toHaveCount(3);
    await expect(cycleGuidance).toBeVisible();
    await expect(assignShift).toHaveCount(0);
    await page
      .getByRole("button", { name: "Cấu hình ca", exact: true })
      .click();
    if (!restricted) {
      for (const [tab, label] of [
        ["supplies", "Vật tư phòng"],
        ["requests", "Yêu cầu nội bộ"],
        ["room", "Báo cáo phòng"],
      ]) {
        await tabs.getByRole("link", { name: label, exact: true }).click();
        await expect(page).toHaveURL(
          new RegExp(`#configuration\\?tab=${tab}$`),
        );
        await expect(page.locator(".configuration-heading")).toHaveText(label);
        await page.reload();
        await expect(page.locator(".configuration-heading")).toHaveText(label);
        await expect(page.locator(".topbar h1")).toHaveText("Cấu hình");
      }
      for (const [route, title] of [
        ["supply-config", "Vật tư phòng"],
        ["internal-settings", "Yêu cầu nội bộ"],
        ["internal-settings?tab=room", "Báo cáo phòng"],
      ]) {
        await page.goto(`${origin}/#${route}`);
        await expect(page.locator(".configuration-heading")).toHaveText(title);
      }
    } else {
      const before = requests.length;
      await page.goto(`${origin}/#configuration?tab=supplies`);
      await expect(
        page.getByText("Bạn chưa có quyền truy cập nhóm cấu hình này."),
      ).toBeVisible();
      assert(
        !requests
          .slice(before)
          .some((r) => r.path === "supplies/configuration"),
      );
    }
    await page.goto(`${origin}/#configuration?tab=shifts`);
    await page
      .getByRole("button", { name: "Đổi khách sạn", exact: true })
      .click();
    await page.getByRole("button", { name: /Chi nhánh thứ hai/ }).click();
    await page.getByRole("button", { name: "Sử dụng khách sạn này" }).click();
    await expect
      .poll(() =>
        requests.some(
          (r) =>
            r.path === "workday/configuration" &&
            r.branch === "2" &&
            r.restricted === restricted,
        ),
      )
      .toBe(true);
    await expect(page.locator(".configuration-heading")).toHaveText(
      "Ca làm việc",
    );
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(
        page.getByRole("button", { name: "Sửa Ca sáng" }),
      ).toBeVisible();
      if (width < 600)
        await expect
          .poll(() =>
            page
              .locator(".sidebar")
              .evaluate((el) => el.getBoundingClientRect().right),
          )
          .toBeLessThanOrEqual(1);
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `No page overflow at ${width}`,
      );
      await page.screenshot({
        path: `${out}/${restricted ? "restricted" : "full"}-${width}.png`,
      });
    }
    await context.close();
  }
  assert.deepEqual(errors, []);
  fs.writeFileSync(
    `${out}/browser-results.json`,
    JSON.stringify(
      {
        passed: true,
        origin,
        fixtureApi: true,
        checks: [
          "Schedule shortcut and return",
          "Incomplete housekeeping cycle blocks staff scheduling, including with history visible",
          "Supervisor scheduling remains available",
          "Four tabs and reload persistence",
          "Legacy deep links",
          "One page title",
          "Permission-reduced role has no forbidden data fetch",
          "Shift form department/role selection",
          "1440/390/320px layout",
        ],
        requests,
      },
      null,
      2,
    ),
  );
  console.log(
    "PASS unified configuration tabs, legacy routes, permission guards and responsive layout",
  );
} finally {
  await browser.close();
}
