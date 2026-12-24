import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium, expect } from "@playwright/test";

test(
  "manager targets are unavailable while historical access and staff scheduling remain",
  { timeout: 60000 },
  async () => {
    const managerShift = {
      shiftId: 41,
      departmentId: 32,
      department: "Vận hành",
      roleId: 91,
      roleCode: "OPERATION_MANAGER",
      role: "Quản lý vận hành",
      name: "Ca quản lý cũ",
      startMinute: 480,
      endMinute: 960,
      capacity: 3,
      isActive: true,
      hasHistory: true,
      rowVersion: "manager-v1",
    };
    const staffShift = {
      ...managerShift,
      shiftId: 42,
      roleId: 92,
      roleCode: "TECH_STAFF",
      role: "Kỹ thuật viên",
      name: "Ca kỹ thuật",
      hasHistory: false,
      rowVersion: "staff-v1",
    };
    const configuration = {
      departments: [{ departmentId: 32, name: "Vận hành" }],
      roles: [
        { roleId: 91, roleCode: "OPERATION_MANAGER", name: "Quản lý vận hành" },
        { roleId: 92, roleCode: "TECH_STAFF", name: "Kỹ thuật viên" },
      ],
      departmentRoles: [
        { departmentId: 32, roleId: 91 },
        { departmentId: 32, roleId: 92 },
      ],
      shifts: [managerShift, staffShift],
    };
    const bundle = await build({
      write: false,
      bundle: true,
      format: "iife",
      platform: "browser",
      jsx: "automatic",
      stdin: {
        resolveDir: fileURLToPath(new URL("..", import.meta.url)),
        loader: "tsx",
        contents: `import React from 'react'; import { createRoot } from 'react-dom/client';
          import Settings from './src/compact/workday-settings';
          import Workday from './src/compact/workday';
          createRoot(document.getElementById('root')).render(window.settingsMode ? <Settings /> : <Workday />);`,
      },
      plugins: [
        {
          name: "auth-fixture",
          setup(builder) {
            builder.onResolve({ filter: /^\.\/auth$/ }, () => ({
              path: "auth",
              namespace: "fixture",
            }));
            builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
              contents: `export const useAuth = () => ({ branch: 27, can: (code) => code === 'SHIFT_MANAGE',
              profile: { roles: [{ code: 'OPERATION_MANAGER', branchId: 27 }], user: { fields: { userId: 7 } } } });`,
            }));
          },
        },
      ],
      loader: { ".css": "empty" },
    });
    const executablePath =
      process.env.COMPACT_BROWSER ||
      [
        "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
        "C:/Program Files/Google/Chrome/Application/chrome.exe",
      ].find(existsSync);
    const browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
    });
    try {
      const page = await browser.newPage();
      const errors = [],
        writes = [],
        candidateReads = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.route("https://manager-target.test/**", async (route) => {
        const request = route.request(),
          url = new URL(request.url());
        if (!url.pathname.startsWith("/api/"))
          return route.fulfill({
            contentType: "text/html",
            body: '<div id="root"></div>',
          });
        if (request.method() !== "GET") {
          const body = request.postDataJSON();
          writes.push({ path: url.pathname, method: request.method(), body });
          if (url.pathname === "/api/v2/workday/shifts/41")
            managerShift.isActive = body.isActive;
          return route.fulfill({ json: { count: 1 } });
        }
        if (url.pathname === "/api/v2/workday/configuration")
          return route.fulfill({ json: configuration });
        if (url.pathname === "/api/v2/workday/calendar")
          return route.fulfill({ json: { markers: [], notice: "" } });
        if (url.pathname === "/api/v2/workday")
          return route.fulfill({
            json: {
              canManage: true,
              today: "2026-12-10",
              weekStart: "2026-12-07",
              currentMinute: 500,
              shifts: configuration.shifts,
              assignments: [
                {
                  assignmentId: 51,
                  shiftId: 41,
                  userId: 7,
                  fullName: "Quản lý lịch sử",
                  status: "PLANNED",
                  workDate: "2026-12-10",
                  rowVersion: "assignment-v1",
                },
              ],
            },
          });
        if (url.pathname === "/api/v2/workday/assignments/51/history")
          return route.fulfill({
            json: [{
              eventId: 1,
              action: "ASSIGN",
              actor: "Hệ thống",
              occurredAt: "2026-12-10T01:00:00Z",
            }],
          });
        if (url.pathname === "/api/v2/workday/candidates/batch") {
          candidateReads.push(url.searchParams.get("shiftId"));
          return route.fulfill({
            json: {
              users: [
                {
                  userId: 8,
                  fullName: "Nhân viên nhiều vai trò",
                  employeeCode: "NV08",
                  roles: ["TECH_STAFF", "OPERATION_MANAGER"],
                  hourWarnings: [],
                },
              ],
              slots: [{ workDate: "2026-12-10", remaining: 3 }],
            },
          });
        }
        throw new Error(`Unexpected fixture request: ${url.pathname}`);
      });
      async function open(settingsMode) {
        await page.goto("https://manager-target.test/");
        await page.evaluate((mode) => {
          window.settingsMode = mode;
        }, settingsMode);
        await page.addScriptTag({ content: bundle.outputFiles[0].text });
      }

      await open(true);
      await page.getByRole("button", { name: "Tạo ca", exact: true }).click();
      let dialog = page.getByRole("dialog");
      await dialog.locator('select[name="departmentId"]').selectOption("32");
      await expect(dialog.locator('select[name="roleId"] option')).toHaveText([
        "Chọn đối tượng",
        "Kỹ thuật viên",
      ]);
      await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
      await page
        .getByRole("button", { name: "Sửa Ca kỹ thuật", exact: true })
        .click();
      dialog = page.getByRole("dialog");
      await expect(dialog.locator('select[name="roleId"] option')).toHaveText([
        "Chọn đối tượng",
        "Kỹ thuật viên",
      ]);
      await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
      const managerRow = page
        .getByRole("row")
        .filter({ hasText: "Ca quản lý cũ" });
      await expect(managerRow).toContainText(
        "Chỉ xem lịch sử hoặc ngừng sử dụng",
      );
      await expect(
        managerRow.getByRole("button", { name: /^Sửa/ }),
      ).toHaveCount(0);
      await managerRow.getByRole("button", { name: /^Xóa ca/ }).click();
      dialog = page.getByRole("dialog");
      await dialog
        .getByRole("button", { name: "Xác nhận", exact: true })
        .click();
      await expect(managerRow).toHaveCount(0);
      assert.equal(writes.length, 1);
      assert.equal(writes[0].method, "PUT");
      assert.equal(writes[0].body.roleId, 91);
      assert.equal(writes[0].body.isActive, false);
      await page.getByLabel("Hiện ca đã xóa / ngừng sử dụng").check();
      await expect(managerRow).toContainText("Đã ngừng");
      await expect(managerRow.getByRole("button")).toHaveCount(0);

      // A stale active manager template must still be safe when returned by the API.
      managerShift.isActive = true;
      await open(false);
      await page.locator(".workday-audience select").selectOption("32:91");
      await expect(
        page.getByText("Chỉ xem lịch sử · không phân công mới", {
          exact: true,
        }),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: /^Phân / })).toHaveCount(0);
      assert.equal(candidateReads.length, 0);
      await page.getByRole("button", { name: /Quản lý lịch sử/ }).click();
      dialog = page.getByRole("dialog");
      await expect(dialog).toContainText("Quản lý lịch sử");
      await expect(dialog.locator(".history")).toContainText(/Phân ca.*Hệ thống/);
      await expect(
        dialog.getByRole("button", { name: "Hủy phân công" }),
      ).toBeEnabled();
      await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
      await page.locator(".workday-audience select").selectOption("32:92");
      await page
        .getByRole("button", {
          name: "Phân Ca kỹ thuật ngày 2026-12-10",
          exact: true,
        })
        .click();
      dialog = page.getByRole("dialog");
      await dialog
        .getByLabel("Nhân viên nhiều vai trò · NV08", { exact: true })
        .check();
      await dialog
        .getByRole("button", { name: "Xác nhận phân ca", exact: true })
        .click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      assert.equal(writes.length, 2);
      assert.equal(writes[1].path, "/api/v2/workday/assignments/batch");
      assert.equal(writes[1].body.shiftId, 42);
      assert.deepEqual(writes[1].body.userIds, [8]);
      assert.deepEqual(writes[1].body.workDates, ["2026-12-10"]);
      assert.ok(candidateReads.every((id) => id === "42"));
      await page.locator("#week-date").fill("2026-12-10");
      await page
        .getByRole("button", { name: "Cấu hình ca", exact: true })
        .click();
      assert.equal(
        new URL(page.url()).hash,
        "#configuration?tab=shifts&branch=27&date=2026-12-10&audience=32%3A92",
      );
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
      stop();
    }
  },
);
