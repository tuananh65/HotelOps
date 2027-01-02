import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

// Use is recorded only after goods from this job's request were handed over.
const receivedRequest = { documentId: 12, status: "COMPLETED", lines: [], handovers: [] };

for (const continuation of [false, true]) {
  test(`V3 outside-shift use honors server continuation capability ${continuation} without enabling other commands`, async () => {
    const writes = [];
    const { browser, page, errors } = await fixture("work-material-use", { workId: 7, canContinueAfterShift: continuation }, route => {
      const request = route.request();
      if (request.url().includes("/workday/command-access"))
        return route.fulfill({ json: { canOperate: false, reason: "ACTIVE_SHIFT_REQUIRED" } });
      if (request.method() === "GET")
        return route.fulfill({ json: { confirmed: writes.length > 0, requests: [receivedRequest], holdings: [], requirements: [] } });
      assert.ok(request.url().endsWith("/supplies/work/7/use"));
      writes.push(request.postDataJSON());
      return route.fulfill({ json: { alreadyApplied: false } });
    }, true);
    try {
      await expect(page.getByRole("button", { name: "Xác nhận thao tác khác", exact: true })).toBeDisabled();
      const use = page.getByRole("button", { name: "Xác nhận sử dụng", exact: true });
      if (continuation) {
        await expect(use).toBeEnabled();
        await use.click();
        await expect(page.getByRole("button", { name: "Ghi nhận sử dụng phát sinh", exact: true })).toBeEnabled();
        assert.equal(writes.length, 1);
        assert.deepEqual(writes[0].lines, []);
      } else {
        await expect(use).toBeDisabled();
        assert.equal(writes.length, 0);
      }
      await expect(page.getByRole("button", { name: "Xác nhận thao tác khác", exact: true })).toBeDisabled();
      assert.deepEqual(errors, []);
    } finally { await browser.close(); }
  });
}


async function fixture(component, props, respond, shiftGuard = false, parentRefresh = false) {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(), loader: "tsx",
      contents: `import React,{useRef,useState} from 'react';import {createRoot} from 'react-dom/client';import {Auth} from './src/compact/auth';import {State,useQuery} from './src/compact/ui';import ShiftCommandGuard from './src/compact/shift-command-guard';import Component from './src/compact/${component}';function Parent(){const [revision,bump]=useState(0);const draft=useRef(null);const detail=useQuery('fixture/detail',revision);return <State {...detail}>{!detail.loading&&<Component {...${JSON.stringify(props)}} draftRef={draft} saved={()=>bump(n=>n+1)}/>}</State>}createRoot(document.getElementById('root')).render(<Auth><main id="main-content">${shiftGuard ? '<ShiftCommandGuard page="work"/><button type="button">Xác nhận thao tác khác</button>' : ''}${parentRefresh ? '<Parent/>' : `<Component {...${JSON.stringify(props)}} close={()=>{}} saved={()=>{}}/>`}</main></Auth>);`,
    },
    bundle: true, write: false, outfile: "test.js", format: "iife", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
  });
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({ headless: true, ...(existsSync(edge) ? { executablePath: edge } : {}) });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => sessionStorage.setItem("hotelops.compact.session", "fixture"));
  await page.route("**/*", route => {
    const request = route.request();
    if (request.resourceType() === "document")
      return route.fulfill({ contentType: "text/html", body: '<html lang="vi"><meta charset="utf-8"><div id="root"></div></html>' });
    if (new URL(request.url()).pathname.endsWith("/auth/me"))
      return route.fulfill({ json: {
        user: { fields: { userId: 1, fullName: "V3 test" } },
        branches: [{ branchId: 1, name: "Chi nhánh", isActive: true }],
        roles: [{ code: "HK_STAFF", branchId: 1 }],
        memberships: [{ kind: "EMPLOYMENT", branchId: 1, departmentId: 3 }], grants: shiftGuard ? [{ code: "ATTENDANCE_RECORD", branchId: 1, dataScope: "OWN" }] : [],
      } });
    return respond(route);
  });
  await page.goto("http://localhost:4173");
  await page.addScriptTag({ content: bundle.outputFiles.find(file => file.path.endsWith(".js")).text });
  return { browser, page, errors };
}

