import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ channel: "msedge", headless: true });
const errors = [],
  writes = [];
let rejectSave = false;
let floors = Array.from({ length: 8 }, (_, i) => ({
  locationId: i + 1,
  branchId: 1,
  kind: "FLOOR",
  name: `Tầng ${i + 1}`,
  floorNumber: i + 1,
  isActive: true,
}));
const pageOf = (rows) => ({
  items: rows.map((fields) => ({ fields })),
  total: rows.length,
  page: 1,
  pageSize: 100,
});
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "location-form-test"),
  );
  await context.route("**/api/v2/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname.replace("/api/v2/", "");
    if (req.method() === "PUT" && path.startsWith("catalog/locations/")) {
      const row = floors.find(
        (row) => row.locationId === Number(path.split("/").at(-1)),
      );
      Object.assign(row, req.postDataJSON().fields);
      return route.fulfill({ status: 200, json: { fields: row } });
    }
    if (req.method() === "PUT" && path.startsWith("catalog/rooms/"))
      return route.fulfill({
        status: 200,
        json: { fields: req.postDataJSON().fields },
      });
    if (req.method() === "POST" && path === "catalog/locations") {
      assert.equal(url.searchParams.get("branchId"), "1");
      if (rejectSave)
        return route.fulfill({
          status: 409,
          json: { title: "DUPLICATE_NAME" },
        });
      const { fields } = req.postDataJSON();
      writes.push(fields);
      const row = {
        ...fields,
        code: `LOC-${floors.length + 1}`,
        locationId: floors.length + 1,
        branchId: 1,
        isActive: true,
      };
      floors.push(row);
      return route.fulfill({ status: 200, json: { fields: row } });
    }
    if (req.method() !== "GET")
      return route.fulfill({
        status: 503,
        json: { title: "TEST_REALTIME_DISABLED" },
      });
    let json = pageOf([]);
    const branches = [
      { branchId: 1, name: "Khách sạn Bùi Viện", isActive: true },
    ];
    if (path === "auth/me")
      json = {
        user: { fields: { userId: 1, fullName: "Admin QA" } },
        branches,
        roles: [{ code: "SYS_ADMIN", branchId: null }],
        memberships: [],
        requiresPasswordChange: false,
        grants: ["MASTER_DATA_MANAGE", "ROOM_VIEW"].map((code) => ({
          code,
          dataScope: "ALL",
          branchId: null,
        })),
      };
    else if (path === "catalog/branches") json = pageOf(branches);
    else if (path === "catalog/locations") json = pageOf(floors);
    else if (path === "catalog/rooms")
      json = pageOf([
        {
          roomId: 1,
          locationId: 10,
          roomTypeId: 1,
          code: "B101",
          isActive: true,
        },
        {
          roomId: 2,
          locationId: 1,
          roomTypeId: 1,
          code: "B102",
          isActive: true,
        },
      ]);
    else if (path === "catalog/room-types")
      json = pageOf([{ roomTypeId: 1, name: "Phòng đơn", isActive: true }]);
    else if (path === "workday/command-access") json = { canOperate: true };
    await route.fulfill({ status: 200, json });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://127.0.0.1:5173/#catalog?hotel=1");
  const open = async () =>
    page
      .getByRole("button", { name: "+ Thêm tầng / khu vực", exact: true })
      .click();
  const dialog = page.locator("dialog");
  await open();
  await expect(dialog.locator('input:not([type="hidden"])')).toHaveCount(0);
  await dialog.getByLabel("Thêm mới").selectOption("FLOOR");
  await expect(dialog.getByLabel("Loại tầng")).toHaveCount(0);
  await expect(dialog.getByLabel("Ở dưới tầng", { exact: true })).toBeEnabled();
  await expect(
    dialog.getByLabel("Ở trên tầng", { exact: true }).locator("option"),
  ).toHaveCount(2);
  await dialog.getByLabel("Ở trên tầng", { exact: true }).selectOption("8");
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  assert.equal(writes[0].name, "Tầng 9");
  assert.equal(writes[0].floorNumber, 9);
  assert.equal(writes[0].parentLocationId, null);
  await open();
  await dialog.getByLabel("Thêm mới").selectOption("FLOOR");
  await dialog.getByLabel("Ở trên tầng", { exact: true }).selectOption("9");
  await expect(dialog.getByText("Tầng 10", { exact: true })).toBeVisible();
  await expect(
    dialog.getByLabel("Ở dưới tầng", { exact: true }),
  ).toBeDisabled();
  await dialog.getByLabel("Ở trên tầng", { exact: true }).selectOption("");
  await expect(dialog.getByLabel("Ở dưới tầng", { exact: true })).toBeEnabled();
  await dialog.getByLabel("Ở dưới tầng", { exact: true }).selectOption("1");
  await expect(
    dialog.getByLabel("Ở trên tầng", { exact: true }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  assert.equal(writes[1].name, "Tầng B1");
  assert.equal(writes[1].floorNumber, 0);
  await expect(page.locator(".structure-node strong").first()).toHaveText(
    "Tầng B1",
  );
  for (const basement of [2, 3]) {
    await open();
    await dialog.getByLabel("Thêm mới").selectOption("FLOOR");
    await expect(
      dialog.getByLabel("Ở dưới tầng", { exact: true }).locator("option"),
    ).toHaveCount(2);
    await dialog
      .getByLabel("Ở dưới tầng", { exact: true })
      .selectOption(String(floors.at(-1).locationId));
    await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    assert.equal(writes.at(-1).name, `Tầng B${basement}`);
    assert.equal(writes.at(-1).floorNumber, 1 - basement);
  }
  await open();
  await dialog.getByLabel("Thêm mới").selectOption("FLOOR");
  await dialog.getByLabel("Ở trên tầng", { exact: true }).selectOption("9");
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  assert.equal(writes.at(-1).name, "Tầng 10");
  assert.equal(writes.at(-1).floorNumber, 10);
  await open();
  await dialog.getByLabel("Thêm mới").selectOption("AREA");
  await expect(dialog.locator('input:not([type="hidden"])')).toHaveCount(1);
  await dialog.getByLabel("Tên khu vực").fill("Khu giặt là");
  await expect(dialog.getByLabel("Thuộc tầng")).toHaveAttribute("required", "");
  await expect(
    dialog.getByLabel("Thuộc tầng").locator('option[value=""]'),
  ).toHaveJSProperty("disabled", true);
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toHaveCount(1);
  await dialog.getByLabel("Thuộc tầng").selectOption("10");
  rejectSave = true;
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog.locator(".alert-popup")).toBeVisible();
  await expect(dialog.getByLabel("Tên khu vực")).toHaveValue("Khu giặt là");
  rejectSave = false;
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  assert.equal(writes.at(-1).parentLocationId, 10);
  assert.equal(writes.at(-1).floorNumber, null);
  assert.equal(writes.at(-1).kind, "AREA");
  await page
    .locator(".structure-node")
    .filter({ has: page.getByText("Tầng B1", { exact: true }) })
    .getByRole("button", { name: "Xem phòng và khu vực", exact: true })
    .click();
  await expect(
    page
      .getByRole("region", { name: "Khu vực thuộc tầng" })
      .getByText("Khu giặt là", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("B101", { exact: true })).toBeVisible();
  await page
    .getByRole("region", { name: "Khu vực thuộc tầng" })
    .getByRole("button", { name: "Chỉnh sửa" })
    .click();
  await expect(dialog.getByLabel("Số tầng", { exact: true })).toHaveCount(0);
  await dialog.getByLabel("Tên", { exact: true }).fill(" tầng 1 ");
  await dialog
    .getByRole("button", { name: "Lưu thay đổi", exact: true })
    .click();
  await expect(
    dialog.getByText(
      "Tên tầng hoặc khu vực đã tồn tại trong chi nhánh. Vui lòng chọn tên khác.",
    ),
  ).toBeVisible();
  await dialog.getByLabel("Tên", { exact: true }).fill("Khu giặt là");
  await dialog
    .getByRole("button", { name: "Lưu thay đổi", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  const success = page
    .locator(".alert-popup.success")
    .filter({ hasText: "Cập nhật thành công." });
  await expect(success).toBeVisible();
  await expect(success).toBeHidden({ timeout: 7000 });
  await page
    .getByRole("row")
    .filter({ hasText: "B101" })
    .getByRole("button", { name: "Chỉnh sửa" })
    .click();
  await dialog.getByLabel("Mã", { exact: true }).fill(" b102 ");
  await dialog
    .getByRole("button", { name: "Lưu thay đổi", exact: true })
    .click();
  await expect(
    dialog.getByText(
      "Tên/số phòng đã tồn tại trong chi nhánh. Vui lòng chọn tên/số khác.",
    ),
  ).toBeVisible();
  await dialog.getByLabel("Mã", { exact: true }).fill("B101");
  await dialog
    .getByRole("button", { name: "Lưu thay đổi", exact: true })
    .click();
  await expect(dialog).toHaveCount(0);
  await expect(success.filter({ visible: true })).toHaveCount(1);
  await expect(success.filter({ visible: true })).toHaveCount(0, {
    timeout: 7000,
  });
  await page.goto(
    "http://127.0.0.1:5173/#catalog?hotel=1&resource=rooms&location=1",
  );
  await expect(
    page.getByRole("region", { name: "Khu vực thuộc tầng" }),
  ).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "Khu vực thuộc tầng" })
      .getByText("Khu giặt là", { exact: true }),
  ).toHaveCount(0);
  await page.goto("http://127.0.0.1:5173/#catalog?hotel=1");
  await open();
  await dialog.getByLabel("Thêm mới").selectOption("AREA");
  await dialog.getByLabel("Tên khu vực").fill(" KHU GIẶT LÀ ");
  await dialog.getByLabel("Thuộc tầng").selectOption("1");
  const beforeDuplicate = writes.length;
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(
    dialog.getByText(
      "Tên tầng hoặc khu vực đã tồn tại trong chi nhánh. Vui lòng chọn tên khác.",
    ),
  ).toBeVisible();
  assert.equal(writes.length, beforeDuplicate);
  await dialog.getByRole("button", { name: "Đóng", exact: true }).click();
  floors = [];
  await page.reload();
  await open();
  await dialog.getByLabel("Thêm mới").selectOption("FLOOR");
  await expect(
    dialog.getByText("Chi nhánh chưa có tầng. Tầng này sẽ là tầng đầu tiên."),
  ).toBeVisible();
  await dialog.getByRole("button", { name: "Lưu", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  assert.equal(writes.at(-1).floorNumber, 1);
  assert.deepEqual(errors, []);
  console.log(
    "PASS: floors 9/10, basements B1/B2/B3, refreshed exclusive boundaries, area, failed save, first floor, tree order; no page errors.",
  );
} finally {
  await browser.close();
}
