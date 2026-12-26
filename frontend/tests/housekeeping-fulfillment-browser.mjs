import assert from "node:assert/strict";
import { browserArtifactPath } from "./browser-artifacts.mjs";
import fs from "node:fs";
import { chromium, expect } from "@playwright/test";
const origin = "http://127.0.0.1:5174";
const out = browserArtifactPath("housekeeping-fulfillment");
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: "msedge", headless: true });
const checks = [];
const item = {
  itemId: 1,
  code: "KETTLE",
  name: "Ấm đun",
  baseUnitId: 1,
  isActive: true,
  rowVersion: "v",
};
const doc = {
  documentId: 2,
  documentNo: "TEST-MISSING-103",
  kind: "MATERIAL_REQUEST",
  status: "APPROVED",
  createdAt: "2026-11-24T12:00:00Z",
  reason: "Bổ sung ấm đun phòng 103",
  sourceWarehouseId: 1,
  receivingRoomId: 103,
  rowVersion: "v",
  createdBy: 8,
};
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 1000 },
    });
    await context.addInitScript(() =>
      sessionStorage.setItem("hotelops.compact.session", "test-store"),
    );
    const errors = [];
    await context.route("**/api/v2/**", async (route) => {
      const url = new URL(route.request().url()),
        p = url.pathname.replace("/api/v2/", "");
      let json = {};
      if (p === "auth/me")
        json = {
          user: { fields: { userId: 1, fullName: "Thủ kho thử" } },
          branches: [
            { branchId: 1, name: "Bùi Viện", timezone: "Asia/Ho_Chi_Minh" },
          ],
          roles: [{ code: "STOREKEEPER", branchId: 1 }],
          memberships: [],
          grants: [
            "INVENTORY_VIEW",
            "ITEM_MASTER_MANAGE",
            "MR_VIEW",
            "MR_FULFILL",
            "IR_VIEW",
            "STAFF_SUPPLY_VIEW",
            "INCIDENT_VIEW",
          ].map((code) => ({ code, branchId: 1, dataScope: "BRANCH" })),
        };
      else if (p === "catalog/items")
        json = { items: [{ fields: item }], page: 1, pageSize: 25, total: 1 };
      else if (p === "catalog/references")
        json = {
          items: [
            {
              fields: {
                referenceId: 1,
                kind: "UOM",
                name: "Cái",
                isActive: true,
              },
            },
          ],
          total: 1,
          page: 1,
          pageSize: 100,
        };
      else if (p.startsWith("catalog/"))
        json = { items: [], total: 0, page: 1, pageSize: 100 };
      else if (p === "workspace/options")
        json = {
          rooms: [],
          items: [item],
          references: [
            { referenceId: 1, kind: "UOM", name: "Cái", isActive: true },
          ],
          warehouses: [{ warehouseId: 1, name: "Kho Bùi Viện" }],
          departments: [],
        };
      else if (p === "documents")
        json = { items: [{ fields: doc }], total: 1, page: 1, pageSize: 25 };
      else if (p === "documents/2")
        json = {
          document: { fields: doc },
          canApprove: false,
          lines: [
            {
              fields: {
                lineId: 1,
                itemId: 1,
                unitId: 1,
                actualQty: 1,
                requestedQty: 1,
                approvedQty: 1,
                conversionFactor: 1,
              },
            },
          ],
          fulfillment: [
            { fields: { lineId: 1, issuedBaseQty: 0, missingBaseQty: 1 } },
          ],
          events: [],
          inventory: {
            creator: "Giám sát",
            approver: "Giám sát",
            sourceWarehouse: "Kho Bùi Viện",
            receivingRoom: "Bùi Viện · Tầng 1 · Phòng 103",
            lines: [
              {
                lineId: 1,
                name: "Ấm đun",
                unit: "Cái",
                remaining: { ISSUE: 1 },
              },
            ],
            derivations: ["ISSUE"],
            children: [],
          },
        };
      else if (p === "insights/stock")
        json = [{ warehouseId: 1, itemId: 1, baseQty: 100 }];
      else if (p === "notifications") json = { items: [], hasMore: false };
      await route.fulfill({ json });
    });
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(origin + "/login#supplies");
    await expect(page.getByText("Ấm đun", { exact: true })).toBeVisible();
    const box = await page.locator(".catalog-content").boundingBox();
    assert(box.width > (width === 1440 ? 800 : 290), JSON.stringify(box));
    for (const name of ["Vật tư nhân viên", "Sự cố phòng"])
      await expect(
        page.locator(".sidebar").getByRole("link", { name, exact: true }),
      ).toHaveCount(0);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await page.screenshot({
      path: out + "/catalog-" + width + ".png",
      fullPage: true,
    });
    await page.goto(origin + "/login#fulfillment?kind=MATERIAL_REQUEST&id=2");
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(
      page.getByRole("dialog").getByText("Chờ duyệt", { exact: true }),
    ).toBeVisible();
    const badge = page.getByRole("dialog").locator(".badge").first();
    assert.equal(
      await badge.evaluate((e) => getComputedStyle(e).backgroundColor),
      "rgb(255, 228, 154)",
    );
    await expect(
      page
        .getByRole("dialog")
        .getByText("Bùi Viện · Tầng 1 · Phòng 103", { exact: true }),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Cấp phát vật tư", exact: true })
      .click();
    await expect(
      page
        .getByRole("dialog")
        .last()
        .getByText("Bùi Viện · Tầng 1 · Phòng 103", { exact: true }),
    ).toBeVisible();
    assert(!(await page.locator("main").innerText()).includes("NaN"));
    await page.screenshot({
      path: out + "/delivery-" + width + ".png",
      fullPage: true,
    });
    assert.deepEqual(errors, []);
    checks.push({
      width,
      catalogWidth: box.width,
      menu: true,
      pendingYellow: true,
      destination: true,
    });
    await context.close();
  }
  fs.writeFileSync(
    out + "/storekeeper-browser.json",
    JSON.stringify(checks, null, 2),
  );
  console.log(JSON.stringify(checks));
} finally {
  await browser.close();
}
