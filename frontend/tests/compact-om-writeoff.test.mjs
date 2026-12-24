import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

const bundle = await build({
  stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import React from 'react';import {createRoot} from 'react-dom/client';
    import {Auth,useAuth} from './src/compact/auth';import Requests from './src/compact/requests';
    function App(){const {setBranch,can}=useAuth();return <><button onClick={()=>setBranch(2)}>Branch two</button>
      <output aria-label="Configuration access">{String(can('ROOM_SUPPLY_CONFIG',false))}</output><Requests/></>}
    createRoot(document.getElementById('root')).render(<Auth><App/></Auth>);` },
  bundle: true, write: false, outfile: "test.js", format: "iife", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
});

async function fixture(role = "OPERATION_MANAGER", hash = "#requests", rows, missingAssets) {
  const requests = [], writes = [], errors = [];
  const data = rows || [{ writeOffId: 21, name: "Khăn hỏng", quantity: 2, status: "PENDING", createdBy: 7, rowVersion: "v1", createdAt: "2026-12-05T01:00:00Z" }];
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({ headless: true, ...(existsSync(edge) ? { executablePath: edge } : {}) });
  const page = await browser.newPage();
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => sessionStorage.setItem("hotelops.compact.session", "fixture"));
  await page.route("**/*", route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname;
    if (req.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: '<html lang="vi"><meta charset="utf-8"><div id="root"></div></html>' });
    requests.push(path + url.search);
    if (path.endsWith("/auth/me")) return route.fulfill({ json: {
      user: { fields: { userId: 1, fullName: "OM fixture" } },
      branches: [{ branchId: 1, name: "One" }, { branchId: 2, name: "Two" }],
      roles: [{ code: role, branchId: 1 }], memberships: [],
      grants: ["IR_VIEW", "INVENTORY_VIEW", ...(missingAssets ? ["ASSET_MANAGE"] : []), ...(role === "STOREKEEPER" ? ["STOCK_ISSUE_POST"] : [])].map(code => ({ code, branchId: 1, dataScope: "BRANCH" })),
    } });
    if (req.method() === "POST") {
      writes.push({ path, body: req.postDataJSON() });
      const row = data.find(r => path.includes(`/${r.writeOffId}/`));
      if (path.endsWith("/decision")) row.status = req.postDataJSON().approve ? "APPROVED" : "REJECTED";
      if (path.endsWith("/confirm")) { row.physicallyApplied = true; row.canConfirm = false; }
      return route.fulfill({ json: { alreadyApplied: false } });
    }
    if (path.endsWith("/reusable-inventory/write-offs")) return route.fulfill({ json: data });
    if (path.endsWith("/reusable-inventory")) return route.fulfill({ json: { totals: [], positions: [] } });
    if (path.endsWith("/work/missing-asset-purchases")) return route.fulfill({ json: missingAssets });
    if (path.endsWith("/requests")) return route.fulfill({ json: { items: [], total: 0 } });
    return route.fulfill({ json: [] });
  });
  await page.goto(`http://localhost:4173/${hash}`);
  await page.addScriptTag({ content: bundle.outputFiles.find(file => file.path.endsWith(".js")).text });
  return { browser, page, requests, writes, errors };
}

for (const approve of [true, false]) {
  test(`OM without configuration grant can ${approve ? "approve" : "reject"} from request write-offs tab only`, async () => {
    const { browser, page, requests, writes, errors } = await fixture("OPERATION_MANAGER", "#requests", [
      { writeOffId: 20, name: "Ga giường", quantity: 1, status: "PENDING", createdBy: 7, rowVersion: "v0" },
      { writeOffId: 21, name: "Khăn hỏng", quantity: 2, status: "PENDING", createdBy: 7, rowVersion: "v1" },
    ]);
    try {
      const tabs = page.getByRole("navigation", { name: "Yêu cầu nội bộ" });
      await expect(tabs.getByRole("button")).toHaveText(["Xem đơn", "Duyệt đơn"]);
      await tabs.getByRole("button", { name: "Duyệt đơn" }).click();
      await page.getByRole("button", { name: "Ghi giảm · Khăn hỏng · 2" }).click();
      await expect(page.getByText("Ga giường", {exact: true})).toHaveCount(0);
      await expect(page.getByRole("button", { name: "Đề nghị ghi giảm", exact: true })).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByRole("button", { name: "Lịch sử luân chuyển" })).toHaveCount(0);
      await expect(page.getByLabel("Configuration access")).toHaveText("false");
      await expect(page.getByRole("button", { name: "Xác nhận xử lý thực tế" })).toHaveCount(0);
      await page.getByRole("button", { name: approve ? "Xác nhận" : "Từ chối", exact: true }).click();
      const dialog = page.getByRole("dialog");
      if (!approve) await dialog.locator('textarea[name="reason"]').fill("Cần kiểm kê lại số lượng hỏng");
      await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
      await expect.poll(() => writes.length).toBe(1);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(page.getByText(approve ? "Đã duyệt · Chờ thủ kho xử lý" : "Đã từ chối", { exact: true })).toBeVisible();
      assert.equal(writes[0].path, "/api/v2/reusable-inventory/write-offs/21/decision");
      assert.equal(writes[0].body.approve, approve);
      assert.equal(writes[0].body.rowVersion, "v1");
      assert.match(writes[0].body.operationKey, /^[0-9a-f-]{36}$/i);
      assert.ok(!requests.some(path => /\/history|\/destinations|\/confirm/.test(path)));
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}

test("OM inbox keeps approved disposal in progress until Storekeeper physical confirmation", async () => {
  const { browser, page, errors } = await fixture("OPERATION_MANAGER", "#requests", [
    { writeOffId: 21, name: "Chờ hủy", quantity: 2, status: "APPROVED", physicallyApplied: false },
    { writeOffId: 22, name: "Đã hủy", quantity: 1, status: "APPROVED", physicallyApplied: true },
  ]);
  try {
    await expect(page.getByText("Đã duyệt · Chờ thủ kho xử lý", { exact: true })).toBeVisible();
    await expect(page.getByText("Đã ghi giảm", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Đang xử lý", exact: true }).click();
    await expect(page.getByRole("button", { name: "Ghi giảm · Chờ hủy · 2", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ghi giảm · Đã hủy · 1", exact: true })).toHaveCount(0);
    await page.getByRole("button", { name: "Hoàn thành", exact: true }).click();
    await expect(page.getByRole("button", { name: "Ghi giảm · Đã hủy · 1", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ghi giảm · Chờ hủy · 2", exact: true })).toHaveCount(0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("OM write-off controls disappear when switching to branch without OM role", async () => {
  const { browser, page, requests, errors } = await fixture("OPERATION_MANAGER", "#requests?tab=write-offs");
  try {
    await expect(page.getByRole("button", { name: "Xác nhận", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Branch two" }).click();
    await expect(page.getByRole("option", { name: "Ghi giảm vật tư", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Xác nhận", exact: true })).toHaveCount(0);
    assert.ok(!requests.some(path => path.includes("write-offs?branchId=2")));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("unrelated role cannot open write-offs through a direct request tab", async () => {
  const { browser, page, requests, errors } = await fixture("HOUSEKEEPING_SUPERVISOR", "#requests?tab=write-offs");
  try {
    await expect(page.getByRole("button", { name: "Xem đơn", exact: true })).toBeVisible();
    await expect(page.getByRole("option", { name: "Ghi giảm vật tư", exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Xác nhận", exact: true })).toHaveCount(0);
    assert.ok(!requests.some(path => path.includes("reusable-inventory")));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("Storekeeper retains physical confirmation without OM decision controls", async () => {
  const { browser, page, writes, errors } = await fixture("STOREKEEPER", "#requests?tab=write-offs", [
    { writeOffId: 21, name: "Khăn hỏng", quantity: 2, status: "APPROVED", physicallyApplied: false, canConfirm: true, rowVersion: "v2" },
  ]);
  try {
    await page.getByRole("button", { name: "Xác nhận xử lý thực tế", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.locator('textarea[name="reason"]').fill("Đã xử lý thực tế");
    await dialog.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await expect.poll(() => writes.length).toBe(1);
    await expect(page.getByText("Đã ghi giảm", { exact: true })).toBeVisible();
    assert.equal(writes[0].path, "/api/v2/reusable-inventory/write-offs/21/confirm");
    await expect(page.getByRole("button", { name: "Từ chối", exact: true })).toHaveCount(0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("review respects missing asset purchase status and explicit decision restrictions", async () => {
  const status = "ROOM_ISSUE_ASSET_PURCHASE_REQUESTED";
  const { browser, page, errors } = await fixture("OPERATION_MANAGER", "#requests?tab=review", [], [
    { workId: 1, status, title: "Bổ sung tủ" },
    { workId: 2, status, title: "Bổ sung bàn", canDecide: false },
    { workId: 3, status: "ROOM_ISSUE_ASSET_PURCHASE_APPROVED", title: "Bổ sung ghế" },
  ]);
  try {
    await expect(page.locator("tr.request-row")).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Bổ sung tủ" })).toBeVisible();
    await page.getByRole("button", { name: "Xem đơn" }).click();
    await expect(page.locator("tr.request-row")).toHaveCount(3);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
