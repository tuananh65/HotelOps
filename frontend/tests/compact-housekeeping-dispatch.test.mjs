import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium, expect } from "@playwright/test";
import {
  dispatchPath,
  canAssist,
  dispatchTime,
} from "../src/compact/cleaning-dispatch.ts";

test("candidate request carries room, duration, reassignment and support context", () => {
  assert.equal(dispatchPath({ branchId: 1, durationMinutes: 30 }), null);
  assert.equal(
    dispatchPath({ branchId: 1, roomId: 12, durationMinutes: 15 }),
    null,
  );
  const query = new URLSearchParams(
    dispatchPath({
      branchId: 1,
      roomId: 12,
      durationMinutes: 20,
      workId: 8,
      parentWorkId: 7,
      support: true,
    }).split("?")[1],
  );
  assert.deepEqual(Object.fromEntries(query), {
    branchId: "1",
    roomId: "12",
    durationMinutes: "20",
    support: "true",
    workId: "8",
    parentWorkId: "7",
  });
});
test("support requires authoritative overload and is closed during overlap", () => {
  for (const overCapacity of [false, true])
    for (const canRequestAssistance of [false, true])
      for (const overlap of [false, true])
        assert.equal(
          canAssist({ overCapacity, canRequestAssistance }, overlap),
          overCapacity && canRequestAssistance && !overlap,
        );
  assert.match(
    dispatchTime("2026-12-06T21:30:00Z", "Asia/Ho_Chi_Minh"),
    /04:30/,
  );
});

const pair = {
  key: "21-22",
  label: "Tầng 1 – Tầng 2",
  firstFloorLocationId: 21,
  secondFloorLocationId: 22,
  floors: [],
};
const candidate = (userId, busy = false) => ({
  userId,
  employeeCode: `NV${userId}`,
  fullName: userId === 1 ? "An" : "Bình",
  workdayAssignmentId: userId,
  shiftId: userId,
  shiftName: busy ? "Ca trước" : "Ca sau",
  shiftStartAt: "2026-12-06T18:00:00Z",
  shiftEndAt: "2026-12-06T22:00:00Z",
  floorPair: pair,
  isBusy: busy,
  currentWorkId: busy ? 80 : null,
  nextWorkId: null,
  expectedStartAt: "2026-12-06T21:30:00Z",
  expectedEndAt: "2026-12-06T21:50:00Z",
  remainingMinutes: 20,
  isSupport: false,
});
const base = {
  serverNow: "2026-12-06T21:20:00Z",
  timeZone: "Asia/Ho_Chi_Minh",
  overlapActive: true,
  canRequestAssistance: false,
  rejectionReasons: [],
};
const room = {
  roomId: 101,
  code: "101",
  name: "Phòng 101",
  workId: null,
  kind: "CLEANING",
  queueEnteredAt: base.serverNow,
  durationMinutes: 30,
  estimatedDuration: true,
  overCapacity: true,
  canRequestAssistance: true,
  reason: "CLEANING_PAIR_OVER_CAPACITY",
  expectedStartAt: null,
  expectedEndAt: null,
};

