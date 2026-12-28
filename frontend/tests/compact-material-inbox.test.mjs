import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build, stop } from "esbuild";
import { chromium, expect } from "@playwright/test";

// Browser component regression: real Requests/Auth/document screens, intercepted API.
// No live login, database mutation, or local server is needed.
const resource = (fields) => ({ type: "InventoryDocument", fields });
const document = (documentId, status = "PENDING_APPROVAL", extra = {}) => ({
  documentId,
  documentNo: `MR-TEST-${documentId}`,
  branchId: 1,
  kind: "MATERIAL_REQUEST",
  status,
  createdBy: 21,
  departmentId: 3,
  sourceWorkId: 701,
  sourceWarehouseId: 2,
  reason: `Vật tư bảo trì ${documentId}`,
  createdAt: "2026-12-14T08:00:00Z",
  updatedAt: "2026-12-14T08:00:00Z",
  rowVersion: "AAAAAAAAAAE=",
  ...extra,
});
const workflow = {
  workId: 41,
  title: "Bổ sung giữa ca từ RequestWorkflow",
  requestType: "CONSUMABLE_REFILL_REQUEST",
  status: "PENDING_STOREKEEPER",
  queueRole: "STOREKEEPER",
  structured: true,
  createdBy: 21,
  updatedAt: "2026-12-14T07:00:00Z",
};
const grants = [
  "IR_VIEW",
  "MR_VIEW",
  "MR_APPROVE_L1",
  "MR_FULFILL",
  "STOCK_ISSUE_POST",
  "INVENTORY_VIEW",
];

