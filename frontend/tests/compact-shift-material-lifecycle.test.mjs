import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium, expect } from "@playwright/test";

const origin = "https://shift-materials.test";
const rowVersion = "AAAAAAAAAAE=";
const resource = (fields) => ({ type: "Document", fields });
const balance = () => ({
  balanceId: 71,
  itemId: 1,
  code: "SOAP",
  name: "Dung dịch vệ sinh",
  unitId: 1,
  warehouseId: 1,
  initialTarget: 5,
  initialIssued: 5,
  additionalIssued: 0,
  used: 0,
  returned: 0,
  reserved: 0,
  remaining: 5,
  available: 5,
  rowVersion,
});
const allocation = (assignmentId = 501) => ({
  allocationId: assignmentId,
  branchId: 1,
  userId: 11,
  assignmentId,
  status: "OPEN",
  createdAt: "2026-12-14T01:00:00Z",
  items: [balance()],
  reusableItems: [
    {
      positionId: 81,
      itemId: 2,
      name: "Cây lau sàn",
      code: "MOP",
      status: "STAFF_HOLDING",
      quantity: 1,
    },
  ],
});
const working = () => ({
  assignmentId: 501,
  shiftId: 41,
  branchId: 1,
  name: "Ca sáng",
  workDate: "2026-12-14",
  status: "WORKING",
  startedAt: "2026-12-14T00:00:00Z",
  rowVersion,
  canEnd: true,
});

