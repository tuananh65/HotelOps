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
    if (path.endsWith("/workspace/options") || path.endsWith("/documents/room-allocation/options")) return route.fulfill({ json: { locations: catalogs.locations, roomTypes: catalogs["room-types"], rooms: roomRows, items: [{ itemId: 8, name: "Khăn", classification: "REUSABLE" }], warehouses: [{ warehouseId: 2, name: "Kho" }], departments: [{ departmentId: 3, name: "Buồng phòng" }] } });
    writes.push({ path, data: req.postDataJSON() });
    return route.fulfill({ json: { assetIds: [101, 102], documentIds: [201, 202] } });
  });
  await page.goto("http://localhost:4173");
  await page.addScriptTag({ content: bundle.outputFiles.find((f) => f.path.endsWith(".js")).text });
  return { browser, page, writes, errors };
}

test("Round02 generic room report requires a description and sends no object identity", async () => {
  const { browser, page, errors } = await fixture("room-issue-report-form", `objects={{code:'101',isOccupied:true,assets:[{assetId:1,name:'TV'}],reusableItems:[]}} types={[{referenceId:1,kind:'BROKEN',isActive:true,name:'Hỏng'},{referenceId:2,kind:'MISSING',isActive:true,name:'Thiếu'}]} reception={false} pending={false} cleaningWorkId={7} submit={(type,lines,note,severity,title,photo)=>window.submitted={type,lines,note,title,photo}}`);
  try {
    const type = page.getByLabel("Loại báo cáo");
    const other = "Sự cố khác trong phòng";
    await expect(type.getByRole("option", { name: other })).toHaveCount(1);
    await type.selectOption({ label: other });
    await expect(page.getByRole("group", { name: "Nhóm đồ vật" })).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: "Yêu cầu xử lý khẩn cấp" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Gửi báo cáo" })).toBeDisabled();
    await expect(page.getByRole("alert")).toContainText("phối hợp chuyển phòng");
    await page.getByLabel("Mô tả tình trạng").fill("  Nước rò từ trần cạnh cửa  ");
    await page.getByLabel("Tiêu đề sự cố").fill("  Rò nước  ");
    const image = await page.screenshot();
    await page.getByLabel("Ảnh sự cố").setInputFiles({name:"room.png",mimeType:"image/png",buffer:image});
    await page.getByRole("button", { name: "Gửi báo cáo" }).click();
    const submitted = await page.evaluate(() => window.submitted);
    assert.equal(submitted.type.referenceId, 1);
    assert.deepEqual(submitted.lines, [{ assetId: null, itemId: null, quantity: 1, generalIssue: true }]);
    assert.equal(submitted.note, "Nước rò từ trần cạnh cửa");
    assert.equal(submitted.title, "Rò nước");
    assert.equal(submitted.photo, image.toString("base64"));
    await type.selectOption("2");
    await expect(type.getByRole("option", { name: other })).toHaveCount(1);
    await expect(page.getByRole("button", { name: "Gửi báo cáo" })).toBeDisabled();
    await type.selectOption("1");
    await expect(page.getByRole("button", { name: other })).toHaveCount(0);
    const tv = page.getByRole("checkbox", { name: "TV", exact: true });
    await tv.check();
    await type.selectOption({ label: other });
    await expect(tv).toHaveCount(0);
    await type.selectOption("1");
    await expect(tv).not.toBeChecked();
    await expect(page.getByRole("button", { name: "Gửi báo cáo" })).toBeDisabled();
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("General room issues require an active damage report type", async () => {
  const { browser, page, errors } = await fixture("room-issue-report-form", `
    objects={{code:"101"}} reception={false} pending={false} cleaningWorkId={7}
    types={[{referenceId:1,kind:"BROKEN",isActive:false,name:"Hỏng"},{referenceId:2,kind:"MISSING",isActive:true,name:"Thiếu"}]}
    submit={()=>{}}
  `);
  try {
    const type = page.getByLabel("Loại báo cáo");
    await expect(type.getByRole("option", { name: "Thiếu" })).toHaveCount(1);
    await expect(type.getByRole("option", { name: "Sự cố khác trong phòng" })).toHaveCount(0);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("Supervisor reports hide asset codes and route unrecorded room spares to verification", async () => {
  const { browser, page, errors } = await fixture("room-issue-report-form", `
    supervisor reception={false} pending={false} cleaningWorkId={7}
    types={[{referenceId:1,kind:"BROKEN",isActive:true,name:"Hỏng"},{referenceId:2,kind:"MISSING",isActive:true,name:"Thiếu"}]}
    objects={{
      code:"101",severities:[{referenceId:3,name:"Nặng"}],
      assets:[{assetId:8,name:"Điều hòa",assetCode:"TS-DVBV-P101-DH-01"}],
      missingAssets:[{assetId:8,name:"Điều hòa",assetCode:"TS-DVBV-P101-DH-01"}],
      reusableItems:[{itemId:1,name:"Khăn tắm",code:"LIN-01"},{itemId:2,name:"Móc áo"}],
      missingReusableItems:[{itemId:2,name:"Móc áo",maxReportableQuantity:1}],
      roomSpareItems:[{itemId:2,name:"Móc áo"},{itemId:3,name:"Dép dùng một lần",code:"SPARE-03"}]
    }}
    submit={(type,lines,note,severity,title)=>window.submitted={lines,severity,title}}
  `);
  try {
    await page.setViewportSize({ width: 375, height: 740 });
    const type = page.getByLabel("Loại báo cáo");
    const send = page.getByRole("button", { name: "Gửi báo cáo" });
    const reusable = page.getByRole("button", { name: "Vật tư tái sử dụng" });
    await type.selectOption({ label: "Sự cố khác trong phòng" });
    await expect(reusable).toHaveCount(0);
    await page.getByLabel("Mức độ sự cố").selectOption("3");
    await type.selectOption("1");
    await expect(page.getByRole("button", { name: "Sự cố khác trong phòng" })).toHaveCount(0);
    await expect(page.getByText(/Mức độ sự cố|Phòng sẽ bị chặn|TS-DVBV/)).toHaveCount(0);
    await page.getByRole("checkbox", { name: "Điều hòa" }).check();
    await send.click();
    assert.equal(await page.evaluate(() => window.submitted.severity), null);
    assert.deepEqual(await page.evaluate(() => window.submitted.lines), [{ assetId: 8, itemId: null, quantity: 1 }]);

    await reusable.click();
    await expect(page.getByRole("heading", { name: "Đồ dùng phòng dự phòng" })).toBeVisible();
    await expect(page.getByText(/LIN-01|SPARE-03/)).toHaveCount(0);
    await expect(page.getByRole("checkbox", { name: "Móc áo" })).toHaveCount(1);
    await page.getByRole("checkbox", { name: "Móc áo" }).check();
    const slippers = page.getByRole("checkbox", { name: /Dép dùng một lần/ });
    await slippers.check();
    await page.getByLabel("Số lượng Dép dùng một lần").fill("3");
    await send.click();
    assert.deepEqual(await page.evaluate(() => window.submitted.lines), [
      { assetId: null, itemId: 2, quantity: 1 },
      { assetId: null, itemId: 3, quantity: 3, generalIssue: true },
    ]);

    await type.selectOption("2");
    await expect(page.getByText(/TS-DVBV/)).toHaveCount(0);
    await reusable.click();
    await expect(slippers).not.toBeChecked();
    await page.getByRole("checkbox", { name: /Móc áo/ }).check();
    await page.getByLabel("Số lượng Móc áo").fill("2");
    await expect(send).toBeDisabled();
    await page.getByRole("checkbox", { name: /Móc áo/ }).uncheck();
    await slippers.check();
    await page.getByLabel("Tiêu đề sự cố").fill("Kiểm tra đồ dùng");
    await send.click();
    assert.deepEqual(await page.evaluate(() => window.submitted), {
      lines: [{ assetId: null, itemId: 3, quantity: 1, generalIssue: true }],
      severity: null,
      title: "Kiểm tra đồ dùng",
    });
    await type.selectOption({ label: "Sự cố khác trong phòng" });
    await expect(page.getByLabel("Mức độ sự cố")).toHaveValue("");
    await expect(page.getByRole("checkbox", { name: "Yêu cầu xử lý khẩn cấp" })).toHaveCount(0);
    await expect(send).toBeDisabled();
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("Reception reports spares, technical and other issues without category buttons or guidance", async () => {
  const { browser, page, errors } = await fixture("room-issue-report-form", `
    reception pending={false} cleaningWorkId={null}
    types={[{referenceId:1,kind:"BROKEN",isActive:true,name:"Hỏng đồ vật"},{referenceId:2,kind:"MISSING",isActive:true,name:"Thiếu đồ vật"}]}
    objects={{
      code:"301",isOccupied:true,severities:[{referenceId:3,name:"Nặng"}],
      assets:[{assetId:8,name:"Điều hòa"}],missingAssets:[{assetId:8,name:"Điều hòa"}],
      reusableItems:[{itemId:5,name:"Khăn tắm"}],missingReusableItems:[],
      roomSpareItems:[{itemId:2,name:"Móc áo"},{itemId:3,name:"Ấm siêu tốc"}]
    }}
    submit={(type,lines,note,severity)=>window.submitted={typeId:type.referenceId,lines,note,severity}}
  `);
  try {
    const type = page.getByLabel("Loại báo cáo");
    const send = page.getByRole("button", { name: "Gửi báo cáo" });
    const submitted = () => page.evaluate(() => window.submitted);
    await expect(type.locator("option")).toHaveText(
      ["Chọn loại báo cáo", "Sự cố tài sản", "Sự cố kỹ thuật", "Sự cố khác"]);
    await expect(page.getByRole("alert")).toHaveCount(0);

    await type.selectOption({ label: "Sự cố tài sản" });
    await expect(page.getByRole("checkbox")).toHaveCount(2);
    await expect(page.locator(".room-report-categories, .room-report-guidance")).toHaveCount(0);
    await page.getByRole("checkbox", { name: "Ấm siêu tốc" }).check();
    await page.getByLabel("Số lượng Ấm siêu tốc").fill("2");
    await expect(page.getByLabel("Mức độ sự cố")).toHaveJSProperty("required", true);
    await page.getByLabel("Mức độ sự cố").selectOption("3");
    await send.click();
    assert.deepEqual(await submitted(), {
      typeId: 2, lines: [{ assetId: null, itemId: 3, quantity: 2, generalIssue: true }], note: "", severity: 3,
    });

    await type.selectOption({ label: "Sự cố kỹ thuật" });
    await expect(page.getByRole("checkbox")).toHaveCount(1);
    await expect(page.locator(".room-report-categories, .room-report-guidance")).toHaveCount(0);
    await page.getByRole("checkbox", { name: "Điều hòa" }).check();
    await page.getByLabel("Mức độ sự cố").selectOption("3");
    await send.click();
    assert.deepEqual(await submitted(), {
      typeId: 1, lines: [{ assetId: 8, itemId: null, quantity: 1 }], note: "", severity: 3,
    });

    await type.selectOption({ label: "Sự cố khác" });
    await expect(page.getByRole("checkbox")).toHaveCount(0);
    await page.getByLabel("Mức độ sự cố").selectOption("3");
    await page.getByLabel(/Mô tả tình trạng/).fill("Phòng có mùi lạ");
    await send.click();
    assert.deepEqual(await submitted(), {
      typeId: 1, lines: [{ assetId: null, itemId: null, quantity: 1, generalIssue: true }], note: "Phòng có mùi lạ", severity: 3,
    });
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

for (const component of ["room-allocation"]) {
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
      await page.getByLabel("Tầng", { exact: true }).selectOption("11");
      await page.getByRole("button", { name: "Chọn các phòng đang hiển thị" }).click();
      await expect(page.getByText(/Đã chọn 2 phòng/)).toBeVisible();

      await page.locator("select[name=item]").selectOption("8");
      await page.locator("select[name=warehouse]").selectOption("2");
      await page.locator("select[name=department]").selectOption("3");
      await page.locator("input[name=quantity]").fill("2");
      await page.getByRole("button", { name: "Gửi thủ kho duyệt" }).click();
      await expect(page.getByRole("status")).toContainText("Đã gửi 2 yêu cầu");
      assert.deepEqual(writes[0].data.roomIds, [4, 6]);
      assert.equal(writes.length, 1);
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}