test(
  "rendered Compact dispatch refreshes candidates, discards stale responses and protects personal waiting rooms",
  { timeout: 60000 },
  async () => {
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
      import React, { useState } from 'react'; import { createRoot } from 'react-dom/client';
      import Fields from './src/compact/cleaning-dispatch-fields';
      import Board from './src/compact/cleaning-dispatch-board';
      function Harness() { const [room, setRoom] = useState(101); const [ready, setReady] = useState(false);
        return window.boardMode ? <Board revision={0} personal={window.personal} dispatch={() => {}} openWork={() => {}} /> :
          <form onSubmit={e => { e.preventDefault(); window.saved = Object.fromEntries(new FormData(e.currentTarget)); }}>
            <label>Phòng thử<select value={room} onChange={e => setRoom(Number(e.target.value))}><option value={101}>101</option><option value={102}>102</option></select></label>
            <Fields roomId={room} revision={0} pending={false} onReady={setReady} /><button disabled={!ready}>Lưu giao việc</button>
          </form>;
      } createRoot(document.getElementById('root')).render(<Harness />);`,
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
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      const requests = [];
      let boardOverlap = true;
      await page.route("https://dispatch.test/**", async (route) => {
        const url = new URL(route.request().url());
        if (!url.pathname.startsWith("/api/"))
          return route.fulfill({
            contentType: "text/html",
            body: '<div id="root"></div>',
          });
        requests.push(url);
        if (url.pathname.endsWith("cleaning-dispatch-board"))
          return route.fulfill({
            json: {
              ...base,
              overlapActive: boardOverlap,
              currentWorkId: 80,
              nextWorkId: 81,
              groups: [
                {
                  ...pair,
                  staff: [candidate(1, true)],
                  waitingRooms: [room],
                  overloadedCount: 1,
                },
              ],
              unmappedRooms: [],
            },
          });
        const minutes = Number(url.searchParams.get("durationMinutes"));
        if (minutes === 25)
          await new Promise((resolve) => setTimeout(resolve, 350));
        const candidates =
          url.searchParams.get("roomId") === "102"
            ? []
            : minutes === 30
              ? [candidate(2)]
              : [candidate(1, true), candidate(2)];
        return route
          .fulfill({
            json: {
              ...base,
              candidates,
              rejectionReasons: candidates.length
                ? []
                : [
                    {
                      code: "CLEANING_NEXT_SLOT_FULL",
                      message: "Đã có công việc tiếp theo.",
                      count: 2,
                    },
                  ],
            },
          })
          .catch(() => {});
      });
      const open = async (boardMode = false, personal = false) => {
        await page.goto("https://dispatch.test/");
        await page.evaluate(
          ({ boardMode, personal }) =>
            Object.assign(window, { boardMode, personal }),
          { boardMode, personal },
        );
        await page.addScriptTag({ content: result.outputFiles[0].text });
      };
      await open();
      const select = page.getByLabel("Nhân viên đủ điều kiện");
      await expect(select.locator("option")).toHaveCount(2);
      await select.selectOption("2");
      await expect(
        page.getByRole("button", { name: "Lưu giao việc" }),
      ).toBeEnabled();
      await page.getByLabel("20 phút", { exact: true }).check();
      await expect(select).toHaveValue("");
      await expect(select.locator("option")).toHaveCount(3);
      await expect(select.locator('option[value="1"]')).toContainText(
        "Đang bận — có thể nhận việc tiếp theo",
      );
      await select.selectOption("1");
      await expect(page.getByRole("status")).toContainText("04:30");
      await page.getByRole("button", { name: "Lưu giao việc" }).click();
      assert.deepEqual(await page.evaluate(() => window.saved), {
        durationMinutes: "20",
        assigneeUserId: "1",
        isCrossFloorSupport: "false",
      });
      await page.getByLabel("25 phút", { exact: true }).check();
      await page.getByLabel("30 phút", { exact: true }).check();
      await expect(select.locator("option")).toHaveCount(2);
      await page.waitForTimeout(450);
      await expect(select.locator("option")).toHaveCount(2);
      await expect(select).toHaveValue("");
      await select.selectOption("2");
      await page.getByLabel("Phòng thử").selectOption("102");
      await expect(select.locator("option")).toHaveCount(1);
      await expect(
        page.getByText("Đã có công việc tiếp theo.", { exact: false }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Lưu giao việc" }),
      ).toBeDisabled();
      await open(true);
      await expect(page.getByText("Phòng 101", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Ưu tiên — tìm nhân viên hỗ trợ" }),
      ).toHaveCount(0);
      boardOverlap = false;
      await open(true);
      await expect(
        page.getByRole("button", { name: "Ưu tiên — tìm nhân viên hỗ trợ" }),
      ).toBeVisible();
      await open(true, true);
      await expect(
        page.getByRole("heading", { name: "Đang thực hiện" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Công việc tiếp theo" }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Giao phòng", exact: true }),
      ).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Ưu tiên — tìm nhân viên hỗ trợ" }),
      ).toHaveCount(0);
      assert.ok(
        requests.some((url) => url.searchParams.get("personal") === "true"),
      );
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
      stop();
    }
  },
);