test(
  "material documents enter the inbox before notification clicks and keep their own detail workflow",
  { timeout: 120000 },
  async (t) => {
    const result = await build({
      write: false,
      bundle: true,
      format: "iife",
      platform: "browser",
      jsx: "automatic",
      loader: { ".css": "empty" },
      stdin: {
        resolveDir: fileURLToPath(new URL("..", import.meta.url)),
        loader: "tsx",
        contents: `import React from 'react'; import {createRoot} from 'react-dom/client';
        import {Auth, useAuth} from './src/compact/auth'; import Requests from './src/compact/requests';
        import Documents from './src/compact/documents';
        function Harness() {
          const {setBranch} = useAuth();
          return <><button onClick={() => setBranch(2)}>Switch branch</button>
            {location.hash.startsWith('#documents') ? <Documents materialOnly /> : <Requests />}
          </>;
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
    try {
      async function open({
        documents = [],
        permissions = grants,
        role = "STOREKEEPER",
        documentList = false,
        requestHash,
        canApprove = false,
        canApproveAndIssue = false,
        detailBranchId,
        hasLines = true,
        requestLine = { lineId: 5, itemId: 8, requestedQty: 3, conversionFactor: 1 },
        issueError,
        includeWorkflow = true,
        workflowRows = includeWorkflow ? [workflow] : [],
        actionWorkflowRows = workflowRows,
      } = {}) {
        const page = await browser.newPage();
        const calls = [],
          errors = [],
          unexpected = [];
        const state = {
          documents,
          permissions,
          holdBranch: false,
          releaseBranch: null,
        };
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (message) => {
          if (
            issueError &&
            message.location().url.endsWith("/actions/approve-and-issue") &&
            message.text().includes(String(issueError.status))
          )
            return;
          if (message.type() === "error") errors.push(message.text());
        });
        await page.addInitScript(() =>
          sessionStorage.setItem(
            "hotelops.compact.session",
            "component-regression",
          ),
        );
        await page.route("https://material-inbox.test/**", async (route) => {
          const url = new URL(route.request().url());
          const path = url.pathname.replace("/api/v2/", "");
          if (!url.pathname.startsWith("/api/v2/"))
            return route.fulfill({
              contentType: "text/html",
              body: '<!doctype html><html lang="vi"><meta charset="utf-8"><div id="root"></div></html>',
            });
          calls.push({
            path,
            query: Object.fromEntries(url.searchParams),
            method: route.request().method(),
            body: route.request().postDataJSON(),
          });
          let json;
          if (path === "auth/me")
            json = {
              user: { fields: { userId: 11, fullName: "Thủ kho kiểm thử" } },
              roles: [1, 2].map((branchId) => ({ code: role, branchId })),
              branches: [1, 2].map((branchId) => ({
                branchId,
                name: `Chi nhánh ${branchId}`,
              })),
              memberships: [],
              requiresPasswordChange: false,
              grants: [1, 2].flatMap((branchId) =>
                state.permissions.map((code) => ({
                  code,
                  branchId,
                  dataScope: "BRANCH",
                })),
              ),
            };
          else if (
            path === "requests/types" ||
            path === "reusable-inventory/write-offs"
          )
            json = [];
          else if (path === "requests") {
            const queue = url.searchParams.get("queue");
            const candidates =
              queue === "action"
                ? actionWorkflowRows
                : ["all", "progress"].includes(queue)
                  ? workflowRows
                  : [];
            const rows = candidates.filter(
              (row) =>
                url.searchParams.get("branchId") === "1" &&
                (!url.searchParams.get("search") ||
                  row.title.includes(url.searchParams.get("search"))),
            );
            json = { items: rows, total: rows.length, page: 1, pageSize: 100 };
          } else if (path === "requests/51" || path === "work/51") {
            const request = workflowRows.find(row => row.workId === 51);
            json = path === "requests/51"
              ? { request, items: [], actions: ["claim"], history: [] }
              : { work: { fields: { ...request, kind: "INTERNAL_REQUEST" } }, assignments: [], events: [] };
          } else if (path === "work/51/related") {
            json = [];
          } else if (path === "work" && url.searchParams.get("kind") === "INTERNAL_REQUEST") {
            const items = workflowRows.map(row => ({ fields: { ...row, kind: "INTERNAL_REQUEST" } }));
            json = { items, total: items.length, page: 1, pageSize: 100 };
          } else if (path === "documents") {
            assert.equal(url.searchParams.get("kind"), "MATERIAL_REQUEST");
            const rows = state.documents.filter(
              (row) =>
                row.branchId === Number(url.searchParams.get("branchId")) &&
                (!url.searchParams.get("search") ||
                  `${row.documentNo} ${row.reason}`.includes(
                    url.searchParams.get("search"),
                  )),
            );
            const pageNumber = Number(url.searchParams.get("page") || 1),
              pageSize = Number(url.searchParams.get("pageSize") || 25);
            json = {
              items: rows
                .slice((pageNumber - 1) * pageSize, pageNumber * pageSize)
                .map(resource),
              total: rows.length,
              page: pageNumber,
              pageSize,
            };
            if (state.holdBranch && url.searchParams.get("branchId") === "2")
              await new Promise((resolve) => {
                state.releaseBranch = resolve;
              });
          } else if (/^documents\/\d+$/.test(path)) {
            const row = state.documents.find(
              (row) => row.documentId === Number(path.split("/")[1]),
            );
            assert.ok(
              row,
              "detail resolves the document id, not its source work id",
            );
            const issued = row.status === "FULLY_ISSUED";
            const lines = hasLines ? [requestLine] : [];
            const approved = issued || row.status === "APPROVED" ? 3 : null;
            json = {
              document: resource({
                ...row,
                branchId: detailBranchId ?? row.branchId,
              }),
              canApprove,
              canApproveAndIssue:
                canApproveAndIssue && row.status === "PENDING_APPROVAL",
              inventory: {
                canApprove: false,
                canReject: false,
                children: [],
                derivations: [],
                lines: lines.map(({ lineId }) => ({
                  lineId,
                  name: "Bóng đèn",
                  code: "BULB-TEST-8",
                  availableQty: 2,
                  unit: "cái",
                  remaining: {},
                })),
              },
              transfer: null,
              lines: lines.map((line) => ({
                type: "InventoryDocumentLine",
                fields: { ...line, approvedQty: approved },
              })),
              fulfillment: lines.map(({ lineId, conversionFactor }) => ({
                type: "VMaterialFulfillment",
                fields: {
                  lineId,
                  issuedBaseQty: issued ? 3 * conversionFactor : 0,
                  missingBaseQty: issued ? 0 : (approved ?? 0) * conversionFactor,
                },
              })),
              events: [],
            };
          } else if (
            route.request().method() === "POST" &&
            /^documents\/\d+\/actions\/(approve-and-issue|reject)$/.test(path)
          ) {
            const [, id, , action] = path.split("/");
            const row = state.documents.find(
              (d) => d.documentId === Number(id),
            );
            assert.equal(row?.status, "PENDING_APPROVAL");
            if (issueError && action === "approve-and-issue")
              return route.fulfill({
                status: issueError.status,
                json: { title: issueError.code },
              });
            row.status = action === "reject" ? "REJECTED" : "FULLY_ISSUED";
            if (action === "reject")
              row.reason = route.request().postDataJSON().reason;
            row.rowVersion = "AAAAAAAAAAI=";
            json = resource(row);
          } else if (path === "workspace/options")
            json = {
              warehouses: [],
              users: [],
              departments: [],
              references: [],
              items: [],
              rooms: [],
            };
          else {
            unexpected.push(path);
            return route.fulfill({
              status: 404,
              json: { title: "UNEXPECTED_TEST_API" },
            });
          }
          await route.fulfill({ json }).catch(() => {});
        });
        const hash = requestHash || (documentList ? "#documents?kind=MATERIAL_REQUEST" : "#requests?tab=inbox");
        await page.goto("https://material-inbox.test/" + hash);
        await page.addScriptTag({ content: result.outputFiles[0].text });
        if (!requestHash) await expect(
          documentList ? page.getByLabel("Tìm yêu cầu vật tư") : page.getByRole("navigation", { name: "Trạng thái xử lý" }),
        ).toBeVisible();
        return { page, state, calls, errors, unexpected };
      }
      const row = (page, text) =>
        page
          .locator("tr.request-row")
          .filter({ hasText: text.replace("MR-TEST-", "Vật tư bảo trì ") });
      const queue = (page, label) =>
        page
          .getByRole("navigation", { name: "Trạng thái xử lý" })
          .getByRole("button", { name: label, exact: true })
          .click();

      const writes = (calls) => calls.filter((call) => call.method !== "GET");
      const decisions = (drawer) =>
        drawer.getByRole("button", { name: /^(Duyệt|Từ chối)/i });

      await t.test("pending maintenance request shows its original quantity before approval", async () => {
        const request = document(79);
        const { page, calls, errors } = await open({
          documents: [request],
          requestLine: { lineId: 7, itemId: 8, requestedQty: null, actualQty: 5, conversionFactor: 12 },
        });
        try {
          await row(page, request.documentNo).getByRole("button", { name: "Chi tiết", exact: true }).click();
          const drawer = page.locator("dialog.inventory-document");
          await expect(drawer.locator('td[data-label="Số lượng"]')).toHaveText("5");
          await expect(drawer.getByRole("cell", { name: "0 / 5" })).toBeVisible();
          assert.deepEqual(writes(calls), []);
          assert.deepEqual(errors, []);
        } finally {
          await page.close();
        }
      });

      for (const { action, issueError, expected } of [
        { action: "approve-and-issue", expected: /đã cấp đủ/i },
        { action: "reject", expected: /từ chối/i },
        {
          action: "approve-and-issue",
          issueError: {
            status: 409,
            code: "STOCK_INSUFFICIENT",
            message: /không đủ|thiếu/i,
          },
          expected: /chờ duyệt/i,
        },
        {
          action: "approve-and-issue",
          issueError: {
            status: 403,
            code: "ACTIVE_SHIFT_REQUIRED",
            message: /kho chưa bị trừ.*Thủ kho.*nhân viên/i,
          },
          expected: /chờ duyệt/i,
        },
      ]) {
        await t.test(
          `storekeeper ${action} ${issueError?.code ?? "updates the drawer and inbox"}`,
          async () => {
            const reject = action === "reject";
            const request = document(81);
            const { rowVersion } = request;
            const { page, calls, errors, unexpected } = await open({
              documents: [request],
              permissions: reject
                ? grants.filter((code) => code !== "STOCK_ISSUE_POST")
                : grants,
              canApprove: true,
              canApproveAndIssue: !reject,
              issueError,
            });
            try {
              await row(page, request.documentNo).getByRole("button", { name: "Chi tiết", exact: true }).click();
              const drawer = page.locator("dialog.inventory-document");
              await expect(drawer.getByText("Bóng đèn")).toBeVisible();
              await expect(drawer.locator(".badge")).toHaveText(/chờ duyệt/i);
              const approve = drawer.getByRole("button", { name: /^Duyệt/i });
              const decline = drawer.getByRole("button", { name: /^Từ chối/i });
              await expect(decline).toBeVisible();
              await expect(approve).toHaveCount(reject ? 0 : 1);
              await (reject ? decline : approve).click();
              const popup = page.locator("dialog.confirmation-popup");
              await expect(popup).toBeVisible();
              const confirm = popup.getByRole("button", { name: /xác nhận/i });
              const reason = "Không đúng loại vật tư";
              if (reject) {
                const input = popup.getByRole("textbox");
                for (const blank of ["", "   "]) {
                  await input.fill(blank);
                  await expect(confirm).toBeDisabled();
                }
                await input.fill(reason);
              } else {
                await expect(popup).toContainText(/trừ tồn|xuất kho/i);
                await expect(popup).toContainText("Kho còn 2 cái có thể cấp");
              }
              assert.deepEqual(writes(calls), []);
              await confirm.click();
              if (issueError) {
                await expect(page.getByRole("alert")).toContainText(
                  issueError.message,
                );
                await expect(drawer.getByRole("status")).toHaveCount(0);
                if (await popup.isVisible()) await page.keyboard.press("Escape");
                await expect(approve).toBeEnabled();
              } else {
                await expect(drawer.getByRole("status")).toContainText(
                  reject ? /từ chối/i : /xuất|trừ tồn/i,
                );
                await expect(popup).toHaveCount(0);
                await expect(decisions(drawer)).toHaveCount(0);
                if (!reject)
                  await expect(
                    drawer.getByRole("cell", { name: "3 / 0" }),
                  ).toBeVisible();
              }
              await expect(drawer.locator(".badge").first()).toHaveText(
                expected,
              );
              const mutations = writes(calls);
              assert.equal(mutations.length, 1);
              const [mutation] = mutations;
              assert.equal(mutation.method, "POST");
              assert.equal(mutation.path, `documents/81/actions/${action}`);
              assert.equal(mutation.body.rowVersion, rowVersion);
              assert.match(
                mutation.body.operationKey,
                /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i,
              );
              if (reject) assert.equal(mutation.body.reason, reason);
              if (!issueError) {
                const refreshed = calls.slice(calls.indexOf(mutation) + 1);
                assert.ok(
                  refreshed.some((call) => call.path === "documents/81"),
                );
                assert.ok(
                  refreshed.some(
                    (call) =>
                      call.path === "documents" && call.query.branchId === "1",
                  ),
                );
              }
              await page.keyboard.press("Escape");
              await page.getByRole("button", { name: "Xem đơn" }).click();
              await expect(
                row(page, request.reason).locator(".request-status"),
              ).toHaveText(expected);
              await queue(page, "Cần xử lý");
              await expect(row(page, workflow.title)).toBeVisible();
              await expect(row(page, request.reason)).toHaveCount(
                issueError ? 1 : 0,
              );
              assert.deepEqual(unexpected, []);
              assert.deepEqual(errors, []);
            } finally {
              await page.close();
            }
          },
        );
      }

      for (const [scenario, request, options] of [
        [
          "missing capability",
          document(82),
          { canApprove: false, canApproveAndIssue: false },
        ],
        [
          "own request",
          document(83, "PENDING_APPROVAL", { createdBy: 11 }),
          {},
        ],
        ["already approved", document(84, "APPROVED"), {}],
        [
          "an approved request on the staff screen",
          document(88, "APPROVED", { createdBy: 11 }),
          {
            role: "HK_STAFF",
            permissions: ["MR_VIEW", "MR_CREATE"],
            canApprove: false,
            canApproveAndIssue: false,
            requestLine: { lineId: 5, itemId: 8, requestedQty: 5, conversionFactor: 12 },
          },
        ],
        ["no lines", document(85), { hasLines: false }],
        ["another branch", document(86), { detailBranchId: 2 }],
        [
          "a staff member viewing their submitted request",
          document(87, "PENDING_APPROVAL", { createdBy: 11 }),
          {
            role: "HK_STAFF",
            permissions: ["MR_VIEW", "MR_CREATE"],
            canApprove: false,
            canApproveAndIssue: false,
          },
        ],
      ]) {
        await t.test(`no storekeeper decision for ${scenario}`, async () => {
          const { page, calls, errors, unexpected } = await open({
            documents: [request],
            documentList: options.role === "HK_STAFF",
            canApprove: true,
            canApproveAndIssue: true,
            ...options,
          });
          try {
            const entry = options.role === "HK_STAFF"
              ? page.locator("tbody tr").filter({ hasText: request.reason })
              : row(page, request.documentNo);
            await entry.getByRole("button", { name: "Chi tiết", exact: true }).click();
            const drawer = page.getByRole("dialog", { name: "Yêu cầu vật tư", exact: true });
            const approved = request.status === "APPROVED";
            const status = drawer.locator(".badge").first();
            await expect(status).toHaveText(approved ? "Đã duyệt" : "Chờ duyệt");
            await expect(status).toHaveCSS("background-color", approved ? "rgb(187, 247, 200)" : "rgb(255, 244, 154)");
            await expect(drawer).not.toContainText(request.documentNo);
            await expect(drawer).not.toContainText(request.reason);
            await expect(drawer).not.toContainText(/BULB-TEST-8|đơn vị gốc|Lịch sử|#\d+/);
            await expect(drawer.getByRole("button", { name: /^Hủy/ })).toHaveCount(0);
            await expect(drawer.getByRole("columnheader", { name: /Đã duyệt|Được duyệt/ })).toHaveCount(0);
            if (options.hasLines !== false) await expect(drawer.getByText("Bóng đèn")).toBeVisible();
            if (options.role === "HK_STAFF") {
              for (const sheet of ["compact", "task-ux", "inventory", "responsive", "requests"]) {
                await page.addStyleTag({ content: readFileSync(new URL(`../src/compact/${sheet}.css`, import.meta.url), "utf8") });
              }
              await page.setViewportSize({ width: approved ? 1280 : 320, height: 800 });
              await expect(drawer.getByRole("columnheader")).toHaveText(["Vật tư", "Số lượng", "Đã cấp", "Còn thiếu"]);
              await expect(drawer.getByRole("columnheader").first()).toBeVisible();
              await expect(drawer.getByRole("table")).toHaveCSS("display", "table");
              assert.ok(await drawer.locator(".table-scroll").evaluate(el => el.scrollWidth <= el.clientWidth));
              await expect(drawer.locator("td")).toHaveText(["Bóng đèn", approved ? "5" : "3", "0", "3"]);
            }
            await expect(decisions(drawer)).toHaveCount(0);
            assert.deepEqual(writes(calls), []);
            assert.deepEqual(unexpected, []);
            assert.deepEqual(errors, []);
          } finally {
            await page.close();
          }
        });
      }

      await t.test("one submission keeps separate actions and hides technical numbers", async () => {
        const {page, errors} = await open({
          documents: [
            document(61, "PENDING_APPROVAL", {
              documentNo: "aa11".repeat(8),
              requester: "Ngọc",
              shiftName: "Ca sáng",
              submission: [
                { resource: "document", id: 61 },
                { resource: "work", id: 51, documentId: 62 },
              ],
            }),
            document(62, "PENDING_APPROVAL", {
              submission: [{ resource: "work", id: 51, documentId: 62 }],
            }),
          ],
          workflowRows: [{
            workId: 51, branchId: 1, createdBy: 21, requestType: "GENERAL_INTERNAL_REQUEST",
            title: "Phối hợp bàn giao", status: "PENDING_ACCEPTANCE", structured: false,
          }],
        });
        try {
          const grouped = page.locator("tr.request-row");
          await expect(grouped).toHaveCount(1);
          await expect(grouped.locator(".request-title")).toHaveCount(3);
          await expect(grouped.getByRole("button", { name: "Chi tiết", exact: true })).toHaveCount(3);
          await expect(grouped).toContainText("Chờ nhận");
          await expect(grouped).toContainText("Ngọc · Ca sáng");
          assert.equal(((await grouped.textContent()).match(/#61/g) || []).length, 1);
          await expect(grouped).not.toContainText("aa11".repeat(8));
          assert.deepEqual(errors, []);
        } finally {
          await page.close();
        }
      });

      await t.test("linen handover work is hidden even during search while both documents and unrelated requests stay visible", async () => {
        const title = "Yêu cầu đồ vải — phối hợp bàn giao";
        const submission = [
          { purpose: "CONSUMABLE", resource: "document", id: 61 },
          { purpose: "LINEN", resource: "work", id: 51, documentId: 62 },
        ];
        const { page, errors } = await open({
          documents: [document(61, "FULLY_ISSUED", { submission }), document(62, "FULLY_ISSUED")],
          workflowRows: [51, 52].map(workId => ({
            workId, title, branchId: 1, createdBy: 21, requestType: "GENERAL_INTERNAL_REQUEST",
            status: "PENDING_ACCEPTANCE", structured: false,
          })),
        });
        try {
          const group = page.locator("tr.request-row").filter({ hasText: "MR-TEST-61" });
          await expect(group.getByRole("button", { name: "Chi tiết", exact: true })).toHaveCount(2);
          await expect(group.getByRole("button", { name: /Vật tư bảo trì 62/ })).toBeVisible();
          await expect(group).not.toContainText(title);
          await expect(group).not.toContainText("Còn việc phối hợp");
          await page.getByPlaceholder("Tên yêu cầu…").fill(title);
          await expect(page.locator("tr.request-row")).toHaveCount(1);
          await expect(page.locator("tr.request-row")).toContainText(title);
          await page.getByLabel("Nhóm đơn").selectOption("ordinary");
          await expect(page.locator("tbody tr").filter({ hasText: title })).toHaveCount(1);
          await expect(page.locator("tbody tr").filter({ hasText: title }).getByRole("button", { name: "Chi tiết" })).toBeVisible();
          await expect(page.locator(".pager")).toContainText("1–1 / 1");
          assert.deepEqual(errors, []);
        } finally { await page.close(); }
      });

      await t.test("old linen notification links cannot open the work or request dialog", async () => {
        const submission = [{ purpose: "LINEN", resource: "work", id: 51, documentId: 62 }];
        for (const [requestHash, path] of [
          ["#requests?tab=inbox&id=51", "requests/51"],
          ["#requests?tab=ordinary&id=51&legacy=1", "work/51"],
        ]) {
          const { page, calls, errors } = await open({
            requestHash, documents: [document(62, "PENDING_APPROVAL", { submission })],
            workflowRows: [{
              workId: 51, branchId: 1, createdBy: 21, requestType: "GENERAL_INTERNAL_REQUEST",
              title: "Yêu cầu đồ vải — phối hợp bàn giao", status: "PENDING_ACCEPTANCE", structured: false,
            }],
          });
          try {
            await expect.poll(() => calls.some(call => call.path === path)).toBe(true);
            await expect.poll(() => calls.some(call => call.path === "documents")).toBe(true);
            await expect(page.getByRole("dialog")).toHaveCount(0);
            await expect(page.getByRole("button", { name: "Nhận việc" })).toHaveCount(0);
            assert.deepEqual(writes(calls), []);
            assert.deepEqual(errors, []);
          } finally { await page.close(); }
        }
      });

      await t.test("legacy submission hides only linked linen work and opens the second document on mobile", async () => {
        const submission = [{ resource: "document", id: 61 }, { resource: "work", id: 51, documentId: 62 }];
        const { page, calls, errors } = await open({
          role: "MAINTENANCE_STAFF",
          permissions: ["IR_VIEW", "MR_VIEW", "MR_CREATE"],
          documents: [document(61, "FULLY_ISSUED", { createdBy: 11, submission }), document(62, "FULLY_ISSUED", { createdBy: 11 })],
          workflowRows: [{
            workId: 51, branchId: 1, createdBy: 11, requestType: "GENERAL_INTERNAL_REQUEST",
            title: "Yêu cầu đồ vải — phối hợp bàn giao", status: "PENDING_ACCEPTANCE", structured: false,
          }],
        });
        try {
          await page.setViewportSize({ width: 375, height: 800 });
          for (const sheet of ["compact", "task-ux", "inventory", "responsive", "requests"]) {
            await page.addStyleTag({ content: readFileSync(new URL(`../src/compact/${sheet}.css`, import.meta.url), "utf8") });
          }
          await queue(page, "Tất cả");
          const group = page.locator("tr.request-row");
          await expect(group).toHaveCount(1);
          await expect(group).not.toContainText(/phối hợp|Chờ nhận/i);
          await expect(group.getByRole("button", { name: "Chi tiết", exact: true })).toHaveCount(2);
          await expect(group.locator(".request-detail button")).toBeInViewport();
          assert.ok(await group.evaluate(el => el.scrollWidth <= el.clientWidth));
          await group.locator(".request-member").filter({ hasText: "Vật tư bảo trì 62" }).getByRole("button", { name: "Chi tiết" }).click();
          await expect(page.getByRole("dialog")).toBeVisible();
          assert.ok(calls.some(call => call.path === "documents/62"));
          assert.deepEqual(writes(calls), []);
          assert.deepEqual(errors, []);
        } finally { await page.close(); }
      });

      await t.test("pending child drives the submission status and shows its requester once", async () => {
        const submission = [{ resource: "document", id: 61 }, { resource: "work", id: 51, documentId: 62 }];
        const details = { requester: "Ngọc", shiftName: "Ca sáng", submission };
        const { page, errors } = await open({
          includeWorkflow: false,
          documents: [document(61, "FULLY_ISSUED", details), document(62, "PENDING_APPROVAL", details)],
        });
        try {
          const group = page.locator("tr.request-row");
          await expect(group).toHaveCount(1);
          await expect(group.getByRole("button").first()).toContainText("MR-TEST-62");
          await expect(group.locator(".request-status")).toHaveText("Chờ duyệt (1/2 phiếu)");
          assert.equal(((await group.textContent()).match(/Ngọc/g) || []).length, 1);
          assert.deepEqual(errors, []);
        } finally { await page.close(); }
      });

      await t.test(
        "fresh, refreshed, own and terminal queues; distinct ids; existing fulfillment screen",
        async () => {
          const { page, state, calls, errors, unexpected } = await open({
            documents: [
              document(41),
              document(42, "APPROVED"),
              document(43, "PARTIALLY_ISSUED"),
              document(44, "FULLY_ISSUED"),
              document(45, "REMAINDER_CLOSED"),
              document(46, "REJECTED"),
              document(47, "CANCELLED"),
              document(48, "PENDING_APPROVAL", { createdBy: 11 }),
            ],
          });
          try {
            await expect(row(page, "MR-TEST-41")).toBeVisible();
            await expect(row(page, workflow.title)).toBeVisible();
            assert.equal(
              calls.filter((call) => /^documents\/\d+$/.test(call.path)).length,
              0,
            );
            await queue(page, "Cần xử lý");
            for (const id of [41, 42, 43])
              await expect(row(page, `MR-TEST-${id}`)).toBeVisible();
            for (const id of [44, 45, 46, 47, 48])
              await expect(row(page, `MR-TEST-${id}`)).toHaveCount(0);
            state.documents.push(document(49));
            await page.evaluate(() =>
              window.dispatchEvent(new Event("compact:notification-change")),
            );
            await expect(row(page, "MR-TEST-49")).toBeVisible();
            assert.equal(
              calls.filter((call) => /^documents\/\d+$/.test(call.path)).length,
              0,
            );
            assert.equal(
              calls.filter((call) => call.method !== "GET").length,
              0,
            );
            await queue(page, "Đã gửi");
            await expect(row(page, "MR-TEST-48")).toBeVisible();
            await expect(row(page, "MR-TEST-41")).toHaveCount(0);
            await queue(page, "Hoàn thành");
            for (const id of [44, 45])
              await expect(row(page, `MR-TEST-${id}`)).toBeVisible();
            await expect(row(page, "MR-TEST-42")).toHaveCount(0);
            await queue(page, "Từ chối");
            for (const id of [46, 47])
              await expect(row(page, `MR-TEST-${id}`)).toBeVisible();
            await queue(page, "Tất cả");
            await row(page, "MR-TEST-41").getByRole("button", { name: "Chi tiết", exact: true }).click();
            await expect(page.getByRole("dialog")).toBeVisible();
            await expect
              .poll(() => calls.some((call) => call.path === "documents/41"))
              .toBe(true);
            assert.equal(
              calls.filter(
                (call) =>
                  call.path === "requests/41" || call.path === "documents/701",
              ).length,
              0,
            );
            assert.match(await page.evaluate(() => location.hash), /id=41/);
            assert.deepEqual(unexpected, []);
            assert.deepEqual(errors, []);
          } finally {
            await page.close();
          }
        },
      );

      await t.test(
        "a material document cannot bypass its workflow handler through queue or search filters",
        async () => {
          const claimed = {
            ...workflow,
            workId: 91,
            requestType: "ROOM_DURABLE_ITEM_MISSING",
            title: "Thay vật dụng đã có người xử lý",
            status: "ACCEPTED",
            handlerUserId: 22,
          };
          const { page, errors, unexpected } = await open({
            workflowRows: [claimed],
            actionWorkflowRows: [],
            documents: [
              document(91, "APPROVED", { sourceWorkId: 91 }),
              document(92, "APPROVED"),
            ],
          });
          try {
            await expect(row(page, claimed.title)).toBeVisible();
            await expect(row(page, "MR-TEST-91")).toHaveCount(0);
            await queue(page, "Cần xử lý");
            await expect(row(page, "MR-TEST-92")).toBeVisible();
            await expect(row(page, claimed.title)).toHaveCount(0);
            await expect(row(page, "MR-TEST-91")).toHaveCount(0);
            await queue(page, "Tất cả");
            await page
              .getByPlaceholder("Tên yêu cầu…")
              .fill("Vật tư bảo trì 91");
            await expect(
              page.getByText("Chưa có yêu cầu trong phạm vi đã chọn.", {
                exact: true,
              }),
            ).toBeVisible();
            await expect(row(page, "MR-TEST-91")).toHaveCount(0);
            assert.deepEqual(unexpected, []);
            assert.deepEqual(errors, []);
          } finally {
            await page.close();
          }
        },
      );

      await t.test(
        "reads beyond 100 documents and clears previous branch while the next response is pending",
        async () => {
          const { page, state, calls, errors, unexpected } = await open({
            includeWorkflow: false,
            documents: [
              ...Array.from({ length: 101 }, (_, index) =>
                document(1000 + index),
              ),
              document(2001, "PENDING_APPROVAL", { branchId: 2 }),
            ],
          });
          try {
            await expect(
              page.getByText("101 yêu cầu · Trang 1/5", { exact: true }),
            ).toBeVisible();
            assert.ok(
              calls.some(
                (call) =>
                  call.path === "documents" &&
                  call.query.page === "2" &&
                  call.query.pageSize === "100",
              ),
            );
            for (let index = 0; index < 4; index++)
              await page
                .getByRole("button", { name: "Tiếp", exact: true })
                .click();
            await expect(row(page, "MR-TEST-1100")).toBeVisible();
            state.holdBranch = true;
            await page.getByRole("button", { name: "Switch branch" }).click();
            await expect
              .poll(() => typeof state.releaseBranch)
              .toBe("function");
            await expect(page.locator("tr.request-row")).toHaveCount(0);
            state.releaseBranch();
            await expect(row(page, "MR-TEST-2001")).toBeVisible();
            await expect(row(page, "MR-TEST-1100")).toHaveCount(0);
            assert.deepEqual(unexpected, []);
            assert.deepEqual(errors, []);
          } finally {
            state.releaseBranch?.();
            await page.close();
          }
        },
      );

      await t.test("issue-only storekeepers review waiting and partial initial requests within their branch", async () => {
        const initial = { initial: true, sourceWorkId: null };
        const { page, errors, unexpected } = await open({
          permissions: ["MR_VIEW", "INVENTORY_VIEW", "MR_FULFILL", "STOCK_ISSUE_POST"],
          documents: [
            document(101, "PENDING_APPROVAL", initial),
            document(102, "APPROVED", initial),
            document(103, "PARTIALLY_ISSUED", initial),
            document(104, "APPROVED"),
            document(105, "PARTIALLY_ISSUED", { ...initial, branchId: 2 }),
          ],
        });
        try {
          const review = page.getByRole("button", { name: "Duyệt đơn", exact: true });
          await expect(review).toBeVisible();
          await review.click();
          await expect(row(page, "MR-TEST-102")).toContainText("Chờ cấp đồ");
          await expect(row(page, "MR-TEST-103")).toContainText("Đã cấp một phần");
          await expect(page.locator("tr.request-row")).toHaveCount(2);
          await page.getByRole("button", { name: "Switch branch" }).click();
          await expect(row(page, "MR-TEST-105")).toBeVisible();
          await expect(page.locator("tr.request-row")).toHaveCount(1);
          assert.deepEqual(unexpected, []);
          assert.deepEqual(errors, []);
        } finally {
          await page.close();
        }
      });

      await t.test("review keeps initial requests until issued and excludes ordinary approvals", async () => {
        const kit = document(15, "APPROVED", { initial: true, sourceWorkId: null });
        const { page, calls, errors } = await open({
          permissions: [...grants, "IR_CREATE"],
          documents: [
            document(10),
            document(12, "PENDING_APPROVAL", { createdBy: 11 }),
            document(13, "APPROVED"),
            document(14, "FULLY_ISSUED"),
            kit,
            document(16, "APPROVED", { initial: true, closedAt: "2026-12-28T08:00:00Z" }),
          ],
        });
        try {
          const tabs = page.getByRole("navigation", { name: "Yêu cầu nội bộ" });
          await expect(tabs.getByRole("button")).toHaveText(["Xem đơn", "Tạo đơn", "Duyệt đơn"]);
          await tabs.getByRole("button", { name: "Duyệt đơn" }).click();
          await expect(row(page, "MR-TEST-10")).toBeVisible();
          await expect(row(page, kit.documentNo)).toContainText("Chờ cấp đồ");
          await expect(page.locator("tr.request-row")).toHaveCount(2);
          kit.status = "PARTIALLY_ISSUED";
          await page.evaluate(() => window.dispatchEvent(new Event("compact:materials-changed")));
          await expect(row(page, kit.documentNo)).toContainText("Đã cấp một phần");
          kit.status = "FULLY_ISSUED";
          await page.evaluate(() => window.dispatchEvent(new Event("compact:materials-changed")));
          await expect(row(page, kit.documentNo)).toHaveCount(0);
          await expect(page.locator("tr.request-row")).toHaveCount(1);
          assert.ok(calls.some((call) => call.path === "requests" && call.query.queue === "action"));
          await row(page, "MR-TEST-10").getByRole("button", { name: "Chi tiết", exact: true }).click();
          await expect(page.getByRole("dialog")).toBeVisible();
          assert.ok(calls.some(call => call.path === "documents/10"));
          await page.keyboard.press("Escape");
          await tabs.getByRole("button", { name: "Xem đơn" }).click();
          await expect(row(page, "MR-TEST-14")).toBeVisible();
          assert.deepEqual(errors, []);
        } finally {
          await page.close();
        }
      });

      await t.test(
        "maintenance staff with MR_VIEW and MR_CREATE can correct their requests without IR_VIEW",
        async () => {
          const { page, calls, errors, unexpected } = await open({
            role: "MAINTENANCE_STAFF",
            includeWorkflow: false,
            permissions: ["MR_VIEW", "MR_CREATE"],
            documents: [
              document(61, "NEEDS_INFORMATION", { createdBy: 11 }),
              document(62, "NEEDS_INFORMATION"),
              document(63, "PENDING_APPROVAL"),
            ],
          });
          try {
            await expect(page.getByRole("navigation", { name: "Yêu cầu nội bộ" }).getByRole("button")).toHaveText(["Xem đơn", "Tạo đơn"]);
            await expect(row(page, "MR-TEST-61")).toBeVisible();
            await queue(page, "Cần xử lý");
            await expect(row(page, "MR-TEST-61")).toBeVisible();
            await expect(row(page, "MR-TEST-62")).toHaveCount(0);
            await expect(row(page, "MR-TEST-63")).toHaveCount(0);
            await row(page, "MR-TEST-61").getByRole("button", { name: "Chi tiết", exact: true }).click();
            await expect(page.getByRole("dialog")).toBeVisible();
            await expect(
              page.getByRole("button", { name: "Gửi duyệt", exact: true }),
            ).toBeVisible();
            assert.ok(calls.some((call) => call.path === "documents/61"));
            assert.equal(
              calls.filter((call) => call.path.startsWith("requests")).length,
              0,
            );
            assert.deepEqual(unexpected, []);
            assert.deepEqual(errors, []);
          } finally {
            await page.close();
          }
        },
      );

      await t.test(
        "missing MR_VIEW never requests documents and keeps the existing inbox",
        async () => {
          const { page, calls, errors, unexpected } = await open({
            permissions: ["IR_VIEW"],
          });
          try {
            await expect(row(page, workflow.title)).toBeVisible();
            await expect(page.getByRole("navigation", { name: "Yêu cầu nội bộ" }).getByRole("button")).toHaveText(["Xem đơn"]);
            await page.evaluate(() =>
              window.dispatchEvent(new Event("compact:notification-change")),
            );
            await queue(page, "Cần xử lý");
            await expect(row(page, workflow.title)).toBeVisible();
            assert.equal(
              calls.filter((call) => call.path.startsWith("documents")).length,
              0,
            );
            assert.deepEqual(unexpected, []);
            assert.deepEqual(errors, []);
          } finally {
            await page.close();
          }
        },
      );
    } finally {
      await browser.close();
      stop();
    }
  },
);
