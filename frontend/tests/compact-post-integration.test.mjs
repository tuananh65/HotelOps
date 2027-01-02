import test from "node:test";
import { captureScreenshot } from "./browser-artifacts.mjs";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

async function fixture(component, props, respond, role = "HK_STAFF", granted = null, exportName = "default", timezoneId) {
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {Auth} from './src/compact/auth';import {useVietnameseValidation} from './src/compact/form-validation';import {${exportName} as Component} from './src/compact/${component}';function Fixture(){useVietnameseValidation(); const [revision,reopen] = React.useState(0); return <Auth><Component key={revision} {...${JSON.stringify(props)}} close={()=>{}} saved={id=>{window.saved=id;reopen(n=>n+1)}}/></Auth>;}createRoot(document.getElementById('root')).render(<Fixture/>);` },
    bundle: true, write: false, outfile: "test.js", format: "iife", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
  });
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({ headless: true, ...(existsSync(edge) ? { executablePath: edge } : {}) });
  const page = await browser.newPage({ timezoneId }), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => sessionStorage.setItem("hotelops.compact.session", "mock-session"));
  await page.route("**/*", route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (request.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: '<html lang="vi"><meta charset="utf-8"><div id="root"></div></html>' });
    if (!path.startsWith("/api/")) return route.fulfill({ status:204, body:"" });
    if (path.endsWith("/auth/me")) return route.fulfill({ json: {
      user: { fields: { userId: 10, fullName: "Nhân viên kiểm thử" } }, branches: [{ branchId: 7, name: "Chi nhánh", isActive: true }],
      roles: [{ code: role, branchId: 7 }], memberships: [{ kind: "EMPLOYMENT", branchId: 7, departmentId: 4 }],
      grants: (granted || ["IR_CREATE", "MR_CREATE", "MR_VIEW", "STAFF_SUPPLY_VIEW", "INVENTORY_VIEW"]).map(code => ({ code, branchId: 7, dataScope: granted ? "BRANCH" : "OWN" })),
    } });
    return respond(route, path);
  });
  await page.goto(component === "rooms" ? "http://localhost:4173/#rooms?room=71" : "http://localhost:4173");
  await page.addScriptTag({ content: bundle.outputFiles.find(f => f.path.endsWith(".js")).text });
  await page.addStyleTag({ content: readFileSync("src/compact/compact.css", "utf8") + "\n" + bundle.outputFiles.filter(f=>f.path.endsWith(".css")).map(f=>f.text).join("\n") });
  return { page, browser, errors };
}

const options = { branchId:7, warehouseId:31, assignmentId: 15, shiftName: "Ca đêm", workDate: "2026-12-08", startedAt: "2026-12-08T09:00:00Z", items: [
  { itemId: 21, name: "Dung dịch vệ sinh", warehouseId: 31, warehouse: "Kho chính", unit: "Lít", classification: "CONSUMABLE",categoryId:3 },
  { itemId: 22, name: "Khăn lau", warehouseId:31, unit:"Cái",classification:"REUSABLE",categoryId:3 },
  { itemId: 23, name: "Dầu gội", warehouseId:31,unit:"Chai",classification:"CONSUMABLE",categoryId:2 },
], categories:[{id:3,code:"CLEANING"},{id:1,code:"LINEN"},{id:2,code:"AMENITIES"},{id:4,code:"MAINTENANCE"},{id:5,code:"ROOM_SPARE"}],
  kit:{version:"verified-preview",assignedRooms:0,warnings:[],pendingDocumentId:null,lines:[
    {itemId:22,name:"Khăn lau",unit:"Cái",quantity:3,section:"TOOLS"},
    {itemId:24,name:"Găng tay dùng một lần",unit:"Đôi",quantity:4,section:"CLEANING"},
  ]} };

for (const status of [400, 403]) test(`terminal ${status} clears loading and never retries from the response event or focus`, async () => {
  let reads = 0;
  const f = await fixture("personal-material-request", { initial: true }, route => {
    reads++; return route.fulfill({ status, json: { title: "ACTIVE_SHIFT_REQUIRED" } });
  });
  try {
    await expect(f.page.getByRole("button", { name: "Thử lại", exact: true })).toBeVisible();
    await f.page.evaluate(() => { for (let i=0;i<20;i++) window.dispatchEvent(new Event("compact:shift-required")); window.dispatchEvent(new Event("focus")); });
    await f.page.waitForTimeout(200); // Bounded observation of the previous response/event feedback loop.
    assert.equal(reads, 1);
    await expect(f.page.getByText("Đang tải dữ liệu…", { exact: true })).toHaveCount(0);
    await expect(f.page.getByText(/Bạn cần được phân ca và đang trong giờ ca/)).toBeVisible();
    await f.page.getByRole("button", { name: "Thử lại", exact: true }).click();
    await expect.poll(() => reads).toBe(2);
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

test("warehouse verification preserves SQL receipt time and edits Vietnam time outside Vietnam", async () => {
  let receivedAt = "2026-12-27T17:11:58.1234567";
  const writes = [];
  const f = await fixture("inventory-lifecycle", { branch: 7 }, route => {
    if (route.request().method() === "PUT") {
      receivedAt = route.request().postDataJSON().receivedAt;
      writes.push(receivedAt);
      return route.fulfill({ json: { status: "READY" } });
    }
    return route.fulfill({ json: {
      total: 1, items: [{ batchId: 17, item: "Xà phòng", lotNumber: "A", receivedAt, status: "READY" }],
    } });
  }, "STOREKEEPER", ["INVENTORY_VIEW"], "default", "America/Los_Angeles");
  try {
    const { page } = f;
    const open = page.getByRole("button", { name: "Xác minh lô" });
    const hour = page.getByLabel("Thời điểm nhập thực tế — giờ");
    const save = page.getByRole("button", { name: "Lưu", exact: true });
    await expect(page.getByText("Nhập: 28/12/2026 00:11")).toBeVisible();
    await open.click();
    await expect(page.getByLabel("Thời điểm nhập thực tế — ngày")).toHaveValue("2026-12-28");
    await expect(hour).toHaveValue("00");
    await expect(page.getByLabel("Thời điểm nhập thực tế — phút")).toHaveValue("11");
    await captureScreenshot(page.getByRole("dialog"), "receipt-time.png");
    await page.getByLabel("Hạn dùng").fill("2026-12-31");
    await page.getByLabel("Căn cứ xác minh / lý do").fill("Kiểm đếm");
    await save.click();
    await expect(save).toBeHidden();
    assert.deepEqual(writes, ["2026-12-27T17:11:58.1234567Z"]);
    await open.click();
    await hour.selectOption("11");
    await page.getByLabel("Căn cứ xác minh / lý do").fill("Đổi giờ");
    await save.click();
    await expect(page.getByText("Nhập: 28/12/2026 11:11")).toBeVisible();
    assert.equal(writes[1], "2026-12-28T04:11:00.000Z");
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

test("warehouse stock filter aligns the checkbox and its label with sorting", async () => {
  const f = await fixture("stock", {}, (route, path) =>
    route.fulfill({ json: path.endsWith("/warehouses") ? { items: [] } : [] }),
    "STOREKEEPER", ["INVENTORY_VIEW"]);
  try {
    const { page } = f;
    await page.addStyleTag({ content: readFileSync("src/compact/task-ux.css", "utf8") });
    await page.getByRole("button", { name: "Bộ lọc" }).click();
    const checkbox = page.getByRole("checkbox", { name: "Dưới định mức" });
    const box = await checkbox.boundingBox();
    const sort = await page.getByLabel("Sắp xếp").boundingBox();
    const text = await checkbox.evaluate(input => {
      const range = document.createRange();
      range.selectNodeContents(input.parentElement.lastChild);
      return range.getBoundingClientRect().toJSON();
    });
    assert.ok(box.width <= 20 && box.height <= 20 && text.x >= box.x + box.width);
    for (const rect of [box, text])
      assert.ok(Math.abs(rect.y + rect.height / 2 - sort.y - sort.height / 2) <= 2);
    await captureScreenshot(checkbox.locator("../.."), "stock-filters.png");
    await checkbox.check();
    await page.getByRole("button", { name: "Đặt lại" }).click();
    await expect(checkbox).not.toBeChecked();
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

test("warehouse dashboard shortens generated reusable return numbers and distinguishes partial issues", async () => {
  const f = await fixture("inventory-dashboard", {}, route => route.fulfill({ json: {
    metrics: {}, timeline: [], lowStock: [],
    pending: [
      { documentId: 589, kind: "MATERIAL_REQUEST", status: "APPROVED", initial: true },
      { documentId: 590, kind: "MATERIAL_REQUEST", status: "PARTIALLY_ISSUED", initial: true },
      { documentId: 591, kind: "MATERIAL_REQUEST", status: "APPROVED", initial: false },
      { documentId: 592, kind: "MATERIAL_REQUEST", status: "APPROVED" },
    ],
    recent: [
      { documentId: 608, documentNo: "RU-" + "a".repeat(32), kind: "REUSABLE_RETURN", status: "POSTED" },
      { documentId: 609, documentNo: "RU-2026", kind: "REUSABLE_RETURN", status: "POSTED" },
    ],
  } }), "STOREKEEPER", ["INVENTORY_VIEW"]);
  try {
    const links = f.page.getByRole("link");
    await expect(links.filter({ hasText: "#608" })).toContainText("Thu hồi vật tư tái sử dụng");
    await expect(links.filter({ hasText: "RU-2026" })).toBeVisible();
    await expect(links.filter({ hasText: "#589" })).toContainText("Cần soạn hàng");
    await expect(links.filter({ hasText: "#590" })).toContainText("Đã cấp một phần");
    await expect(links.filter({ hasText: "#591" })).toContainText("Đã duyệt");
    await expect(links.filter({ hasText: "#592" })).toContainText("Đã duyệt");
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

test("warehouse batches show local calendar dates and keep ISO dates for editing", async () => {
  const f = await fixture("inventory-lifecycle", { branch: 7 }, route => route.fulfill({ json: {
    total: 1, items: [{ batchId: 17, item: "Xà phòng", lotNumber: "A", expiresOn: "2026-12-31", status: "READY" }],
  } }), "STOREKEEPER", ["INVENTORY_VIEW"]);
  try {
    await expect(f.page.locator('[data-label="Hạn dùng"]')).toHaveText("31/12/2026");
    await f.page.getByRole("button", { name: "Xác minh lô" }).click();
    await expect(f.page.locator('input[name="expiresOn"]')).toHaveValue("2026-12-31");
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

test("warehouse configuration identifies the employee who updated a revision", async () => {
  const f = await fixture("supply-configuration", {}, route => route.fulfill({ json: [{
    configurationId: 7, supplyGroup: "A", name: "Xà phòng", isActive: true, revision: 1,
    updatedBy: 431, updatedByName: "Nguyễn Văn An", initialQuantity: 5, perGuestQuantity: 1, minimumStock: 1,
  }] }), "STOREKEEPER", ["STAFF_SUPPLY_VIEW"]);
  try {
    await expect(f.page.locator('[data-label="Phiên bản"]')).toContainText("Người cập nhật: Nguyễn Văn An");
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

test("counting shift returns isolates employees and resumes after an uncertain line", async () => {
  const row = { userId: 10, employee: "An", assignmentId: 15, shiftName: "Ca đêm", workDate: "2026-12-08", canConfirm: true, quantity: 5, confirmed: 2, condition: "GOOD" };
  const rows = [
    { ...row, returnId: 51, itemName: "Dầu gội", reason: "Trả cuối ca #15" },
    { ...row, returnId: 52, itemName: "Khăn tắm", positionId: 19 },
    { ...row, returnId: 53, itemName: "Xà phòng", assignmentId: 16 },
    { ...row, returnId: 54, itemName: "Khăn mặt", userId: 11 },
    { ...row, returnId: 55, itemName: "Dầu xả", canConfirm: false },
    { ...row, returnId: 56, itemName: "Lược" },
  ];
  const writes = [];
  const f = await fixture("material-handovers", { branch: 7, storekeeper: true }, (route, path) => {
    if (route.request().method() === "GET") return route.fulfill({ json: rows });
    writes.push({path, body: route.request().postDataJSON()});
    return writes.length === 2 ? route.fulfill({ status: 503, json: {title: "UNAVAILABLE"} }) : route.fulfill({json:{}});
  }, "STOREKEEPER", ["STOCK_RETURN_POST"], "MaterialReturns");
  try {
    await f.page.locator("summary").click();
    await expect(f.page.locator('[data-label="Lý do"]').first()).toHaveText("Trả cuối ca · Ca đêm · 08/12/2026");
    await f.page.getByRole("button", { name: /Xác nhận nhận đủ tất cả.*Ca đêm · 08\/12\/2026 \(3\)/ }).click();
    const dialog = f.page.getByRole("dialog");
    await expect(dialog.getByRole("heading")).toHaveText("Phiếu kiểm kê cuối ca");
    await expect(dialog.locator("dd")).toHaveText(["An", "Ca đêm", "08/12/2026"]);
    await expect(dialog.locator("thead th")).toHaveText(["Tên", "Trả", "Thực nhận", "Tình trạng"]);
    await expect(dialog.getByRole("spinbutton")).toHaveCount(3);
    const submit = dialog.getByRole("button", { name: "Xác nhận", exact: true });
    const counted = dialog.getByRole("checkbox", { name: /đã kiểm đếm thực tế/ });
    await expect(submit).toBeDisabled();
    await expect(dialog.locator('[name="qty-51"]')).toHaveValue("3");
    await counted.check();
    await expect(submit).toBeEnabled();
    await dialog.locator('[name="qty-51"]').fill("2");
    await expect(submit).toBeDisabled();
    await dialog.locator('[name="condition-52"]').selectOption("DIRTY");
    await dialog.locator('[name="qty-56"]').fill("0");
    await counted.check();
    await submit.click();
    await f.page.getByRole("button", { name: "Đóng thông báo" }).click();
    await expect(dialog.locator('[name="qty-52"]')).toBeDisabled();
    await expect(counted).toBeDisabled();
    await submit.click();
    await expect(dialog).toHaveCount(0);
    assert.equal(writes.length, 3);
    assert.match(writes[0].path, /returns\/51\/confirm$/);
    assert.equal(writes[0].body.quantity, 2);
    assert.match(writes[1].path, /returns\/52\/confirm$/);
    assert.equal(writes[1].body.condition, "DIRTY");
    assert.deepEqual(writes[1], writes[2]);
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

test("receipt conflict reloads outstanding quantities and preserves valid entries for a new operation", async () => {
  const writes = [];
  let reads = 0;
  const f = await fixture("material-handovers", { branch: 7 }, (route, path) => {
    if (path.endsWith("/workspace/options")) return route.fulfill({ json: options });
    if (route.request().method() === "GET") {
      reads++;
      return route.fulfill({ json: writes.length > 1 ? [] : [{
        documentId: 42, postedAt: "2026-12-08T09:00:00Z",
        lines: [
          { lineId: 51, itemId: 21, issued: 5, received: reads === 1 ? 0 : 3, outstanding: reads === 1 ? 5 : 2 },
          { lineId: 52, itemId: 22, issued: 4, received: 0, outstanding: 4 },
        ],
      }] });
    }
    writes.push(route.request().postDataJSON());
    return writes.length === 1
      ? route.fulfill({ status: 409, json: { title: "RECEIPT_EXCEEDS_OUTSTANDING" } })
      : route.fulfill({ json: {} });
  });
  try {
    await f.page.locator("summary").click();
    await f.page.getByRole("button", { name: "Xác nhận thực nhận" }).click();
    await expect(f.page.getByText("Vật tư chờ nhận thực tế")).toHaveCount(0);
    await expect(f.page.getByText("Tải lại bàn giao")).toHaveCount(0);
    const dialog = f.page.getByRole("dialog");
    const first = dialog.locator('[name="line-51"]');
    const second = dialog.locator('[name="line-52"]');
    const reason = dialog.locator('[name="reason"]');
    const submit = dialog.getByRole("button", { name: "Xác nhận", exact: true });
    await expect(first).toHaveValue("5");
    await expect(second).toHaveValue("4");
    await second.fill("3");
    await reason.fill("Thiếu một khăn");
    await submit.click();
    await f.page.getByRole("button", { name: "Đóng thông báo" }).click();
    await expect(first).toHaveAttribute("max", "2");
    await expect(first).toBeEditable();
    await expect(first).toHaveValue("2");
    await expect(second).toHaveValue("3");
    await expect(reason).toHaveValue("Thiếu một khăn");
    await submit.click();
    await expect(dialog).toHaveCount(0);
    assert.equal(writes.length, 2);
    assert.notEqual(writes[1].operationKey, writes[0].operationKey);
    assert.deepEqual(writes[1].lines, [{ lineId: 51, quantity: 2 }, { lineId: 52, quantity: 3 }]);
    assert.equal(writes[1].discrepancyReason, "Thiếu một khăn");
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

test("personal refill displays available quantities and sends the selected keeper", async () => {
  const writes = [];
  const f = await fixture("personal-material-request", {initial: false}, (route, path) => {
    if (path.endsWith("/refill-options")) return route.fulfill({json: {
      ...options, items: options.items.map(i => ({...i, purpose:"PERSONAL"})),
      availableQty: {22: 2}, storekeepers: [{userId: 51, fullName:"Mai"}],
    }});
    writes.push(route.request().postDataJSON());
    return route.fulfill({json:{documentId:44}});
  });
  try {
    await f.page.getByRole("combobox", {name:"Thủ kho nhận thông báo"}).selectOption("51");
    await f.page.getByRole("checkbox", { name: "Chọn Khăn lau", exact: true }).check();
    await f.page.getByRole("spinbutton", {name:"Số lượng Khăn lau"}).fill("3");
    await expect(f.page.getByText(/Kho còn 2 Cái có thể cấp. Không đủ/)).toBeVisible();
    await f.page.getByRole("textbox", {name:"Lý do yêu cầu"}).fill("Cần khăn lau");
    await f.page.getByRole("button", {name:"Gửi yêu cầu", exact:true}).click();
    await expect.poll(() => writes.length).toBe(1);
    assert.equal(writes[0].linenRecipientId, 51);
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

test("merged additional form accepts short reasons and rejects whitespace with Vietnamese validation", async () => {
  const writes = [];
  const f = await fixture("personal-material-request", { initial: false }, (route, path) => {
    if (path.endsWith("/refill-options")) return route.fulfill({ json: options });
    writes.push(route.request().postDataJSON());
    return writes.length === 1
      ? route.fulfill({ status: 400, json: { title: "REASON_REQUIRES_10_TO_2000_CHARACTERS" } })
      : route.fulfill({ json: { documentId: 44 } });
  });
  try {
    await f.page.getByRole("checkbox", { name: "Chọn Khăn lau", exact: true }).check();
    const reason = f.page.getByRole("textbox", { name: "Lý do yêu cầu" });
    const submit = f.page.getByRole("button", { name: "Gửi yêu cầu", exact: true });
    assert.equal(await reason.getAttribute("minlength"), null);
    await expect(reason).toHaveAttribute("maxlength", "2000");
    await reason.fill("   ");
    await submit.click();
    assert.equal(await reason.evaluate(element => element.validationMessage), "Vui lòng nhập hoặc chọn thông tin này.");
    assert.equal(writes.length, 0);
    await reason.fill("X");
    await submit.click();
    await expect(f.page.getByText("Vui lòng nhập lý do không rỗng, tối đa 2.000 ký tự.")).toBeVisible();
    assert.equal(writes[0].reason, "X");
    await reason.fill("Hủy");
    await submit.click();
    await closeReceipt(f.page, 44);
    assert.equal(writes.length, 2);
    assert.deepEqual(writes[1].items, [{ itemId: 22, quantity: 1 }]);
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

test("zero holdings initial request uses MR endpoint and uncertain retry freezes key/payload", async () => {
  const writes=[];
  const f=await fixture("personal-material-request",{initial:true},(route,path)=>{
    if(path.endsWith("/refill-options"))return route.fulfill({json:options});
    assert.ok(path.endsWith("/requests/materials"));writes.push(route.request().postDataJSON());
    return writes.length===1?route.fulfill({status:500,json:{title:"INTERNAL_ERROR"}}):route.fulfill({json:{documentId:44}});
  });
  try {
    await expect(f.page.getByText(/08\/12\/2026/)).toBeVisible();
    await expect(f.page.getByRole("spinbutton")).toHaveCount(0);
    await expect(f.page.getByRole("checkbox")).toHaveCount(0);
    await expect(f.page.getByRole("combobox")).toHaveCount(0);
    await expect(f.page.getByRole("textbox")).toHaveCount(0);
    await expect(f.page.getByText(/phòng được giao/)).toHaveCount(0);
    await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await expect(f.page.getByRole("button",{name:"Thử gửi lại",exact:true})).toBeEnabled();
    await f.page.getByRole("button",{name:"Thử gửi lại",exact:true}).click();
    await closeReceipt(f.page, 44);
    assert.equal(writes.length,2);assert.deepEqual(writes[0],writes[1]);
    assert.equal(writes[0].initial,true);assert.equal(writes[0].branchId,7);assert.equal(writes[0].warehouseId,31);
    assert.equal(writes[0].allocationId,undefined);assert.deepEqual(writes[0].items,[{itemId:22,quantity:3},{itemId:24,quantity:4}]);
    assert.equal(writes[0].kitVersion,"verified-preview");assert.equal(writes[0].reason,"Yêu cầu cấp vật tư phục vụ công việc buồng phòng đầu ca.");
    assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("missing fixed kit configuration is never reported covered or submitted",async()=>{
  const f=await fixture("personal-material-request",{initial:true},route=>route.fulfill({json:{...options,kit:{...options.kit,lines:[],warnings:["CL-MOP: sai đơn vị cơ sở."]}}}));
  try{
    await expect(f.page.getByText("CL-MOP: sai đơn vị cơ sở.")).toBeVisible();
    await expect(f.page.getByText("Đã đủ vật tư đầu ca.",{exact:true})).toHaveCount(0);
    await expect(f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true})).toBeDisabled();
  }finally{await f.browser.close();}
});

test("refresh keeps an unavailable selection visible and removable without losing other quantities",async()=>{
  let reads=0;const writes=[];
  const f=await fixture("personal-material-request",{initial:false},(route,path)=>{
    if(path.endsWith("/refill-options"))return route.fulfill({json:++reads===1?options:{...options,items:options.items.filter(i=>i.itemId!==21)}});
    writes.push(route.request().postDataJSON());return writes.length===1?route.fulfill({status:409,json:{title:"MATERIAL_ITEM_NOT_ELIGIBLE"}}):route.fulfill({json:{documentId:40}});
  });
  try{
    await f.page.getByRole("checkbox",{name:"Chọn Dung dịch vệ sinh",exact:true}).check();
    await f.page.getByRole("checkbox",{name:"Chọn Khăn lau",exact:true}).check();
    await f.page.getByRole("spinbutton",{name:"Số lượng Khăn lau"}).fill("3");
    await f.page.getByRole("textbox",{name:"Lý do yêu cầu"}).fill("Cần thêm vật tư cho công việc");
    await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await f.page.getByRole("button",{name:"Tải lại vật tư",exact:true}).click();
    await expect(f.page.getByText(/Một vật tư đã chọn không còn khả dụng/)).toBeVisible();
    await expect(f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true})).toBeDisabled();
    await f.page.getByRole("button",{name:"Bỏ Dung dịch vệ sinh",exact:true}).click();
    await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await expect.poll(()=>writes.length).toBe(2);assert.deepEqual(writes[1].items,[{itemId:22,quantity:3}]);
    assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("mixed intent requires assigned room and keeper, retries the entire atomic payload and shows real group results",async()=>{
  const writes=[];const expanded={...options,items:[...options.items,
    {itemId:31,name:"Khăn tắm",unit:"Cái",classification:"REUSABLE",categoryId:1,purpose:"LINEN",selectable:true},
    {itemId:32,name:"Ấm siêu tốc",unit:"Cái",classification:"REUSABLE",categoryId:5,purpose:"ROOM",selectable:true},
    {itemId:33,name:"Không khả dụng",unit:"Cái",classification:"REUSABLE",categoryId:5,purpose:"ROOM",selectable:false,blockedReason:"Chưa có chính sách phù hợp"}],
    coordination:{linenRecipients:[{userId:51,fullName:"Thủ kho"}],roomRecipients:[{userId:52,fullName:"Giám sát"}],rooms:[{workId:71,roomId:8,code:"101"}]}};
  const f=await fixture("personal-material-request",{initial:false},(route,path)=>{
    if(path.endsWith("/refill-options"))return route.fulfill({json:expanded});
    if(path.endsWith("/materials/rooms"))return route.fulfill({json:expanded.coordination.rooms});
    writes.push(route.request().postDataJSON());return writes.length===1?route.fulfill({status:500,json:{title:"INTERNAL_ERROR"}}):route.fulfill({json:{atomic:true,groups:[{purpose:"PERSONAL",id:100,resource:"document"},{purpose:"LINEN",id:101,resource:"document",documentId:101},{purpose:"ROOM",id:102,resource:"document"}]}});
  });
  try{
    await f.page.getByRole("checkbox",{name:"Chọn Dung dịch vệ sinh",exact:true}).check();
    await f.page.getByRole("button",{name:/Đồ vải \(/}).click();await f.page.getByRole("checkbox",{name:"Chọn Khăn tắm",exact:true}).check();
    await f.page.getByRole("button",{name:/Đồ dùng phòng dự phòng \(/}).click();
    await f.page.getByRole("checkbox",{name:"Chọn tất cả vật tư trong nhóm hiện tại"}).check();
    await expect(f.page.getByRole("checkbox",{name:"Chọn Không khả dụng",exact:true})).not.toBeChecked();
    await expect(f.page.getByRole("checkbox",{name:"Chọn Không khả dụng",exact:true})).toBeDisabled();
    await f.page.getByRole("textbox",{name:"Lý do yêu cầu"}).fill("Cần phối hợp chuẩn bị trong ca");
    await expect(f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true})).toBeDisabled();
    await f.page.getByLabel("Người nhận yêu cầu đồ vải").selectOption("51");
    await expect(f.page.getByLabel("Người nhận yêu cầu đồ dùng phòng")).toHaveCount(0);
    await f.page.getByLabel("Phòng thuộc công việc được giao").selectOption("71");
    await f.page.getByRole("button",{name:/Vật tư bảo trì \(/}).click();
    await expect(f.page.getByText(/Dành cho bộ phận bảo trì/)).toBeVisible();
    await expect(f.page.getByRole("checkbox",{name:"Chọn tất cả vật tư trong nhóm hiện tại"})).toBeDisabled();
    await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await f.page.getByRole("button",{name:"Thử gửi lại",exact:true}).click();
    await expect(f.page.getByRole("status",{name:"Kết quả gửi yêu cầu"})).toContainText("#102");
    const receipt = f.page.getByRole("status", { name: "Kết quả gửi yêu cầu" });
    await expect(receipt.getByRole("link")).toHaveCount(3);
    await expect(receipt.getByRole("link").nth(1)).toHaveAttribute("href", "#documents?kind=MATERIAL_REQUEST&id=101");
    assert.deepEqual(writes[0],writes[1]);assert.equal(writes[0].items.length,3);assert.equal(writes[0].roomWorkId,71);assert.equal(writes[0].roomRecipientId,undefined);
    await expect(f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true})).toHaveCount(0);
    assert.equal(await f.page.evaluate(()=>window.saved),undefined);assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("definitive business rejection unlocks correction and additional request keeps its context",async()=>{
  const writes=[];
  const f=await fixture("personal-material-request",{initial:false},(route,path)=>{
    if(path.endsWith("/refill-options"))return route.fulfill({json:options});
    writes.push(route.request().postDataJSON());return route.fulfill({status:409,json:{title:"MATERIAL_ITEM_NOT_ELIGIBLE"}});
  });
  try{
    await f.page.getByRole("checkbox",{name:"Chọn Dung dịch vệ sinh",exact:true}).check();await f.page.getByRole("spinbutton",{name:"Số lượng Dung dịch vệ sinh"}).fill("2");
    await f.page.getByRole("textbox",{name:"Lý do yêu cầu"}).fill("Cần thêm vật tư trong ca");
    await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await expect(f.page.getByRole("spinbutton",{name:"Số lượng Dung dịch vệ sinh"})).toBeEnabled();
    await f.page.getByRole("spinbutton",{name:"Số lượng Dung dịch vệ sinh"}).fill("3");await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await expect.poll(()=>writes.length).toBe(2);
    assert.equal(writes[0].initial,false);assert.notEqual(writes[0].operationKey,writes[1].operationKey);
    assert.equal(writes[1].items[0].quantity,3);
  }finally{await f.browser.close();}
});

async function closeReceipt(page, id) {
  await expect(page.getByRole("status", {name:"Kết quả gửi yêu cầu"})).toContainText("#" + id);
  await expect(page.getByRole("button", {name:"Gửi yêu cầu", exact:true})).toHaveCount(0);
  await page.getByRole("button", {name:"Đóng", exact:true}).click();
  await expect.poll(() => page.evaluate(() => window.saved)).toBe(id);
}

test("category selection, indeterminate select-all, summaries and reset preserve only chosen items",async()=>{
  const writes=[];
  const f=await fixture("personal-material-request",{initial:false},(route,path)=>{
    if(path.endsWith("/refill-options"))return route.fulfill({json:options});
    writes.push(route.request().postDataJSON());return route.fulfill({json:{documentId:55}});
  });
  try{
    const all=f.page.getByRole("checkbox",{name:"Chọn tất cả vật tư trong nhóm hiện tại"});
    await expect(f.page.getByRole("combobox")).toHaveCount(0);
    await expect(f.page.getByRole("button",{name:/Hóa chất và dụng cụ vệ sinh/})).toBeVisible();
    await f.page.getByRole("checkbox",{name:"Chọn Dung dịch vệ sinh",exact:true}).check();
    await f.page.getByRole("spinbutton",{name:"Số lượng Dung dịch vệ sinh"}).fill("5");
    assert.equal(await all.evaluate(e=>e.indeterminate),true);
    await all.check();await expect(f.page.getByRole("checkbox",{name:"Chọn Khăn lau",exact:true})).toBeChecked();
    await f.page.getByRole("button",{name:/Đồ dùng tiêu hao phòng/}).click();
    await all.check();await f.page.getByRole("spinbutton",{name:"Số lượng Dầu gội"}).fill("2");
    await expect(f.page.getByRole("region",{name:"Vật tư đã chọn"})).toContainText("Dung dịch vệ sinh: 5 Lít");
    await expect(f.page.getByRole("heading",{name:"Đã chọn 3 loại vật tư"})).toBeVisible();
    await f.page.getByRole("button",{name:/Hóa chất và dụng cụ vệ sinh/}).click();
    await expect(f.page.getByRole("spinbutton",{name:"Số lượng Dung dịch vệ sinh"})).toHaveValue("5");
    await all.uncheck();await expect(f.page.getByRole("heading",{name:"Đã chọn 1 loại vật tư"})).toBeVisible();
    await f.page.getByRole("button",{name:/Vật tư bảo trì/}).click();
    await expect(all).toBeDisabled();await expect(f.page.getByText(/Dành cho bộ phận bảo trì/)).toBeVisible();
    await f.page.getByRole("textbox",{name:"Lý do yêu cầu"}).fill("Bổ sung đúng vật tư đã chọn");
    await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await closeReceipt(f.page, 55);
    assert.deepEqual(writes[0].items,[{itemId:23,quantity:2}]);assert.equal(writes.length,1);
    await expect(f.page.getByRole("heading",{name:"Đã chọn 0 loại vật tư"})).toBeVisible();
    await expect(f.page.getByRole("textbox",{name:"Lý do yêu cầu"})).toHaveValue("");
  }finally{await f.browser.close();}
});

test("compact table has normal checkboxes and fits mobile without horizontal document overflow",async()=>{
  const f=await fixture("personal-material-request",{initial:false},route=>route.fulfill({json:options}));
  try{
    await expect(f.page.getByRole("checkbox").first()).toBeVisible();
    const box=await f.page.getByRole("checkbox").first().boundingBox();assert.ok(box.width>=16&&box.width<=20&&box.height>=16&&box.height<=20);
    const row=await f.page.locator("tbody tr").first().boundingBox();assert.ok(row.height>=40&&row.height<=56);
    await f.page.setViewportSize({width:390,height:844});
    assert.ok(await f.page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await expect(f.page.getByRole("button",{name:"Hủy",exact:true})).toBeVisible();
    await captureScreenshot(f.page, "hotelops-kit-refinement/additional-mobile.png");
  }finally{await f.browser.close();}
});

for(const pending of [false,true])test(`initial covered/pending state blocks submission: pending=${pending}`,async()=>{
  const f=await fixture("personal-material-request",{initial:true},route=>route.fulfill({json:{...options,kit:{...options.kit,
    lines:options.kit.lines.map(i=>({...i,quantity:0})),pendingDocumentId:pending?44:null,pendingStatus:pending?"PENDING_APPROVAL":null}}}));
  try{
    await expect(f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true})).toBeDisabled();
    await expect(f.page.getByText(pending?/Yêu cầu đầu ca #44/:"Đã đủ vật tư đầu ca.")).toBeVisible();
  }finally{await f.browser.close();}
});

for(const role of ["MAINTENANCE_STAFF","OPERATION_MANAGER","HOUSEKEEPING_SUPERVISOR"])test(`${role} cannot open housekeeping request or fetch options`,async()=>{
  let reads=0;const f=await fixture("personal-material-request",{initial:true},route=>{reads++;return route.fulfill({json:options});},role);
  try{await expect(f.page.getByText(/Chức năng yêu cầu đầu và giữa ca/)).toBeVisible();assert.equal(reads,0);await expect(f.page.getByRole("button",{name:"Gửi yêu cầu"})).toHaveCount(0);}
  finally{await f.browser.close();}
});

test("HK workspace exposes current shift holdings without request history or management navigation",async()=>{
  const item={balanceId:1,itemId:21,name:"Dung dịch đang giữ",initialIssued:5,additionalIssued:2,used:3,returned:1,remaining:3,available:3};
  const gloves={...item,balanceId:2,itemId:22,code:"DEMO-ITEM-5",name:"Găng tay dùng một lần",initialIssued:4,additionalIssued:0,used:0,returned:0,remaining:4,available:4};
  const mop={positionId:3,itemId:23,code:"CL-MOP",name:"Cây lau nhà",status:"STAFF_HOLDING",initialIssued:1,additionalIssued:0,used:0,returned:0,quantity:1};
  const cloth={...mop,positionId:4,itemId:24,code:"CL-CLOTH",name:"Khăn lau",initialIssued:3,additionalIssued:2,used:1,returned:2,quantity:2};
  const allocation={allocationId:1,assignmentId:15,status:"OPEN",items:[item,gloves],reusableItems:[mop,cloth]};
  const requests=[{documentId:44,documentNo:"MR-REAL",status:"FULFILLED",lines:[{itemId:21,name:"Vật tư thật",unit:"Thùng",requested:2,approved:2,issued:2,awaitingReceipt:2}]},
    {documentId:40,status:"COMPLETED",initial:true,createdAt:"2026-12-23T03:00:00Z",lines:[]}];
  const paths=[];const f=await fixture("personal-materials",{},(route,path)=>{
    paths.push(route.request().url());
    if(path.endsWith("/workday"))return route.fulfill({json:{active:{assignmentId:15,shiftId:4,name:"Ca hiện tại",status:"WORKING",startedAt:"2026-12-24T01:00:00Z"},shifts:[{shiftId:4,roleCode:"HK_STAFF"}]}});
    if(path.endsWith("/supplies/allocations"))return route.fulfill({json:[allocation,
      {...allocation,allocationId:2,assignmentId:14,items:[{...item,name:"Vật tư ca trước"}]},
      {...allocation,allocationId:3,status:"CLOSED",items:[{...item,name:"Lượt cấp đã đóng"}]}]});
    return route.fulfill({json:path.endsWith("/requests/materials")?{items:requests,total:requests.length}:[]});
  });
  try{
    await expect(f.page.getByRole("button",{name:"Yêu cầu vật tư đầu ca",exact:true})).toBeVisible();
    await expect(f.page.getByRole("button",{name:"Bổ sung vật tư giữa ca",exact:true})).toBeVisible();
    const holdings=f.page.getByRole("region",{name:"Vật tư đang giữ trong ca"});
    await expect(holdings.getByRole("row").filter({hasText:"Dung dịch đang giữ"}).getByRole("cell")).toHaveText(["Dung dịch đang giữ","5","2","3","1","3","Ghi nhận sử dụng"]);
    const stockRow=name=>holdings.getByRole("row").filter({hasText:name});
    const quantities=name=>stockRow(name).locator("td[data-label]");
    await expect(stockRow(item.name).getByRole("button",{name:"Ghi nhận sử dụng",exact:true})).toBeEnabled();
    await expect(quantities(mop.name)).toHaveText(["1","0","0","0","1"]);
    await expect(quantities(cloth.name)).toHaveText(["3","2","1","2","2"]);
    await expect(quantities(gloves.name)).toHaveText(["4","0","0","0","4"]);
    await expect(holdings.getByText(/Vật tư ca trước|Lượt cấp đã đóng/)).toHaveCount(0);
    Object.assign(gloves,{used:4,remaining:0,available:0});
    Object.assign(mop,{returned:1,quantity:0});
    await f.page.evaluate(() => window.dispatchEvent(new Event("compact:materials-changed")));
    await expect(quantities(gloves.name)).toHaveText(["4","0","4","0","0"]);
    await expect(quantities(mop.name)).toHaveText(["1","0","0","1","0"]);
    await expect.poll(() => paths.filter(p => p.includes("/supplies/handovers?branchId=7")).length).toBeGreaterThan(1);
    await expect(f.page.getByRole("heading",{name:"Vật tư chờ nhận thực tế"})).toHaveCount(0);
    await expect(holdings.getByText(/Kiểm đếm trước khi xác nhận|Tải lại bàn giao|Không còn phiếu chờ nhận/)).toHaveCount(0);
    await expect(f.page.getByText(/Lịch sử yêu cầu/)).toHaveCount(0);
    requests.push({documentId:45,status:"REJECTED",initial:true,createdAt:"2026-12-24T02:00:00Z",lines:[]});
    await f.page.evaluate(() => window.dispatchEvent(new Event("compact:materials-changed")));
    await expect(f.page.getByRole("button",{name:"Yêu cầu vật tư đầu ca",exact:true})).toBeVisible();
    requests.push({documentId:46,status:"COMPLETED",initial:true,createdAt:"2026-12-24T03:00:00Z",lines:[]});
    await f.page.evaluate(() => window.dispatchEvent(new Event("compact:materials-changed")));
    await expect(f.page.getByRole("button",{name:"Yêu cầu vật tư đầu ca",exact:true})).toHaveCount(0);
    await expect(f.page.getByRole("button",{name:"Bổ sung vật tư giữa ca",exact:true})).toBeVisible();
    await expect(f.page.getByRole("region", {name: "Vật tư đã được duyệt"}).getByText("Chờ nhận", {exact: true})).toBeVisible();
    const allocations=paths.filter(p=>p.includes("supplies/allocations?"));
    assert.ok(allocations.length>0);
    for(const path of allocations)assert.deepEqual(Object.fromEntries(new URL(path).searchParams),{branchId:"7",userId:"10",assignmentId:"15"});
    assert.ok(paths.some(p=>p.includes("workday?branchId=7")));
    assert.ok(!paths.some(p=>/\/catalog\/|\/inventory\/|\/returns/.test(p)));assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("five real categories filter full dataset before pagination and reset the page",async()=>{
  const codes=["LINEN","AMENITIES","CLEANING","MAINTENANCE","ROOM_SPARE"];
  const rows=Array.from({length:60},(_,index)=>({warehouseId:31,itemId:index+1,item:`Vật tư ${String(index+1).padStart(2,"0")}`,code:`ORIGINAL-${index}`,warehouse:"Kho chính",unit:"Cái",baseQty:10,availableQty:10,isActive:true,categoryId:100+index%5,categoryCode:codes[index%5],categoryName:codes[index%5]}));
  const f=await fixture("stock",{readScope:7},route=>route.fulfill({json:rows}),"OPERATION_MANAGER");
  try{
    await expect(f.page.getByRole("button",{name:"Đồ vải (12)",exact:true})).toBeVisible();
    await f.page.getByRole("button",{name:"Tiếp",exact:true}).click();
    await expect(f.page.getByText(/Trang 2 \/ 3/)).toBeVisible();
    await f.page.getByRole("button",{name:"Hóa chất và dụng cụ vệ sinh (12)",exact:true}).click();
    await expect(f.page.getByText(/Trang 1 \/ 1/)).toBeVisible();
    await expect(f.page.locator("tbody tr")).toHaveCount(12);
    await expect(f.page.getByRole("cell",{name:"Vật tư 58",exact:true})).toBeVisible();
    await expect(f.page.getByRole("cell",{name:"Vật tư 01",exact:true})).toHaveCount(0);
    await f.page.getByRole("textbox",{name:"Tìm vật tư"}).fill("58");
    await expect(f.page.locator("tbody tr")).toHaveCount(1);
    await f.page.setViewportSize({width:390,height:844});await expect(f.page.getByRole("button",{name:"Đồ dùng phòng dự phòng (12)",exact:true})).toBeVisible();
    assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("room details localize actual conditions and preserve identities and PMS events",async()=>{
  const assets=[
    {assetId:1,assetCode:"DEMO-ORIGINAL-1",name:"Quạt thực tế",typeName:"Quạt",conditionCode:"GOOD"},
    {assetId:2,assetCode:"ORIGINAL-2",name:"Quạt hỏng",typeName:"Quạt",conditionCode:"FAULTY"},
    {assetId:3,assetCode:"ORIGINAL-3",name:"Máy đang sửa",typeName:"Máy",conditionCode:"UNDER_REPAIR"},
  ];
  const f=await fixture("rooms",{readScope:7},(route,path)=>route.fulfill({json:path.endsWith("/history")?{
    canViewAssets:true,canViewSupplies:true,assets,
    assetQuantities:assets.map(a=>({typeName:a.typeName,conditionCode:a.conditionCode,quantity:1})),
    reusableItems:[],events:[{fields:{eventType:"CHECKOUT",note:"PMS event original",occurredAt:"2026-12-08T12:00:00Z"}}],
  }:[{roomId:71,code:"101",readiness:"DIRTY",roomTypeName:"Standard",capacity:2,isOccupied:false,isBlocked:false}]}),"OPERATION_MANAGER");
  try{
    const dialog=f.page.getByRole("dialog");
    await expect(dialog.getByRole("cell",{name:"DEMO-ORIGINAL-1",exact:true})).toBeVisible();
    await expect(dialog.getByRole("cell",{name:"Tốt",exact:true})).toBeVisible();
    await expect(dialog.getByRole("cell",{name:"Hỏng",exact:true})).toBeVisible();
    await expect(dialog.getByRole("cell",{name:"Đang sửa chữa",exact:true})).toBeVisible();
    await expect(dialog.getByText("Quạt · Tốt: 1",{exact:true})).toBeVisible();
    await expect(dialog.getByText("Chưa có vị trí vật tư được ghi nhận.",{exact:true})).toBeVisible();
    await expect(dialog.getByText("PMS event original",{exact:true})).toBeVisible();
    await expect(dialog.getByText(/^(GOOD|FAULTY|UNDER_REPAIR)$/)).toHaveCount(0);
    assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

for (const [role, grant] of [["HOUSEKEEPING_SUPERVISOR", "CLEANING_ASSIGN"], ["OPERATION_MANAGER", "MR_VIEW"]]) test(role + " opens scoped room form without general create or room-view grants", async () => {
  const reads=[];
  const f=await fixture("documents",{materialOnly:true},(route,path)=>{
    reads.push(path);
    if(path.endsWith("/documents/room-allocation/options"))return route.fulfill({json:{rooms:[{roomId:80,code:"301",locationId:9,roomTypeId:4}],locations:[{locationId:9,name:"Tầng 3",kind:"FLOOR",isActive:true}],roomTypes:[{roomTypeId:4,name:"Đơn",isActive:true}],items:[],warehouses:[],departments:[]}});
    if(path.endsWith("/workspace/options"))return route.fulfill({json:{rooms:[],items:[],warehouses:[],departments:[]}});
    return route.fulfill({json:{items:[],total:0}});
  },role,[grant]);
  try{
    await f.page.getByRole("button",{name:"Yêu cầu cấp đồ dùng cho nhiều phòng",exact:true}).click();
    await expect(f.page.getByRole("checkbox",{name:"Phòng 301",exact:true})).toBeVisible();
    await expect(f.page.getByRole("button",{name:"+ Tạo chứng từ",exact:true})).toHaveCount(0);
    await f.page.getByRole("button",{name:"Lọc phòng theo tầng/loại",exact:true}).click();
    await f.page.getByLabel("Tầng",{exact:true}).selectOption("9");
    assert.ok(reads.includes("/api/v2/documents/room-allocation/options"));assert.ok(!reads.some(p=>p.includes("/catalog/")));assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("material history shows persisted room approver and issuer without invented employee receipt", async()=>{
  const f=await fixture("material-request-history",{branch:7,revision:0},route=>route.fulfill({json:{total:1,items:[{documentId:9,documentNo:"MR-ROOM",status:"PARTIALLY_ISSUED",room:"301",requester:"Người yêu cầu",department:"Buồng phòng",warehouse:"Kho chính",approvedAt:"2026-12-10T03:00:00Z",approver:"Thủ kho thực",lines:[{lineId:1,itemId:3,code:"RM-KETTLE",name:"Ấm siêu tốc",unit:"Cái",requested:3,approved:2,issued:1,outstanding:1,received:null}],issues:[{documentId:10,documentNo:"ISSUE-REAL",issuer:"Người xuất thực",postedAt:"2026-12-10T04:00:00Z"}],events:[{documentEventId:8,eventType:"reject",actor:"Thủ kho thực",occurredAt:"2026-12-10T02:00:00Z",reason:"Lý do thực tế lưu trong sự kiện"}]}]}}));
  try{
    await expect(f.page.getByRole("columnheader")).toHaveText(["Mã phiếu","Loại đơn","Trạng thái","Thao tác"]);
    await expect(f.page.getByText("Cấp đồ dùng phòng 301",{exact:true})).toBeVisible();
    await expect(f.page.getByText(/Thủ kho thực|Ấm siêu tốc/)).toHaveCount(0);
    await f.page.getByRole("button",{name:"Xem chi tiết MR-ROOM",exact:true}).click();
    const detail=f.page.getByRole("dialog");
    await expect(detail.getByText(/^Thủ kho thực · /).first()).toBeVisible();
    await expect(detail.getByText(/^Người xuất thực · /)).toBeVisible();
    await expect(detail.getByText(/ISSUE-REAL/)).toHaveCount(0);
    await expect(detail.getByRole("columnheader")).toHaveText(["Vật tư","Yêu cầu","Duyệt","Xuất","Còn cấp"]);
    await expect(detail.getByRole("row",{name:/Ấm siêu tốc/}).getByRole("cell")).toHaveText(["Ấm siêu tốc (Cái)","3","2","1","1"]);
    await expect(f.page.getByRole("heading",{name:"Lịch sử xử lý",exact:true})).toBeVisible();
    await expect(f.page.getByText(/Lý do thực tế lưu trong sự kiện/)).toBeVisible();assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});
