import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ channel: "msedge", headless: true });
let verified = false;
let rejectSave = false;
const errors = [];
const stock = [
  {
    itemId: 1,
    item: "Dầu gội",
    classification: "CONSUMABLE",
    baseQty: 200,
    availableQty: 0,
    minimumQty: 50,
  },
  {
    itemId: 2,
    item: "Hàng chỉ thiếu tồn",
    classification: "CONSUMABLE",
    baseQty: 10,
    availableQty: 10,
    minimumQty: 50,
  },
  {
    itemId: 3,
    item: "Hàng đã hết hạn",
    classification: "CONSUMABLE",
    baseQty: 100,
    availableQty: 0,
    minimumQty: 50,
  },
  {
    itemId: 4,
    item: "Hàng đang giữ chỗ",
    classification: "CONSUMABLE",
    baseQty: 100,
    availableQty: 0,
    minimumQty: 50,
  },
].map((r) => ({
  ...r,
  warehouseId: 1,
  warehouse: "Kho Bùi Viện",
  unit: "Cái",
}));
try {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  await context.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "stock-popup-test"),
  );
  await context.route("**/api/v2/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname.replace("/api/v2/", "");
    if (req.method() === "PUT" && path === "inventory-lifecycle/batches/1") {
      if (rejectSave)
        return route.fulfill({
          status: 409,
          json: { title: "STALE_ROW_VERSION" },
        });
      verified = req.postDataJSON().status === "READY";
      return route.fulfill({
        status: 200,
        json: {
          batchId: 1,
          status: verified ? "READY" : "QUARANTINED",
          rowVersion: "v2",
        },
      });
    }
    if (req.method() !== "GET")
      return route.fulfill({
        status: 503,
        json: { title: "TEST_REALTIME_DISABLED" },
      });
    let json = { items: [], total: 0 };
    if (path === "auth/me")
      json = {
        user: { fields: { userId: 1, fullName: "Thủ kho QA" } },
        roles: [{ code: "STOREKEEPER", branchId: 1 }],
        branches: [{ branchId: 1, name: "Bùi Viện" }],
        memberships: [],
        requiresPasswordChange: false,
        grants: [{ code: "INVENTORY_VIEW", branchId: 1, dataScope: "BRANCH" }],
      };
    else if (path === "catalog/warehouses")
      json = {
        items: [
          { fields: { warehouseId: 1, name: "Kho Bùi Viện", isActive: true } },
        ],
      };
    else if (path === "insights/stock")
      json = stock.map((r) =>
        r.itemId === 1 && verified ? { ...r, availableQty: 200 } : r,
      );
    else if (path === "inventory-lifecycle/batches") {
      const batches = [
        {
          batchId: 1,
          itemId: 1,
          status: verified ? "READY" : "QUARANTINED",
          expired: false,
        },
        { batchId: 3, itemId: 3, status: "QUARANTINED", expired: true },
        { batchId: 4, itemId: 4, status: "READY", expired: false },
      ].map((b) => ({
        ...b,
        warehouseId: 1,
        warehouseQuantity: 100,
        item: stock.find((r) => r.itemId === b.itemId).item,
        lotNumber: `LOT-${b.batchId}`,
        receivedAt: "2026-11-29T10:00:00Z",
        expiresOn: "2028-10-01",
        expiryPolicy: "REQUIRED",
        rowVersion: "v1",
      }));
      json = url.searchParams.has("page")
        ? { items: batches, total: batches.length }
        : batches;
    } else if (path === "workday/command-access") json = { canOperate: true };
    else if (path.startsWith("workday"))
      json = { shifts: [], assignments: [], active: null, canManage: false };
    await route.fulfill({ status: 200, json });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5173/#stock");
  const popup = page.getByRole("region", { name: "Vật tư cần xác minh lô" });
  await expect(popup).toBeVisible();
  await expect(popup.locator("li")).toHaveText(["Dầu gội · Kho Bùi Viện"]);
  await popup.getByRole("button", { name: "Đóng thông báo" }).click();
  await expect(popup).toBeHidden();
  await page.reload();
  await popup.getByRole("button", { name: "Xác minh lô ngay" }).click();
  await expect(
    page.getByRole("heading", { name: "Lô vật tư và hạn sử dụng" }),
  ).toBeVisible();
  const openVerification = async () => {
    await page
      .locator("main tbody tr")
      .filter({ hasText: "Dầu gội" })
      .getByRole("button", { name: "Xác minh lô", exact: true })
      .click();
    await page
      .getByLabel("Căn cứ xác minh / lý do")
      .fill("Đối chiếu thực tế thông tin lô.");
  };
  await openVerification();
  await expect(page.getByRole("button", { name: "Lịch sử lô" })).toHaveCount(0);
  await page.locator('dialog select[name="status"]').selectOption("READY");
  rejectSave = true;
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(
    page.locator("dialog").getByText(/Dữ liệu đã thay đổi/),
  ).toBeVisible();
  await expect(page.locator(".alert-popup.success")).toHaveCount(0);
  rejectSave = false;
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator(".alert-popup.success")).toContainText(
    "Đã xác minh",
  );
  await expect(page.locator(".alert-popup.success")).toContainText("Dầu gội");
  await openVerification();
  await page.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(page.locator(".alert-popup.success")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Quay lại tồn kho", exact: true })
    .click();
  await expect(
    page.locator("main tbody tr").filter({ hasText: "Dầu gội" }),
  ).not.toHaveClass(/stock-below-minimum/);
  await expect(popup).toHaveCount(0);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: popup targets unverified low stock, dismisses, opens batches and refreshes after verification; no browser errors.",
  );
} finally {
  await browser.close();
}
