import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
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
        function Harness() { const {setBranch} = useAuth(); return <><button onClick={() => setBranch(2)}>Switch branch</button><Requests /></>; }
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
            json = {
              document: resource(row),
              canApprove: true,
              inventory: null,
              transfer: null,
              lines: [],
              fulfillment: [],
              events: [],
            };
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
        await page.goto("https://material-inbox.test/#requests?tab=inbox");
        await page.addScriptTag({ content: result.outputFiles[0].text });
        await expect(
          page.getByRole("navigation", { name: "Trạng thái xử lý" }),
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
            await row(page, "MR-TEST-41").getByRole("button").click();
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

      await t.test(
        "MR_VIEW without IR_VIEW supports own corrections and opens the non-storekeeper document screen",
        async () => {
          const { page, calls, errors, unexpected } = await open({
            role: "HK_STAFF",
            includeWorkflow: false,
            permissions: ["MR_VIEW", "MR_CREATE"],
            documents: [
              document(61, "NEEDS_INFORMATION", { createdBy: 11 }),
              document(62, "NEEDS_INFORMATION"),
              document(63, "PENDING_APPROVAL"),
            ],
          });
          try {
            await expect(row(page, "MR-TEST-61")).toBeVisible();
            await queue(page, "Cần xử lý");
            await expect(row(page, "MR-TEST-61")).toBeVisible();
            await expect(row(page, "MR-TEST-62")).toHaveCount(0);
            await expect(row(page, "MR-TEST-63")).toHaveCount(0);
            await row(page, "MR-TEST-61").getByRole("button").click();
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
