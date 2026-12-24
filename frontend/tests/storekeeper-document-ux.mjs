import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ channel: "msedge", headless: true });
const errors = [],
  writes = [];
let rejectHeader = false,
  slowHeader = false;
let serial = 1;
const documents = {
  1: {
    documentId: 1,
    documentNo: "6a5c0c98a3ba4e0abe2c12efd37f46cd",
    branchId: 1,
    kind: "RECEIPT",
    status: "DRAFT",
    rowVersion: "v1",
    destinationWarehouseId: 1,
    createdAt: "2026-11-29T12:00:00Z",
  },
  2: {
    documentId: 2,
    documentNo: "abcdef123456789",
    branchId: 1,
    kind: "RECEIPT",
    status: "DRAFT",
    rowVersion: "v2",
    destinationWarehouseId: 1,
    createdAt: "2026-11-29T12:00:00Z",
  },
};
const lines = { 1: [], 2: [] };
const items = [
  { itemId: 1, code: "TOWEL", name: "Khăn tắm", baseUnitId: 1 },
  { itemId: 2, code: "SOAP", name: "Xà phòng", baseUnitId: 1 },
];
const detail = (d) => ({
  document: { fields: d },
  lines: lines[d.documentId].map((fields) => ({ fields })),
  events: [],
  fulfillment: [],
  inventory: {
    canEdit: d.status === "DRAFT",
    canPost: d.status === "DRAFT",
    canApprove: false,
    canReject: false,
    creator: "Thủ kho QA",
    destinationWarehouse: "Kho chính",
    derivations: [],
    children: [],
    lines: lines[d.documentId].map((l) => ({
      ...l,
      name: items.find((i) => i.itemId === l.itemId).name,
      unit: "Cái",
      balance: 0,
      remaining: {},
    })),
  },
});
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "document-ux-test"),
  );
  await context.route("**/api/v2/**", async (route) => {
    const request = route.request(),
      url = new URL(request.url()),
      path = url.pathname.replace("/api/v2/", "");
    let json;
    if (request.method() !== "GET" && !path.startsWith("documents/"))
      return route.fulfill({
        status: 503,
        json: { title: "TEST_REALTIME_DISABLED" },
      });
    if (request.method() !== "GET") {
      const body = request.postDataJSON();
      writes.push({ path, body });
      const id = Number(path.split("/")[1]),
        d = documents[id];
      if (path.endsWith("/receipt-draft") && rejectHeader) {
        rejectHeader = false;
        return route.fulfill({
          status: 503,
          json: { title: "TEMPORARY_FAILURE" },
        });
      }
      assert.equal(
        body.rowVersion,
        d.rowVersion,
        "writes must use the latest local version",
      );
      if (path.endsWith("/receipt-draft")) {
        if (slowHeader) {
          slowHeader = false;
          await new Promise((resolve) => setTimeout(resolve, 250));
        }
        Object.assign(d, {
          supplierName: body.supplierName,
          reason: body.reason,
          rowVersion: `saved-${++serial}`,
        });
        json = { fields: d };
      } else if (path.includes("/lines")) {
        d.rowVersion = `line-${++serial}`;
        const lineId = Number(path.split("/")[3]);
        const l = {
          ...body,
          actualQty: body.quantity,
          lineId: lineId || serial,
          conversionFactor: 1,
        };
        if (lineId)
          lines[id] = lines[id].map((old) => (old.lineId === lineId ? l : old));
        else lines[id].push(l);
        json = { document: { fields: d }, line: { fields: l } };
      } else if (path.includes("/actions/")) {
        const action = path.split("/").at(-1);
        d.status = action === "post" ? "POSTED" : "CANCELLED";
        if (action === "post") d.postedAt = new Date().toISOString();
        d.rowVersion = `action-${++serial}`;
        json = { fields: d };
      } else throw new Error(`Unexpected write ${path}`);
    } else if (path === "auth/me") {
      json = {
        user: { fields: { userId: 1, fullName: "Thủ kho QA" } },
        roles: [{ code: "STOREKEEPER", branchId: 1 }],
        branches: [{ branchId: 1, name: "Bùi Viện" }],
        memberships: [],
        grants: [
          "INVENTORY_VIEW",
          "STOCK_RECEIPT_POST",
          "ATTENDANCE_RECORD",
        ].map((code) => ({ code, branchId: 1, dataScope: "BRANCH" })),
        requiresPasswordChange: false,
      };
    } else if (path === "workspace/options")
      json = {
        warehouses: [
          { warehouseId: 1, branchId: 1, name: "Kho chính", isActive: true },
        ],
        items,
        references: [{ referenceId: 1, kind: "UOM", name: "Cái" }],
        departments: [],
      };
    else if (path === "documents")
      json = {
        items: Object.values(documents).map((fields) => ({ fields })),
        total: 2,
        page: 1,
        pageSize: 25,
      };
    else if (/^documents\/\d+$/.test(path))
      json = detail(documents[Number(path.split("/")[1])]);
    else if (path === "insights/stock") json = [];
    else if (path.startsWith("notifications"))
      json = { items: [], hasMore: false };
    else if (path === "workday/command-access") json = { canOperate: true };
    else if (path.startsWith("workday"))
      json = { shifts: [], assignments: [], active: null, canManage: false };
    else json = { items: [], total: 0 };
    await route.fulfill({ status: 200, json });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5173/#transactions?kind=RECEIPT");
  const firstRow = () =>
    page
      .locator("main tbody tr")
      .filter({ hasText: /Nhập kho/ })
      .first();
  await firstRow()
    .getByRole("button", { name: "Chi tiết", exact: true })
    .click();
  const drawer = page.locator("dialog.room-drawer");
  await expect(
    drawer.getByRole("button", { name: "Lưu thông tin phiếu" }),
  ).toHaveCount(0);
  slowHeader = true;
  await drawer.getByLabel("Nhà cung cấp").fill("Nhà cung cấp A");
  await expect
    .poll(() => writes.filter((w) => w.path.endsWith("/receipt-draft")).length)
    .toBeGreaterThan(0);
  await drawer.getByLabel("Ghi chú nhập kho").fill("Nhập đồ dùng đợt mới");
  await drawer.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(drawer).toHaveCount(0);
  assert.equal(documents[1].reason, "Nhập đồ dùng đợt mới");
  await firstRow()
    .getByRole("button", { name: "Chi tiết", exact: true })
    .click();
  await expect(drawer.getByLabel("Nhà cung cấp")).toHaveValue("Nhà cung cấp A");
  await expect(drawer.getByLabel("Ghi chú nhập kho")).toHaveValue(
    "Nhập đồ dùng đợt mới",
  );
  rejectHeader = true;
  await drawer.getByLabel("Nhà cung cấp").fill("Nhà cung cấp B");
  await expect(drawer.getByRole("status")).toContainText("Chưa lưu được");
  await expect(drawer.getByLabel("Nhà cung cấp")).toHaveValue("Nhà cung cấp B");
  await drawer.getByRole("button", { name: "Thử lưu lại" }).click();
  await expect(drawer.getByRole("status")).toHaveText("Đã lưu");
  await drawer
    .getByRole("button", { name: "+ Thêm vật tư", exact: true })
    .click();
  const picker = page.getByRole("dialog", { name: "Chọn vật tư nhập kho" });
  await picker.getByLabel("Chọn Khăn tắm").check();
  await picker.getByLabel("Chọn Xà phòng").check();
  const towels = picker.getByRole("spinbutton", { name: "Số lượng Khăn tắm", exact: true });
  await towels.fill("3");
  await picker.getByRole("spinbutton", { name: "Số lượng Xà phòng", exact: true }).fill("5");
  await picker.getByRole("button", { name: "Tăng số lượng Khăn tắm" }).click();
  await expect(towels).toHaveValue("4");
  await picker.getByRole("button", { name: "Giảm số lượng Khăn tắm" }).click();
  await expect(towels).toHaveValue("3");
  await picker.getByRole("button", { name: "Thêm 2 vật tư" }).click();
  await expect(picker).toHaveCount(0);
  assert.deepEqual(
    lines[1].map((l) => l.actualQty),
    [3, 5],
  );
  await drawer
    .getByRole("button", { name: "Sửa", exact: true })
    .first()
    .click();
  const edit = page.getByRole("dialog", { name: "Ghi nhận vật tư" });
  await expect(edit.getByLabel("Đơn giá", { exact: true })).toHaveCount(0);
  await expect(edit.getByLabel("Số lượng · Cái")).toHaveAttribute("step", "1");
  await edit.getByLabel("Số lượng · Cái").press("ArrowUp");
  await expect(edit.getByLabel("Số lượng · Cái")).toHaveValue("4");
  await edit.getByRole("button", { name: "Lưu vật tư" }).click();
  await expect(edit).toHaveCount(0);
  await expect(
    drawer.getByRole("button", { name: "Xác nhận ghi sổ" }),
  ).toHaveCount(0);
  await expect(
    drawer.getByRole("button", { name: "Hủy bản nháp" }),
  ).toHaveCount(0);
  await drawer.getByRole("button", { name: "Đóng", exact: true }).click();
  await expect(firstRow().locator("strong")).toHaveText("Nhập kho · #1 · Nhà cung cấp B");
  assert.equal(
    await firstRow()
      .getByRole("button", { name: "Xác nhận ghi sổ" })
      .evaluate((e) => getComputedStyle(e).backgroundColor),
    "rgb(24, 116, 61)",
  );
  assert.equal(
    await firstRow()
      .getByRole("button", { name: "Hủy bản nháp" })
      .evaluate((e) => getComputedStyle(e).backgroundColor),
    "rgb(180, 35, 24)",
  );
  await firstRow().getByRole("button", { name: "Xác nhận ghi sổ" }).click();
  await page
    .locator("dialog")
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  await expect.poll(() => documents[1].status).toBe("POSTED");
  await page
    .locator("main tbody tr")
    .filter({ hasText: "Nhập kho · abcdef123456789" })
    .getByRole("button", { name: "Hủy bản nháp" })
    .click();
  await page
    .locator("dialog")
    .getByLabel("Lý do / ghi chú", { exact: true })
    .fill("Hủy bản nháp chưa có vật tư");
  await page
    .locator("dialog")
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  await expect.poll(() => documents[2].status).toBe("CANCELLED");
  await page.setViewportSize({ width: 390, height: 844 });
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "PASS: autosave/rapid edits/reopen/error recovery, multi-item quantities, integer step, no price, readable titles, list colors/actions, empty draft cancel UI, mobile width (API-intercepted browser checks).",
  );
} finally {
  await browser.close();
}
