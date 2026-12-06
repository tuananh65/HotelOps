import test from "node:test";
import assert from "node:assert/strict";
import {
  floorAssignments,
  successorStart,
} from "../src/compact/workday-floor-pairs.ts";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium, expect } from "@playwright/test";

const pairs = [
  { key: "21-22", firstFloorLocationId: 21, secondFloorLocationId: 22 },
  { key: "23", firstFloorLocationId: 23, secondFloorLocationId: null },
];
test("each employee and date retains its explicit actual floor IDs including final singleton", () => {
  const selections = {
    "8:2026-12-07": "21-22",
    "8:2026-12-08": "23",
    "9:2026-12-07": "23",
    "9:2026-12-08": "21-22",
  };
  const assignments = floorAssignments(
    [8, 9],
    ["2026-12-07", "2026-12-08"],
    selections,
    pairs,
  );
  assert.deepEqual(assignments, [
    {
      userId: 8,
      workDate: "2026-12-07",
      firstFloorLocationId: 21,
      secondFloorLocationId: 22,
    },
    {
      userId: 8,
      workDate: "2026-12-08",
      firstFloorLocationId: 23,
      secondFloorLocationId: null,
    },
    {
      userId: 9,
      workDate: "2026-12-07",
      firstFloorLocationId: 23,
      secondFloorLocationId: null,
    },
    {
      userId: 9,
      workDate: "2026-12-08",
      firstFloorLocationId: 21,
      secondFloorLocationId: 22,
    },
  ]);
  assert.equal(
    floorAssignments(
      [8, 9],
      ["2026-12-07", "2026-12-08", "2026-12-09"],
      selections,
      pairs,
    ),
    null,
  );
});
test("missing or stale pair selections prevent sending incomplete assignments", () => {
  assert.equal(floorAssignments([8], ["2026-12-07"], {}, pairs), null);
  assert.equal(
    floorAssignments(
      [8],
      ["2026-12-07"],
      { "8:2026-12-07": "unavailable" },
      pairs,
    ),
    null,
  );
  assert.equal(
    floorAssignments([8], ["2026-12-07"], { "8:2026-12-07": "21-22" }, []),
    null,
  );
});
test("deselected employee/date do not leak into a later batch", () => {
  const result = floorAssignments(
    [9],
    ["2026-12-08"],
    { "8:2026-12-07": "21-22", "9:2026-12-08": "23" },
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
test("successor start derives sixty-minute overlap without subtracting handover a second time", () => {
  assert.equal(successorStart(5 * 60), 4 * 60);
  assert.equal(successorStart(17 * 60 + 25), 16 * 60 + 25);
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
      capacity: 3,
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
        <Assignment slot={${JSON.stringify(slot)}} today="2026-12-06" branch={1} close={() => {}} invalidate={() => {}} saved={count => { window.savedCount = count; }} />);`,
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
          return route.fulfill({ json: { count: 2 } });
        }
        if (url.pathname.endsWith("floor-pairs"))
          return route.fulfill({
            json: {
              floorPairs: pairs.map((pair) => ({
                ...pair,
                label: pair.key === "23" ? "Tầng 3" : "Tầng 1 – Tầng 2",
                floors: [],
              })),
            },
          });
        if (url.pathname.endsWith("calendar"))
          return route.fulfill({ json: { markers: [], notice: "" } });
        if (url.pathname.endsWith("candidates/batch"))
          return route.fulfill({
            json: {
              users: [
                { userId: 8, fullName: "An", employeeCode: "NV8" },
                { userId: 9, fullName: "Bình", employeeCode: "NV9" },
              ],
              slots: [{ workDate: slot.date, remaining: 3 }],
            },
          });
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
      const open = async (settingsMode) => {
        await page.goto("https://schedule.test/");
        await page.evaluate((value) => {
          window.settingsMode = value;
        }, settingsMode);
        await page.addScriptTag({ content: result.outputFiles[0].text });
      };
      await open(false);
      await page.getByLabel("An · NV8", { exact: true }).check();
      await page.getByLabel("Bình · NV9", { exact: true }).check();
      const save = page.getByRole("button", {
        name: "Xác nhận phân ca",
        exact: true,
      });
      await expect(save).toBeDisabled();
      await page
        .getByLabel("An · 2026-12-07", { exact: true })
        .selectOption("21-22");
      await expect(save).toBeDisabled();
      await page
        .getByLabel("Bình · 2026-12-07", { exact: true })
        .selectOption("23");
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
      await open(true);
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
      await page.getByLabel("Tên ca", { exact: true }).fill("Ca kế tiếp");
      await page.locator('select[name="departmentId"]').selectOption("2");
      await page.locator('select[name="roleId"]').selectOption("3");
      await page
        .getByLabel("Ca buồng phòng liền trước", { exact: false })
        .selectOption("10");
      await expect(
        page.getByLabel("Bắt đầu — giờ", { exact: true }),
      ).toHaveValue("4");
      await expect(
        page.getByLabel("Bắt đầu — giờ", { exact: true }),
      ).toBeDisabled();
      await page.getByRole("button", { name: "Lưu ca", exact: true }).click();
      await expect.poll(() => writes.length).toBe(2);
      assert.equal(writes[1].body.previousShiftId, 10);
      assert.equal(writes[1].body.startMinute, 240);
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
      stop();
    }
  },
);
