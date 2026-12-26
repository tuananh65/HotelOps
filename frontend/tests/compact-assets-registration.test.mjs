import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

const rooms = [
  { roomId: 4, code: "101", locationId: 10, roomTypeId: 20, departmentId: 3 },
  { roomId: 5, code: "102", locationId: 10, roomTypeId: 21, departmentId: 3 },
  { roomId: 6, code: "201", locationId: 11, roomTypeId: 20, departmentId: 3 },
];
async function fixture({ canManage = false, noOp = false, fail = 0, component = "asset-bulk-registration", width = 1200 } = {}) {
  const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: "tsx", contents:
    `import React from 'react';import {createRoot} from 'react-dom/client';import {Auth} from './src/compact/auth';import Form from './src/compact/${component}';createRoot(document.getElementById('root')).render(<Auth><Form branch={1} close={()=>{}} saved={()=>{}}/></Auth>);` },
    bundle: true, write: false, outfile: "test.js", format: "iife", jsx: "automatic", define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" } });
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({ headless: true, ...(existsSync(edge) ? { executablePath: edge } : {}) });
  const page = await browser.newPage({ viewport: { width, height: 850 } }), writes = [], previews = [], errors = [];
  page.setDefaultTimeout(5000);
  const types = [{ referenceId: 7, code: "TV", name: "Tivi", isActive: true }, { referenceId: 9, code: "OLD", name: "Loại đã ngừng", isActive: false }];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => sessionStorage.setItem("hotelops.compact.session", "test"));
  await page.route("**/*", async route => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (req.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: '<html lang="vi"><meta charset="utf-8"><div id="root"></div></html>' });
    if (path.endsWith("/auth/me")) return route.fulfill({ json: { user: { fields: { userId: 1 } }, branches: [{ branchId: 1 }], roles: [{ code: "OPERATION_MANAGER", branchId: 1 }], grants: ["ASSET_MANAGE", "ROOM_VIEW", "ASSET_VIEW"].map(code => ({ code, branchId: 1, dataScope: "BRANCH" })), memberships: [] } });
    if (path.endsWith("/assets/types")) return route.fulfill({ json: { canManage, scope: "GLOBAL", items: types } });
    if (path.endsWith("/assets/registration-options")) return route.fulfill({ json: { roomAccess: true, rooms, departments: [{ departmentId: 3, name: "Buồng phòng" }], locations: [{ locationId: 10, kind: "FLOOR", name: "Tầng 1" }, { locationId: 11, kind: "FLOOR", name: "Tầng 2" }], roomTypes: [{ roomTypeId: 20, name: "Đơn" }, { roomTypeId: 21, name: "Đôi" }] } });
    if (path.endsWith("/catalog/references") && req.method() === "POST") { const row = { referenceId: 15, ...req.postDataJSON().fields }; types.push(row); writes.push({ path, data: req.postDataJSON() }); return route.fulfill({ json: { fields: row } }); }
    if (path.endsWith("/assets/registration-preview")) {
      const p = req.postDataJSON(); previews.push(p); const type = types.find(t => t.referenceId === p.assetTypeId);
      const rows = p.roomIds.map(id => { const room = rooms.find(r => r.roomId === id), add = noOp ? 0 : p.quantity;
        return { roomId: id, roomCode: room.code, department: "Buồng phòng", name: p.name || type.name, existing: noOp ? 2 : 0, add, after: noOp ? 2 : add, codes: Array.from({ length: add }, (_, i) => `TS-DVBV-P${room.code}-${type.code}-0${i + 1}`) }; });
      return route.fulfill({ json: { version: "reviewed-v1", typeName: type.name, condition: p.condition, rooms: rows, total: rows.reduce((sum, r) => sum + r.add, 0), selectedRooms: rows.length, roomsNeedingAssets: noOp ? 0 : rows.length, coveredRooms: noOp ? rows.length : 0 } });
    }
    if (path.endsWith("/assets/register")) {
      writes.push({ path, data: req.postDataJSON() });
      if (writes.filter(w => w.path.endsWith("/assets/register")).length === 1 && fail) return route.fulfill({ status: fail, json: { title: fail === 409 ? "ASSET_PREVIEW_CHANGED" : "UNAVAILABLE" } });
      await new Promise(resolve => setTimeout(resolve, 60));
      return route.fulfill({ json: { assetIds: [101], assetCodes: ["TS-DVBV-P101-TV-01"] } });
    }
    if (path.includes("/catalog/")) return route.fulfill({ json: { items: [], total: 0 } });
    return route.fulfill({ json: [] });
  });
  await page.goto("http://localhost:4173");
  await page.addStyleTag({ content: readFileSync("src/compact/compact.css", "utf8") });
  for (const file of bundle.outputFiles.filter(f => f.path.endsWith(".css"))) await page.addStyleTag({ content: file.text });
  await page.addScriptTag({ content: bundle.outputFiles.find(f => f.path.endsWith(".js")).text });
  return { browser, page, writes, previews, errors };
}
async function single(page) { await page.getByLabel("Loại tài sản", { exact: true }).selectOption("7"); await page.getByLabel("Phòng", { exact: true }).selectOption("4"); }

