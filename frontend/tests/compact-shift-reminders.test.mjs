import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium, expect } from "@playwright/test";

// Real Auth, ShiftClose and material-request components; all HTTP is intercepted.
// The browser clock intentionally differs from the branch timezone.
const origin = "https://shift-reminders.test";
const initialTime = new Date("2026-12-14T07:44:00Z");
const rowVersion = "AAAAAAAAAAE=";
const permissions = ["ATTENDANCE_RECORD", "MR_VIEW", "MR_CREATE", "IR_CREATE"];
const workingShift = (overrides = {}) => ({
  assignmentId: 501,
  shiftId: 41,
  branchId: 1,
  name: "Ca housekeeping chiều",
  workDate: "2026-12-14",
  status: "WORKING",
  startedAt: "2026-12-14T00:00:00Z",
  rowVersion,
  canEnd: true,
  endBlockedReason: null,
  ...overrides,
});

test(
  "housekeeping shift reminders use the real close and material forms",
  { timeout: 180000 },
  async (t) => {
    const bundle = await build({
      write: false,
      bundle: true,
      outfile: "shift-reminders.js",
      format: "iife",
      platform: "browser",
      jsx: "automatic",
      external: ["/login-background.jpeg"],
      stdin: {
        resolveDir: fileURLToPath(new URL("..", import.meta.url)),
        loader: "tsx",
        contents: `import React, {useEffect, useState} from 'react';
        import {createRoot} from 'react-dom/client';
        import {Auth, useAuth} from './src/compact/auth';
        import ShiftClose from './src/compact/shift-close';
        import Requests from './src/compact/requests';
        import './src/compact/compact.css';
        function Harness() {
          const {branch, setBranch, refresh} = useAuth();
          const [hash, setHash] = useState(location.hash);
          useEffect(() => { const changed = () => setHash(location.hash); window.addEventListener('hashchange', changed); return () => window.removeEventListener('hashchange', changed); }, []);
          return <><header className="topbar"><button onClick={() => setBranch(branch === 1 ? 2 : 1)}>Switch branch</button><button onClick={refresh}>Refresh profile</button><ShiftClose /></header><main><Requests key={branch + ':' + hash} /></main></>;
        }
        createRoot(document.getElementById('root')).render(<Auth><Harness /></Auth>);`,
      },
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
    const js = bundle.outputFiles.find((file) =>
      file.path.endsWith(".js"),
    ).text;
    const css =
      bundle.outputFiles.find((file) => file.path.endsWith(".css"))?.text || "";
    const artifacts = fileURLToPath(
      new URL("../../artifacts/shift-reminders/", import.meta.url),
    );

    async function open(overrides = {}) {
      const context = await browser.newContext({
        viewport: { width: 1280, height: 900 },
        timezoneId: "America/Los_Angeles",
      });
      const page = await context.newPage();
      const calls = [],
        completed = [],
        errors = [],
        unexpected = [];
      const servedDutyScopes = new Set();
      const state = {
        userId: 11,
        permissions: [...permissions],
        roles: ["HK_STAFF"],
        roleCode: "HK_STAFF",
        currentMinute: 884,
        today: "2026-12-14",
        startMinute: 420,
        endMinute: 900,
        active: workingShift(),
        endFailure: false,
        holdWorkday: false,
        holdOptions: false,
        releaseWorkday: null,
        releaseOptions: null,
        ...overrides,
      };
      page.on("pageerror", (error) => errors.push(error.message));
      // Install before the target so IPC/scheduling delay cannot make pauseAt rewind time.
      await page.clock.install({ time: new Date(initialTime.getTime() - 60_000) });
      await page.clock.pauseAt(initialTime);
      await page.addInitScript(() =>
        sessionStorage.setItem(
          "hotelops.compact.session",
          "shift-reminder-regression",
        ),
      );
      await page.route(`${origin}/**`, async (route) => {
        const url = new URL(route.request().url());
        if (url.pathname === "/harness.js")
          return route.fulfill({
            contentType: "application/javascript",
            body: js,
          });
        if (url.pathname === "/harness.css")
          return route.fulfill({ contentType: "text/css", body: css });
        if (!url.pathname.startsWith("/api/v2/"))
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/harness.css"><body><div id="root"></div><script src="/harness.js"></script></body></html>',
          });
        const path = url.pathname.replace("/api/v2/", "");
        calls.push({
          path,
          method: route.request().method(),
          body: route.request().postDataJSON(),
          query: Object.fromEntries(url.searchParams),
        });
        let json;
        if (path === "auth/me")
          json = {
            user: {
              fields: { userId: state.userId, fullName: "Nhân viên kiểm thử" },
            },
            roles: [1, 2].flatMap((branchId) =>
              state.roles.map((code) => ({ code, branchId })),
            ),
            branches: [1, 2].map((branchId) => ({
              branchId,
              name: `Chi nhánh ${branchId}`,
            })),
            memberships: [1, 2].map((branchId) => ({
              branchId,
              departmentId: 3,
              kind: "EMPLOYMENT",
            })),
            requiresPasswordChange: false,
            grants: [1, 2].flatMap((branchId) =>
              state.permissions.map((code) => ({
                code,
                branchId,
                dataScope: "BRANCH",
              })),
            ),
          };
        else if (path === "workday") {
          if (state.holdWorkday)
            await new Promise((resolve) => {
              state.releaseWorkday = resolve;
            });
          let browserNow;
          try {
            browserNow = await page.evaluate(() => Date.now());
          } catch (error) {
            // A reload can cancel either of the independent workday readers.
            if (/Execution context was destroyed|Target page, context or browser has been closed/.test(error.message)) {
              await route.abort().catch(() => {});
              return;
            }
            throw error;
          }
          const elapsed = Math.floor((browserNow - initialTime.getTime()) / 60000);
          const branchId = Number(url.searchParams.get("branchId"));
          json = {
            weekStart: "2026-12-14",
            today: state.today,
            currentMinute: state.currentMinute + elapsed,
            timezone: "Asia/Ho_Chi_Minh",
            canManage: false,
            shifts: [
              {
                shiftId: 41,
                roleCode: state.roleCode,
                name: "Ca housekeeping chiều",
                startMinute: state.startMinute,
                endMinute: state.endMinute,
              },
            ],
            assignments: [],
            active: state.active ? { ...state.active, branchId } : null,
            pendingReconciliations: [],
          };
        } else if (/^workday\/assignments\/\d+\/end$/.test(path)) {
          assert.equal(route.request().method(), "POST");
          if (state.endFailure)
            return route.fulfill({
              status: 409,
              json: { title: "SHIFT_NOT_WORKING" },
            });
          state.active = null;
          json = {
            type: "WorkdayAssignment",
            fields: { assignmentId: 501, status: "ENDED", rowVersion },
          };
        } else if (path === "documents")
          json = { items: [], total: 0, page: 1, pageSize: 100 };
        else if (path === "requests/refill-options") {
          if (state.optionsFailure)
            return route.fulfill({ status: 403, json: { title: "ACTIVE_SHIFT_REQUIRED" } });
          if (state.holdOptions)
            await new Promise((resolve) => {
              state.releaseOptions = resolve;
            });
          json = {
            branchId: Number(url.searchParams.get("branchId")), warehouseId: 1,
            assignmentId: state.materialAssignmentId ?? state.active?.assignmentId, shiftName: "Ca housekeeping chiều",
            workDate: state.today, categories: [], items: [],
            kit: { version: "test-preview", warnings: [], lines: [
              { itemId: 1, name: "Khăn lau", quantity: 3, unit: "Cái", section: "TOOLS" },
            ] },
          };
        } else if (path === "supplies/linen-custody") {
          assert.equal(route.request().method(), "GET");
          assert.ok(servedDutyScopes.has(`${url.searchParams.get("branchId")}:${url.searchParams.get("assignmentId")}`));
          if (Number(url.searchParams.get("assignmentId")) !== state.active?.assignmentId)
            return route.fulfill({ status: 403, json: { title: "ACTIVE_SHIFT_REQUIRED" } });
          json = { items: [] };
        } else if (["supplies/allocations", "supplies/handovers", "supplies/returns"].includes(path)) json = [];
        else if (path === "requests/materials") json = { items: [], total: 0 };
        else if (path === "workspace/options") {
          json = {
            warehouses: [],
            users: [],
            departments: [{ departmentId: 3, name: "Buồng phòng" }],
            references: [],
            items: [],
            rooms: [],
          };
        } else {
          unexpected.push(path);
          return route.fulfill({
            status: 404,
            json: { title: "UNEXPECTED_TEST_API" },
          });
        }
        if (path === "workday" && json?.active)
          servedDutyScopes.add(`${json.active.branchId}:${json.active.assignmentId}`);
        await route.fulfill({ json }).catch(() => {});
        completed.push({ path, active: json?.active?.assignmentId ?? null });
      });
      await page.goto(
        `${origin}/#requests?tab=materials&kind=MATERIAL_REQUEST`,
      );
      await expect(
        page.getByRole("button", { name: "Switch branch", exact: true }),
      ).toBeVisible();
      return { page, state, calls, completed, errors, unexpected, context };
    }
    const materialReminder = (page) =>
      page.getByRole("button", { name: "Vật tư đầu ca", exact: true });
    const closingReminder = (page) =>
      page.getByRole("button", { name: "Nhắc kết thúc ca", exact: true });
    const materialForm = (page) =>
      page.getByRole("dialog", { name: "Yêu cầu vật tư đầu ca", exact: true });
    const closeForm = (page) =>
      page.getByRole("dialog", { name: "Kết thúc ca", exact: true });
    const confirmForm = (page) =>
      page.getByRole("dialog", { name: "Xác nhận kết thúc ca", exact: true });
    const clean = ({ errors, unexpected }) => {
      assert.deepEqual(errors, []);
      assert.deepEqual(unexpected, []);
    };
    const noMutations = (calls) =>
      assert.deepEqual(
        calls.filter((call) => call.method !== "GET"),
        [],
      );

    try {
      await t.test(
        "starts exactly 15 minutes before the branch-local end and remains overdue without an automatic POST",
        async () => {
          const fixture = await open();
          const { page, calls } = fixture;
          try {
            await expect(materialReminder(page)).toBeVisible();
            await expect(closingReminder(page)).toHaveCount(0);
            await page.clock.runFor(60000);
            await expect(closingReminder(page)).toBeVisible();
            await page.clock.runFor(16000);
            await expect(closingReminder(page)).toBeVisible();
            await expect(materialReminder(page)).toBeVisible();
            await page.clock.fastForward(20 * 60000);
            await expect(closingReminder(page)).toBeVisible();
            noMutations(calls);
            clean(fixture);
          } finally {
            await fixture.context.close();
          }
        },
      );

      await t.test(
        "popup and existing button share manual closure; cancel, blocked and failed requests retain the reminder",
        async () => {
          const fixture = await open({ currentMinute: 901 });
          const { page, state, calls } = fixture;
          try {
            await expect(closingReminder(page)).toBeVisible();
            await closingReminder(page).click();
            await expect(closeForm(page)).toBeVisible();
            await closeForm(page)
              .getByRole("button", {
                name: "Xác nhận kết thúc ca",
                exact: true,
              })
              .click();
            await confirmForm(page)
              .getByRole("button", { name: "Hủy", exact: true })
              .click();
            await closeForm(page)
              .getByRole("button", { name: "Đóng", exact: true })
              .click();
            await expect(closingReminder(page)).toBeVisible();
            noMutations(calls);
            state.active.canEnd = false;
            await page
              .getByRole("button", { name: "Kết thúc ca", exact: true })
              .click();
            await expect(
              closeForm(page).getByText(
                "Hãy hoàn tất công việc đang thực hiện trước khi kết thúc ca.",
              ),
            ).toBeVisible();
            await expect(
              closeForm(page).getByRole("button", {
                name: "Xác nhận kết thúc ca",
                exact: true,
              }),
            ).toHaveCount(0);
            await closeForm(page)
              .getByRole("button", { name: "Đóng", exact: true })
              .click();
            await expect(closingReminder(page)).toBeVisible();
            state.active.canEnd = true;
            state.endFailure = true;
            await closingReminder(page).click();
            await closeForm(page)
              .getByRole("button", {
                name: "Xác nhận kết thúc ca",
                exact: true,
              })
              .click();
            await confirmForm(page)
              .getByRole("button", { name: "Xác nhận", exact: true })
              .click();
            await expect
              .poll(() => calls.filter((call) => call.method === "POST").length)
              .toBe(1);
            await expect(
              confirmForm(page).getByRole("button", {
                name: "Hủy",
                exact: true,
              }),
            ).toBeEnabled();
            await confirmForm(page)
              .getByRole("button", { name: "Hủy", exact: true })
              .click();
            await closeForm(page)
              .getByRole("button", { name: "Đóng", exact: true })
              .click();
            await expect(closingReminder(page)).toBeVisible();
            state.endFailure = false;
            await page
              .getByRole("button", { name: "Kết thúc ca", exact: true })
              .click();
            await closeForm(page)
              .getByRole("button", {
                name: "Xác nhận kết thúc ca",
                exact: true,
              })
              .click();
            await confirmForm(page)
              .getByRole("button", { name: "Xác nhận", exact: true })
              .click();
            await expect(closingReminder(page)).toHaveCount(0);
            await expect(materialReminder(page)).toHaveCount(0);
            const posts = calls.filter((call) => call.method === "POST");
            assert.equal(posts.length, 2);
            assert.equal(posts[1].path, "workday/assignments/501/end");
            assert.equal(posts[1].body.rowVersion, rowVersion);
            assert.ok(posts[1].body.operationKey);
            clean(fixture);
          } finally {
            await fixture.context.close();
          }
        },
      );

      await t.test(
        "material popup opens the existing request form, persists reload and reappears for another assignment",
        async () => {
          const fixture = await open({ currentMinute: 885 });
          const { page, state, calls } = fixture;
          try {
            await expect(materialReminder(page)).toBeVisible();
            await materialReminder(page).click();
            await expect(
              materialForm(page).getByRole("button", {
                name: "Gửi yêu cầu",
                exact: true,
              }),
            ).toBeVisible();
            await expect(materialReminder(page)).toHaveCount(0);
            assert.equal(
              await page.evaluate(() => location.hash),
              "#requests?tab=materials&kind=MATERIAL_REQUEST&create=1",
            );
            await materialForm(page)
              .getByRole("button", { name: "Đóng", exact: true })
              .click();
            await expect(closingReminder(page)).toBeVisible();
            await page.evaluate(() => {
              location.hash = "#requests?tab=materials&kind=MATERIAL_REQUEST";
            });
            await page.reload();
            await expect(closingReminder(page)).toBeVisible();
            await expect(materialReminder(page)).toHaveCount(0);
            state.active = workingShift({ assignmentId: 502 });
            await page.reload();
            await expect(materialReminder(page)).toBeVisible();
            noMutations(calls);
            clean(fixture);
          } finally {
            await fixture.context.close();
          }
        },
      );

      await t.test(
        "existing create button acknowledges the same reminder and isolates branch and user",
        async () => {
          const fixture = await open();
          const { page, state, calls } = fixture;
          try {
            await expect(materialReminder(page)).toBeVisible();
            await page
              .getByRole("button", { name: "Yêu cầu vật tư đầu ca", exact: true })
              .click();
            await expect(
              materialForm(page).getByRole("button", {
                name: "Gửi yêu cầu",
                exact: true,
              }),
            ).toBeVisible();
            await expect(materialReminder(page)).toHaveCount(0);
            await materialForm(page)
              .getByRole("button", { name: "Đóng", exact: true })
              .click();
            await page
              .getByRole("button", { name: "Switch branch", exact: true })
              .click();
            await expect(materialReminder(page)).toBeVisible();
            await page
              .getByRole("button", { name: "Switch branch", exact: true })
              .click();
            await expect(materialReminder(page)).toHaveCount(0);
            state.userId = 12;
            await page
              .getByRole("button", { name: "Refresh profile", exact: true })
              .click();
            await expect(materialReminder(page)).toBeVisible();
            noMutations(calls);
            clean(fixture);
          } finally {
            await fixture.context.close();
          }
        },
      );

      await t.test(
        "opening the actual form before the workday response still acknowledges the shift",
        async () => {
          const fixture = await open({ holdWorkday: true });
          const { page, state, calls } = fixture;
          try {
            await expect
              .poll(() => typeof state.releaseWorkday)
              .toBe("function");
            await page
              .getByRole("button", { name: "Yêu cầu vật tư đầu ca", exact: true })
              .click();
            await expect(
              materialForm(page).getByRole("button", {
                name: "Gửi yêu cầu",
                exact: true,
              }),
            ).toBeVisible();
            state.holdWorkday = false;
            state.releaseWorkday();
            await materialForm(page)
              .getByRole("button", { name: "Đóng", exact: true })
              .click();
            await expect
              .poll(async () =>
                page.evaluate(() =>
                  Object.keys(localStorage).some((key) => key.includes("501")),
                ),
              )
              .toBe(true);
            await expect(materialReminder(page)).toHaveCount(0);
            await page.reload();
            await expect(
              page.getByRole("button", { name: "Yêu cầu vật tư đầu ca", exact: true }),
            ).toBeVisible();
            await expect(materialReminder(page)).toHaveCount(0);
            noMutations(calls);
            clean(fixture);
          } finally {
            state.holdWorkday = false;
            state.releaseWorkday?.();
            await fixture.context.close();
          }
        },
      );

      for (const previous of [null, workingShift()]) {
        await t.test(
          `initial form acknowledges its server assignment when workday is ${previous ? "stale" : "empty"}`,
          async () => {
            const fixture = await open({ active: previous, materialAssignmentId: 502 });
            const { page, state, calls } = fixture;
            try {
              await expect.poll(() => fixture.completed.some(call => call.path === "workday")).toBe(true);
              if (previous) await materialReminder(page).click();
              else await page.getByRole("button", { name: "Y\u00eau c\u1ea7u v\u1eadt t\u01b0 \u0111\u1ea7u ca", exact: true }).click();
              await expect(materialForm(page).getByRole("button", { name: "G\u1eedi y\u00eau c\u1ea7u", exact: true })).toBeVisible();
              await expect.poll(() => page.evaluate(() => localStorage.getItem("compact:initial-materials:11:1:502"))).toBe("opened");
              assert.equal(await page.evaluate(() => localStorage.getItem("compact:initial-materials:11:1:501")), null);
              await materialForm(page).getByRole("button", { name: "\u0110\u00f3ng", exact: true }).click();
              state.active = workingShift({ assignmentId: 502 });
              await page.clock.runFor(16000);
              await expect.poll(() => fixture.completed.some(call => call.path === "workday" && call.active === 502)).toBe(true);
              await expect(materialReminder(page)).toHaveCount(0);
              state.active = workingShift({ assignmentId: 503 });
              await page.clock.runFor(16000);
              await expect(materialReminder(page)).toBeVisible();
              noMutations(calls);
              clean(fixture);
            } finally {
              await fixture.context.close();
            }
          },
        );
      }

      await t.test(
        "navigation and a loading dialog do not acknowledge; reopening the same route opens the real form",
        async () => {
          const fixture = await open({ holdOptions: true });
          const { page, state, calls } = fixture;
          try {
            await expect(materialReminder(page)).toBeVisible();
            await materialReminder(page).click();
            await expect(materialForm(page)).toBeVisible();
            await expect(
              materialForm(page).getByRole("button", {
                name: "Gửi yêu cầu",
                exact: true,
              }),
            ).toHaveCount(0);
            assert.deepEqual(
              await page.evaluate(() => Object.keys(localStorage)),
              [],
            );
            await materialForm(page)
              .getByRole("button", { name: "Đóng", exact: true })
              .click();
            await expect(materialReminder(page)).toBeVisible();
            state.holdOptions = false;
            state.releaseOptions();
            await materialReminder(page).click();
            await expect(
              materialForm(page).getByRole("button", {
                name: "Gửi yêu cầu",
                exact: true,
              }),
            ).toBeVisible();
            await expect(materialReminder(page)).toHaveCount(0);
            noMutations(calls);
            clean(fixture);
          } finally {
            state.holdOptions = false;
            state.releaseOptions?.();
            await fixture.context.close();
          }
        },
      );

      await t.test(
        "additional materials leave the initial reminder intact and failed initial options require successful retry",
        async () => {
          const fixture = await open();
          const { page, state, calls } = fixture;
          try {
            await expect(materialReminder(page)).toBeVisible();
            await page.getByRole("button", { name: "Bổ sung vật tư giữa ca", exact: true }).click();
            const additional = page.getByRole("dialog", { name: "Bổ sung vật tư giữa ca", exact: true });
            await expect(additional.getByRole("button", { name: "Gửi yêu cầu", exact: true })).toBeVisible();
            await additional.getByRole("button", { name: "Đóng", exact: true }).click();
            await expect(materialReminder(page)).toBeVisible();
            assert.ok(calls.some(call => call.path === "requests/refill-options" && call.query.initial === "false"));
            state.optionsFailure = true;
            await materialReminder(page).click();
            await expect(materialForm(page).getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
            assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), []);
            state.optionsFailure = false;
            await materialForm(page).getByRole("button", { name: "Thử lại", exact: true }).click();
            await expect(materialForm(page).getByRole("button", { name: "Gửi yêu cầu", exact: true })).toBeVisible();
            await expect(materialReminder(page)).toHaveCount(0);
            assert.ok(calls.some(call => call.path === "requests/refill-options" && call.query.initial === "true"));
            noMutations(calls);
            clean(fixture);
          } finally {
            await fixture.context.close();
          }
        },
      );

      for (const missing of ["MR_CREATE", "IR_CREATE"]) await t.test(
        `missing ${missing} never opens or acknowledges the initial form`,
        async () => {
          const fixture = await open({
            permissions: permissions.filter(permission => permission !== missing),
            currentMinute: 885,
          });
          const { page, state, calls } = fixture;
          try {
            await expect(closingReminder(page)).toBeVisible();
            await expect(materialReminder(page)).toHaveCount(0);
            await page.evaluate(() => {
              location.hash =
                "#requests?tab=materials&kind=MATERIAL_REQUEST&create=1";
            });
            await expect(materialForm(page)).toHaveCount(0);
            assert.deepEqual(
              await page.evaluate(() => Object.keys(localStorage)),
              [],
            );
            await page.evaluate(() => {
              location.hash = "#requests?tab=materials&kind=MATERIAL_REQUEST";
            });
            state.permissions = [...permissions];
            await page.reload();
            await expect(materialReminder(page)).toBeVisible();
            noMutations(calls);
            clean(fixture);
          } finally {
            await fixture.context.close();
          }
        },
      );

      await t.test(
        "non-housekeeping shifts have no HK reminders even with an HK role; a multi-role HK shift does",
        async () => {
          for (const roleCode of ["STOREKEEPER", "HK_STAFF"]) {
            const fixture = await open({
              roleCode,
              roles: ["HK_STAFF", "STOREKEEPER"],
              currentMinute: 901,
            });
            try {
              if (roleCode === "HK_STAFF") {
                await expect(materialReminder(fixture.page)).toBeVisible();
                await expect(closingReminder(fixture.page)).toBeVisible();
              } else {
                await expect
                  .poll(() =>
                    fixture.calls.some((call) => call.path === "workday"),
                  )
                  .toBe(true);
                await expect(materialReminder(fixture.page)).toHaveCount(0);
                await expect(closingReminder(fixture.page)).toHaveCount(0);
              }
              noMutations(fixture.calls);
              clean(fixture);
            } finally {
              await fixture.context.close();
            }
          }
        },
      );

      await t.test(
        "overnight and previous-week working assignments use the assignment work date",
        async () => {
          for (const scenario of [
            {
              active: workingShift({ workDate: "2026-12-13" }),
              startMinute: 1320,
              endMinute: 1800,
              currentMinute: 345,
            },
            {
              active: workingShift({ workDate: "2026-12-06" }),
              currentMinute: 10,
            },
          ]) {
            const fixture = await open(scenario);
            try {
              await expect(closingReminder(fixture.page)).toBeVisible();
              await expect(materialReminder(fixture.page)).toBeVisible();
              noMutations(fixture.calls);
              clean(fixture);
            } finally {
              await fixture.context.close();
            }
          }
        },
      );

      await t.test(
        "both persistent reminders fit desktop and mobile and remain clickable",
        async () => {
          const fixture = await open({ currentMinute: 885 });
          const { page } = fixture;
          try {
            mkdirSync(artifacts, { recursive: true });
            for (const viewport of [
              { width: 1280, height: 900 },
              { width: 390, height: 844 },
            ]) {
              await page.setViewportSize(viewport);
              await expect(materialReminder(page)).toBeVisible();
              await expect(closingReminder(page)).toBeVisible();
              const boxes = await Promise.all([
                materialReminder(page).boundingBox(),
                closingReminder(page).boundingBox(),
              ]);
              for (const box of boxes) {
                assert.ok(
                  box &&
                    box.x >= 0 &&
                    box.y >= 0 &&
                    box.x + box.width <= viewport.width + 1 &&
                    box.y + box.height <= viewport.height + 1,
                  "reminder fits the viewport",
                );
              }
              assert.ok(
                boxes[0].y + boxes[0].height <= boxes[1].y ||
                  boxes[1].y + boxes[1].height <= boxes[0].y,
                "reminders do not overlap",
              );
              await materialReminder(page).click({ trial: true });
              await closingReminder(page).click({ trial: true });
              await page.screenshot({
                path: `${artifacts}/${viewport.width === 390 ? "mobile" : "desktop"}.png`,
                fullPage: true,
              });
            }
            clean(fixture);
          } finally {
            await fixture.context.close();
          }
        },
      );
    } finally {
      await browser.close();
      stop();
    }
  },
);
