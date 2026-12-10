import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium, expect } from "@playwright/test";

test(
  "overnight scheduling and atomic housekeeping cycle preserve scope, history and retry",
  { timeout: 90000 },
  async () => {
    const configuration = {
      departments: [
        { departmentId: 32, name: "Buồng phòng" },
        { departmentId: 33, name: "Kỹ thuật" },
      ],
      roles: [
        { roleId: 71, roleCode: "HK_STAFF", name: "Nhân viên buồng phòng" },
        { roleId: 72, roleCode: "TECH_STAFF", name: "Kỹ thuật viên" },
      ],
      departmentRoles: [
        { departmentId: 32, roleId: 71 },
        { departmentId: 33, roleId: 72 },
      ],
      shifts: [
        {
          shiftId: 10,
          departmentId: 32,
          roleId: 71,
          name: "Ca cũ",
          startMinute: 0,
          endMinute: 480,
          capacity: 2,
          isActive: true,
          hasHistory: true,
          rowVersion: "old-10",
        },
        {
          shiftId: 11,
          departmentId: 32,
          roleId: 71,
          name: "Ca cũ 2",
          startMinute: 480,
          endMinute: 960,
          capacity: 2,
          isActive: true,
          rowVersion: "old-11",
        },
        {
          shiftId: 12,
          departmentId: 32,
          roleId: 71,
          name: "Ca lịch sử",
          startMinute: 960,
          endMinute: 1440,
          capacity: 2,
          isActive: false,
          rowVersion: "inactive",
        },
        {
          shiftId: 13,
          departmentId: 33,
          roleId: 72,
          name: "Ca kỹ thuật",
          startMinute: 480,
          endMinute: 960,
          capacity: 2,
          isActive: true,
          rowVersion: "other",
        },
      ],
    };
    const result = await build({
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
        import Cycle from './src/compact/workday-housekeeping-cycle';
        import { useQuery } from './src/compact/ui';
        import Picker from './src/compact/shift-time-picker';
        import { shiftTime, assignmentTouchesDate, workdayMessage } from './src/compact/workday-scheduling';
        import { successorStart } from './src/compact/workday-floor-pairs';
        import { ApiError } from './src/compact/api';
        window.helpers = { shiftTime, assignmentTouchesDate, successorStart, workdayMessage, ApiError };
        function CycleHarness() {
          const [opened, setOpened] = React.useState(true);
          const query = useQuery('workday/configuration?branchId=27');
          return opened && query.data ? <Cycle configuration={query.data} close={() => setOpened(false)} saved={() => { window.cycleSaved = true; setOpened(false); }} /> : null;
        }
        createRoot(document.getElementById('root')).render(window.pickerMode === 'cycle' ? <CycleHarness /> : window.pickerMode ? <Picker name="end" label="Kết thúc" minutes={1500} allowMidnight /> : <Settings />);`,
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
              contents:
                "export const useAuth = () => ({ branch: 27, can: () => window.canManage !== false, profile: { branches: [{ branchId: 27, name: 'Chi nhánh 27' }] } });",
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
        writes = [];
      let reject = "",
        configReads = 0;
      page.on("pageerror", (error) => errors.push(error.message));
      await page.route("https://cycle.test/**", async (route) => {
        const request = route.request(),
          url = new URL(request.url());
        if (!url.pathname.startsWith("/api/"))
          return route.fulfill({
            contentType: "text/html",
            body: '<div id="root"></div>',
          });
        if (request.method() !== "GET") {
          writes.push({
            path: url.pathname,
            method: request.method(),
            body: request.postDataJSON(),
          });
          return reject
            ? route.fulfill({ status: 409, json: { title: reject } })
            : route.fulfill({ json: { shifts: [] } });
        }
        assert.equal(url.pathname, "/api/v2/workday/configuration");
        assert.equal(url.searchParams.get("branchId"), "27");
        configReads++;
        return route.fulfill({ json: configuration });
      });
      async function open(mode = false, canManage = true) {
        await page.goto("https://cycle.test/");
        await page.evaluate(
          ({ mode, canManage }) => {
            window.pickerMode = mode;
            window.canManage = canManage;
          },
          { mode, canManage },
        );
        await page.addScriptTag({ content: result.outputFiles[0].text });
      }
      await open(true);
      assert.deepEqual(
        await page.evaluate(() =>
          [0, 540, 1020, 1440, 1500].map(window.helpers.shiftTime),
        ),
        ["00:00", "09:00", "17:00", "24:00", "01:00 (ngày hôm sau)"],
      );
      assert.equal(
        await page.evaluate(() => window.helpers.successorStart(1500)),
        0,
      );
      assert.deepEqual(
        await page.evaluate(() => [
          window.helpers.assignmentTouchesDate(
            "2026-12-31",
            1500,
            "2027-01-01",
          ),
          window.helpers.assignmentTouchesDate(
            "2026-12-31",
            1440,
            "2027-01-01",
          ),
          window.helpers.assignmentTouchesDate(
            "2026-12-31",
            1500,
            "2027-01-02",
          ),
          window.helpers.assignmentTouchesDate(
            "2026-12-31",
            1500,
            "2026-12-31",
          ),
        ]),
        [true, false, false, true],
      );
      await expect(page.getByLabel("Kết thúc — giờ")).toHaveValue("1");
      await expect(page.getByLabel("Kết thúc — ngày")).toHaveValue("1");
      await expect(page.locator('input[name="end"]')).toHaveValue("25:00");
      await page.getByLabel("Kết thúc — ngày").selectOption("0");
      await page.getByLabel("Kết thúc — giờ").selectOption("24");
      await expect(page.getByLabel("Kết thúc — phút")).toBeDisabled();
      await expect(page.locator('input[name="end"]')).toHaveValue("24:00");
      await open("cycle");
      let dialog = page.getByRole("dialog");
      await expect(dialog).toContainText("không tự phân nhân viên");
      await expect(dialog).toContainText("01:00 (ngày hôm sau)");
      await expect(dialog.getByLabel("Bộ phận").locator("option")).toHaveCount(
        2,
      );
      await dialog.getByRole("button", { name: "Hủy", exact: true }).click();
      assert.equal(writes.length, 0);
      await open("cycle");
      dialog = page.getByRole("dialog");
      await dialog.getByLabel("Bộ phận").selectOption("32");
      await dialog.getByLabel("Đối tượng").selectOption("71");
      await dialog.getByLabel("Tên ca 3", { exact: true }).fill("Ca qua đêm");
      await dialog.getByLabel("Sức chứa ca 3", { exact: true }).fill("4");
      await expect(dialog).toContainText("Sẽ thay thế 2 mẫu ca");
      reject = "SHIFT_HAS_OPEN_ASSIGNMENTS";
      await dialog
        .getByRole("button", { name: "Xác nhận", exact: true })
        .click();
      await expect(dialog).toContainText("Ca còn phân công chưa kết thúc");
      await expect(dialog.getByLabel("Tên ca 3", { exact: true })).toHaveValue(
        "Ca qua đêm",
      );
      assert.equal(writes.length, 1);
      assert.equal(configReads, 2);
      const first = writes[0];
      assert.equal(first.path, "/api/v2/workday/housekeeping-cycle");
      assert.equal(first.method, "POST");
      assert.deepEqual(first.body.existingShifts, [
        { shiftId: 10, rowVersion: "old-10" },
        { shiftId: 11, rowVersion: "old-11" },
      ]);
      assert.deepEqual(first.body.shifts, [
        { name: "Ca 1", startMinute: 0, endMinute: 540, capacity: 1 },
        { name: "Ca 2", startMinute: 480, endMinute: 1020, capacity: 1 },
        { name: "Ca qua đêm", startMinute: 960, endMinute: 1500, capacity: 4 },
      ]);
      assert.equal(first.body.branchId, 27);
      assert.equal(first.body.departmentId, 32);
      assert.equal(first.body.roleId, 71);
      reject = "SHIFT_CONFIGURATION_CHANGED";
      await dialog
        .getByRole("button", { name: "Xác nhận", exact: true })
        .click();
      await expect(dialog).toContainText("Mẫu ca buồng phòng đã thay đổi");
      assert.equal(writes[1].body.operationKey, first.body.operationKey);
      configuration.shifts[0].rowVersion = "new-version";
      await dialog.getByRole("button", { name: "Tải lại mẫu ca" }).click();
      await expect(
        dialog.getByRole("button", { name: "Xác nhận", exact: true }),
      ).toBeEnabled();
      reject = "";
      await dialog
        .getByRole("button", { name: "Xác nhận", exact: true })
        .click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      assert.equal(await page.evaluate(() => window.cycleSaved), true);
      assert.equal(writes[2].body.existingShifts[0].rowVersion, "new-version");
      assert.notEqual(writes[2].body.operationKey, first.body.operationKey);
      await open();
      await expect(
        page.getByRole("button", {
          name: "Thiết lập 3 ca buồng phòng",
          exact: true,
        }),
      ).toHaveCount(0);
      await page.getByRole("button", { name: "Tạo ca", exact: true }).click();
      dialog = page.getByRole("dialog");
      await dialog
        .getByLabel("Tên ca", { exact: true })
        .fill("Ca kỹ thuật đêm");
      await dialog.locator('select[name="departmentId"]').selectOption("33");
      await dialog.locator('select[name="roleId"]').selectOption("72");
      await dialog.getByLabel("Bắt đầu — giờ").selectOption("16");
      await dialog.getByLabel("Kết thúc — ngày").selectOption("1");
      await dialog.getByLabel("Kết thúc — giờ").selectOption("17");
      await dialog.getByRole("button", { name: "Lưu ca", exact: true }).click();
      await expect(dialog).toContainText("ca không dài quá 24 giờ");
      assert.equal(writes.length, 3);
      await dialog.getByLabel("Kết thúc — giờ").selectOption("1");
      await dialog.getByRole("button", { name: "Lưu ca", exact: true }).click();
      await expect(page.getByRole("dialog")).toHaveCount(0);
      assert.equal(writes[3].body.startMinute, 960);
      assert.equal(writes[3].body.endMinute, 1500);
      await open(false, false);
      await expect(
        page.getByText("Bạn chưa có quyền cấu hình ca tại chi nhánh này."),
      ).toBeVisible();
      await expect(
        page.getByRole("button", {
          name: "Thiết lập 3 ca buồng phòng",
          exact: true,
        }),
      ).toHaveCount(0);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
      stop();
    }
  },
);
