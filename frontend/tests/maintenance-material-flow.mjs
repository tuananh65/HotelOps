// Technician and storekeeper follow one maintenance request through every step.
// Needs the dev server (BASE_URL); the API is replaced by the state below.
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const base = process.env.BASE_URL || "http://127.0.0.1:5173";
const shots = process.env.SHOT_DIR;
const browser = await chromium.launch({ channel: "msedge", headless: true });
const errors = [], writes = [];
const requests = [];
let nextId = 700, stock = 10, version = 1, clock = 0;
const eventTypes = { DRAFT: "CREATED", PENDING_APPROVAL: "SUBMIT", NEEDS_INFORMATION: "REQUEST-INFORMATION", APPROVED: "APPROVE",
  CANCELLED: "CANCEL", FULLY_ISSUED: "ISSUE_CONFIRMED", COMPLETED: "RECEIVED" };
const touch = (row, values) => {
  const at = new Date(Date.UTC(2026, 11, 31, 1, ++clock)).toISOString(), before = row.history?.[0]?.type;
  Object.assign(row, values, { rowVersion: `v${++version}`, changedAt: at });
  const type = eventTypes[row.status], event = { id: clock, type, at, actor: "Thủ kho QA", reason: row.note };
  row.history = before === type ? row.history : [event, ...(row.history ?? [])];
  return row;
};
const centred = async dialog => {
  const box = await dialog.boundingBox(), view = dialog.page().viewportSize();
  assert.ok(Math.abs(box.x + box.width / 2 - view.width / 2) < 12 && Math.abs(box.y + box.height / 2 - view.height / 2) < 12,
    `popup must be centred: ${JSON.stringify(box)}`);
};
const work = {
  workId: 2, kind: "MAINTENANCE", branchId: 1, title: "Khắc phục · Hỏng đồ vật · Điều hòa · Phòng 201",
  status: "IN_PROGRESS", rowVersion: "w1", dueAt: "2026-12-30T18:12:00Z", roomId: 5,
};
const setLines = lines => lines.map((line, index) => ({
  lineId: 900 + index, itemId: line.itemId, name: line.itemId === 3 ? "Bóng đèn" : "Remote", unit: "Cái",
  quantity: line.quantity, approved: null,
}));
const documentRow = row => ({
  documentId: row.documentId, documentNo: `MR-${row.documentId}`, kind: "MATERIAL_REQUEST", branchId: 1, status: row.status,
  reason: "Yêu cầu vật tư bảo trì", createdBy: 7, requester: "Lê Minh Quân", workRequest: true, initial: null, sourceWorkId: 2,
  createdAt: row.changedAt, submittedAt: row.changedAt, rowVersion: row.rowVersion,
  approvedBy: ["APPROVED", "FULLY_ISSUED", "COMPLETED"].includes(row.status) ? 9 : null,
});
function document(id) {
  const row = requests.find(item => item.documentId === id), fields = documentRow(row);
  const issued = ["FULLY_ISSUED", "COMPLETED"].includes(row.status);
  return {
    document: { fields }, history: { ...fields, lines: [], issues: [], events: [] },
    canApprove: true, canApproveAndIssue: row.status === "PENDING_APPROVAL", transfer: null, events: [],
    lines: row.lines.map(line => ({ fields: { lineId: line.lineId, itemId: line.itemId, requestedQty: line.quantity, actualQty: line.quantity, approvedQty: line.approved, conversionFactor: 1 } })),
    fulfillment: row.lines.map(line => ({ fields: { lineId: line.lineId, issuedBaseQty: issued ? line.quantity : 0, missingBaseQty: issued ? 0 : line.quantity } })),
    inventory: {
      derivations: row.status === "APPROVED" ? ["ISSUE"] : [], canConfirmIssue: row.status === "APPROVED", children: [],
      lines: row.lines.map(line => ({ lineId: line.lineId, name: line.name, unit: line.unit, availableQty: stock, remaining: { ISSUE: line.quantity } })),
    },
  };
}
function mutate(path, body, method) {
  if (!/^(supplies|documents)\//.test(path)) return false;
  writes.push({ path, body, method });
  assert.ok(body.operationKey);
  let match;
  if (path === "supplies/work/2/requests") {
    const row = { documentId: ++nextId, status: body.draft ? "DRAFT" : "PENDING_APPROVAL", lines: setLines(body.lines), handovers: [] };
    requests.push(touch(row, {}));
  } else if ((match = path.match(/^supplies\/work\/2\/requests\/(\d+)$/))) {
    assert.equal(method, "PUT");
    const row = requests.find(item => item.documentId === +match[1]);
    assert.equal(body.rowVersion, row.rowVersion);
    touch(row, { lines: body.lines ? setLines(body.lines) : row.lines, status: body.submit ? "PENDING_APPROVAL" : row.status, note: undefined });
  } else if ((match = path.match(/^documents\/(\d+)\/actions\/(.+)$/))) {
    const row = requests.find(item => item.documentId === +match[1]);
    assert.equal(body.rowVersion, row.rowVersion);
    if (match[2] === "cancel") touch(row, { status: "CANCELLED", note: body.reason });
    if (match[2] === "request-information") touch(row, { status: "NEEDS_INFORMATION", note: body.reason });
    if (match[2] === "approve") touch(row, { status: "APPROVED", lines: row.lines.map(line => ({ ...line, approved: line.quantity })) });
    if (match[2] === "confirm-issue") {
      stock -= row.lines.reduce((sum, line) => sum + line.quantity, 0);
      touch(row, { status: "FULLY_ISSUED", handovers: [{ documentId: 800, documentNo: "I-800", sourceDocumentId: row.documentId, postedAt: "2026-12-31T01:00:00Z",
        lines: row.lines.map(line => ({ lineId: line.lineId, itemId: line.itemId, itemName: line.name, issued: line.quantity, received: 0, outstanding: line.quantity })) }] });
    }
  } else if (path === "supplies/handovers/800/receive") {
    const row = requests.find(item => item.handovers.length);
    assert.deepEqual(body.lines, row.lines.map(line => ({ lineId: line.lineId, quantity: line.quantity })));
    touch(row, { status: "COMPLETED", handovers: [] });
  } else return false;
  return true;
}
async function open(role, hash, viewport) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(() => sessionStorage.setItem("hotelops.compact.session", "material-flow"));
  await context.route("**/api/v2/**", async route => {
    const req = route.request(), url = new URL(req.url()), path = url.pathname.replace("/api/v2/", "");
    if (req.method() !== "GET")
      return mutate(path, req.postDataJSON() ?? {}, req.method()) ? route.fulfill({ json: { alreadyApplied: false } }) : route.fulfill({ status: 503, json: { title: "TEST_DISABLED" } });
    let json = { items: [], total: 0 };
    const technician = role === "MAINTENANCE_STAFF", userId = technician ? 7 : 9;
    if (path === "auth/me") json = {
      user: { fields: { userId, fullName: technician ? "Lê Minh Quân" : "Thủ kho QA" } },
      roles: [{ code: role, branchId: 1 }], branches: [{ branchId: 1, name: "Bùi Viện", isActive: true }],
      memberships: [{ kind: "EMPLOYMENT", branchId: 1, departmentId: 3 }], requiresPasswordChange: false,
      grants: (technician ? ["MAINTENANCE_VIEW", "MAINTENANCE_EXECUTE", "MR_CREATE", "MR_VIEW"]
        : ["MR_VIEW", "MR_APPROVE_L1", "MR_FULFILL", "STOCK_ISSUE_POST", "INVENTORY_VIEW"]).map(code => ({ code, branchId: 1, dataScope: technician ? "OWN" : "BRANCH" })),
    };
    else if (path === "work/2") json = {
      work: { fields: work }, maintenance: { asset: { name: "Điều hòa", assetCode: "TS-DVBV-P201-DH-01" }, materials: requests, reviews: [] },
      assignments: [{ fields: { assignmentId: 1, assigneeUserId: 7, assignmentStatus: "ACTIVE", acceptedAt: "2026-12-31T00:00:00Z" } }],
      assignmentDetails: [], events: [], reviews: [], attachments: [], capabilities: {},
    };
    else if (path === "work") json = { items: [{ fields: work }], total: 1 };
    else if (path === "work/2/related") json = [];
    else if (path === "supplies/work/2/materials") json = {
      branchId: 1, confirmed: false, holdings: [], requirements: [],
      items: [{ itemId: 3, name: "Bóng đèn", unit: "Cái", categoryCode: "MAINTENANCE" }, { itemId: 5, name: "Remote", unit: "Cái", categoryCode: "MAINTENANCE" }],
      requests: [...requests].sort((a, b) => b.changedAt.localeCompare(a.changedAt)),
    };
    else if (path.startsWith("supplies/")) json = [];
    else if (path === "documents" && ["ISSUE", "RECEIPT"].includes(url.searchParams.get("kind"))) {
      const kind = url.searchParams.get("kind"), base = { kind, status: "POSTED", branchId: 1, createdAt: "2026-12-31T01:00:00Z" };
      json = { total: 2, items: [
        { fields: { ...base, documentId: 801, documentNo: "0".repeat(32), sourceDocumentId: 701, request: { documentId: 701, documentNo: "a".repeat(32) } } },
        { fields: { ...base, documentId: 565, documentNo: "b".repeat(32) } }] };
    } else if (path === "documents") {
      const rows = requests.filter(row => row.status !== "DRAFT").map(row => ({ fields: documentRow(row) }));
      json = { items: rows, total: rows.length };
    } else if (/^documents\/\d+$/.test(path)) json = document(Number(path.split("/")[1]));
    else if (["requests/types", "reusable-inventory/write-offs"].includes(path)) json = [];
    else if (path === "workspace/options") json = { items: [], warehouses: [] };
    else if (path === "workday/command-access") json = { canOperate: true };
    else if (path.startsWith("workday")) json = { shifts: [], assignments: [], active: null, canManage: false };
    else if (path.startsWith("notifications")) json = { items: [], hasMore: false };
    await route.fulfill({ status: 200, json });
  });
  const page = await context.newPage();
  page.on("pageerror", error => errors.push(`${role}: ${error.message}`));
  await page.goto(`${base}/${hash}`);
  return page;
}
const shot = async (page, name) => { if (shots) await page.screenshot({ path: `${shots}/${name}.png` }); };