test("Asset unified modal generates name, preserves override and leaves optional metadata null", async () => {
  const f = await fixture(); try {
    await expect(f.page.getByRole("heading", { name: "Thêm tài sản cố định" })).toBeVisible(); await single(f.page);
    await expect(f.page.getByLabel("Tên tài sản", { exact: true })).toHaveValue("Tivi");
    await expect(f.page.getByLabel("Phòng", { exact: true })).toHaveValue("4");
    await expect(f.page.getByLabel("Tình trạng ban đầu")).toHaveValue("GOOD");
    await expect(f.page.getByLabel("Số sê-ri")).not.toBeVisible();
    await f.page.getByLabel("Tên tài sản", { exact: true }).fill("Thiết bị thực tế"); await f.page.getByLabel("Phòng", { exact: true }).selectOption("5");
    await expect(f.page.getByLabel("Tên tài sản", { exact: true })).toHaveValue("Thiết bị thực tế");
    await f.page.getByRole("button", { name: "Xem trước", exact: true }).click();
    await expect.poll(() => f.previews.length).toBe(1);
    assert.equal(f.previews[0].name, "Thiết bị thực tế"); assert.equal(f.previews[0].serialNumber, null); assert.equal(f.previews[0].purchasedOn, null);
    await expect(f.page.getByText("Buồng phòng", { exact: true })).toBeVisible(); assert.equal(f.writes.length, 0);
    await f.page.getByRole("button", { name: "Lưu tài sản", exact: true }).click(); await expect(f.page.getByRole("status")).toContainText("Đã ghi nhận 1 tài sản");
    assert.equal(f.writes.length, 1); assert.equal(f.writes[0].data.version, "reviewed-v1"); assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});
test("Asset inline dynamic type creation refreshes selection and preserves room and manual name", async () => {
  const f = await fixture({ canManage: true }); try {
    await single(f.page); await f.page.getByLabel("Tên tài sản", { exact: true }).fill("Tên riêng");
    await f.page.getByRole("button", { name: "+ Loại mới", exact: true }).click();
    await f.page.getByLabel("Tên loại tài sản", { exact: true }).fill("Đèn ngủ"); await expect(f.page.getByLabel("Mã loại tài sản", { exact: true })).toHaveValue("DN");
    await f.page.getByRole("button", { name: "Lưu loại tài sản", exact: true }).click();
    await expect(f.page.getByLabel("Loại tài sản", { exact: true })).toHaveValue("15"); await expect(f.page.getByLabel("Phòng", { exact: true })).toHaveValue("4");
    await expect(f.page.getByLabel("Tên tài sản", { exact: true })).toHaveValue("Tên riêng"); assert.equal(f.writes.length, 1); assert.equal(f.previews.length, 0);
    await expect(f.page.getByRole("option", { name: "Loại đã ngừng" })).toHaveCount(0); assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});
test("Asset ordinary branch OM cannot see inline global catalog creation", async () => {
  const f = await fixture(); try { await single(f.page); await expect(f.page.getByRole("button", { name: "+ Loại mới", exact: true })).toHaveCount(0); } finally { await f.browser.close(); }
});
for (const canManage of [false, true]) {
  test(`Asset type action column follows catalog management permission (${canManage})`, async () => {
    const f = await fixture({ component: "assets", canManage });
    try {
      await f.page.getByRole("button", { name: "Loại tài sản", exact: true }).click();
      const dialog = f.page.getByRole("dialog");
      await expect(dialog.locator("tbody tr")).toHaveCount(2);
      await expect(dialog.getByRole("columnheader", { name: "Thao tác" })).toHaveCount(canManage ? 1 : 0);
      await expect(dialog.locator('td[data-label="Thao tác"]')).toHaveCount(canManage ? 2 : 0);
      await expect(dialog.getByRole("button", { name: "Sửa tên" })).toHaveCount(canManage ? 2 : 0);
      assert.deepEqual(f.errors, []);
    } finally {
      await f.browser.close();
    }
  });
}
test("Asset quantity bulk filters and current select-all retain hidden selections", async () => {
  const f = await fixture(); try {
    await f.page.getByRole("button", { name: "Nhiều phòng", exact: true }).click(); await f.page.getByLabel("Loại tài sản", { exact: true }).selectOption("7");
    await f.page.getByLabel("Tầng", { exact: true }).selectOption("10"); await f.page.getByLabel("Loại phòng", { exact: true }).selectOption("20");
    await f.page.getByRole("button", { name: "Chọn các phòng đang hiển thị" }).click();
    await f.page.getByLabel("Tầng", { exact: true }).selectOption("11"); await f.page.getByRole("button", { name: "Chọn các phòng đang hiển thị" }).click();
    await expect(f.page.getByText(/Đã chọn 2 phòng/)).toBeVisible(); await f.page.getByLabel("Số lượng mỗi phòng").fill("2");
    await f.page.getByRole("button", { name: "Xem trước", exact: true }).click(); await expect.poll(() => f.previews.length).toBe(1); assert.deepEqual(f.previews[0].roomIds, [4, 6]); assert.equal(f.previews[0].quantity, 2);
    await expect(f.page.getByRole("status")).toContainText("4 tài sản mới"); assert.equal(f.writes.length, 0);
    await expect(f.page.locator("tbody tr")).toHaveCount(2);
    await expect(f.page.locator("tbody")).not.toContainText("Tivi phòng");
    await f.page.getByRole("button", { name: "Quay lại", exact: true }).click(); await expect(f.page.getByRole("checkbox", { name: "Phòng 201", exact: true })).toBeChecked(); assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});
test("Asset target no-op preview disables registration", async () => {
  const f = await fixture({ noOp: true }); try {
    await f.page.getByRole("button", { name: "Nhiều phòng", exact: true }).click(); await f.page.getByLabel("Loại tài sản", { exact: true }).selectOption("7");
    await f.page.getByRole("checkbox", { name: "Phòng 101", exact: true }).check(); await f.page.getByLabel("Cách ghi nhận").selectOption("target");
    await f.page.getByRole("button", { name: "Xem trước", exact: true }).click(); await expect(f.page.getByText("Các phòng đã đủ số lượng tài sản mục tiêu.")).toBeVisible();
    await expect(f.page.getByRole("button", { name: "Xác nhận ghi nhận", exact: true })).toBeDisabled(); assert.equal(f.writes.length, 0);
  } finally { await f.browser.close(); }
});
test("Asset uncertain submission retries identical payload and blocks duplicate submit", async () => {
  const f = await fixture({ fail: 503 }); try {
    await single(f.page); await f.page.getByRole("button", { name: "Xem trước", exact: true }).click();
    await f.page.getByRole("button", { name: "Lưu tài sản", exact: true }).evaluate(b => { b.click(); b.click(); });
    await expect(f.page.getByRole("button", { name: "Thử lại cùng yêu cầu" })).toBeEnabled(); assert.equal(f.writes.length, 1);
    await expect(f.page.getByRole("button", { name: "Quay lại", exact: true })).toBeDisabled(); await f.page.getByRole("button", { name: "Đóng thông báo" }).click();
    await f.page.getByRole("button", { name: "Thử lại cùng yêu cầu" }).click(); await expect(f.page.getByRole("status")).toContainText("Đã ghi nhận"); assert.deepEqual(f.writes[0], f.writes[1]); assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});
test("Asset stale preview returns to preserved draft without automatic retry", async () => {
  const f = await fixture({ fail: 409 }); try {
    await single(f.page); await f.page.getByRole("button", { name: "Xem trước", exact: true }).click(); await f.page.getByRole("button", { name: "Lưu tài sản", exact: true }).click();
    await f.page.getByRole("button", { name: "Đóng thông báo" }).click(); await expect(f.page.getByLabel("Phòng", { exact: true })).toHaveValue("4"); assert.equal(f.writes.length, 1); assert.equal(f.previews.length, 1);
  } finally { await f.browser.close(); }
});
test("Asset mobile modal keeps compact checkbox and single-column fields", async () => {
  const f = await fixture({ width: 390 }); try {
    await single(f.page); const columns = await f.page.locator(".asset-registration-grid").first().evaluate(e => getComputedStyle(e).gridTemplateColumns.split(" ").length); assert.equal(columns, 1);
    await f.page.getByRole("button", { name: "Nhiều phòng", exact: true }).click(); const size = await f.page.getByRole("checkbox", { name: "Phòng 101", exact: true }).boundingBox(); assert.equal(size.width, 18);
    assert.ok(await f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});
test("Asset page exposes only one primary registration action", async () => {
  const f = await fixture({ component: "assets" }); try {
    await expect(f.page.getByRole("button", { name: "+ Thêm tài sản cố định", exact: true })).toHaveCount(1);
    await expect(f.page.getByRole("button", { name: "Ghi nhận tài sản cho nhiều phòng", exact: true })).toHaveCount(0);
    await f.page.getByRole("button", { name: "+ Thêm tài sản cố định", exact: true }).click(); await expect(f.page.getByRole("button", { name: "Một phòng", exact: true })).toBeVisible();
  } finally { await f.browser.close(); }
});