test(
  "shift materials: real components, lifecycle and idempotent commands",
  { timeout: 180000 },
  async (t) => {
    const bundled = await build({
      write: false,
      bundle: true,
      outfile: "harness.js",
      format: "iife",
      platform: "browser",
      jsx: "automatic",
      external: ["/login-background.jpeg"],
      stdin: {
        resolveDir: fileURLToPath(new URL("..", import.meta.url)),
        loader: "tsx",
        contents: `
      import React from 'react'; import {createRoot} from 'react-dom/client';
      import {Auth} from './src/compact/auth';
      import PersonalMaterials from './src/compact/personal-materials';
      import InventoryDocuments from './src/compact/inventory-documents';
      import Documents from './src/compact/documents';
      import ShiftClose from './src/compact/shift-close';
      import './src/compact/compact.css';
      const view = new URLSearchParams(location.search).get('view');
      createRoot(document.getElementById('root')).render(<Auth>{view === 'keeper' ? <InventoryDocuments group="fulfillment"/> : view === 'documents' ? <Documents materialOnly/> : <><ShiftClose/><PersonalMaterials/></>}</Auth>);`,
      },
    });
    const js = bundled.outputFiles.find((file) =>
      file.path.endsWith(".js"),
    ).text;
    const css =
      bundled.outputFiles.find((file) => file.path.endsWith(".css"))?.text ||
      "";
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
    async function open(view = "personal", overrides = {}) {
      const context = await browser.newContext({
        viewport: { width: 1400, height: 1000 },
      });
      const page = await context.newPage();
      const state = {
        active: working(),
        rows: [allocation()],
        status: "APPROVED",
        issueFailure: null,
        useFailure: null,
        ...overrides,
      };
      const calls = [],
        errors = [],
        unexpected = [];
      const doc = () => ({
        documentId: 51,
        kind: "MATERIAL_REQUEST",
        documentNo: "MR-51",
        createdBy: 11,
        status: state.status,
        createdAt: "2026-12-14T01:00:00Z",
        rowVersion,
        sourceWarehouseId: 1,
        reason: "Cấp vật tư cá nhân",
      });
      page.on("pageerror", (error) => errors.push(error.message));
      await page.addInitScript(() => {
        sessionStorage.setItem(
          "hotelops.compact.session",
          "material-lifecycle-test",
        );
        localStorage.setItem("compact:initial-materials:11:1:501", "opened");
      });
      await page.route(`${origin}/**`, async (route) => {
        const url = new URL(route.request().url()),
          path = url.pathname.replace("/api/v2/", "");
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
            body: '<html lang="vi"><meta charset="utf-8"><link rel="stylesheet" href="/harness.css"><body><div id="root"></div><script src="/harness.js"></script></body></html>',
          });
        const method = route.request().method(),
          body = route.request().postDataJSON();
        calls.push({
          path,
          method,
          body,
          query: Object.fromEntries(url.searchParams),
        });
        let json;
        if (path === "auth/me")
          json = {
            user: { fields: { userId: 11, fullName: "Nhân viên" } },
            roles: [
              {
                code: view === "personal" ? "HK_STAFF" : "STOREKEEPER",
                branchId: 1,
              },
            ],
            branches: [{ branchId: 1, name: "Chi nhánh" }],
            memberships: [{ branchId: 1, departmentId: 3, kind: "EMPLOYMENT" }],
            requiresPasswordChange: false,
            grants: [
              "ATTENDANCE_RECORD",
              "MR_VIEW",
              "MR_CREATE",
              "MR_APPROVE",
              "IR_CREATE",
              "INVENTORY_VIEW",
              "STOCK_ISSUE_POST",
              "STOCK_RETURN_POST",
            ].map((code) => ({ code, branchId: 1, dataScope: "BRANCH" })),
          };
        else if (path === "workday")
          json = {
            today: "2026-12-14",
            currentMinute: 600,
            active: state.active && { ...state.active, heldItems: [{ name: "Dung dịch vệ sinh", quantity: state.rows[0].items[0].remaining }] },
            shifts: [
              {
                shiftId: 41,
                roleCode: "HK_STAFF",
                startMinute: 420,
                endMinute: 900,
              },
            ],
            pendingReconciliations: state.pendingReconciliations ?? [],
          };
        else if (path === "supplies/returns") {
          json = [{ returnId: 101, createdAt: "2026-12-14T02:00:00Z", userId: 12, itemName: "Khăn tắm", employee: "Mai", quantity: 3,
            confirmed: state.counted || 0, condition: "GOOD", reason: "Trả cuối ca", canConfirm: true }];
        }
        else if (path === "supplies/returns/101/confirm") {
          assert.equal(method, "POST");
          assert.equal(body.condition, "GOOD");
          assert.ok(body.operationKey);
          state.counted = (state.counted || 0) + body.quantity;
          json = { alreadyApplied: false };
        }
        else if (path === "supplies/handovers") {
          json = state.received ? [] : [{documentId: 852, documentNo: "PX852", postedAt: "2026-12-14T08:00:00Z",
            lines: [{lineId: 235, itemId: 1, issued: 2, received: 0, outstanding: 2}]}];
        }
        else if (path === "supplies/handovers/852/receive") {
          assert.equal(method, "POST");
          assert.deepEqual(body.lines, [{lineId:235,quantity:2}]);
          state.received=true;
          state.rows[0].items[0].additionalIssued = 2;
          state.rows[0].items[0].remaining = 7;
          state.rows[0].items[0].available = 7;
          json = {alreadyApplied:false};
        }
        else if (path === "supplies/allocations") json = state.rows;
        else if (path === "supplies/linen-custody") {
          assert.equal(method, "GET");
          assert.equal(url.searchParams.get("branchId"), "1");
          assert.equal(url.searchParams.get("assignmentId"), "501");
          if (!state.active) return route.fulfill({ status: 403, json: { title: "ACTIVE_SHIFT_REQUIRED" } });
          json = { items: [] };
        }
        else if (path === "requests/materials") json = { items: [], total: 0 };
        else if (path === "workspace/options")
          json = {
            warehouses: [{ warehouseId: 1, name: "Kho" }],
            items: [{ itemId: 1, name: "Dung dịch vệ sinh", baseUnitId: 1 }],
            departments: [],
            rooms: [],
            references: [],
          };
        else if (path === "documents")
          json = { items: [resource(doc())], total: 1, page: 1, pageSize: 25 };
        else if (path === "documents/51")
          json = {
            document: resource(doc()),
            lines: [
              resource({
                lineId: 61,
                itemId: 1,
                actualQty: 5,
                approvedQty: 5,
                conversionFactor: 1,
              }),
            ],
            fulfillment: [],
            events: [],
            canApprove: false,
            inventory: {
              canConfirmIssue: state.status === "APPROVED",
              canApprove: false,
              canEdit: false,
              canPost: false,
              derivations: ["ISSUE"],
              lines: [
                {
                  lineId: 61,
                  name: "Dung dịch vệ sinh",
                  code: "SOAP",
                  unit: "Chai",
                  remaining: { ISSUE: 5 },
                },
              ],
              children: [],
              creator: "Nhân viên",
              approver: "Thủ kho",
              sourceWarehouse: "Kho",
            },
          };
        else if (path === "documents/51/actions/confirm-issue") {
          if (state.issueFailure === "network") {
            state.issueFailure = null;
            return route.abort("failed");
          }
          if (state.issueFailure)
            return route.fulfill({
              status: 409,
              json: { title: state.issueFailure },
            });
          state.status = "FULLY_ISSUED";
          json = resource(doc());
        } else if (path === "supplies/balances/71/use") {
          if (state.useFailure === "network") {
            state.useFailure = null;
            return route.abort("failed");
          }
          const item = state.rows.find((row) => row.assignmentId === 501)
            .items[0];
          item.used += body.quantity;
          item.remaining -= body.quantity;
          item.available -= body.quantity;
          item.rowVersion = "AAAAAAAAAAI=";
          json = { balanceId: 71, alreadyApplied: false };
        } else if (path === "workday/assignments/501/end") {
          state.active = null;
          state.pendingReconciliations = [{ assignmentId: 501, name: "Ca sáng" }];
          json = { fields: { assignmentId: 501, status: "ENDED" } };
        } else {
          unexpected.push(path);
          return route.fulfill({
            status: 404,
            json: { title: "UNEXPECTED_TEST_API" },
          });
        }
        await route.fulfill({ json }).catch(() => {});
      });
      await page.goto(
        `${origin}/?view=${view}#${view === "personal" ? "my-materials" : "requests?kind=MATERIAL_REQUEST"}`,
      );
      return { context, page, state, calls, errors, unexpected };
    }
    const clean = (fixture) => {
      assert.deepEqual(fixture.errors, []);
      assert.deepEqual(fixture.unexpected, []);
    };
    try {
      await t.test(
        "empty before shift; initial and additional holdings; manual use, retry and atomic end refresh",
        async () => {
          const f = await open("personal", {
            active: null,
            rows: [allocation(), allocation(400)],
          });
          try {
            const { page, state, calls } = f;
            const holdings = page.getByRole("region", {
              name: "Vật tư đang giữ trong ca",
            });
            await expect(holdings).toContainText(
              "Danh sách vật tư của tôi đang trống",
            );
            await expect(holdings.getByRole("row")).toHaveCount(0);
            state.active = working();
            await page.evaluate(() =>
              window.dispatchEvent(new Event("compact:shift-required")),
            );
            const item = holdings
              .getByRole("row")
              .filter({ hasText: "Dung dịch vệ sinh" }).filter({ has: page.getByRole("button") });
            await expect(item).toHaveCount(1);
            await expect(item.getByRole("cell").nth(1)).toHaveText("5");
            await expect(
              holdings
                .getByRole("row")
                .filter({ hasText: "Cây lau sàn" })
                .getByRole("button"),
            ).toHaveCount(0);
            assert.equal(calls.some(call => call.path.endsWith("/receive")), false);
            await page.getByText(/Phiếu xuất #852/).click();
            await page.getByRole("button", {name:"Xác nhận thực nhận"}).click();
            await expect(page.getByLabel("Thực nhận Dung dịch vệ sinh")).toHaveValue("2");
            await page.getByRole("dialog").getByRole("button", {name:"Xác nhận",exact:true}).click();
            await expect(page.getByRole("dialog")).toHaveCount(0);
            await expect(item.getByRole("cell").nth(2)).toHaveText("2");
            await expect(item.getByRole("cell").nth(5)).toHaveText("7");
            await item
              .getByRole("button", { name: "Ghi nhận sử dụng" })
              .click();
            const form = page.getByRole("dialog", {
              name: "Ghi nhận sử dụng · Dung dịch vệ sinh",
            });
            const amount = form.getByRole("spinbutton", {
              name: "Số lượng đã dùng",
            });
            await amount.fill("8");
            await form
              .getByRole("button", { name: "Xác nhận", exact: true })
              .click();
            assert.equal(
              calls.filter((call) => call.path.endsWith("/use")).length,
              0,
            );
            await amount.fill("0");
            await form
              .getByRole("button", { name: "Xác nhận", exact: true })
              .click();
            assert.equal(
              calls.filter((call) => call.path.endsWith("/use")).length,
              0,
            );
            state.useFailure = "network";
            await amount.fill("3");
            await form
              .getByRole("textbox", { name: "Ghi chú" })
              .fill("Đã dùng thực tế");
            await form
              .getByRole("button", { name: "Xác nhận", exact: true })
              .click();
            await expect(form).toContainText("Chưa xác định kết quả");
            await expect(amount).toBeDisabled();
            await form
              .getByRole("button", { name: "Xác nhận", exact: true })
              .click();
            await expect(form).toHaveCount(0);
            await expect(item.getByRole("cell").nth(3)).toHaveText("3");
            await expect(item.getByRole("cell").nth(5)).toHaveText("4");
            const uses = calls.filter((call) => call.path.endsWith("/use"));
            assert.equal(uses.length, 2);
            assert.deepEqual(uses[0].body, uses[1].body);
            assert.equal(uses[0].body.quantity, 3);
            assert.equal(uses[0].body.rowVersion, rowVersion);
            const remaining = state.rows[0];
            remaining.reusableItems.push({
              positionId: 82, code: "LIN-SHEET", name: "Ga giường", status: "DIRTY", quantity: 2,
            });
            await page
              .getByRole("button", { name: "Kết thúc ca", exact: true })
              .click();
            const ending = page.getByRole("dialog", {
              name: "Xác nhận kết thúc ca",
              exact: true,
            });
            await expect(ending.getByRole("cell")).toHaveText(["Dung dịch vệ sinh", "4"]);
            await expect(ending).not.toContainText("Yêu cầu bổ sung chưa cấp");
            await ending
              .getByRole("button", { name: "Xác nhận", exact: true })
              .click();
            const pending = holdings.getByRole("table", { name: "Vật tư chờ trả · Ca sáng" });
            const pendingSoap = pending.getByRole("row").filter({ hasText: "Dung dịch vệ sinh" });
            await expect(pendingSoap.getByRole("cell").last()).toHaveText("4");
            await expect(pending.getByText("Cây lau sàn")).toBeVisible();
            // The success popup closes itself after 5 seconds.
            await expect(holdings.getByRole("button")).toHaveText(["Tải lại số dư"], { timeout: 8000 });
            await expect(pending.getByRole("row")).toHaveCount(4);
            assert.deepEqual(calls.filter(call => call.path === "supplies/allocations").at(-1).query,
              { branchId: "1", userId: "11", assignmentId: "501" });
            remaining.items[0].remaining = 1;
            remaining.reusableItems[0].quantity = 0;
            await page.setViewportSize({ width: 390, height: 844 });
            await holdings.getByRole("button", { name: "Tải lại số dư" }).click();
            await expect(pendingSoap.getByRole("cell").last()).toHaveText("1");
            await expect(pending.getByText("Cây lau sàn")).toHaveCount(0);
            await expect(pending.getByText("Ga giường (bẩn)")).toBeVisible();
            await expect(pending.getByText("Ga giường (bẩn)")).toBeInViewport();
            remaining.status = "CLOSED";
            state.pendingReconciliations = [];
            await page.evaluate(() => window.dispatchEvent(new Event("compact:notification-change")));
            await expect(holdings).toContainText(
              "Danh sách vật tư của tôi đang trống",
            );
            await expect(holdings.getByRole("row")).toHaveCount(0);
            assert.equal(
              calls.filter((call) => call.path.endsWith("/end")).length,
              1,
            );
            clean(f);
          } finally {
            await f.context.close();
          }
        },
      );
      await t.test("keeper counts a partial return before confirming the remainder", async () => {
        const f = await open("keeper");
        try {
          const { page, state } = f;
          await expect(page.getByText("Nhận trả vật tư từ nhân viên")).toHaveCount(0);
          const codes = page.locator('td[data-label="Mã chứng từ"]');
          await expect(codes).toHaveText(["TV-101", "MR-51"]);
          const row = page.getByRole("row").filter({ hasText: "TV-101" });
          await expect(row.locator("td")).toHaveText(["TV-101", "Trả vật tư", "Mai", "Trả cuối ca · Khăn tắm (3)",
            "Chờ nhận trả", /2026/, "Chi tiết"]);
          await page.getByRole("button", { name: "Bộ lọc" }).click();
          await page.getByRole("combobox", { name: "Trạng thái" }).selectOption("RETURN_PENDING");
          await expect(codes).toHaveText(["TV-101"]);
          await page.getByRole("combobox", { name: "Trạng thái" }).selectOption("");
          await page.getByLabel("Tìm chứng từ").fill("khan tam");
          await expect(row).toHaveCount(1);
          await page.getByLabel("Tìm chứng từ").fill("");
          await row.getByRole("button", { name: "Chi tiết" }).click();
          const ticket = page.getByRole("dialog", { name: "Trả vật tư TV-101" });
          for (const quantity of [2, 1]) {
            await ticket.getByRole("button", { name: "Xác nhận nhận trả" }).click();
            const dialog = page.getByRole("dialog", { name: "Nhận trả vật tư", exact: true });
            const input = dialog.getByRole("spinbutton");
            await expect(input).toHaveAttribute("max", String(3 - (state.counted || 0)));
            await input.fill(String(quantity));
            await dialog.getByRole("checkbox").check();
            await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
            await expect(dialog).toHaveCount(0);
            await expect(row).toContainText(quantity === 2 ? "Đã nhận một phần" : "Đã nhận đủ");
            await expect(ticket.locator('td[data-label="Còn lại"]')).toHaveText(quantity === 2 ? "1" : "0");
          }
          await expect(ticket.getByRole("button", { name: "Xác nhận nhận trả" })).toHaveCount(0);
          assert.equal(state.counted, 3);
          clean(f);
        } finally {
          await f.context.close();
        }
      });
      for (const view of ["keeper", "documents"])
        await t.test(
          `${view}: confirmed issue, shortages and frozen retry`,
          async () => {
            const f = await open(view);
            try {
              const { page, state, calls } = f;
              await page.getByRole("row").filter({ hasText: "MR-51" })
                .getByRole("button", { name: "Chi tiết", exact: true })
                .click();
              await expect(
                page.getByText("Chờ duyệt", { exact: true }),
              ).toHaveCount(0);
              await page
                .getByRole("button", { name: "Xác nhận xuất kho", exact: true })
                .click();
              const popup = page.getByRole("dialog", {
                name: "Xác nhận xuất kho",
                exact: true,
              });
              await expect(popup).toContainText("xác nhận thực nhận");
              for (const code of [
                "STOCK_INSUFFICIENT",
                "BATCH_AVAILABLE_INSUFFICIENT",
              ]) {
                state.issueFailure = code;
                await popup
                  .getByRole("button", { name: "Xác nhận", exact: true })
                  .click();
                await expect(popup).toContainText(
                  "Kho không đủ vật tư khả dụng",
                );
              }
              state.issueFailure = "network";
              await popup
                .getByRole("button", { name: "Xác nhận", exact: true })
                .click();
              await expect(
                popup.getByRole("button", { name: "Xác nhận", exact: true }),
              ).toBeEnabled();
              await popup
                .getByRole("button", { name: "Xác nhận", exact: true })
                .click();
              await expect(popup).toHaveCount(0);
              await expect(
                page.getByText("Xuất kho thành công", { exact: true }),
              ).toBeVisible();
              const writes = calls.filter((call) => call.method !== "GET");
              assert.equal(writes.length, 4);
              assert.ok(
                writes.every(
                  (call) => call.path === "documents/51/actions/confirm-issue",
                ),
              );
              for (const call of writes)
                assert.deepEqual(call.body, writes[0].body);
              assert.equal(writes[0].body.rowVersion, rowVersion);
              assert.ok(writes[0].body.operationKey);
              clean(f);
            } finally {
              await f.context.close();
            }
          },
        );
      await t.test(
        "HK navigation is dedicated and checklist completion uses no standalone personal USE",
        () => {
          const app = readFileSync(
            new URL("../src/compact/app.tsx", import.meta.url),
            "utf8",
          );
          assert.match(app, /id: "my-materials"/);
          assert.match(app, /active === "my-materials"/);
          const completion = readFileSync(
            new URL(
              "../src/compact/cleaning-completion-report.tsx",
              import.meta.url,
            ),
            "utf8",
          );
          assert.doesNotMatch(
            completion,
            /UsePersonalMaterial|ShiftSupplyBalances|supplies\/balances\/.*use/,
          );
          assert.match(completion, /materialReport:\s*materials/);
        },
      );
    } finally {
      await browser.close();
      stop();
    }
  },
);