test("maintenance request sends only positive maintenance quantities together for approval", async () => {
  const writes = [];
  const { browser, page, errors } = await fixture("work-material-use", { workId: 7 }, route => {
    const request = route.request();
    if (request.method() === "GET") {
      assert.ok(request.url().endsWith("/supplies/work/7/materials"));
      return route.fulfill({ json: {
        items: [
          { itemId: 3, name: "Bóng đèn", unit: "Cái", categoryCode: "MAINTENANCE" },
          { itemId: 4, name: "Khăn tắm", unit: "Cái", categoryCode: "LINEN" },
          { itemId: 5, name: "Remote", unit: "Cái", categoryCode: "MAINTENANCE" },
          { itemId: 6, name: "Pin AA", unit: "Viên", categoryCode: "MAINTENANCE" },
        ],
        requests: writes.length ? [{
          documentId: 12, documentNo: "08c1961547414c279c76c74265b4a438",
          reason: "Yêu cầu vật tư bảo trì cho công việc Sửa đèn", status: "PENDING_APPROVAL",
          lines: [{ lineId: 9, name: "Bóng đèn", quantity: 2, unit: "Cái" }, { lineId: 10, name: "Remote", quantity: 1, unit: "Cái" }],
        }] : [],
        holdings: [], requirements: [],
      } });
    }
    assert.ok(request.url().endsWith("/supplies/work/7/requests"));
    writes.push(request.postDataJSON());
    return route.fulfill({ json: { documentId: 12 } });
  });
  try {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole("button", { name: "Yêu cầu vật tư cho công việc" }).click();
    const form = page.getByRole("dialog");
    await expect(form.getByRole("spinbutton")).toHaveCount(3);
    await expect(form.locator("select,textarea")).toHaveCount(0);
    await expect(form).not.toContainText("Khăn tắm");
    const send = form.getByRole("button", { name: "Gửi yêu cầu" });
    const minus = form.getByRole("button", { name: "Giảm Bóng đèn" });
    await expect(send).toBeDisabled();
    await expect(minus).toBeDisabled();
    await form.getByRole("button", { name: "Tăng Bóng đèn" }).click();
    await minus.click();
    await expect(send).toBeDisabled();
    await form.getByLabel("Số lượng Bóng đèn").fill("1.5");
    await expect(send).toBeDisabled();
    await form.getByLabel("Số lượng Bóng đèn").fill("2");
    await form.getByRole("button", { name: "Tăng Remote" }).click();
    await send.click();
    await expect(page.getByText("Chờ duyệt", { exact: true })).toBeVisible();
    await expect(page.getByText(/Yêu cầu #12/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Huỷ yêu cầu" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Xác nhận sử dụng", exact: true })).toHaveCount(0);
    await expect(page.getByText("Bóng đèn · Yêu cầu 2 Cái")).toBeVisible();
    await expect(page.getByText("Remote · Yêu cầu 1 Cái")).toBeVisible();
    await expect(page.getByText(/08c19615/)).toHaveCount(0);
    assert.equal(writes.length, 1);
    assert.deepEqual(writes[0].lines, [{ itemId: 3, quantity: 2 }, { itemId: 5, quantity: 1 }]);
    assert.ok(writes[0].operationKey);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

for (const availableAfterRefresh of [5, 1]) {
  test(`V3 receipt and delayed parent refresh preserve use draft and enforce refreshed availability ${availableAfterRefresh}`, async () => {
    const writes = [];
    let received = false, detailReads = 0, releaseDetail;
    const delayedDetail = new Promise(resolve => { releaseDetail = resolve; });
    // Exercise the stricter parent boundary: detail reload temporarily removes
    // the child. The drawer-owned draft must also survive this actual remount.
    const { browser, page, errors } = await fixture("work-material-use", { workId: 7 }, async route => {
      const request = route.request(), path = new URL(request.url()).pathname;
      if (path.endsWith("/fixture/detail")) {
        if (++detailReads === 2) await delayedDetail;
        return route.fulfill({ json: { workId: 7 } });
      }
      if (path.endsWith("/receive")) {
        received = true;
        return route.fulfill({ json: { alreadyApplied: false } });
      }
      if (path.endsWith("/use")) {
        writes.push(request.postDataJSON());
        return route.fulfill({ json: { alreadyApplied: false } });
      }
      if (path.endsWith("/materials")) return route.fulfill({ json: {
        branchId: 1, confirmed: writes.length > 0,
        requests: [receivedRequest, { ...receivedRequest, documentId: 13, status: received ? "COMPLETED" : "FULLY_ISSUED", handovers: received ? [] : [{ documentId: 21, documentNo: "ISS-21", sourceDocumentId: 13,
          lines: [{ lineId: 31, itemId: 8, itemName: "Dung dịch", issued: 1, received: 0, outstanding: 1 }] }] }], holdings: [{ balanceId: 11, itemId: 8, itemName: "Dung dịch", available: received ? availableAfterRefresh : 4 }],
        requirements: [{ itemId: 8, quantity: 1 }],
      } });
      if (path.endsWith("/workspace/options")) return route.fulfill({ json: { items: [] } });
      if (path.endsWith("/handovers")) return route.fulfill({ json: [{ documentId: 21, documentNo: "ISS-21", postedAt: "2026-12-04T08:00:00Z", lines: [{ lineId: 31, itemId: 8, itemName: "Dung dịch", issued: 1, received: received ? 1 : 0, outstanding: received ? 0 : 1 }] }] });
      return route.fulfill({ json: [] });
    }, false, true);
    try {
      const use = page.getByRole("spinbutton", { name: "Thực dùng Dung dịch" });
      await use.fill("2");
      await page.locator('input[name="room-8"]').fill("1");
      await page.locator('textarea[name="note"]').fill("Lượng đã dùng thực tế");
      await expect(page.getByText("Nhận và trả vật tư cá nhân", { exact: true })).toHaveCount(0);
      await page.getByRole("button", { name: "Xác nhận đã nhận" }).click();
      await expect(page.getByRole("spinbutton", { name: "Thực nhận Dung dịch" })).toHaveValue("1");
      await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
      await expect.poll(() => detailReads).toBe(2);
      await expect(page.getByRole("button", { name: "Xác nhận sử dụng", exact: true })).toHaveCount(0);
      assert.equal(writes.length, 0);
      releaseDetail();
      await expect(use).toHaveValue("2");
      await expect(use).toHaveAttribute("max", String(availableAfterRefresh));
      await expect(page.locator('input[name="room-8"]')).toHaveValue("1");
      await expect(page.locator('textarea[name="note"]')).toHaveValue("Lượng đã dùng thực tế");
      await page.getByRole("button", { name: "Xác nhận sử dụng", exact: true }).click();
      if (availableAfterRefresh === 1) {
        assert.equal(await use.evaluate(input => input.validity.rangeOverflow), true);
        assert.equal(writes.length, 0);
        await use.fill("1");
        await page.getByRole("button", { name: "Xác nhận sử dụng", exact: true }).click();
      }
      await expect.poll(() => writes.length).toBe(1);
      assert.deepEqual(writes[0].lines, [{ balanceId: 11, quantity: Math.min(2, availableAfterRefresh) }]);
      assert.deepEqual(writes[0].roomUsableQuantities, [{ itemId: 8, quantity: 1 }]);
      assert.equal(writes[0].note, "Lượng đã dùng thực tế");
      assert.deepEqual(errors, []);
    } finally { releaseDetail(); await browser.close(); }
  });
}

test("V3 actual work use retries identical quantities and key after uncertain response", async () => {
  const writes = [];
  const { browser, page, errors } = await fixture("work-material-use", { workId: 7 }, route => {
    const request = route.request();
    if (request.method() === "GET") {
      assert.ok(request.url().endsWith("/supplies/work/7/materials"));
      return route.fulfill({ json: { confirmed: writes.length > 1, requests: [receivedRequest], holdings: [{ balanceId: 11, itemId: 8, itemName: "Dung dịch", available: 4 }], requirements: [] } });
    }
    assert.ok(request.url().endsWith("/supplies/work/7/use"));
    writes.push(request.postDataJSON());
    return writes.length === 1 ? route.fulfill({ status: 503, json: { title: "UNAVAILABLE" } }) : route.fulfill({ json: { alreadyApplied: true } });
  });
  try {
    await page.getByRole("spinbutton", { name: "Thực dùng Dung dịch" }).fill("2");
    await page.getByRole("button", { name: "Xác nhận sử dụng", exact: true }).click();
    await expect(page.getByRole("button", { name: "Thử lại cùng nội dung" })).toBeEnabled();
    await expect(page.getByRole("spinbutton", { name: "Thực dùng Dung dịch" })).toBeDisabled();
    await page.getByRole("button", { name: "Đóng thông báo" }).click();
    await page.getByRole("button", { name: "Thử lại cùng nội dung" }).click();
    await expect(page.getByText("Đã ghi nhận vật tư cho công việc này.", { exact: true })).toBeVisible();
    assert.equal(writes.length, 2);
    assert.deepEqual(writes[0], writes[1]);
    assert.deepEqual(writes[0].lines, [{ balanceId: 11, quantity: 2 }]);
    assert.match(writes[0].operationKey, /^[0-9a-f-]{36}$/i);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("V3 additional actual use is explicit and a business rejection permits editing", async () => {
  const writes = [];
  const { browser, page, errors } = await fixture("work-material-use", { workId: 7 }, route => {
    const request = route.request();
    if (request.method() === "GET") return route.fulfill({ json: { confirmed: true, requests: [receivedRequest], holdings: [{ balanceId: 11, itemId: 8, itemName: "Soap", available: 4 }], requirements: [] } });
    writes.push(request.postDataJSON());
    return writes.length === 1 ? route.fulfill({ status: 409, json: { title: "STAFF_SUPPLIES_INSUFFICIENT" } }) : route.fulfill({ json: { alreadyApplied: false } });
  });
  try {
    await page.getByRole("button", { name: "Ghi nhận sử dụng phát sinh" }).click();
    await page.getByRole("spinbutton", { name: "Thực dùng Soap" }).fill("3");
    await page.getByLabel("Lý do sử dụng phát sinh").fill("More cleaning required");
    await page.getByRole("button", { name: "Xác nhận sử dụng", exact: true }).click();
    await page.getByRole("button", { name: "Đóng thông báo" }).click();
    await expect(page.getByRole("spinbutton", { name: "Thực dùng Soap" })).toBeEnabled();
    await page.getByRole("spinbutton", { name: "Thực dùng Soap" }).fill("1");
    await page.getByRole("button", { name: "Xác nhận sử dụng", exact: true }).click();
    await expect(page.getByRole("button", { name: "Ghi nhận sử dụng phát sinh" })).toBeVisible();
    assert.equal(writes.length, 2); assert.equal(writes[1].additional, true);
    assert.notEqual(writes[0].operationKey, writes[1].operationKey);
    assert.equal(writes[1].lines[0].quantity, 1); assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("validation failure keeps handover counts and each short line's own reason, including zero receipts", async () => {
  const writes = [];
  const { browser, page, errors } = await fixture("material-handovers", { branch: 1 }, route => {
    const request = route.request();
    if (request.url().includes("workspace/options")) return route.fulfill({json:{items:[]}});
    if (request.method() === "GET") return route.fulfill({json:[{
      documentId: 77, postedAt: "2026-12-04T08:00:00Z",
      lines: ["Khăn lau", "Ga giường", "Chổi"].map((itemName, i) =>
        ({lineId:8+i, itemId:8+i, itemName, issued:3, received:0, outstanding:3})),
    }]});
    writes.push(request.postDataJSON());
    if (writes.length === 1) return route.fulfill({ status:400, json:{title:"INVALID_RECEIPT_QUANTITIES"} });
    return route.fulfill({ json:{} });
  });
  try {
    await page.locator("summary").click();
    await page.getByRole("button", { name:"Xác nhận thực nhận" }).click();
    await page.locator('[name="line-8"]').fill("1");
    const clothReason = page.getByLabel(/Lý do chênh lệch · Khăn lau/);
    const sheetReason = page.getByLabel(/Lý do chênh lệch · Ga giường/);
    await clothReason.fill("Thiếu khăn lau");
    await page.locator('[name="line-9"]').fill("0");
    await expect(page.locator('textarea[name="reason"]')).toHaveCount(2);
    await sheetReason.fill("   ");
    const submit = page.getByRole("button", {name:"Xác nhận", exact:true});
    await submit.click();
    await expect(page.getByText(/chưa nhận đủ Ga giường/)).toBeVisible();
    await expect(sheetReason).toBeFocused();
    await page.getByRole("button", {name:"Đóng thông báo"}).click();
    assert.equal(writes.length, 0);
    await sheetReason.fill("  Chưa giao ga  ");
    await submit.click();
    await page.getByRole("button", {name:"Đóng thông báo"}).click();
    await expect(page.locator('[name="line-9"]')).toHaveValue("0");
    await expect(clothReason).toHaveValue("Thiếu khăn lau");
    await expect(sheetReason).toHaveValue("  Chưa giao ga  ");
    await page.locator('[name="line-8"]').fill("2");
    await submit.click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    assert.deepEqual(writes[1].lines, [
      {lineId:8, quantity:2, discrepancyReason:"Thiếu khăn lau"},
      {lineId:9, quantity:0, discrepancyReason:"Chưa giao ga"},
      {lineId:10, quantity:3},
    ]);
    assert.equal(writes[1].discrepancyReason, null);
    assert.notEqual(writes[0].operationKey, writes[1].operationKey);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("V3 handover submits only actual partial receipt with discrepancy and stable retry", async () => {
  const writes = [];
  const { browser, page, errors } = await fixture("material-handovers", { branch: 1 }, route => {
    const request = route.request();
    if (request.method() === "GET") {
      if (request.url().includes("workspace/options")) return route.fulfill({ json: { items: [{ itemId: 8, name: "Dung dịch" }] } });
      assert.ok(request.url().includes("/supplies/handovers?"));
      return route.fulfill({ json: [{ documentId: 21, documentNo: "ISS-21", postedAt: "2026-12-04T08:00:00Z", lines: [{ lineId: 31, itemId: 8, issued: 5, received: writes.length > 1 ? 2 : 0, outstanding: writes.length > 1 ? 3 : 5 }] }] });
    }
    assert.ok(request.url().endsWith("/supplies/handovers/21/receive"));
    writes.push(request.postDataJSON());
    return writes.length === 1 ? route.fulfill({ status: 503, json: { title: "UNAVAILABLE" } }) : route.fulfill({ json: { alreadyApplied: true } });
  });
  try {
    await page.locator("summary").filter({ hasText: "Phiếu xuất #21" }).click();
    await page.getByRole("button", { name: "Xác nhận thực nhận" }).click();
    await expect(page.getByRole("spinbutton", { name: "Thực nhận Dung dịch" })).toHaveAttribute("max", "5");
    await page.getByRole("spinbutton", { name: "Thực nhận Dung dịch" }).fill("2");
    await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await expect(page.getByText(/Vui lòng nhập lý do chênh lệch vì chưa nhận đủ Dung dịch/)).toBeVisible();
    await expect(page.locator('textarea[name="reason"]')).toBeFocused();
    await page.getByRole("button", { name: "Đóng thông báo" }).click();
    assert.equal(writes.length, 0);
    await expect(page.getByRole("spinbutton", { name: "Thực nhận Dung dịch" })).toHaveValue("2");
    await page.locator('textarea[name="reason"]').fill("Chỉ nhận được hai đơn vị");
    await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await page.getByRole("button", { name: "Đóng thông báo" }).click();
    await expect(page.getByRole("spinbutton", { name: "Thực nhận Dung dịch" })).toBeDisabled();
    await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    assert.equal(writes.length, 2);
    assert.deepEqual(writes[0], writes[1]);
    assert.deepEqual(writes[0].lines, [{ lineId: 31, quantity: 2 }]);
    assert.equal(writes[0].discrepancyReason, "Chỉ nhận được hai đơn vị");
    await expect(page.locator("tbody tr").first()).toHaveText("Dung dịch523");
    await page.getByRole("button", { name: "Xác nhận thực nhận" }).click();
    await expect(page.getByRole("spinbutton", { name: "Thực nhận Dung dịch" })).toHaveValue("3");
    await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    assert.deepEqual(writes[2].lines, [{ lineId: 31, quantity: 3 }]);
    assert.equal(writes[2].discrepancyReason, null);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});

test("V3 room progress reads existing requests and shows partial physical delivery separately", async () => {
  const writes = [], reads = [];
  const { browser, page, errors } = await fixture("room-allocation", { branch: 1 }, route => {
    const request = route.request();
    if (request.method() === "POST") {
      assert.ok(request.url().endsWith("/documents/room-allocation"));
      writes.push(request.postDataJSON());
      return route.fulfill({ json: { documentIds: [21, 22], alreadyApplied: false } });
    }
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/documents/21") || path.endsWith("/documents/22")) {
      const id = Number(path.split("/").at(-1)); reads.push(id);
      return route.fulfill({ json: {
        document: { fields: { receivingRoomId: id === 21 ? 4 : 5, status: "PARTIALLY_ISSUED" } },
        lines: [{ fields: { lineId: id + 100, requestedQty: 5, approvedQty: 4, conversionFactor: 1 } }],
        fulfillment: [{ fields: { lineId: id + 100, issuedBaseQty: id === 21 ? 2 : 0 } }],
      } });
    }
    assert.ok(path.endsWith("/documents/room-allocation/options"));
    return route.fulfill({ json: { items: [{ itemId: 8, name: "Khăn tắm", classification: "REUSABLE" }], warehouses: [{ warehouseId: 2, name: "Kho chính" }], departments: [{ departmentId: 3, name: "Buồng phòng" }], rooms: [{ roomId: 4, code: "101" }, { roomId: 5, code: "102" }] } });
  });
  try {
    await page.locator("select[name=item]").selectOption("8");
    await page.locator("select[name=warehouse]").selectOption("2");
    await page.locator("select[name=department]").selectOption("3");
    await page.locator("input[name=quantity]").fill("5");
    await page.getByRole("checkbox", { name: "Phòng 101", exact: true }).check();
    await page.getByRole("checkbox", { name: "Phòng 102", exact: true }).check();
    await page.getByRole("button", { name: "Gửi thủ kho duyệt", exact: true }).click();
    await expect(page.getByRole("link", { name: "Xem yêu cầu 21" })).toBeVisible();
    assert.deepEqual(reads, []);
    await page.getByRole("button", { name: "Theo dõi giao từng phòng" }).click();
    await expect(page.locator("tbody tr")).toHaveCount(2);
    await expect(page.getByRole("columnheader", { name: "Được duyệt" })).toHaveCount(0);
    assert.deepEqual(await page.locator("tbody tr").nth(0).locator("td").allTextContents(), ["5", "2", "2"]);
    assert.deepEqual(await page.locator("tbody tr").nth(1).locator("td").allTextContents(), ["5", "0", "4"]);
    await expect(page.getByRole("link", { name: "Tiếp tục theo phiếu hiện có" }).first()).toHaveAttribute("href", "#fulfillment?id=21");
    assert.equal(writes.length, 1);
    assert.deepEqual(reads.sort(), [21, 22]);
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
