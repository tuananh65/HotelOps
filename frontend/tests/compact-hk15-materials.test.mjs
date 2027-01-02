import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

for (const initial of [true,false]) for (const count of [0,1,2]) test(`configured LINEN ${initial?"initial":"additional"}: ${count} eligible types`,async()=>{
  const writes=[];
  const types=Array.from({length:count},(_,i)=>({referenceId:40+i,name:`Loại đồ vải ${i+1}`,recipientIds:[20+i]}));
  const f=await fixture("personal-material-request",{initial},(route,path)=>{
    if(path.endsWith("/refill-options"))return route.fulfill({json:{branchId:7,warehouseId:1,assignmentId:15,shiftName:"Ca sáng",workDate:"2026-12-15",
      categories:[{id:1,code:"LINEN",name:"Đồ vải"}],coordination:{linenConfigured:true,linenTypes:types,linenRecipients:[{userId:20,fullName:"Kho A"},{userId:21,fullName:"Kho B"}]},
      items:[{itemId:2,code:"LIN-SHEET",name:"Ga giường",unit:"Cái",purpose:"LINEN",categoryId:1,categoryCode:"LINEN",classification:"REUSABLE",selectable:true}],
      kit:{lines:[{itemId:2,name:"Ga giường",unit:"Cái",section:"LINEN",quantity:5}],warnings:[],version:"kit-v1"}}});
    writes.push(route.request().postDataJSON());
    return route.fulfill({json:{groups:initial ? [{id:32,purpose:"PERSONAL",resource:"document"}] : [{id:31,purpose:"LINEN",resource:"work",documentId:32}]}});
  });
  try{
    if(initial){
      await expect(f.page.getByText("Ga giường",{exact:true})).toBeVisible();
      await expect(f.page.getByRole("combobox")).toHaveCount(0);
      await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
      await expect(f.page.getByRole("link",{name:"Xem phiếu"})).toHaveCount(1);
      assert.equal(writes.length,1);
      assert.deepEqual(writes[0].items,[{itemId:2,quantity:5}]);
      assert.equal(writes[0].linenRecipientId,null);
      assert.equal(writes[0].linenRequestTypeId,null);
      return;
    }
    await f.page.getByRole("checkbox",{name:"Chọn Ga giường",exact:true}).check();
    await f.page.getByLabel("Lý do yêu cầu").fill("Cấp ga thực tế");
    const type=f.page.getByLabel("Loại yêu cầu đồ vải",{exact:true});
    if(count===0){await expect(f.page.getByRole("alert")).toContainText("Chưa có loại cấp đồ vải");await expect(f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true})).toBeDisabled();assert.equal(writes.length,0);return;}
    if(count===1)await expect(type).toHaveValue("40");
    else {await expect(type).toHaveValue("");await type.selectOption("41");}
    const chosen=count===1?20:21;
    await expect(f.page.getByLabel("Người nhận yêu cầu đồ vải").locator("option")).toHaveCount(2);
    await f.page.getByLabel("Người nhận yêu cầu đồ vải").selectOption(String(chosen));
    await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await expect(f.page.getByRole("heading",{name:"Đã gửi yêu cầu vật tư"})).toBeVisible();
    assert.equal(writes[0].linenRequestTypeId,chosen+20);assert.equal(writes[0].linenRecipientId,chosen);
    assert.equal(writes[0].initial,initial);assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("initial kit groups all shortages in one mobile table and submits once without a recipient", async () => {
  const lines = [
    { itemId: 1, name: "Ga giường", unit: "Cái", section: "LINEN", quantity: 5 },
    { itemId: 2, name: "Bàn chải đánh răng", unit: "Cái", section: "ROOM", quantity: 10 },
    { itemId: 3, name: "Găng tay dùng một lần", unit: "Đôi", section: "CLEANING", quantity: 4 },
    { itemId: 4, name: "Cây lau nhà", unit: "Cái", section: "TOOLS", quantity: 1 },
    { itemId: 5, name: "Khăn lau", unit: "Cái", section: "TOOLS", quantity: 0 },
  ];
  const writes = [];
  const f = await fixture("personal-material-request", { initial: true }, (route, path) => {
    if (path.endsWith("/refill-options")) return route.fulfill({ json: {
      branchId: 7, warehouseId: 1, assignmentId: 15, shiftName: "Buồng phòng • sáng", workDate: "2026-12-23",
      kit: { lines, warnings: [], version: "kit-v1" }, shortages: [2],
      storekeepers: [{ userId: 20, fullName: "Kho A" }],
    } });
    assert.ok(path.endsWith("/requests/materials"));
    writes.push(route.request().postDataJSON());
    return route.fulfill({ json: { documentId: 32 } });
  });
  try {
    const table = f.page.getByRole("table");
    await expect(table).toHaveCount(1);
    await expect(table.getByRole("columnheader")).toHaveText(["Tên vật tư", "Loại vật tư", "Số lượng cần cấp", "Đơn vị"]);
    await expect(f.page.getByRole("combobox")).toHaveCount(0);
    const rows = table.locator("tbody tr");
    await expect(rows.locator("td:first-child span")).toHaveText(["Găng tay dùng một lần", "Cây lau nhà", "Bàn chải đánh răng", "Ga giường"]);
    await expect(rows.locator("td:nth-child(2)")).toHaveText(["Dụng cụ vệ sinh", "Dụng cụ vệ sinh", "Vật tư tiêu hao", "Đồ vải sạch"]);
    await expect(rows.nth(2)).toContainText("Kho chưa đủ số lượng đầu ca.");
    for (const width of [1280, 390, 320]) {
      await f.page.setViewportSize({ width, height: 800 });
      const colors = await rows.evaluateAll(elements => elements.map(row =>
        [...row.cells].map(cell => getComputedStyle(cell).backgroundColor)));
      assert.ok(colors.every(row => new Set(row).size === 1 && row[0] !== "rgba(0, 0, 0, 0)"));
      assert.equal(colors[0][0], colors[1][0]);
      assert.equal(new Set(colors.flat()).size, 3);
      assert.ok(await table.evaluate(element => {
        const rect = element.getBoundingClientRect();
        return rect.left >= 0 && rect.right <= innerWidth &&
          [...element.querySelectorAll("th, td")].every(cell => cell.scrollWidth <= cell.clientWidth);
      }), `Table should fit at ${width}px`);
    }
    await f.page.getByRole("button", { name: "Gửi yêu cầu", exact: true }).click();
    await expect(f.page.getByRole("link", { name: "Xem phiếu" })).toHaveCount(1);
    assert.equal(writes.length, 1);
    assert.deepEqual(writes[0].items, lines.slice(0, 4).map(({ itemId, quantity }) => ({ itemId, quantity })));
    assert.equal(writes[0].linenRecipientId, null);
    assert.equal(writes[0].linenRequestTypeId, null);
    assert.deepEqual(f.errors, []);
  } finally { await f.browser.close(); }
});

const shampoo = {
  itemId: 1, code: "DEMO-ITEM-2", name: "Dầu gội", unit: "Chai", purpose: "CONSUMABLE",
  available: 10, recorded: 0, reference: null,
};
const sheet = {
  itemId: 2, code: "LIN-SHEET", name: "Ga giường", unit: "Cái", purpose: "LINEN",
  available: 5, roomQuantity: 4, recoverable: 3, recorded: 0, reference: null,
};
const roomPhoto = {
  name: "room.png", mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl2MAAAAASUVORK5CYII=", "base64"),
};

async function completionFixture(lines, { kind = "CLEANING", failFirst = false, refreshedLines } = {}) {
  const writes = [], reports = [];
  const work = { workId: 71, branchId: 7, rowVersion: "v1", kind };
  const f = await fixture("cleaning-completion-report", { work }, (route, path) => {
    const request = route.request();
    if (request.method() !== "GET") writes.push(path);
    if (path.endsWith("/material-checklist")) {
      const refreshed = reports.length > 0 && refreshedLines;
      return route.fulfill({ json: {
        userId: 10, workId: 71, roomId: 8, assignmentId: 15, executionStartedAt: "2026-12-15T08:00:00Z",
        version: refreshed ? "preview-v2" : "preview-v1", lines: refreshed || lines,
      } });
    }
    if (path.endsWith("/evidence")) return route.fulfill({ json: { fields: { attachmentId: 91 } } });
    if (!path.endsWith("/work/71/actions/complete")) return route.fulfill({ status: 404 });
    reports.push(request.postDataJSON());
    if (refreshedLines && reports.length === 1)
      return route.fulfill({ status: 409, json: { title: "CLEANING_MATERIAL_REPORT_CHANGED" } });
    if (failFirst && reports.length === 1) return route.fulfill({ status: 500, json: { title: "INTERNAL_ERROR" } });
    return route.fulfill({ json: {} });
  });
  await f.page.setViewportSize({ width: 390, height: 844 });
  const form = f.page.locator("form.action-form");
  const button = name => form.getByRole("button", { name, exact: true });
  const next = button("Tiếp tục");
  return {
    ...f, writes, reports, form, next,
    back: button("Quay lại"), submit: button("Xác nhận hoàn thành"),
    photo: form.locator('input[type="file"][multiple]'), note: form.locator('textarea[name="reason"]'),
    async expectBlocked(field) {
      await next.click();
      await expect(field).toHaveAttribute("aria-invalid", "true");
      await expect(field).toBeVisible();
    },
  };
}

test("zero stock stays visible on validation and recoverable linen remains visible", async () => {
  const f = await completionFixture([{...shampoo, available:0}, {...sheet, available:0}], {kind:"REWORK"});
  try {
    const check = f.form.getByLabel("Đã kiểm tra Dầu gội", {exact:true});
    await expect(check).toBeVisible();
    await f.form.getByRole("button", { name: "Tích tất cả", exact: true }).click();
    await expect(check).toBeChecked();
    await f.form.getByRole("button", { name: "Bỏ tích tất cả" }).click();
    await f.expectBlocked(check);
    await check.check();
    await f.next.click();
    await expect(f.form.getByRole("spinbutton", {name:"Thu hỏng Ga giường", exact:true})).toBeVisible();
    assert.deepEqual(f.writes, []);
  } finally {
    await f.browser.close();
  }
});

test("rework accepts an empty consumables step and derives dirty linen from the replacement and damaged counts", async () => {
  const f = await completionFixture([sheet], { kind: "REWORK" });
  try {
    const actual = f.form.getByRole("spinbutton", { name: "Thay Ga giường", exact: true });
    const damaged = f.form.getByRole("spinbutton", { name: "Thu hỏng Ga giường", exact: true });
    const checked = f.form.getByLabel("Đã kiểm tra Ga giường", { exact: true });
    await expect(f.form.getByRole("heading", { name: "Vật tư tiêu hao" })).toBeVisible();
    await expect(actual).toHaveCount(0);
    await f.next.click();
    await expect(actual).toHaveValue("0");
    await expect(damaged).toHaveValue("0");
    await expect(f.form).toContainText("cột Thu hỏng");
    await expect(f.form).not.toContainText(/thu bẩn/i);
    await expect(f.form.getByRole("spinbutton")).toHaveCount(2);
    await expect(f.form.getByRole("combobox")).toHaveCount(0);
    await actual.fill("2");
    await damaged.fill("1");
    await expect(checked).not.toBeChecked();
    await f.expectBlocked(checked);
    await checked.check();
    await actual.fill("4");
    await f.expectBlocked(actual);
    await actual.fill("2");
    for (const invalid of ["", "-1", "1.5", "3"]) {
      await damaged.fill(invalid);
      await f.expectBlocked(damaged);
    }
    await damaged.fill("1");
    await expect(f.form.getByRole("textbox")).toHaveCount(0);
    await f.form.getByRole("button", { name: "Tải lại số dư" }).click();
    await expect(actual).toHaveValue("2");
    await expect(damaged).toHaveValue("1");
    await expect(checked).toBeChecked();
    await f.next.click();
    await expect(f.submit).toBeDisabled();
    await f.photo.setInputFiles(roomPhoto);
    await expect(f.submit).toBeEnabled();
    assert.deepEqual(f.writes, []);
    await f.submit.click();
    await expect.poll(() => f.reports.length).toBe(1);
    assert.deepEqual(f.reports[0].materialReport.lines, [{
      itemId: 2, actual: 2, checked: true, reason: null,
      recoveredDirty: 1, recoveredDamaged: 1, linenAction: "REPLACE",
    }]);
    assert.deepEqual(f.errors, []);
  } finally {
    await f.browser.close();
  }
});

test("linen reports first placement, damaged-only recovery and a checked zero from the same step", async () => {
  const f = await completionFixture([
    { ...sheet, roomQuantity: 0, recoverable: 0 },
    { ...sheet, itemId: 3, code: "LIN-PILLOWCASE", name: "Vỏ gối", available: 0 },
    { ...sheet, itemId: 4, code: "DEMO-ITEM-3", name: "Khăn tắm", available: 0, roomQuantity: 0, recoverable: 0 },
  ]);
  try {
    await f.next.click();
    const table = f.form.getByRole("table", { name: "Đồ vải", exact: true });
    await table.getByRole("spinbutton", { name: "Thay Ga giường" }).fill("1");
    const damaged = table.getByRole("spinbutton", { name: "Thu hỏng Vỏ gối" });
    await damaged.fill("4");
    await expect(table.getByLabel("Đã kiểm tra Khăn tắm")).toHaveCount(1);
    await table.getByRole("checkbox", { name: "Tích tất cả", exact: true }).check();
    await expect(f.form.getByText("Đã kiểm 3/3", { exact: true })).toBeVisible();
    await f.expectBlocked(damaged);
    await damaged.fill("3");
    await f.next.click();
    await f.photo.setInputFiles(roomPhoto);
    await f.submit.click();
    await expect.poll(() => f.reports.length).toBe(1);
    assert.deepEqual(f.reports[0].materialReport.lines, [
      { itemId: 2, actual: 1, checked: true, reason: null, recoveredDirty: 0, recoveredDamaged: 0, linenAction: "FIRST" },
      { itemId: 3, actual: 0, checked: true, reason: null, recoveredDirty: 0, recoveredDamaged: 3, linenAction: "RECOVER" },
      { itemId: 4, actual: 0, checked: true, reason: null, recoveredDirty: 0, recoveredDamaged: 0, linenAction: null },
    ]);
    assert.deepEqual(f.errors, []);
  } finally {
    await f.browser.close();
  }
});

test("stocktake loads a warehouse category and distinguishes a blank count from an observed zero", async () => {
  const doc = {documentId:9,kind:"STOCKTAKE",branchId:7,status:"IN_PROGRESS",sourceWarehouseId:2,rowVersion:"v1"};
  const items = [{itemId:1,name:"Dầu gội",code:"DG",baseUnitId:1},{itemId:2,name:"Khăn",code:"KH",baseUnitId:1}];
  const lines = [], writes = [];
  const f = await fixture("inventory-documents", {group:"stocktaking"}, (route, path) => {
    if (path.endsWith("/workspace/options"))
      return route.fulfill({json:{warehouses:[{warehouseId:2,name:"Kho A"}],items,references:[]}});
    if (path.endsWith("/insights/stock"))
      return route.fulfill({json:items.map(i=>({...i,warehouseId:2,categoryId:i.itemId,categoryName:i.name}))});
    if (path.endsWith("/stocktake-items")) {
      writes.push(route.request().postDataJSON());
      lines.push({fields:{itemId:1,lineId:8,unitId:1,actualQty:1,countedQty:null,expectedQty:499}});
      doc.rowVersion="v2";
      return route.fulfill({json:{fields:doc}});
    }
    if (path.endsWith("/lines/8")) {
      const body = route.request().postDataJSON();
      writes.push(body);
      lines[0].fields.countedQty=body.countedQty;
      doc.rowVersion="v3";
      return route.fulfill({json:{document:{fields:doc},line:lines[0]}});
    }
    if (path.endsWith("/documents/9"))
      return route.fulfill({json:{document:{fields:doc},lines,events:[],inventory:{canEdit:true,lines:[],children:[],derivations:[]}}});
    return route.fulfill({json:{items:[{fields:doc}],total:1}});
  }, "STOREKEEPER", ["INVENTORY_VIEW","STOCKTAKE_PERFORM"]);
  try {
    await f.page.getByRole("button",{name:"Chi tiết"}).click();
    await f.page.getByRole("button",{name:"+ Thêm vật tư"}).click();
    await f.page.getByRole("button",{name:"Nạp toàn bộ kho (2)"}).click();
    await expect(f.page.getByRole("checkbox",{checked:true})).toHaveCount(2);
    await f.page.getByLabel("Nhóm vật tư").selectOption("1");
    await f.page.getByRole("button",{name:"Nạp theo nhóm"}).click();
    await f.page.getByRole("button",{name:"Thêm 1 vật tư"}).click();
    const count = f.page.getByLabel("Số lượng thực đếm");
    await expect(count).toHaveValue("");
    await expect(f.page.getByText("-499")).toHaveCount(0);
    assert.deepEqual(writes[0].itemIds,[1]);
    await count.fill("0");
    await count.blur();
    await expect(f.page.getByText("-499")).toBeVisible();
    await expect(count).toHaveValue("0");
    assert.equal(writes[1].rowVersion,"v2");
    assert.equal(writes[1].countedQty,0);
    assert.deepEqual(f.errors,[]);
  } finally {
    await f.browser.close();
  }
});

test("keeper approves, prepares, issues and follows an initial kit until it is received", async () => {
  const doc={documentId:24,kind:"MATERIAL_REQUEST",branchId:7,status:"PENDING_APPROVAL",createdBy:12,
    initial:true,rowVersion:"v1",requester:"Hoa",createdAt:"2026-12-24T02:00:00Z"};
  const lines=[{lineId:5,itemId:6,name:"Ga giường",unit:"Cái",balance:8,availableQty:4,requested:5,issued:0}];
  const extra={itemId:7,name:"Khăn mặt",unit:"Cái",balance:2,availableQty:2,classification:"REUSABLE"};
  const writes=[];
  const f=await fixture("inventory-documents",{group:"fulfillment"},(route,path)=>{
    if(path.endsWith("/workspace/options"))return route.fulfill({json:{warehouses:[],items:[],references:[]}});
    if(path.endsWith("/documents/24/initial-issue")){
      const body=route.request().postDataJSON();
      writes.push(body);
      if(body.wait){
        lines.push({...extra,lineId:8,requested:body.extraItems[0].quantity,issued:0});
        Object.assign(doc,{status:"APPROVED",approvedBy:10,rowVersion:"v2"});
      }else{
        for(const row of body.lines)lines.find(item=>item.itemId===row.itemId).issued+=row.quantity;
        const left=lines.some(item=>item.issued<item.requested);
        Object.assign(doc,{status:left?"PARTIALLY_ISSUED":"FULLY_ISSUED",awaitingReceipt:left?null:true,rowVersion:`v${writes.length+1}`});
      }
      return route.fulfill({json:{fields:doc}});
    }
    if(path.endsWith("/documents/24"))return route.fulfill({json:{
      document:{fields:doc},history:{requester:"Hoa",lines,awaitingReceipt:doc.awaitingReceipt},lines:lines.map(fields=>({fields})),events:[],
      inventory:{lines,sourceWarehouse:"Kho A",isInitial:true,extraItems:[extra],canConfirmIssue:["APPROVED","PARTIALLY_ISSUED"].includes(doc.status)},
      canApprove:!doc.approvedBy,canApproveAndIssue:!doc.approvedBy,
    }});
    return route.fulfill({json:{items:[{fields:doc}],total:1}});
  },"STOREKEEPER",["MR_VIEW","MR_APPROVE_L1","MR_FULFILL","INVENTORY_VIEW","STOCK_ISSUE_POST"]);
  try{
    const page=f.page;
    await page.getByRole("button",{name:"Chi tiết"}).click();
    const panel=page.locator(".initial-issue");
    const badge=panel.locator(".initial-issue-actions .badge");
    const columns = last => ["Tên vật tư","Đơn vị","Số lượng yêu cầu","Tồn kho trước khi cấp",last,"Còn thiếu"];
    await expect(badge).toHaveText("Chờ xử lý");
    await expect(panel.getByRole("columnheader")).toHaveText(columns("Đã cấp"));
    await expect(panel.getByRole("button",{name:"Chờ",exact:true})).toHaveCount(0);
    await panel.getByText("Thêm vật tư").click();
    await panel.getByLabel("Chọn vật tư bổ sung").selectOption("7");
    await panel.getByLabel("Số lượng Khăn mặt").fill("2");
    await panel.getByRole("button",{name:"Duyệt",exact:true}).click();
    const approval=page.getByRole("dialog",{name:"Duyệt yêu cầu vật tư"});
    await expect(approval).not.toContainText("để soạn hàng");
    const list=approval.getByRole("list");
    assert.equal((await list.evaluate(el=>getComputedStyle(el).gridTemplateColumns)).split(" ").length,2);
    assert.ok((await approval.boundingBox()).width<=480);
    await expect(approval).toContainText("Kho chỉ còn 4 Cái có thể cấp");
    await approval.getByRole("button",{name:"Xác nhận",exact:true}).click();
    await expect(badge).toHaveText("Cần soạn hàng");
    assert.equal(writes[0].wait,true);
    assert.deepEqual(writes[0].extraItems,[{itemId:7,quantity:2}]);
    assert.deepEqual(writes[0].lines,[]);
    await expect(panel.getByRole("columnheader")).toHaveText(columns("Xác nhận cấp"));
    await expect(panel).toContainText("Người nhận");
    await expect(page.getByText("Từ chối",{exact:true})).toHaveCount(0);
    const firstItem = panel.locator("tbody tr").first();
    for (const width of [320, 375]) {
      await page.setViewportSize({width,height:830});
      const table = panel.locator(".initial-issue-table");
      assert.ok(await table.evaluate(el => el.scrollWidth <= el.clientWidth && el.getBoundingClientRect().right <= innerWidth));
      const labels = await firstItem.locator("td").evaluateAll(cells =>
        cells.map(cell => getComputedStyle(cell, "::before").content.replaceAll('"', "")));
      assert.deepEqual(labels, columns("Xác nhận cấp"));
      await panel.getByLabel("Giảm Ga giường").click();
      await expect(panel.getByLabel("Xác nhận cấp Ga giường")).toHaveValue("3");
      await panel.getByLabel("Tăng Ga giường").click();
      await expect(panel.getByLabel("Xác nhận cấp Ga giường")).toHaveValue("4");
    }
    const actions=panel.locator(".initial-issue-actions");
    assert.ok(await actions.evaluate(el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().right<=innerWidth));
    await panel.getByLabel("Giảm Ga giường").click();
    await expect(firstItem.getByRole("cell").last()).toHaveText("2");
    await panel.getByRole("button",{name:"Xác nhận cấp",exact:true}).click();
    await page.getByRole("button",{name:"Xác nhận",exact:true}).click();
    await expect.poll(()=>writes.length).toBe(2);
    assert.deepEqual(writes[1].lines,[{itemId:6,quantity:3},{itemId:7,quantity:2}]);
    await expect(panel.getByLabel("Xác nhận cấp Ga giường")).toHaveValue("2");
    await expect(panel.getByLabel("Xác nhận cấp Khăn mặt")).toHaveValue("0");
    await expect(badge).toHaveText("Đã cấp một phần");
    await panel.getByRole("button",{name:"Xác nhận cấp",exact:true}).click();
    await page.getByRole("button",{name:"Xác nhận",exact:true}).click();
    await expect(badge).toHaveText("Đã xuất, chờ nhận");
    await expect(panel.getByRole("button",{name:"Xác nhận cấp",exact:true})).toHaveCount(0);
    await page.keyboard.press("Escape");
    const listed=page.locator("table.material-requests .badge");
    await expect(listed).toHaveText("Đã xuất, chờ nhận");
    Object.assign(doc,{status:"COMPLETED",awaitingReceipt:null});
    await page.getByLabel("Tìm chứng từ").fill("24");
    await expect(listed).toHaveText("Hoàn tất");
    // Kits counted before the last step was recorded.
    Object.assign(doc,{status:"FULLY_ISSUED",awaitingReceipt:false});
    await page.getByLabel("Tìm chứng từ").fill("");
    await expect(listed).toHaveText("Hoàn tất");
    assert.deepEqual(f.errors,[]);
  } finally {await f.browser.close();}
});

test("receipt posts selected lines once and preserves the form on a failed response", async () => {
  const writes = [];
  const f = await fixture("inventory-documents", {group:"transactions"}, (route, path) => {
    if (path.endsWith("/workspace/options"))
      return route.fulfill({json:{warehouses:[{warehouseId:2,name:"Kho A"}],items:[{itemId:4,baseUnitId:5,name:"Ga giường"}],references:[]}});
    if (path.endsWith("/insights/stock")) return route.fulfill({json:[]});
    if (route.request().method() === "POST") {
      assert.ok(path.endsWith("/documents/receipts"));
      writes.push(route.request().postDataJSON());
      if(writes.length===1)return route.fulfill({status:409,json:{title:"TRANSACTION_RETRY_REQUIRED"}});
      return route.fulfill({json:{fields:{documentId:8,status:"POSTED"}}});
    }
    if (path.endsWith("/documents/8"))
      return route.fulfill({json:{document:{fields:{documentId:8,kind:"RECEIPT",status:"POSTED"}},lines:[],events:[]}});
    return route.fulfill({json:{items:[],total:0}});
  }, "STOREKEEPER", ["INVENTORY_VIEW","STOCK_RECEIPT_POST"]);
  try {
    await f.page.getByRole("button",{name:"Tạo nhập kho"}).click();
    await f.page.getByLabel("Số phiếu giao").fill("PX-316");
    assert.equal(writes.length,0);
    await f.page.getByLabel("Chọn Ga giường").check();
    const save=f.page.getByRole("button",{name:"Lưu phiếu nhập"});
    await save.click();
    await expect.poll(()=>writes.length).toBe(1);
    await expect(f.page.getByLabel("Số phiếu giao")).toHaveValue("PX-316");
    await save.click();
    await expect.poll(()=>writes.length).toBe(2);
    await expect(save).toHaveCount(0);
    assert.deepEqual(writes[0],writes[1]);
    assert.deepEqual(writes[0].lines,[{itemId:4,unitId:5,quantity:1,expiresOn:null}]);
    assert.equal(writes[0].destinationWarehouseId,2);
    assert.equal(writes[0].reason,"Phiếu giao: PX-316");
    assert.deepEqual(f.errors,[]);
  } finally {
    await f.browser.close();
  }
});

test("keeper searches by d or đ without matching unrelated material codes", async () => {
  const items = [
    {itemId:1,baseUnitId:3,code:"DEMO-ITEM-1",name:"Xà phòng"},
    {itemId:2,baseUnitId:3,code:"LED",name:"Đèn ngủ"},
    {itemId:3,baseUnitId:3,code:"SH",name:"Dầu gội"},
  ];
  const f = await fixture("inventory-documents", {group:"transactions"}, (route,path) => {
    if (path.endsWith("/workspace/options"))
      return route.fulfill({json:{warehouses:[{warehouseId:2,name:"Kho A"}],items,references:[]}});
    if (path.endsWith("/insights/stock")) return route.fulfill({json:[]});
    return route.fulfill({json:{items:[],total:0}});
  }, "STOREKEEPER", ["INVENTORY_VIEW","STOCK_RECEIPT_POST"]);
  try {
    await f.page.getByRole("button",{name:"Tạo nhập kho"}).click();
    const input = f.page.getByLabel("Tìm vật tư",{exact:true});
    for (const term of ["d"," Đ ","đ"]) {
      await input.fill(term);
      await expect(f.page.getByLabel("Chọn Xà phòng")).toHaveCount(0);
      await expect(f.page.getByLabel("Chọn Đèn ngủ")).toBeVisible();
      await expect(f.page.getByLabel("Chọn Dầu gội")).toBeVisible();
    }
    await input.fill("den ngu");
    await expect(f.page.getByLabel("Chọn Đèn ngủ")).toBeVisible();
    await input.fill("DEMO-ITEM-1");
    await expect(f.page.getByLabel("Chọn Xà phòng")).toBeVisible();
    assert.deepEqual(f.errors,[]);
  } finally { await f.browser.close(); }
});

test("supply configuration searches Vietnamese names and requires two characters for codes", async () => {
  const rows = [
    { name: "Khăn tắm", code: "DEMO-ITEM-3" },
    { name: "Sữa tắm", code: "P0-FILL-BODYWASH" },
    { name: "Dầu gội", code: "DEMO-ITEM-2" },
    { name: "Nước suối", code: "DEMO-ITEM-4" },
  ].map((item, i) => ({
    ...item, configurationId: i + 1, itemId: i + 1, supplyGroup: "A",
    isActive: true, perGuestQuantity: 1, minimumStock: 50, updatedAt: "2026-12-24T08:00:00Z",
  }));
  const f = await fixture("supply-configuration", {}, (route, path) => {
    if (path.endsWith("/supplies/configuration")) return route.fulfill({ json: rows });
    if (path.endsWith("/workspace/options")) return route.fulfill({ json: { warehouses: [] } });
    return route.fulfill({ json: [] });
  }, "OPERATION_MANAGER", ["ROOM_SUPPLY_CONFIG"]);
  try {
    const search = f.page.getByRole("textbox", { name: "Tìm vật tư", exact: true });
    const names = f.page.locator(".supply-table tbody strong");
    await expect(names).toHaveCount(rows.length);
    for (const term of ["d", " Đ ", "dau goi", "DẦU GỘI"]) {
      await search.fill(term);
      await expect(names).toHaveText(["Dầu gội"]);
    }
    await search.fill("khan");
    await expect(names).toHaveText(["Khăn tắm"]);
    await search.fill("de");
    await expect(names).toHaveText(["Khăn tắm", "Dầu gội", "Nước suối"]);
    await search.clear();
    await expect(names).toHaveCount(rows.length);
    assert.deepEqual(f.errors, []);
  } finally {
    await f.browser.close();
  }
});

test("keeper selects a remote destination and derives only from the approved request", async () => {
  let approved = false;
  const writes = [];
  const request = {documentId:42,kind:"TRANSFER_REQUEST",status:"APPROVED",branchId:7,
    sourceWarehouseId:1,destinationBranchId:8,destinationWarehouseId:2,approvedBy:5,rowVersion:"v1",reason:"Cấp thêm"};
  const f = await fixture("inventory-documents", {group:"transactions"}, (route,path) => {
    if (route.request().method()==="POST") {
      writes.push([path,route.request().postDataJSON()]);
      return route.fulfill({json:{fields:{documentId:56,kind:"TRANSFER",status:"DRAFT"}}});
    }
    if (path.endsWith("/workspace/options"))
      return route.fulfill({json:{warehouses:[{warehouseId:1,name:"Kho Bùi Viện"}],items:[],references:[]}});
    if (path.endsWith("/documents/transfer-destinations"))
      return route.fulfill({json:{warehouses:[{warehouseId:2,name:"Kho Cao Thắng",branchId:8}],requests:approved?[request]:[]}});
    if (path.endsWith("/documents/42"))
      return route.fulfill({json:{document:{fields:request},lines:[{fields:{lineId:8,itemId:21,conversionFactor:1}}],
        inventory:{derivations:["TRANSFER"],lines:[{lineId:8,name:"Dầu gội",unit:"Chai",remaining:{TRANSFER:3}}]}}});
    if (path.endsWith("/insights/stock")) return route.fulfill({json:[{itemId:21,warehouseId:1,baseQty:10}]});
    return route.fulfill({json:{items:[],total:0}});
  }, "STOREKEEPER", ["INVENTORY_VIEW","STOCK_TRANSFER_POST"]);
  try {
    const page=f.page;
    await page.locator("select").first().selectOption("TRANSFER");
    const show=async()=>{
      await page.getByRole("button",{name:"Tạo chuyển kho"}).click();
      const dialog=page.getByRole("dialog");
      await expect(dialog.getByLabel("Kho nhận").locator("option")).toHaveText(["Chọn kho","Kho Cao Thắng"]);
      await dialog.getByLabel("Kho nhận").selectOption("2");
      return dialog;
    };
    let dialog=await show();
    await expect(dialog.getByText(/Chưa có đề nghị/)).toBeVisible();
    await expect(dialog.getByRole("button",{name:"Tạo bản nháp"})).toBeDisabled();
    await dialog.getByRole("button",{name:"Đóng"}).click();
    approved=true;
    dialog=await show();
    const quantity=dialog.getByRole("spinbutton");
    await expect(quantity).toHaveValue("3");
    await quantity.fill("2");
    await expect(dialog.getByText(/10 → 8/)).toBeVisible();
    await dialog.getByLabel("Lý do").fill("Điều chuyển");
    await dialog.getByRole("button",{name:/Tạo bản nháp/}).click();
    await expect.poll(()=>writes.length).toBe(1);
    assert.equal(writes[0][0],"/api/v2/documents/42/derive");
    assert.equal(writes[0][1].kind,"TRANSFER");
    assert.equal(writes[0][1].rowVersion,"v1");
    assert.deepEqual(writes[0][1].lines,[{lineId:8,quantity:2}]);
    assert.deepEqual(f.errors,[]);
  } finally { await f.browser.close(); }
});

test("receipt retains each selected expiry through search, edit and posting preview", async () => {
  const doc = {documentId:8,kind:"RECEIPT",status:"DRAFT",rowVersion:"v1",destinationWarehouseId:2};
  const items = [
    {itemId:1,baseUnitId:3,code:"DG",name:"Dầu gội"},
    {itemId:2,baseUnitId:3,code:"ST",name:"Sữa tắm"},
  ];
  const lines = [], writes = [];
  const f = await fixture("inventory-documents", {group:"transactions"}, (route, path) => {
    if (path.endsWith("/workspace/options"))
      return route.fulfill({json:{warehouses:[{warehouseId:2,name:"Kho A"}],items,references:[{referenceId:3,name:"Chai"}]}});
    if (path.endsWith("/insights/stock")) return route.fulfill({json:[]});
    if (path.includes("/documents/8/lines")) {
      const body = route.request().postDataJSON();
      writes.push(body);
      const line = {fields:{lineId:body.itemId,itemId:body.itemId,unitId:3,actualQty:body.quantity,conversionFactor:1,expiresOn:body.expiresOn}};
      lines[body.itemId-1] = line;
      doc.rowVersion = `v${writes.length+1}`;
      return route.fulfill({json:{document:{fields:doc},line}});
    }
    if (path.endsWith("/documents/8")) {
      const info = items.map(item=>({lineId:item.itemId,name:item.name,unit:"Chai",balance:5,remaining:{}}));
      return route.fulfill({json:{document:{fields:doc},lines,events:[],inventory:{canEdit:true,canPost:true,lines:info,children:[],derivations:[]}}});
    }
    return route.fulfill({json:{items:[{fields:doc}],total:1}});
  }, "STOREKEEPER", ["INVENTORY_VIEW","STOCK_RECEIPT_POST"]);
  try {
    const page = f.page;
    await page.getByRole("button",{name:"Chi tiết"}).click();
    await page.getByRole("button",{name:"+ Thêm vật tư"}).click();
    await page.getByLabel("Chọn Dầu gội").check();
    await page.getByLabel("Hạn sử dụng Dầu gội").fill("2099-06-09");
    await page.getByLabel("Tìm vật tư").fill("Sữa");
    await page.getByLabel("Chọn Sữa tắm").check();
    await page.getByRole("button",{name:"Thêm 2 vật tư"}).click();
    await expect(page.getByText("09/06/2099")).toBeVisible();
    assert.deepEqual(writes.map(x=>[x.itemId,x.expiresOn,x.rowVersion]),[[1,"2099-06-09","v1"],[2,null,"v2"]]);
    await page.getByRole("button",{name:"Sửa",exact:true}).first().click();
    const expiry = page.getByLabel("Hạn sử dụng",{exact:true});
    await expect(expiry).toHaveValue("2099-06-09");
    await expiry.fill("2099-08-09");
    await page.getByRole("button",{name:"Lưu vật tư"}).click();
    await expect(page.getByText("09/08/2099")).toBeVisible();
    await page.getByRole("dialog").getByRole("button",{name:"Đóng",exact:true}).click();
    await page.getByRole("row").filter({hasText:"Nhập kho"}).getByRole("button",{name:"Xác nhận ghi sổ"}).click();
    await expect(page.getByText(/Hạn sử dụng: 09\/08\/2099/)).toBeVisible();
    assert.deepEqual(f.errors,[]);
  } finally {
    await f.browser.close();
  }
});

test("adjustment rejects incomplete totals before posting and identifies the shortage", async () => {
  const writes = [];
  const f = await fixture("batch-adjustment", {
    editable:true, document:{documentId:17,rowVersion:"v1"},
    plan:{lines:[{lineId:3,itemId:1,name:"Dầu gội",quantity:4}],
      batches:[{batchId:10,itemId:1,lotNumber:"LOT-10",available:7}],selected:[]},
  }, (route,path) => {
    writes.push(path);
    return route.fulfill({json:{}});
  }, "STOREKEEPER", ["INVENTORY_VIEW","STOCK_ADJUST_POST"]);
  try {
    await f.page.getByRole("spinbutton").fill("3");
    await f.page.getByRole("textbox").fill("Thiếu sau khi đếm");
    await f.page.getByRole("button",{name:"Lưu các lô trước khi duyệt"}).click();
    await expect(f.page.getByRole("alert")).toContainText("Tổng các lô phải bằng số thiếu (4)");
    assert.deepEqual(writes,[]);
    assert.deepEqual(f.errors,[]);
  } finally {
    await f.browser.close();
  }
});

async function fixture(component, props, respond, role = "HK_STAFF", granted = null) {
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {Auth} from './src/compact/auth';import {useVietnameseValidation} from './src/compact/form-validation';import Component from './src/compact/${component}';function Fixture(){useVietnameseValidation();return <Auth><Component {...${JSON.stringify(props)}} close={()=>{}} cancel={()=>{}} busy={()=>{}} pending={false} saved={id=>window.saved=id}/></Auth>;}createRoot(document.getElementById('root')).render(<Fixture/>);` },
    bundle: true, write: false, outfile: "test.js", format: "iife", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
  });
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({ headless: true, ...(existsSync(edge) ? { executablePath: edge } : {}) });
  const page = await browser.newPage(), errors = [];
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

test("mobile checklist validates each step, keeps zero independent from checks and preserves drafts", async () => {
  const f = await completionFixture([
    shampoo, sheet,
    { ...sheet, itemId: 3, code: "LIN-PILLOWCASE", name: "Vỏ gối", available: 10 },
    { ...sheet, itemId: 4, code: "DEMO-ITEM-3", name: "Khăn tắm", available: 10 },
  ]);
  try {
    const actual = name => f.form.getByLabel(`Thực tế ${name}`, { exact: true });
    const replace = name => f.form.getByRole("spinbutton", { name: `Thay ${name}`, exact: true });
    const damaged = name => f.form.getByRole("spinbutton", { name: `Thu hỏng ${name}`, exact: true });
    const checked = name => f.form.getByLabel(`Đã kiểm tra ${name}`, { exact: true });
    const fitsMobile = () => f.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
    await expect(actual("Dầu gội")).toHaveValue("0");
    await expect(replace("Ga giường")).toHaveCount(0);
    await expect(f.photo).toHaveCount(0);
    await f.expectBlocked(checked("Dầu gội"));
    await checked("Dầu gội").check();
    await expect(actual("Dầu gội")).toHaveValue("0");
    await expect(f.next).toBeEnabled();
    for (const invalid of ["", "-1", "1.5", "11"]) {
      await actual("Dầu gội").fill(invalid);
      await f.expectBlocked(actual("Dầu gội"));
    }
    await actual("Dầu gội").fill("3");
    assert.ok(await fitsMobile());
    await f.next.click();

    await expect(f.form.getByRole("heading", { name: "Đồ vải" })).toBeVisible();
    await expect(actual("Dầu gội")).toHaveCount(0);
    await expect(f.photo).toHaveCount(0);
    await f.form.getByRole("checkbox", { name: "Tích tất cả", exact: true }).check();
    await expect(f.form.getByText("Đã kiểm 3/3", { exact: true })).toBeVisible();
    await f.form.getByRole("button", { name: "Thay đủ 1 combo", exact: true }).click();
    await expect(f.form.getByText("Đã kiểm 0/3", { exact: true })).toBeVisible();
    for (const [name, quantity] of [["Ga giường", "1"], ["Vỏ gối", "2"], ["Khăn tắm", "2"]]) {
      await expect(replace(name)).toHaveValue(quantity);
      await expect(checked(name)).not.toBeChecked();
      await expect(damaged(name)).toHaveValue("0");
      await checked(name).check();
    }
    await replace("Ga giường").fill("2");
    await damaged("Ga giường").fill("1");
    await expect(f.next).toBeEnabled();
    await replace("Ga giường").fill("6");
    await f.expectBlocked(replace("Ga giường"));
    await expect(f.form.getByText(/Không đủ vật tư/)).toBeVisible();
    assert.ok(await fitsMobile());
    await replace("Ga giường").fill("2");
    await f.next.click();

    await expect(f.form.getByRole("heading", { name: "Ảnh và gửi" })).toBeVisible();
    await expect(replace("Ga giường")).toHaveCount(0);
    await expect(f.submit).toBeDisabled();
    await f.note.fill("Phòng đã sẵn sàng kiểm tra");
    await f.photo.setInputFiles(roomPhoto);
    await expect(f.submit).toBeEnabled();
    assert.ok(await fitsMobile());
    await f.back.click();
    await expect(replace("Ga giường")).toHaveValue("2");
    await expect(checked("Ga giường")).toBeChecked();
    await expect(damaged("Ga giường")).toHaveValue("1");
    await f.back.click();
    await expect(checked("Dầu gội")).toBeChecked();
    await expect(actual("Dầu gội")).toHaveValue("3");
    await actual("Dầu gội").fill("4");
    await f.next.click();
    await expect(replace("Ga giường")).toHaveValue("2");
    await f.next.click();
    await expect(f.note).toHaveValue("Phòng đã sẵn sàng kiểm tra");
    await expect(f.form.getByRole("img", { name: /room\.png/ })).toBeVisible();
    assert.deepEqual(f.writes, []);
    await f.submit.click();
    await expect.poll(() => f.reports.length).toBe(1);
    const [report] = f.reports;
    assert.equal(report.reason, "Phòng đã sẵn sàng kiểm tra");
    assert.deepEqual(report.attachmentIds, [91]);
    assert.equal(report.materialReport.lines.length, 4);
    assert.equal(report.materialReport.lines.find(line => line.itemId === 1).actual, 4);
    assert.deepEqual(report.materialReport.lines.slice(1), [
      { itemId: 2, actual: 2, checked: true, reason: null, recoveredDirty: 1, recoveredDamaged: 1, linenAction: "REPLACE" },
      { itemId: 3, actual: 2, checked: true, reason: null, recoveredDirty: 2, recoveredDamaged: 0, linenAction: "REPLACE" },
      { itemId: 4, actual: 2, checked: true, reason: null, recoveredDirty: 2, recoveredDamaged: 0, linenAction: "REPLACE" },
    ]);
    assert.deepEqual(f.errors, []);
  } finally {
    await f.browser.close();
  }
});

test("additional linen combo preserves other selections and allows individual quantity edits",async()=>{
  const writes=[];
  const f=await fixture("personal-material-request",{branch:7,initial:false},(route,path)=>{
    if(route.request().method()!=="GET")writes.push(route.request().postDataJSON());
    if(path.endsWith("/refill-options"))return route.fulfill({json:{branchId:7,warehouseId:1,assignmentId:15,shiftName:"Ca sáng",workDate:"2026-12-15",
      categories:[{id:1,code:"LINEN",name:"Đồ vải"}],coordination:{linenRecipients:[{userId:20,fullName:"Thủ kho"}]},
      items:[{itemId:2,code:"LIN-SHEET",name:"Ga giường",unit:"Cái",purpose:"LINEN",categoryId:1,categoryCode:"LINEN",classification:"REUSABLE",selectable:true},
        {itemId:3,code:"LIN-PILLOWCASE",name:"Vỏ gối",unit:"Cái",purpose:"LINEN",categoryId:1,categoryCode:"LINEN",classification:"REUSABLE",selectable:true},
        {itemId:4,code:"DEMO-ITEM-3",name:"Khăn tắm",unit:"Cái",purpose:"LINEN",categoryId:1,categoryCode:"LINEN",classification:"REUSABLE",selectable:true}]}});
    return route.fulfill({json:{documentId:30,groups:[{id:31,purpose:"LINEN",resource:"work",documentId:30}]}});
  });
  try{
    await f.page.getByRole("button",{name:"Chọn 1 combo đồ vải (1 ga / 2 vỏ gối / 2 khăn tắm)",exact:true}).click();
    await expect(f.page.getByRole("spinbutton",{name:"Số lượng Ga giường",exact:true})).toHaveValue("1");
    await expect(f.page.getByRole("spinbutton",{name:"Số lượng Vỏ gối",exact:true})).toHaveValue("2");
    await f.page.getByRole("spinbutton",{name:"Số lượng Khăn tắm",exact:true}).fill("3");
    assert.equal(writes.length,0);
    await f.page.getByLabel("Người nhận yêu cầu đồ vải").selectOption("20");
    await f.page.getByLabel("Lý do yêu cầu").fill("Bổ sung đồ vải cho phòng");
    await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await expect(f.page.getByRole("heading",{name:"Đã gửi yêu cầu vật tư"})).toBeVisible();
    assert.deepEqual(writes[0].items,[{itemId:2,quantity:1},{itemId:3,quantity:2},{itemId:4,quantity:3}]);
    assert.equal(writes[0].linenRecipientId,20);
    assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("room detail displays six read-only sections without general asset or maintenance requests",async()=>{
  const paths=[];
  const f=await fixture("room-operational-detail",{roomId:71},(route,path)=>{
    paths.push(path);
    return route.fulfill({json:{overview:{roomId:71,code:"101",branch:"Chi nhánh",floor:"Tầng 1",roomType:"Đôi",capacity:2,operationalStatus:"DIRTY",readiness:"PENDING_CLEANING"},
      assets:[{assetId:3,assetCode:"AS-03",name:"Điều hòa",typeName:"Điều hòa",conditionCode:"FAULTY",isActive:true}],
      canViewSupplies:true,positions:[],blocks:[],openIncidents:[],workHistory:[],workTotal:0,reports:[],reportTotal:0,movements:[],assetEvents:[],events:[],page:1,pageSize:20}});
  },"OPERATION_MANAGER",["ROOM_VIEW","INVENTORY_VIEW","INCIDENT_VIEW"]);
  try{
    for(const name of ["Tổng quan","Tài sản cố định","Đồ dùng bền","Đồ vải","Vật tư tiêu hao","Lịch sử"])
      await expect(f.page.getByRole("heading",{name,exact:true})).toBeVisible();
    await expect(f.page.getByText("AS-03",{exact:true})).toBeVisible();
    await expect(f.page.getByText("Chưa có kết quả",{exact:false})).toBeVisible();
    assert.deepEqual(paths,["/api/v2/rooms/71/operational-detail"]);
    assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("a failed upload identifies the affected image and replacing it preserves successful uploads", async () => {
  const f = await completionFixture([shampoo]);
  try {
    let uploads = 0;
    await f.page.route("**/api/v2/evidence", route => {
      uploads++;
      if (uploads === 2) return route.fulfill({ status: 400, json: { title: "INVALID_CLEANING_IMAGE" } });
      return route.fulfill({ json: { fields: { attachmentId: 90 + uploads } } });
    });
    await f.form.getByLabel("Đã kiểm tra Dầu gội", { exact: true }).check();
    await f.next.click();
    await f.next.click();
    await f.photo.setInputFiles([roomPhoto, { ...roomPhoto, name: "second.png" }]);
    await f.submit.click();
    const rejected = f.form.locator("figure").filter({ hasText: "second.png" });
    await expect(rejected.getByRole("alert")).toContainText("Chưa tải được ảnh này");
    assert.equal(f.reports.length, 0);
    await rejected.locator('input[type="file"]').setInputFiles({ ...roomPhoto, name: "replacement.png" });
    await f.submit.click();
    await expect.poll(() => f.reports.length).toBe(1);
    assert.equal(uploads, 3);
    assert.deepEqual(f.reports[0].attachmentIds, [91, 93]);
    assert.deepEqual(f.errors, []);
  } finally {
    await f.browser.close();
  }
});

test("changed balances revalidate the draft even when storage is full and reuse the uploaded evidence", async () => {
  const f = await completionFixture([shampoo, sheet], {
    refreshedLines: [sheet, { ...shampoo, available: 1 }],
  });
  try {
    const actual = f.form.getByLabel("Thực tế Dầu gội", { exact: true });
    await expect(actual).toBeVisible();
    await f.page.evaluate(() => {
      Storage.prototype.setItem = () => { throw new DOMException("Full", "QuotaExceededError"); };
    });
    await actual.fill("3");
    const checked = f.form.getByLabel("Đã kiểm tra Dầu gội", { exact: true });
    await checked.check();
    await f.next.click();
    await f.form.getByLabel("Đã kiểm tra Ga giường", { exact: true }).check();
    await f.next.click();
    await f.photo.setInputFiles({ name: "empty.png", mimeType: "image/png", buffer: Buffer.alloc(0) });
    await expect(f.photo).toHaveAttribute("aria-invalid", "true");
    await expect(f.submit).toBeDisabled();
    await f.photo.setInputFiles(roomPhoto);
    await f.note.fill("Đã dọn phòng");
    await f.submit.click();
    await expect(actual).toHaveValue("3");
    await expect(checked).toBeChecked();
    await expect(actual).toHaveAttribute("aria-invalid", "true");
    await expect(f.form.getByText(/Chỉ còn 1 Chai/)).toBeVisible();
    await actual.fill("1");
    await f.next.click();
    await expect(f.form.getByLabel("Đã kiểm tra Ga giường", { exact: true })).toBeChecked();
    await f.next.click();
    await expect(f.note).toHaveValue("Đã dọn phòng");
    await f.submit.click();
    await expect.poll(() => f.reports.length).toBe(2);
    assert.equal(f.writes.filter(path => path.endsWith("/evidence")).length, 1);
    assert.notEqual(f.reports[1].operationKey, f.reports[0].operationKey);
    assert.equal(f.reports[1].materialReport.version, "preview-v2");
    assert.deepEqual(f.reports[1].materialReport.lines.map(line => [line.itemId, line.actual]), [[2, 0], [1, 1]]);
    assert.deepEqual(f.errors, []);
  } finally {
    await f.browser.close();
  }
});

test("completion submits checked zero, skips re-upload and freezes edits on uncertain retry", async () => {
  const f = await completionFixture([shampoo], { failFirst: true });
  try {
    await f.form.getByLabel("Đã kiểm tra Dầu gội", { exact: true }).check();
    await f.next.click();
    await expect(f.form.getByRole("heading", { name: "Đồ vải" })).toBeVisible();
    await f.next.click();
    await f.note.fill("Đã vệ sinh");
    await f.photo.setInputFiles(roomPhoto);
    await expect(f.submit).toBeEnabled();
    assert.deepEqual(f.writes, []);
    await f.submit.click();
    await expect(f.form.getByText(/Chưa rõ kết quả/)).toBeVisible();
    await expect(f.back).toBeDisabled();
    await expect(f.note).toBeDisabled();
    await expect(f.photo).toBeDisabled();
    await expect(f.form.getByRole("button", { name: "Xóa ảnh" })).toBeDisabled();
    await f.form.getByRole("button", { name: "Thử gửi lại", exact: true }).click();
    await expect.poll(() => f.reports.length).toBe(2);
    assert.deepEqual(f.writes, [
      "/api/v2/evidence", "/api/v2/work/71/actions/complete", "/api/v2/work/71/actions/complete",
    ]);
    assert.ok(f.reports[0].operationKey);
    assert.deepEqual(f.reports[0], f.reports[1]);
    assert.equal(f.reports[0].reason, "Đã vệ sinh");
    assert.deepEqual(f.reports[0].materialReport, {
      version: "preview-v1", lines: [{ itemId: 1, actual: 0, checked: true, reason: null }],
    });
    assert.deepEqual(f.reports[0].attachmentIds, [91]);
    assert.deepEqual(f.errors, []);
  } finally {
    await f.browser.close();
  }
});

test("OM room detail loading, forbidden, retry and empty history never show stale records",async()=>{
  let reads=0,release;const pending=new Promise(resolve=>{release=resolve;});
  const f=await fixture("room-operational-detail",{roomId:71},async route=>{
    reads++;
    if(reads===1){await pending;return route.fulfill({status:403,json:{title:"ROOM_DETAIL_MANAGER_REQUIRED"}});}
    return route.fulfill({json:{overview:{roomId:71,code:"101",branch:"Chi nhánh",floor:"Tầng 1",roomType:"Đôi",capacity:2,operationalStatus:"DIRTY",readiness:"PENDING_CLEANING"},
      assets:[],canViewSupplies:false,positions:[],blocks:[],openIncidents:[],workHistory:[],workTotal:0,reports:[],reportTotal:0,movements:[],assetEvents:[],events:[],page:1,pageSize:20}});
  },"OPERATION_MANAGER",["ROOM_VIEW"]);
  try{
    await expect(f.page.getByText(/Đang tải/).first()).toBeVisible();release();
    await expect(f.page.getByRole("alert")).toBeVisible();await expect(f.page.getByRole("heading",{name:"Phòng 101",exact:true})).toHaveCount(0);
    assert.equal(reads,1);await f.page.getByRole("button",{name:/Thử lại/}).click();
    await expect(f.page.getByText("Chưa có báo cáo bổ sung trên trang này.",{exact:true})).toBeVisible();
    await expect(f.page.getByText("Bạn chưa có quyền xem số liệu kho.",{exact:true})).toHaveCount(2);
    assert.equal(reads,2);assert.deepEqual(f.errors,[]);
  }finally{release();await f.browser.close();}
});

