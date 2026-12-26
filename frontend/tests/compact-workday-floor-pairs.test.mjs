import test from "node:test";
import assert from "node:assert/strict";
import { floorAssignments } from "../src/compact/workday-floor-pairs.ts";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium, expect } from "@playwright/test";

const pairs = [
  { key: "21-22", firstFloorLocationId: 21, secondFloorLocationId: 22 },
  { key: "23", firstFloorLocationId: 23, secondFloorLocationId: null },
];
test("each employee keeps one actual pair or singleton for all checked dates", () => {
  const dates = ["2026-12-07", "2026-12-09"];
  const assignments = floorAssignments(
    [8, 9],
    dates,
    { 8: "21-22", 9: "23" },
    pairs,
  );
  assert.deepEqual(assignments, [
    ...dates.map((workDate) => ({
      userId: 8,
      workDate,
      firstFloorLocationId: 21,
      secondFloorLocationId: 22,
    })),
    ...dates.map((workDate) => ({
      userId: 9,
      workDate,
      firstFloorLocationId: 23,
      secondFloorLocationId: null,
    })),
  ]);
});

test("missing, stale and duplicate pair selections prevent submission", () => {
  const dates = ["2026-12-07", "2026-12-08"];
  assert.equal(floorAssignments([8], dates, {}, pairs), null);
  assert.equal(floorAssignments([8], dates, { 8: "unavailable" }, pairs), null);
  assert.equal(floorAssignments([8], dates, { 8: "21-22" }, []), null);
  assert.equal(
    floorAssignments([8, 9], dates, { 8: "23", 9: "23" }, pairs),
    null,
  );
});

test("floor pairs are reserved only on each employee's actual dates", () => {
  const dates = ["2026-12-28", "2026-12-29"];
  const schedules = [
    { userId: 8, skippedDates: [dates[0]], floorPairs: pairs },
    { userId: 9, skippedDates: [dates[1]], floorPairs: pairs },
  ];
  const samePair = { 8: "23", 9: "23" };
  const rows = floorAssignments([8, 9], dates, samePair, [], schedules);
  assert.deepEqual(rows.map((row) => [row.userId, row.workDate]), [
    [8, dates[1]],
    [9, dates[0]],
  ]);
  schedules[1].skippedDates = [];
  assert.equal(floorAssignments([8, 9], dates, samePair, [], schedules), null);
});

test("deselected employee and date do not leak into a later batch", () => {
  const result = floorAssignments(
    [9],
    ["2026-12-08"],
    { 8: "21-22", 9: "23" },
    pairs,
  );
  assert.deepEqual(result, [
    {
      userId: 9,
      workDate: "2026-12-08",
      firstFloorLocationId: 23,
      secondFloorLocationId: null,
    },
  ]);
});

