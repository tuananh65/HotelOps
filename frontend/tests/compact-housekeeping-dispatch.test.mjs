import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium, expect } from "@playwright/test";
const dispatchBundle = await build({
  entryPoints: [fileURLToPath(new URL("../src/compact/cleaning-dispatch.ts", import.meta.url))],
  bundle: true, platform: "node", format: "esm", write: false,
});
const { dispatchPath, canAssist, dispatchTime } = await import(
  `data:text/javascript;base64,${Buffer.from(dispatchBundle.outputFiles[0].text).toString("base64")}`
);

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
test("support follows API availability regardless of overload or overlap", () => {
  for (const overCapacity of [false, true])
    for (const canRequestAssistance of [false, true])
      assert.equal(
        canAssist({ overCapacity, canRequestAssistance }),
        canRequestAssistance,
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
const candidate = (userId, busy = false, support = false) => ({
  userId,
  employeeCode: `NV${userId}`,
  fullName: ["", "An", "Bình", "Chi", "Dũng"][userId],
  workdayAssignmentId: userId,
  shiftId: userId,
  shiftName: userId === 1 ? "Ca trước" : "Ca sau",
  shiftStartAt: "2026-12-06T18:00:00Z",
  shiftEndAt: "2026-12-06T22:00:00Z",
  floorPair: support
    ? {
        ...pair,
        key: "23-24",
        label: "Tầng 3 – Tầng 4",
        firstFloorLocationId: 23,
        secondFloorLocationId: 24,
      }
    : pair,
  isBusy: busy,
  currentWorkId: busy ? 80 : null,
  nextWorkId: null,
  expectedStartAt: "2026-12-06T21:30:00Z",
  expectedEndAt: "2026-12-06T21:50:00Z",
  remainingMinutes: 20,
  isSupport: support,
});
const base = {
  serverNow: "2026-12-06T21:20:00Z",
  timeZone: "Asia/Ho_Chi_Minh",
  overlapActive: true,
  canRequestAssistance: true,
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
  overCapacity: false,
  canRequestAssistance: true,
  reason: null,
  expectedStartAt: null,
  expectedEndAt: null,
};

test(
  "rendered assignment auto selects owners, explicitly selects support, refreshes safely and preserves payloads",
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
        const [revision, setRevision] = useState(0);
        return window.boardMode ? <Board revision={0} personal={window.personal}
          dispatch={(room, support) => { window.dispatched = { roomId: room.roomId, support }; }} openWork={() => {}} /> :
          <form onSubmit={e => { e.preventDefault(); window.saved = Object.fromEntries(new FormData(e.currentTarget)); }}>
            <label>Phòng thử<select value={room} onChange={e => setRoom(Number(e.target.value))}><option value={101}>101</option><option value={102}>102</option></select></label>
            <button type="button" onClick={() => setRevision(n => n + 1)}>Tải lại</button>
            <Fields roomId={room} revision={revision} pending={false} initialSupport={window.initialSupport}
              name={window.fieldName || 'assigneeUserId'} onReady={setReady} /><button disabled={!ready}>Lưu giao việc</button>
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
      let local = [candidate(2)];
      let helpers = [candidate(3, false, true), candidate(4, true, true)];
      let rejections = [];
      let holdNext = false;
      let release;
      let boardOverlap = true;
      let assistance = true;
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
                  waitingRooms: [{ ...room, canRequestAssistance: assistance }],
                  overloadedCount: 0,
                },
              ],
              unmappedRooms: [],
            },
          });
        const candidates =
          url.searchParams.get("roomId") === "102"
            ? []
            : url.searchParams.get("support") === "true"
              ? helpers
              : local;
        const excludedCandidates = rejections
          .filter((reason) => reason.code === "CLEANING_SUPPORT_ALREADY_ASSIGNED")
          .map(({code, message}) => ({userId: 3, fullName: "Lê An", employeeCode: "HK03", code, message}));
        const json = { ...base, candidates, rejectionReasons: rejections, excludedCandidates };
        if (holdNext) {
          holdNext = false;
          await new Promise((resolve) => {
            release = resolve;
          });
        }
        await route.fulfill({ json }).catch(() => {});
      });
      const open = async (options = {}) => {
        await page.goto("https://dispatch.test/");
        await page.evaluate(
          (options) => Object.assign(window, options),
          options,
        );
        await page.addScriptTag({ content: result.outputFiles[0].text });
      };
      const assignee = () => page.locator('input[name="assigneeUserId"]');
      const save = page.getByRole("button", { name: "Lưu giao việc" });
      const support = page.getByRole("checkbox", { name: "Hỗ trợ dọn phòng" });
      const helperSelect = page.getByLabel("Nhân viên hỗ trợ khác tầng");
      const overlapSelect = page.getByLabel("Nhân viên trong giờ giao ca");
      const reload = () =>
        page.getByRole("button", { name: "Tải lại", exact: true }).click();

      await open();
      await expect(support).not.toBeChecked();
      await expect(page.getByText("Giao cho nhân viên phụ trách tầng")).toBeVisible();
      await expect(assignee()).toHaveValue("2");
      await expect(
        page.locator(".cleaning-dispatch-fields select"),
      ).toHaveCount(0);
      await expect(save).toBeEnabled();
      await expect(page.getByRole("status")).toContainText("Bình");
      await save.click();
      assert.deepEqual(await page.evaluate(() => window.saved), {
        durationMinutes: "30",
        assigneeUserId: "2",
        isCrossFloorSupport: "false",
      });

      // The earlier shift cannot finish this duration: only the incoming owner is offered.
      rejections = [
        {
          code: "CLEANING_SHIFT_TIME_INSUFFICIENT",
          message: "Ca trước không đủ thời gian.",
          count: 1,
        },
      ];
      await reload();
      await expect(assignee()).toHaveValue("2");
      await expect(overlapSelect).toHaveCount(0);

      // Only both idle owners produce a chooser; mixed availability auto selects the idle owner.
      rejections = [];
      local = [candidate(1), candidate(2)];
      await reload();
      await expect(overlapSelect.locator("option")).toHaveCount(3);
      await expect(save).toBeDisabled();
      await overlapSelect.selectOption("1");
      await expect(assignee()).toHaveValue("1");
      local = [candidate(1, true), candidate(2)];
      await reload();
      await expect(assignee()).toHaveValue("2");
      await expect(overlapSelect).toHaveCount(0);
      local = [
        candidate(2, true),
        { ...candidate(1, true), expectedEndAt: "2026-12-06T21:55:00Z" },
      ];
      await reload();
      await expect(assignee()).toHaveValue("2");
      await expect(page.getByRole("status")).toContainText(
        "Đang bận — có thể nhận việc tiếp theo",
      );
      await expect(page.getByRole("status")).toContainText("04:30");

      // Support is explicit even during overlap and does not automatically pick a helper.
      await expect(helperSelect).toHaveCount(0);
      await support.check();
      await expect(page.getByText("Giao cho nhân viên hỗ trợ khác tầng")).toBeVisible();
      await expect(helperSelect.locator('option[value="3"]')).toContainText("Đủ thời gian trong ca");
      await expect(helperSelect.locator("option")).toHaveCount(3);
      await expect(helperSelect.locator('option[value="3"]')).toContainText(
        /Tầng 3 – Tầng 4 · 0 việc chưa xong.*Còn 20 phút từ lúc bắt đầu đến mốc bàn giao/,
      );
      await expect(helperSelect.locator('option[value="4"]')).toContainText("1 việc chưa xong");
      await expect(helperSelect).toHaveValue("");
      await expect(save).toBeDisabled();
      await expect(helperSelect.locator('option[value="1"]')).toHaveCount(0);
      await helperSelect.selectOption("4");
      await save.click();
      assert.deepEqual(await page.evaluate(() => window.saved), {
        durationMinutes: "30",
        assigneeUserId: "4",
        isCrossFloorSupport: "true",
      });

      // A helper with a queued, unstarted own-floor job is excluded by the API fixture.
      helpers = [candidate(3, false, true)];
      await reload();
      await expect(helperSelect.locator("option")).toHaveCount(2);
      await expect(helperSelect.locator('option[value="4"]')).toHaveCount(0);
      await expect(helperSelect).toHaveValue("");
      await helperSelect.selectOption("3");

      // An existing unfinished support prevents another; notifications refresh the open form.
      helpers = [];
      rejections = [
        {
          code: "CLEANING_SUPPORT_ALREADY_ASSIGNED",
          message: "Nhân viên đã có một việc hỗ trợ chưa hoàn thành.",
          count: 1,
        },
      ];
      await page.evaluate(() =>
        window.dispatchEvent(new Event("compact:notification-change")),
      );
      await expect(helperSelect.locator("option")).toHaveCount(1);
      await expect(assignee()).toHaveValue("");
      await expect(save).toBeDisabled();
      await expect(
        page.getByText("Lê An · HK03 · Nhân viên đã có một việc hỗ trợ chưa hoàn thành.", {
          exact: false,
        }),
      ).toBeVisible();

      // New duration must wait for its response; a superseded response cannot restore the old selection.
      rejections = [];
      helpers = [candidate(3, false, true)];
      await reload();
      await helperSelect.selectOption("3");
      holdNext = true;
      await page.getByLabel("25 phút", { exact: true }).check();
      await expect(assignee()).toHaveValue("");
      await expect(save).toBeDisabled();
      await expect.poll(() => typeof release).toBe("function");
      await page.getByLabel("20 phút", { exact: true }).check();
      await expect(helperSelect).toHaveValue("");
      await helperSelect.selectOption("3");
      release();
      await page.waitForTimeout(100);
      await expect(assignee()).toHaveValue("3");
      await save.click();
      assert.deepEqual(await page.evaluate(() => window.saved), {
        durationMinutes: "20",
        assigneeUserId: "3",
        isCrossFloorSupport: "true",
      });

      holdNext = true;
      release = undefined;
      await support.uncheck();
      await expect(assignee()).toHaveValue("");
      await expect(save).toBeDisabled();
      await expect.poll(() => typeof release).toBe("function");
      release();
      await expect(assignee()).toHaveValue("2");
      await page.getByLabel("Phòng thử").selectOption("102");
      await expect(assignee()).toHaveValue("");
      await expect(save).toBeDisabled();
      await expect(
        page.getByText("Không có nhân viên phù hợp", { exact: false }),
      ).toBeVisible();

      // A same-path revision immediately removes the previous assignee until the new API result arrives.
      await page.getByLabel("Phòng thử").selectOption("101");
      await expect(assignee()).toHaveValue("2");
      holdNext = true;
      release = undefined;
      local = [candidate(1)];
      await reload();
      await expect(assignee()).toHaveValue("");
      await expect(save).toBeDisabled();
      await expect.poll(() => typeof release).toBe("function");
      release();
      await expect(assignee()).toHaveValue("1");

      // Time-based eligibility also refreshes without a server notification.
      await page.clock.install();
      await open();
      await expect(assignee()).toHaveValue("1");
      local = [];
      await page.clock.fastForward(30000);
      await expect(assignee()).toHaveValue("");
      await expect(save).toBeDisabled();

      // The board's explicit-support entry point and reassignment field name are preserved.
      await open({ initialSupport: true, fieldName: "userId" });
      await expect(support).toBeChecked();
      await expect(helperSelect).toHaveValue("");
      await helperSelect.selectOption("3");
      await save.click();
      assert.deepEqual(await page.evaluate(() => window.saved), {
        durationMinutes: "30",
        userId: "3",
        isCrossFloorSupport: "true",
      });

      for (const overlap of [true, false]) {
        boardOverlap = overlap;
        await open({ boardMode: true });
        await expect(
          page.getByText("Phòng 101", { exact: true }),
        ).toBeVisible();
        await page
          .getByRole("button", { name: "Hỗ trợ dọn phòng", exact: true })
          .click();
        assert.deepEqual(await page.evaluate(() => window.dispatched), {
          roomId: 101,
          support: true,
        });
      }
      assistance = false;
      await open({ boardMode: true });
      await expect(page.getByText("Phòng 101", { exact: true })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Hỗ trợ dọn phòng" }),
      ).toHaveCount(0);
      await open({ boardMode: true, personal: true });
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
        page.getByRole("button", { name: "Hỗ trợ dọn phòng" }),
      ).toHaveCount(0);
      assert.ok(
        requests.some((url) => url.searchParams.get("personal") === "true"),
      );
      assert.ok(
        requests.some((url) => url.searchParams.get("support") === "true"),
      );
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
      stop();
    }
  },
);