try {
  const tech = await open("MAINTENANCE_STAFF", "#work?kind=MAINTENANCE&id=2", { width: 1280, height: 720 });
  const drawer = tech.locator("dialog.maintenance-detail");
  const panel = drawer.locator(".work-materials");
  const refresh = async () => { await tech.reload(); await expect(panel).toBeVisible(); };
  const card = () => panel.locator(".work-material-request").first();
  const create = async (name, button) => {
    await panel.getByRole("button", { name: "Yêu cầu vật tư cho công việc" }).click();
    const form = tech.getByRole("dialog", { name: "Yêu cầu vật tư cho công việc" });
    await form.getByRole("button", { name: `Tăng ${name}` }).click();
    await form.getByRole("button", { name: button, exact: true }).click();
    await expect(form).toHaveCount(0);
  };

  // Nothing but the heading and the request button before the first request.
  await expect(panel.getByRole("button")).toHaveCount(1);
  await expect(panel.locator("form, details")).toHaveCount(0);
  await expect(drawer.getByText(/Thiết bị: Điều hòa/)).toBeVisible();
  await shot(tech, "1-initial");

  // DRAFT: hidden from the storekeeper, editable, then sent.
  await create("Bóng đèn", "Lưu nháp");
  await expect(card().getByText("Nháp", { exact: true })).toBeVisible();
  assert.equal(writes.at(-1).body.draft, true);
  await expect(card().getByRole("button")).toHaveText(["Gửi yêu cầu", "Sửa", "Huỷ"]);
  const keeper = await open("STOREKEEPER", "#requests?tab=materials", { width: 1280, height: 720 });
  await expect(keeper.getByRole("heading").first()).toBeVisible();
  await expect(keeper.getByText(/Lê Minh Quân/)).toHaveCount(0);
  await card().getByRole("button", { name: "Sửa" }).click();
  const edit = tech.getByRole("dialog", { name: "Sửa yêu cầu #701" });
  await expect(edit.getByLabel("Số lượng Bóng đèn")).toHaveValue("1");
  await edit.getByRole("button", { name: "Tăng Bóng đèn" }).click();
  await edit.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(card().getByText("Bóng đèn · Yêu cầu 2 Cái")).toBeVisible();
  assert.equal(writes.at(-1).body.submit, false);
  await card().getByRole("button", { name: "Gửi yêu cầu" }).click();
  await expect(card().getByText("Chờ duyệt", { exact: true })).toBeVisible();
  await expect(card().getByRole("button")).toHaveText(["Huỷ yêu cầu"]);

  // Every status stays visible as its own entry; only the newest one has buttons.
  const statuses = () => panel.locator(".work-material-request .badge").allInnerTexts();
  assert.deepEqual(await statuses(), ["Chờ duyệt", "Nháp"]);
  await expect(panel.locator(".work-material-request.is-past button")).toHaveCount(0);

  // PENDING_APPROVAL on the storekeeper side offers approval only.
  const openRequest = async () => {
    await keeper.reload();
    const row = keeper.getByRole("row").filter({ hasText: "Lê Minh Quân" }).first();
    await row.getByRole("button", { name: "Chi tiết" }).click();
    return keeper.locator("dialog.room-drawer");
  };
  let sheet = await openRequest();
  await expect(sheet.getByText("Chờ xử lý", { exact: true })).toBeVisible();
  await expect(sheet.getByRole("button", { name: "Duyệt", exact: true })).toBeVisible();
  for (const name of ["Từ chối", "Yêu cầu bổ sung"])
    await expect(sheet.getByRole("button", { name, exact: true })).toHaveCount(0);
  await expect(sheet.locator("thead th")).toHaveText(["Vật tư / đơn vị", "Số lượng", "Đã cấp", "Còn lại"]);
  await expect(sheet.locator('td[data-label="Còn lại"]').first()).toHaveText("2");
  await expect(sheet.getByRole("button", { name: "Xác nhận cấp" })).toHaveCount(0);
  await shot(keeper, "2-keeper-pending");
  // Requests returned before that choice was removed can still be corrected.
  touch(requests[0], { status: "NEEDS_INFORMATION", note: "Cần thêm remote" });
  await refresh();
  await expect(card().getByText("Cần bổ sung", { exact: true })).toBeVisible();
  await expect(card().getByText(/Cần thêm remote/)).toBeVisible();
  await card().getByRole("button", { name: "Gửi lại" }).click();
  await expect(card().getByText("Chờ duyệt", { exact: true })).toBeVisible();

  // APPROVED keeps the stock; handing over reduces it.
  sheet = await openRequest();
  await sheet.getByRole("button", { name: "Duyệt", exact: true }).click();
  await keeper.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(sheet.getByText("Cần soạn hàng", { exact: true })).toBeVisible();
  assert.equal(writes.at(-1).path, "documents/701/actions/approve");
  assert.equal(stock, 10);
  for (let i = 0; i < 4; i++) await create("Remote", "Gửi yêu cầu");
  await expect(sheet.getByRole("button", { name: "Cấp phát vật tư" })).toHaveCount(0);
  await refresh();
  const approved = panel.getByRole("article", { name: "Yêu cầu #701 · Chờ cấp đồ" });
  await expect(approved.getByRole("button")).toHaveText(["Xem"]);
  sheet = await openRequest();
  await shot(keeper, "3-keeper-approved");
  await sheet.getByRole("button", { name: "Xác nhận cấp", exact: true }).click();
  await expect(keeper.getByRole("dialog", { name: "Xác nhận cấp" })).not.toContainText("Xuất toàn bộ");
  await centred(keeper.getByRole("dialog", { name: "Xác nhận cấp" }));
  await shot(keeper, "3b-keeper-confirm");
  await keeper.getByRole("dialog", { name: "Xác nhận cấp" }).getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(sheet.getByText("Đã xuất, chờ nhận", { exact: true })).toBeVisible();
  assert.equal(stock, 8);

  // Enough history to overflow: the job stays put, only the bordered panel scrolls.
  await refresh();
  await expect(card()).toHaveAccessibleName("Yêu cầu #701 · Đã cấp, chờ nhận");
  assert.deepEqual((await statuses()).filter(name => name !== "Chờ duyệt"), ["Đã cấp, chờ nhận", "Chờ cấp đồ", "Cần bổ sung", "Nháp"]);
  await expect(card().getByText("Đã cấp, chờ nhận", { exact: true })).toBeVisible();
  await expect(card().getByRole("button")).toHaveText(["Xác nhận đã nhận"]);
  const report = drawer.getByRole("button", { name: "Báo cáo kết quả" });
  for (const viewport of [{ width: 1280, height: 720 }, { width: 390, height: 844 }]) {
    await tech.setViewportSize(viewport);
    const body = panel.locator(".work-materials-body");
    const before = await report.boundingBox();
    const sizes = await body.evaluate(el => ({ scroll: el.scrollHeight, client: el.clientHeight, dialog: el.closest("dialog").scrollHeight - el.closest("dialog").clientHeight }));
    assert.ok(sizes.scroll > sizes.client + 50, JSON.stringify(sizes));
    assert.ok(sizes.dialog <= 1, `dialog itself must not scroll ${JSON.stringify(sizes)}`);
    await shot(tech, `4-issued-${viewport.width}`);
    await body.hover();
    await tech.mouse.wheel(0, 600);
    await expect.poll(() => body.evaluate(el => el.scrollTop)).toBeGreaterThan(50);
    assert.deepEqual(await report.boundingBox(), before);
    await body.evaluate(el => { el.scrollTop = 0; });
  }
  await tech.setViewportSize({ width: 1280, height: 720 });

  // Receiving everything finishes the request on both sides.
  await card().getByRole("button", { name: "Xác nhận đã nhận" }).click();
  const receipt = tech.getByRole("dialog", { name: /Nhận vật tư/ });
  const count = receipt.getByLabel("Thực nhận Bóng đèn");
  await expect(count).toHaveValue("2");
  await centred(receipt);
  await shot(tech, "4b-receipt");
  // Digits only: signs, separators and exponents never reach the field.
  await count.click();
  await count.press("End");
  await tech.keyboard.type("-.,e+");
  await expect(count).toHaveValue("2");
  await receipt.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(card().getByText("Hoàn tất", { exact: true })).toBeVisible();
  await expect(card().getByRole("button")).toHaveText(["Xem"]);
  await expect(panel.getByRole("button", { name: "Xác nhận sử dụng" })).toBeVisible();
  await expect(panel.getByText("Nhận và trả vật tư cá nhân")).toHaveCount(0);
  await card().getByRole("button", { name: "Xem" }).click();
  await centred(tech.getByRole("dialog", { name: "Yêu cầu vật tư #701" }));
  await shot(tech, "5b-view");
  await expect(tech.getByRole("dialog", { name: "Yêu cầu vật tư #701" }).getByRole("cell", { name: /Bóng đèn/ })).toBeVisible();
  await tech.getByRole("dialog", { name: "Yêu cầu vật tư #701" }).getByRole("button", { name: "Đóng" }).click();
  await shot(tech, "5-completed");
  await panel.getByRole("button", { name: "Huỷ yêu cầu" }).first().click();
  await centred(tech.getByRole("dialog", { name: "Huỷ yêu cầu vật tư" }));
  await tech.getByRole("dialog", { name: "Huỷ yêu cầu vật tư" }).getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(card().getByText(/đã huỷ/i).first()).toBeVisible();

  // Stock documents show the code of the request they came from, or their own without one.
  for (const kind of ["ISSUE", "RECEIPT"]) {
    const stock = await open("STOREKEEPER", `#transactions?kind=${kind}`, { width: 1280, height: 720 });
    await expect(stock.locator("thead th")).toHaveText(["Mã phiếu", "Chứng từ", "Trạng thái", "Ngày tạo", "Thao tác"]);
    await expect(stock.locator('td[data-label="Mã phiếu"]')).toHaveText(["#701", "#565"]);
    await shot(stock, `6-${kind}`);
  }
  assert.deepEqual(errors, []);
  console.log("Maintenance material flow passed");
} catch (error) {
  console.error(errors);
  throw error;
} finally {
  await browser.close();
}
