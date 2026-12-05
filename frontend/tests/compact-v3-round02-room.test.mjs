import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

const roomRows = [
  { roomId: 4, code: "101", locationId: 10, roomTypeId: 20, isActive: true },
  { roomId: 5, code: "102", locationId: 10, roomTypeId: 21, isActive: true },
  { roomId: 6, code: "201", locationId: 11, roomTypeId: 20, isActive: true },
];
const catalogs = {
  rooms: roomRows,
  locations: [{ locationId: 10, name: "Tầng 1", kind: "FLOOR", isActive: true }, { locationId: 11, name: "Tầng 2", kind: "FLOOR", isActive: true }],
  "room-types": [{ roomTypeId: 20, name: "Đơn", isActive: true }, { roomTypeId: 21, name: "Đôi", isActive: true }],
  references: [{ referenceId: 7, name: "Tủ lạnh", kind: "ASSET_TYPE", isActive: true }],
};
async function fixture(component, props = "branch={1} close={()=>{}} saved={()=>{}}") {
  const bundle = await build({ stdin: { resolveDir: process.cwd(), loader: "tsx", contents:
    `import React from 'react';import {createRoot} from 'react-dom/client';import {Auth} from './src/compact/auth';import Form from './src/compact/${component}';createRoot(document.getElementById('root')).render(<Auth><Form ${props}/></Auth>);` },
    bundle: true, write: false, outfile: "test.js", format: "iife", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" } });
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({ headless: true, ...(existsSync(edge) ? { executablePath: edge } : {}) });
  const page = await browser.newPage();
  const writes = [], errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => sessionStorage.setItem("hotelops.compact.session", "test"));
  await page.route("**/*", async (route) => {
    const req = route.request(), path = new URL(req.url()).pathname;
    if (req.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: '<html lang="vi"><meta charset="utf-8"><div id="root"></div></html>' });
    if (path.endsWith("/auth/me")) return route.fulfill({ json: { user: { fields: { userId: 1 } }, branches: [{ branchId: 1 }], roles: [], grants: [], memberships: [{ branchId: 1, departmentId: 3, kind: "EMPLOYMENT" }] } });
    if (path.includes("/catalog/")) {
      const rows = catalogs[path.split("/").at(-1)] || [];
      return route.fulfill({ json: { items: rows.map((fields) => ({ fields })), total: rows.length } });
    }
    if (path.endsWith("/workspace/options")) return route.fulfill({ json: { rooms: roomRows, items: [{ itemId: 8, name: "Khăn", classification: "REUSABLE" }], warehouses: [{ warehouseId: 2, name: "Kho" }], departments: [{ departmentId: 3, name: "Buồng phòng" }] } });
    writes.push({ path, data: req.postDataJSON() });
    return route.fulfill({ json: { assetIds: [101, 102], documentIds: [201, 202] } });
  });
  await page.goto("http://localhost:4173");
  await page.addScriptTag({ content: bundle.outputFiles.find((f) => f.path.endsWith(".js")).text });
  return { browser, page, writes, errors };
}

test("Round02 generic room report requires a description and sends no object identity", async () => {
  const { browser, page, errors } = await fixture("room-issue-report-form", `objects={{code:'101',assets:[{assetId:1,name:'TV'}],reusableItems:[]}} types={[{referenceId:1,kind:'BROKEN',isActive:true,name:'Hỏng'},{referenceId:2,kind:'MISSING',isActive:true,name:'Thiếu'}]} reception={false} pending={false} cleaningWorkId={7} submit={(type,lines,note)=>window.submitted={type,lines,note}}`);
  try {
    await page.getByRole("combobox").selectOption("1");
    await page.getByRole("button", { name: "Sự cố khác trong phòng" }).click();
    await expect(page.getByRole("button", { name: "Gửi báo cáo" })).toBeDisabled();
    await page.getByRole("textbox").fill("  Nước rò từ trần cạnh cửa  ");
    await page.getByRole("button", { name: "Gửi báo cáo" }).click();
    const submitted = await page.evaluate(() => window.submitted);
    assert.deepEqual(submitted.lines, [{ assetId: null, itemId: null, quantity: 1, generalIssue: true }]);
    assert.equal(submitted.note, "Nước rò từ trần cạnh cửa");
    await page.getByRole("combobox").selectOption("2");
    await expect(page.getByRole("button", { name: "Sự cố khác trong phòng" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Gửi báo cáo" })).toBeDisabled();
    await page.getByRole("combobox").selectOption("1");
    await page.getByRole("button", { name: "Tài sản trong phòng", exact: true }).click();
    await expect(page.getByRole("checkbox", { name: "TV", exact: true })).toBeVisible();
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

for (const component of ["asset-bulk-registration", "room-allocation"]) {
  test(`Round02 ${component} filters real floor/type and preserves selected rooms across filters`, async () => {
    const { browser, page, writes, errors } = await fixture(component);
    try {
      await page.getByRole("button", { name: "Lọc phòng theo tầng/loại" }).click();
      await page.getByLabel("Tầng", { exact: true }).selectOption("10");
      await page.getByLabel("Loại phòng", { exact: true }).selectOption("20");
      await expect(page.getByRole("checkbox", { name: "Phòng 101", exact: true })).toBeVisible();
      await expect(page.getByRole("checkbox", { name: "Phòng 102", exact: true })).toHaveCount(0);
      await expect(page.getByRole("checkbox", { name: "Phòng 201", exact: true })).toHaveCount(0);
      await page.getByRole("button", { name: "Chọn các phòng đang hiển thị" }).click();
      if (component === "asset-bulk-registration") {
        await page.getByLabel("Mã tài sản tại phòng 101").fill("FRIDGE-101-A\nFRIDGE-101-B");
        await page.getByLabel("Số sê-ri tại phòng 101").fill("SERIAL-A\nSERIAL-B");
      }
      await page.getByLabel("Tầng", { exact: true }).selectOption("11");
      await page.getByRole("button", { name: "Chọn các phòng đang hiển thị" }).click();
      await expect(page.getByText(/Đã chọn 2 phòng/)).toBeVisible();
      if (component === "asset-bulk-registration") {
        await page.getByLabel("Mã tài sản tại phòng 201").fill("FRIDGE-201");
        await page.locator("select[name=type]").selectOption("7");
        await page.getByLabel("Tên thiết bị", { exact: true }).fill("Tủ lạnh");
        await page.getByRole("button", { name: "Xác nhận tài sản thực tế" }).click();
        await expect(page.getByRole("status")).toContainText("Đã ghi nhận tài sản");
        assert.deepEqual(writes[0].data.rooms.map((r) => r.roomId), [4, 6]);
        assert.deepEqual(writes[0].data.rooms[0].assets.map((a) => a.serialNumber), ["SERIAL-A", "SERIAL-B"]);
        assert.equal(writes[0].data.rooms[1].assets[0].serialNumber, null);
      } else {
        await page.locator("select[name=item]").selectOption("8");
        await page.locator("select[name=warehouse]").selectOption("2");
        await page.locator("select[name=department]").selectOption("3");
        await page.locator("input[name=quantity]").fill("2");
        await page.getByRole("button", { name: "Gửi thủ kho duyệt" }).click();
        await expect(page.getByRole("status")).toContainText("Đã gửi 2 yêu cầu");
        assert.deepEqual(writes[0].data.roomIds, [4, 6]);
      }
      assert.equal(writes.length, 1);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