test(
  "rendered scheduling requires each employee floor and preserves used template hours",
  { timeout: 60000 },
  async () => {
    const slot = {
      shiftId: 10,
      departmentId: 2,
      roleId: 3,
      roleCode: "HK_STAFF",
      requiresFloorPair: true,
      name: "Ca trước",
      date: "2026-12-07",
      startMinute: 60,
      endMinute: 300,
      capacity: 4,
      isActive: true,
      rowVersion: "v1",
      hasHistory: true,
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
        contents: `
      import React from 'react'; import { createRoot } from 'react-dom/client';
      import Assignment from './src/compact/workday-assignment'; import Settings from './src/compact/workday-settings';
      createRoot(document.getElementById('root')).render(window.settingsMode ? <Settings /> :
        <Assignment slot={{...${JSON.stringify(slot)}, roleCode: window.roleCode}} today="2026-12-06" branch={1} close={() => {}} invalidate={() => {}} saved={count => { window.savedCount = count; }} />);`,
      },
      plugins: [
        {
          name: "session-fixture",
          setup(builder) {
            builder.onResolve({ filter: /^\.\/auth$/ }, () => ({
              path: "auth",
              namespace: "fixture",
            }));
            builder.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
              contents:
                "export const useAuth = () => ({ branch: 1, can: () => true });",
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
      const allPairs = [
        ...pairs,
        { key: "24-25", firstFloorLocationId: 24, secondFloorLocationId: 25 },
        { key: "26-27", firstFloorLocationId: 26, secondFloorLocationId: 27 },
      ];
      let availablePairs = pairs;
      let employeeOverlap;
      let conflict = false;
      let candidateError;
      const errors = [],
        writes = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.route("https://schedule.test/**", async (route) => {
        const url = new URL(route.request().url());
        if (!url.pathname.startsWith("/api/"))
          return route.fulfill({
            contentType: "text/html",
            body: '<div id="root"></div>',
          });
        if (route.request().method() !== "GET") {
          writes.push({
            path: url.pathname,
            body: route.request().postDataJSON(),
          });
          if (conflict) {
            conflict = false;
            availablePairs = allPairs.slice(1);
            return route.fulfill({
              status: 409,
              json: { title: "HOUSEKEEPING_FLOOR_PAIR_OCCUPIED" },
            });
          }
          return route.fulfill({
            json: { count: writes.at(-1).body.floorAssignments?.length ?? 2 },
          });
        }
        if (url.pathname.endsWith("calendar"))
          return route.fulfill({
            json: {
              markers: [{ date: "2026-12-25", name: "Giáng sinh" }],
              notice: "",
            },
          });
        if (url.pathname.endsWith("candidates/batch")) {
          if (candidateError)
            return route.fulfill({
              status: 409,
              json: { title: candidateError },
            });
          return route.fulfill({
            json: {
              users: [
                { userId: 8, fullName: "An", employeeCode: "NV8", ...employeeOverlap },
                { userId: 9, fullName: "Bình", employeeCode: "NV9" },
                { userId: 10, fullName: "Chi", employeeCode: "NV10" },
                { userId: 11, fullName: "Dũng", employeeCode: "NV11" },
              ],
              floorPairs: availablePairs?.map((pair) => ({
                ...pair,
                label: "Tầng " + pair.key,
                floors: [],
              })),
              slots: url.searchParams
                .getAll("dates")
                .map((workDate) => ({ workDate, remaining: 4 })),
            },
          });
        }
        if (url.pathname.endsWith("configuration"))
          return route.fulfill({
            json: {
              departments: [{ departmentId: 2, name: "Buồng phòng" }],
              departmentRoles: [{ departmentId: 2, roleId: 3 }],
              roles: [
                {
                  roleId: 3,
                  name: "Nhân viên buồng phòng",
                  roleCode: "HK_STAFF",
                  requiresFloorPair: true,
                },
              ],
              shifts: [slot],
            },
          });
        throw new Error(`Unexpected test route ${url.pathname}`);
      });
      const open = async (settingsMode, roleCode = slot.roleCode) => {
        await page.goto("https://schedule.test/");
        await page.evaluate((values) => Object.assign(window, values), {settingsMode, roleCode});
        for (const css of ["compact.css", "workday.css", "alert-popup.css"])
          await page.addStyleTag({
            content: readFileSync(
              new URL(`../src/compact/${css}`, import.meta.url),
              "utf8",
            ),
          });
        await page.addScriptTag({ content: result.outputFiles[0].text });
      };
      const capture = async (name) => {
        const directory = process.env.COMPACT_UI_ARTIFACTS;
        if (directory) mkdirSync(directory, { recursive: true });
        for (const width of [375, 768, 1440]) {
          await page.setViewportSize({ width, height: 900 });
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
            `overflow at ${width}`,
          );
          if (directory)
            await page.screenshot({
              path: join(directory, `${name}-${width}.png`),
            });
        }
        if (!directory) return;
        const html = await page.evaluate(() => {
          const copy = document.documentElement.cloneNode(true);
          copy.querySelectorAll("script").forEach((script) => script.remove());
          return "<!doctype html>" + copy.outerHTML;
        });
        writeFileSync(join(directory, `${name}.html`), html);
      };
      await open(false);
      const period = page.getByRole("combobox", { name: "Phạm vi phân ca" });
      await expect(period).toHaveValue("day");
      await expect(period.locator("option:checked")).toHaveText(
        "Ngày 07/12/2026",
      );
      await expect(
        page.getByRole("group", { name: "Ngày phân ca", exact: true }),
      ).toHaveCount(0);
      const people = ["An · NV8", "Bình · NV9", "Chi · NV10", "Dũng · NV11"];
      const employee = (name) =>
        page.getByRole("checkbox", { name, exact: true });
      const floor = (name) =>
        page.getByRole("combobox", {
          name: "Cặp tầng của " + name,
          exact: true,
        });
      const controls = page.locator(".workday-floor-assignments select");
      const [an, binh, chi] = people;
      const save = page.getByRole("button", {
        name: "Xác nhận phân ca",
        exact: true,
      });
      await employee(an).check();
      await employee(binh).check();
      await expect(controls).toHaveCount(2);
      await expect(save).toBeDisabled();
      await floor(an).selectOption("21-22");
      await expect(floor(binh).locator('option[value="21-22"]')).toHaveCount(0);
      await expect(save).toBeDisabled();
      await floor(binh).selectOption("23");
      await expect(save).toBeEnabled();
      await capture("assignment-ready");
      await employee(chi).check();
      await expect(floor(chi)).toBeDisabled();
      await expect(
        page.getByText(/Chỉ có 2 cặp tầng trống cho 3 nhân viên/),
      ).toBeVisible();
      await expect(save).toBeDisabled();
      await capture("assignment-incomplete");
      await employee(chi).uncheck();
      await employee(binh).uncheck();
      await expect(floor(an).locator('option[value="23"]')).toHaveCount(1);
      await floor(an).selectOption("23");
      await employee(binh).check();
      await expect(floor(binh)).toHaveValue("");
      await expect(floor(binh).locator('option[value="23"]')).toHaveCount(0);
      await expect(save).toBeDisabled();
      await floor(an).selectOption("");
      await floor(binh).selectOption("23");
      await floor(an).selectOption("21-22");
      await save.click();
      await expect.poll(() => page.evaluate(() => window.savedCount)).toBe(2);
      assert.deepEqual(writes[0].body.floorAssignments, [
        {
          userId: 8,
          workDate: "2026-12-07",
          firstFloorLocationId: 21,
          secondFloorLocationId: 22,
        },
        {
          userId: 9,
          workDate: "2026-12-07",
          firstFloorLocationId: 23,
          secondFloorLocationId: null,
        },
      ]);
      assert.deepEqual(writes[0].body.workDates, [slot.date]);
      availablePairs = allPairs;
      await period.selectOption("week");
      const dateOptions = page.getByRole("group", {
        name: "Ngày phân ca",
        exact: true,
      });
      await expect(dateOptions.getByRole("checkbox")).toHaveCount(7);
      await expect(employee(an)).not.toBeChecked();
      await employee(an).check();
      await expect(controls).toHaveCount(1);
      await expect(floor(an)).toHaveValue("");
      await floor(an).selectOption("21-22");
      await expect(save).toBeEnabled();
      await dateOptions.getByRole("checkbox").nth(1).uncheck();
      await expect(dateOptions.locator("input:checked")).toHaveCount(6);
      await expect(employee(an)).toBeChecked();
      await expect(floor(an)).toHaveValue("21-22");
      await expect(controls).toHaveCount(1);
      const assignAll = async () => {
        await page.getByRole("checkbox", { name: "Chọn tất cả (4)" }).check();
        await expect(controls).toHaveCount(4);
        for (const [index, name] of people.entries()) {
          if (!(await floor(name).inputValue()))
            await floor(name).selectOption(allPairs[index].key);
          await expect(floor(name)).toHaveValue(allPairs[index].key);
        }
      };
      const checkBatch = async (dates) => {
        await save.click();
        await expect
          .poll(() => page.evaluate(() => window.savedCount))
          .toBe(4 * dates.length);
        const { workDates, floorAssignments } = writes.at(-1).body;
        assert.deepEqual(workDates, dates);
        assert.deepEqual(
          floorAssignments,
          allPairs.flatMap((pair, index) =>
            dates.map((workDate) => ({
              userId: 8 + index,
              workDate,
              firstFloorLocationId: pair.firstFloorLocationId,
              secondFloorLocationId: pair.secondFloorLocationId,
            })),
          ),
        );
      };
      await assignAll();
      await capture("assignment-week");
      await checkBatch([
        "2026-12-07",
        "2026-12-09",
        "2026-12-10",
        "2026-12-11",
        "2026-12-12",
        "2026-12-13",
      ]);
      await period.selectOption("month");
      await expect(dateOptions.getByRole("checkbox")).toHaveCount(26);
      await page
        .getByRole("group", { name: "Thứ áp dụng" })
        .getByLabel("Chủ nhật", { exact: true })
        .uncheck();
      await expect(dateOptions.locator("input:disabled")).toHaveCount(4);
      await assignAll();
      await expect(save).toBeDisabled();
      const holiday = page.getByRole("checkbox", {
        name: /Tôi đã xem 1 ngày có mốc lễ/,
      });
      await holiday.check();
      const monthDates = Array.from({ length: 25 }, (_, i) => i + 7)
        .filter((day) => ![13, 20, 27].includes(day))
        .map((day) => `2026-12-${String(day).padStart(2, "0")}`);
      await checkBatch(monthDates);

      await employee(chi).uncheck();
      conflict = true;
      await save.click();
      await expect(
        page.getByText(/Cặp tầng đã có người phụ trách/),
      ).toBeVisible();
      await expect(floor(an)).toHaveValue("");
      await expect(floor(an).locator('option[value="21-22"]')).toHaveCount(0);
      await expect(controls).toHaveCount(3);
      await expect(save).toBeDisabled();
      await expect(holiday).toBeChecked();
      await expect(dateOptions.locator("input:checked")).toHaveCount(22);
      await expect(floor(binh)).toHaveValue("23");
      await expect(floor(people[3])).toHaveValue("26-27");
      await floor(an).selectOption("24-25");
      await expect(save).toBeEnabled();
      await period.selectOption("day");
      await expect(dateOptions).toHaveCount(0);
      await employee(an).check();
      await expect(floor(an)).toHaveValue("");
      await expect(save).toBeDisabled();
      await open(false);
      await employee(an).check();
      await expect(floor(an).locator('option[value="21-22"]')).toHaveCount(0);
      await expect(floor(an).locator('option[value="23"]')).toHaveCount(1);
      employeeOverlap = {
        skippedDates: ["2026-12-09"],
        floorPairs: [{ ...pairs[0], label: "Tầng 21-22" }],
      };
      availablePairs = [];
      await period.selectOption("month");
      await page.getByRole("checkbox", { name: /An · NV8.*Bỏ qua 09\/12\/2026/ }).check();
      await floor(an).selectOption("21-22");
      await page.getByRole("checkbox", { name: /Tôi đã xem 1 ngày có mốc lễ/ }).check();
      await save.click();
      await expect.poll(() => page.evaluate(() => window.savedCount)).toBe(25);
      assert.equal(writes.length, 5);
      const monthly = writes.at(-1).body;
      assert.equal(monthly.workDates.length, 26);
      assert.equal(monthly.workDates[0], "2026-12-06");
      assert.deepEqual(monthly.expectedSkippedDates, { 8: ["2026-12-09"] });
      assert.deepEqual(
        monthly.floorAssignments.map((row) => row.workDate),
        monthly.workDates.filter((date) => date !== "2026-12-09"),
      );
      employeeOverlap = undefined;
      for (const unavailable of [[], undefined]) {
        availablePairs = unavailable;
        await open(false);
        await employee(an).check();
        await expect(page.getByText(/Không có cặp tầng trống/)).toBeVisible();
        await expect(floor(an)).toBeDisabled();
        await expect(save).toBeDisabled();
      }
      candidateError = "HOUSEKEEPING_FLOORS_UNAVAILABLE";
      await open(false);
      await expect(
        page.getByText(/Chi nhánh chưa có tầng hoạt động/),
      ).toBeVisible();
      await expect(save).toBeDisabled();
      candidateError = "HOUSEKEEPING_FLOOR_ORDER_INVALID";
      await page.getByRole("button", { name: "Thử lại" }).click();
      await expect(
        page.getByText(/Cần khai báo số tầng duy nhất/),
      ).toBeVisible();
      candidateError = undefined;
      availablePairs = pairs;
      await page.getByRole("button", { name: "Thử lại" }).click();
      await expect(employee(an)).toBeVisible();
      await open(true);
      await expect(
        page.getByRole("button", {
          name: "Thiết lập 3 ca buồng phòng",
          exact: true,
        }),
      ).toHaveCount(0);
      await capture("shift-settings");
      await page
        .getByRole("button", { name: "Sửa Ca trước", exact: true })
        .click();
      await expect(
        page.getByLabel("Bắt đầu — giờ", { exact: true }),
      ).toBeDisabled();
      await expect(
        page.getByLabel("Kết thúc — giờ", { exact: true }),
      ).toBeDisabled();
      await page.getByRole("button", { name: "Đóng", exact: true }).click();
      await page.getByRole("button", { name: "Tạo ca", exact: true }).click();
      await page.locator('select[name="departmentId"]').selectOption("2");
      await page.locator('select[name="roleId"]').selectOption("3");
      await expect(page.getByLabel("Ca buồng phòng liền trước")).toHaveCount(0);
      await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
      await expect.poll(() => writes.length).toBe(6);
      assert.equal(writes.at(-1).path, "/api/v2/workday/housekeeping-cycle");
      assert.deepEqual(
        writes.at(-1).body.shifts.map((s) => [s.startMinute, s.endMinute]),
        [
          [0, 480],
          [480, 960],
          [960, 1440],
        ],
      );
      availablePairs = allPairs;
      await open(false, "MAINTENANCE_STAFF");
      await employee(an).check();
      await expect(save).toBeDisabled();
      await floor(an).selectOption("21-22");
      await expect(save).toBeEnabled();
      await capture("maintenance-floors");
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
      stop();
    }
  },
);
