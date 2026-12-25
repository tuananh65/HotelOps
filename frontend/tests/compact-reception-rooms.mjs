import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, expect } from "@playwright/test";

const out = "../artifacts/reception-rooms";
fs.mkdirSync(out, { recursive: true });
const rooms = [
  { roomId: 1, code: "101", readiness: "READY", isOccupied: false },
  { roomId: 2, code: "102", readiness: "READY", isOccupied: true },
  { roomId: 3, code: "103", readiness: "PENDING_CLEANING", isOccupied: false },
  { roomId: 4, code: "104", readiness: "BLOCKED", isOccupied: false },
].map((r) => ({
  ...r,
  branchId: 1,
  canOperate: true,
  roomTypeId: 11,
  rowVersion: "fixture",
  operationalStatus: r.isOccupied ? "OCCUPIED" : "READY",
}));
const profile = {
  user: { fields: { userId: 1, fullName: "Lê Thu Hà" } },
  branches: [{ branchId: 1, name: "Chi nhánh Bùi Viện" }],
  roles: [{ code: "RECEPTION", name: "Lễ tân", branchId: 1 }],
  memberships: [],
  requiresPasswordChange: false,
  grants: [
    "ROOM_VIEW",
    "ROOM_CHECKIN",
    "ROOM_CHECKOUT",
    "ROOM_OCCUPANCY_MOVE",
    "INCIDENT_CREATE",
    "DASHBOARD_VIEW",
  ].map((code) => ({ code, branchId: 1, dataScope: "BRANCH" })),
};
const browser = await chromium.launch({
  executablePath:
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
const errors = [],
  writes = [];
let conflictRoom;
async function expectCenteredModal(dialog) {
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("animation-name", "none");
  const { width, height } = dialog.page().viewportSize();
  const bounds = await dialog.boundingBox();
  assert.ok(bounds.x > 0 && bounds.y > 0);
  assert.ok(Math.abs(2 * bounds.x + bounds.width - width) <= 1);
  assert.ok(Math.abs(2 * bounds.y + bounds.height - height) <= 1);
  assert.ok(await dialog.evaluate((el) => el.matches(":modal")));
}
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "ui-fixture"),
  );
  await context.route("**/api/v2/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname.replace("/api/v2/", "");
    let json = { items: [], total: 0, page: 1, pageSize: 100 };
    if (req.method() !== "GET" && path !== "realtime/notifications/negotiate") {
      writes.push({ path, body: req.postDataJSON() });
      const room = rooms.find((r) => r.roomId === Number(path.split("/")[1]));
      if (room.roomId === conflictRoom)
        return route.fulfill({ status: 409, json: { title: "VERSION_CONFLICT" } });
      if (path.endsWith("reserve"))
        Object.assign(room, {
          operationalStatus: "RESERVED",
          isOccupied: false,
        });
      if (path.endsWith("cancel-reservation"))
        Object.assign(room, { operationalStatus: "READY", isOccupied: false });
      if (path.endsWith("check-out"))
        Object.assign(room, {
          isOccupied: false,
          readiness: "PENDING_CLEANING",
          operationalStatus: "DIRTY",
        });
      if (path.endsWith("check-in"))
        Object.assign(room, {
          isOccupied: true,
          operationalStatus: "OCCUPIED",
        });
      json = {};
    } else if (path === "auth/me") json = profile;
    else if (path === "rooms") json = rooms;
    else if (path.endsWith("/history"))
      json = {
        canViewAssets: true,
        assets: [],
        assetQuantities: ["Tủ", "Quạt", "Đèn", "Bàn", "Ghế", "Tivi"].map(
          (typeName) => ({ typeName, conditionCode: "GOOD", quantity: 1 }),
        ),
        events: [
          {
            fields: {
              eventType: "CHECK-IN",
              occurredAt: "2026-11-23T01:00:00Z",
            },
          },
          {
            fields: {
              eventType: "INSPECTION_PASSED",
              occurredAt: "2026-11-22T01:00:00Z",
            },
          },
        ],
        blocks: [],
      };
    else if (path === "catalog/room-types") {
      assert.equal(url.searchParams.get("branchId"), "1");
      json = {
        items: [{ fields: { roomTypeId: 11, name: "Standard", capacity: 2 } }],
        total: 1,
        page: 1,
        pageSize: 100,
      };
    }
    await route.fulfill({ status: 200, json });
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${process.env.BASE_URL || "http://127.0.0.1:5186"}/#rooms`);
  await expect(page.locator(".topbar h1")).toBeVisible({ timeout: 30000 });
  const occupied = page
    .locator(".room-tile")
    .filter({ has: page.locator("strong", { hasText: /^102$/ }) });
  await expect(occupied).toBeVisible();
  await expect(occupied.locator(".badge")).toHaveText("Có khách");
  await expect(
    page
      .getByRole("navigation", { name: "Điều hướng chính" })
      .getByRole("button", { name: "Tổng quan", exact: true }),
  ).toHaveCount(0);
  for (const hash of ["#dashboard", "#"]) {
    await page.goto(
      `${process.env.BASE_URL || "http://127.0.0.1:5186"}/${hash}`,
    );
    await expect(page.locator(".room-tile")).toHaveCount(4);
    await expect(page.locator(".topbar-heading")).toContainText(
      "Tình trạng phòng",
    );
  }
  await expect(occupied).toContainText("Tiêu chuẩn");
  await expect(occupied).toContainText("2 người");
  await expect(page.getByText("Không có khách", { exact: true })).toHaveCount(
    0,
  );
  const colors = await page
    .locator(".reception-card")
    .evaluateAll((tiles) =>
      tiles.map((t) => getComputedStyle(t).borderLeftColor),
    );
  assert.equal(new Set(colors).size, 4);
  assert.ok(
    colors.every((c) => c !== "rgb(255, 255, 255)" && c !== "rgba(0, 0, 0, 0)"),
  );
  await page.screenshot({ path: `${out}/board-1440.png` });
  const card = (code) => page.getByRole("article", { name: "Phòng " + code, exact: true });
  const quick = (code, name) => card(code).getByRole("button", { name, exact: true });
  await expect(page.getByRole("button", { name: "Check in", exact: true })).toHaveCount(4);
  await expect(page.getByRole("button", { name: "Check out", exact: true })).toHaveCount(4);
  await expect(quick(101, "Check in")).toBeDisabled();
  await expect(quick(102, "Check out")).toBeEnabled();
  await expect(quick(103, "Check out")).toBeDisabled();
  await expect(quick(104, "Check in")).toBeDisabled();
  await quick(102, "Check out").click();
  await expect(page.getByRole("dialog", { name: "Check out · Phòng 102" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(quick(102, "Check out")).toBeFocused();
  assert.equal(writes.length, 0);
  await occupied.click();
  const drawer = page.getByRole("dialog", { name: "Phòng 102" });
  await expect(drawer).toBeVisible();
  await expect(
    drawer.getByRole("button", { name: "Nhận phòng", exact: true }),
  ).toHaveCount(0);
  await expect(
    drawer.getByRole("button", { name: "Trả phòng", exact: true }),
  ).toBeVisible();
  await expect(drawer.locator(".room-facts")).toHaveCount(0);
  await expect(drawer).toContainText("Tivi · Tốt: 1");
  await expect(drawer).not.toContainText(/Sự kiện phòng|Khách đến nhận phòng|Kiểm tra phòng đạt/);
  await expect(drawer.locator(".history")).toHaveCount(0);
  await expect(drawer.locator(".status-actions .badge")).toHaveText("Có khách");
  await expectCenteredModal(drawer);
  const move = drawer.getByRole("button", {
    name: "Chuyển phòng",
    exact: true,
  });
  await move.click();
  const confirmation = page.getByRole("dialog", {
    name: "Xác nhận thao tác phòng",
  });
  await expectCenteredModal(confirmation);
  await expect(
    drawer.locator('select[name="target"] option:not([disabled])'),
  ).toHaveText(["101"]);
  await page.screenshot({ path: `${out}/drawer-1440.png` });
  await page.keyboard.press("Escape");
  await expect(confirmation).toHaveCount(0);
  await expect(move).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(occupied).toBeFocused();
  await occupied.click();
  await drawer.getByRole("button", { name: "Trả phòng", exact: true }).click();
  await expect(drawer.locator("textarea")).toHaveCount(0);
  await drawer.getByRole("button", { name: "Xác nhận", exact: true }).click();
  await expect(drawer.locator(".badge")).toHaveText("Cần dọn dẹp");
  await expect(occupied.locator(".badge")).toHaveText("Cần dọn dẹp");
  await drawer.getByRole("button", { name: "Đóng", exact: true }).click();
  const ready = page
    .locator(".room-tile")
    .filter({ has: page.locator("strong", { hasText: /^101$/ }) });
  await ready.click();
  const readyDrawer = page.getByRole("dialog", { name: "Phòng 101" });
  await readyDrawer
    .getByRole("button", { name: "Đặt phòng", exact: true })
    .click();
  await readyDrawer
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  await expect(readyDrawer.locator(".badge")).toHaveText("Đã đặt");
  await readyDrawer
    .getByRole("button", { name: "Hủy đặt phòng", exact: true })
    .click();
  await readyDrawer
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  await expect(readyDrawer.locator(".badge")).toHaveText("Sẵn sàng");
  await readyDrawer
    .getByRole("button", { name: "Đặt phòng", exact: true })
    .click();
  await readyDrawer
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  await expect(readyDrawer.locator(".badge")).toHaveText("Đã đặt");
  await readyDrawer
    .getByRole("button", { name: "Khách đến nhận phòng", exact: true })
    .click();
  await expect(readyDrawer.locator("textarea")).toHaveCount(0);
  await readyDrawer
    .getByRole("button", { name: "Xác nhận", exact: true })
    .click();
  await expect(readyDrawer.locator(".badge")).toHaveText("Có khách");
  await expect(ready.locator(".badge")).toHaveText("Có khách");
  await page.keyboard.press("Escape");
  rooms[0].readiness = "BLOCKED";
  await page.reload();
  await expect(ready.locator(".badge")).toHaveText(["Có khách", "Bảo trì"]);
  for (const width of [768, 375]) {
    await page.setViewportSize({ width, height: 812 });
    await ready.click();
    await expectCenteredModal(readyDrawer);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await expect(
      readyDrawer.getByRole("button", { name: "Đóng", exact: true }),
    ).toBeInViewport();
    await page.screenshot({ path: `${out}/drawer-${width}.png` });
    await page.mouse.click(2, 2);
    await expect(readyDrawer).toHaveCount(0);
    await expect(ready).toBeFocused();
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 812, height: 375 });
  await ready.click();
  await expectCenteredModal(readyDrawer);
  await expect(readyDrawer).toContainText("Tivi · Tốt: 1");
  const lastAsset = readyDrawer.getByText("Tivi · Tốt: 1");
  await expect(lastAsset).not.toBeInViewport();
  await lastAsset.scrollIntoViewIfNeeded();
  await expect(lastAsset).toBeInViewport();
  await page.keyboard.press("Escape");
  const receptionRoles = profile.roles;
  profile.roles = [
    { code: "OPERATION_MANAGER", name: "Quản lý vận hành", branchId: 1 },
  ];
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.reload();
  await expect(
    page
      .getByRole("navigation", { name: "Điều hướng chính" })
      .getByRole("button", { name: "Tổng quan vận hành", exact: true }),
  ).toBeVisible();
  profile.roles = receptionRoles;
  rooms.splice(
    0,
    rooms.length,
    ...Array.from({ length: 48 }, (_, i) => ({
      roomId: i + 1,
      code: String(101 + i),
      branchId: 1,
      locationId: i < 24 ? 21 : 22,
      turnoverNo: i + 1,
      canOperate: true,
      floor: i < 24 ? "Tầng 1" : "Tầng 2",
      roomTypeId: 11 + (i % 3),
      roomTypeName: [undefined, "Deluxe", "Suite"][i % 3],
      capacity: i % 3 === 0 ? undefined : 4,
      readiness: i < 25 ? "READY" : "PENDING_CLEANING",
      isOccupied: false,
      operationalStatus: i < 25 ? "READY" : "DIRTY",
      rowVersion: "fixture",
    })),
  );
  await page.goto(`${process.env.BASE_URL || "http://127.0.0.1:5186"}/#rooms`);
  await page.reload();
  const tiles = page.locator(".room-tile");
  const pagination = page.getByRole("navigation", { name: "Phân trang phòng" });
  const next = pagination.getByRole("button", { name: "Tiếp", exact: true });
  const previous = pagination.getByRole("button", {
    name: "Trước",
    exact: true,
  });
  await expect(tiles).toHaveCount(15);
  await expect(previous).toBeDisabled();
  await expect(pagination).toContainText("Trang 1 / 4");
  await expect(
    page.getByRole("button", { name: "Làm mới", exact: true }),
  ).toHaveCount(0);
  const layout = await page.locator(".reception-card").evaluateAll((nodes) =>
    nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return { x: Math.round(r.x), y: Math.round(r.y), height: r.height };
    }),
  );
  assert.equal(new Set(layout.map((r) => r.x)).size, 4);
  assert.equal(new Set(layout.map((r) => r.y)).size, 4);
  assert.ok(layout.every((r) => r.height < 220));
  const main = await page.locator("main").boundingBox(),
    header = await page.locator(".topbar").boundingBox();
  assert.ok(Math.abs(main.y - header.y - header.height) <= 1);
  assert.equal(
    await page
      .locator("main")
      .evaluate((el) => getComputedStyle(el).paddingTop),
    "12px",
  );
  await page.screenshot({ path: `${out}/pagination-1440.png` });
  const codes = [];
  for (let p = 1; p <= 4; p++) {
    codes.push(...(await tiles.locator(":scope > strong").allTextContents()));
    if (p < 4) await next.click();
  }
  assert.equal(new Set(codes).size, 48);
  await expect(tiles).toHaveCount(3);
  await expect(next).toBeDisabled();
  const floor = page.getByRole("combobox", { name: "Tầng", exact: true });
  const capacity = page.getByRole("combobox", { name: "Sức chứa" });
  const type = page.getByRole("combobox", { name: "Hạng phòng" });
  const clear = page.getByRole("button", { name: "Xóa bộ lọc", exact: true });
  await expect(capacity.locator("option")).toHaveText([
    "Tất cả",
    "2 người",
    "4 người",
  ]);
  await floor.selectOption({ label: "Tầng 2" });
  await expect(pagination).toContainText("1–15 / 24 phòng · Trang 1 / 2");
  await capacity.selectOption({ label: "4 người" });
  await expect(pagination).toContainText("1–15 / 16 phòng");
  await type.selectOption({ label: "Cao cấp" });
  await expect(tiles).toHaveCount(8);
  await expect(
    page.locator(".tabs button").filter({ hasText: "Cần dọn dẹp" }),
  ).toHaveText("Cần dọn dẹp 8");
  await page.getByLabel("Tìm phòng").fill("126");
  await expect(tiles).toHaveCount(1);
  await expect(tiles).toContainText("126");
  await page.locator(".tabs button").filter({ hasText: "Sẵn sàng" }).click();
  await expect(tiles).toHaveCount(0);
  await clear.click();
  for (const filter of [floor, capacity, type, page.getByLabel("Tìm phòng")])
    await expect(filter).toHaveValue("");
  await expect(pagination).toContainText("1–15 / 48 phòng · Trang 1 / 4");
  await capacity.selectOption({ label: "2 người" });
  await expect(pagination).toContainText("1–15 / 16 phòng");
  await clear.click();
  await page.getByLabel("Tìm phòng").fill("101");
  await expect(tiles).toHaveCount(1);
  await expect(pagination).toContainText("Trang 1 / 1");
  await page.getByLabel("Tìm phòng").fill("no-room");
  await expect(tiles).toHaveCount(0);
  await expect(previous).toBeDisabled();
  await expect(next).toBeDisabled();
  await page.getByRole("button", { name: "Xóa bộ lọc", exact: true }).click();
  await expect(tiles).toHaveCount(15);
  await next.click();
  await page.locator(".tabs button").filter({ hasText: "Sẵn sàng" }).click();
  await expect(pagination).toContainText("Trang 1 / 2");
  await next.click();
  await expect(tiles).toHaveCount(10);
  await tiles.last().click();
  await expect(
    page.getByRole("dialog", { name: "Phòng 125", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.locator(".tabs button").filter({ hasText: "Tất cả" }).click();
  for (const width of [768, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(300);
    await expect(tiles).toHaveCount(15);
    await expect(page.locator(".stay-select input:visible")).toHaveCount(15);
    for (const filter of [floor, capacity, type, clear])
      await expect(filter).toBeInViewport();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await page.screenshot({ path: `${out}/pagination-${width}.png` });
  }
  await page.setViewportSize({ width: 1440, height: 950 });
  for (const i of [0, 1, 2, 16, 24]) rooms[i].operationalStatus = "RESERVED";
  rooms[1].canOperate = false;
  rooms[2].readiness = "BLOCKED";
  await page.reload();
  await expect(quick(102, "Check in")).toBeDisabled();
  await expect(quick(103, "Check in")).toBeDisabled();
  await expect(page.getByLabel("Chọn phòng 102", { exact: true })).toBeDisabled();
  await expect(page.getByLabel("Chọn phòng 103", { exact: true })).toBeDisabled();
  const bulkIn = page.getByRole("button", { name: "Check in các phòng đã chọn" });
  const bulkOut = page.getByRole("button", { name: "Check out các phòng đã chọn" });
  await expect(bulkOut).toBeDisabled();
  const select101 = page.getByLabel("Chọn phòng 101", { exact: true });
  await expect(bulkIn).toBeDisabled();
  await select101.check();
  await floor.selectOption({ label: "Tầng 1" });
  await expect(select101).not.toBeChecked();
  await select101.check();
  const before = writes.length;
  await bulkIn.click();
  const batch = page.getByRole("dialog");
  const confirm = batch.getByRole("button", { name: "Xác nhận", exact: true });
  await expect(batch.getByRole("listitem")).toHaveText(["Phòng 101"]);
  await batch.getByRole("button", { name: "Hủy", exact: true }).click();
  assert.equal(writes.length, before);
  await expect(select101).toBeChecked();
  await page.getByText("Chọn tất cả phòng check in (2)").click();
  await bulkIn.click();
  await expect(batch.getByRole("listitem")).toHaveText(["Phòng 101", "Phòng 117"]);
  assert.equal(writes.length, before);
  await page.setViewportSize({ width: 375, height: 812 });
  await expect(confirm).toBeInViewport();
  assert.ok(await batch.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.screenshot({ path: `${out}/bulk-check-in-375.png` });
  await page.setViewportSize({ width: 1440, height: 950 });
  await confirm.click();
  await expect(batch).toHaveCount(0);
  await expect(quick(101, "Check out")).toBeEnabled();
  await expect(select101).not.toBeChecked();
  await select101.check();
  await bulkOut.click();
  await expect(batch.getByRole("listitem")).toHaveText(["Phòng 101"]);
  await batch.getByRole("button", { name: "Hủy", exact: true }).click();
  conflictRoom = 17;
  await page.getByText("Chọn tất cả phòng check out (2)").click();
  await bulkOut.click();
  await expect(batch.getByRole("listitem")).toHaveText(["Phòng 101", "Phòng 117"]);
  await confirm.click();
  await expect(batch).toContainText("Thành công 1/2 phòng");
  await expect(batch).toContainText("Phòng 101: Thành công");
  await expect(batch).toContainText("Phòng 117");
  await batch.getByText("Quay lại bảng phòng").click();
  await expect(card(101)).toContainText("Cần dọn dẹp");
  await clear.click();
  await quick(104, "Đặt phòng").click();
  await confirm.click();
  await expect(quick(104, "Check in")).toBeEnabled();
  await quick(104, "Check in").click();
  await confirm.click();
  await expect(quick(104, "Check out")).toBeEnabled();
  await quick(104, "Check out").click();
  await confirm.click();
  await expect(card(104)).toContainText("Cần dọn dẹp");
  assert.equal(new Set(writes.map((w) => w.body.operationKey)).size, writes.length);
  assert.ok(writes.every((w) => w.body.rowVersion === "fixture"));
  assert.equal(errors.length, 0);
  assert.deepEqual(
    writes.map((w) => w.path),
    [
      "rooms/2/actions/check-out",
      "rooms/1/actions/reserve",
      "rooms/1/actions/cancel-reservation",
      "rooms/1/actions/reserve",
      "rooms/1/actions/check-in",
      "rooms/1/actions/check-in",
      "rooms/17/actions/check-in",
      "rooms/1/actions/check-out",
      "rooms/17/actions/check-out",
      "rooms/4/actions/reserve",
      "rooms/4/actions/check-in",
      "rooms/4/actions/check-out",
    ],
  );
  fs.writeFileSync(
    `${out}/verification.json`,
    JSON.stringify(
      {
        passed: true,
        mockedApi: true,
        viewports: [1440, 768, 375],
        colors,
        errors,
        writes,
        verified: [
          "reception routing",
          "occupied precedence",
          "room type and capacity",
          "centered room modal and backdrop dismissal",
          "keyboard and focus",
          "check-in/out",
          "move eligibility",
          "occupied block warning",
          "responsive",
          "reduced motion",
          "other role dashboard",
          "48 rooms across 4 pages without duplicates",
          "4 desktop columns with room actions and status stripes",
          "single and bulk check-in/out, eligibility, cancellation, cross-page selection and partial failure",
          "search and status filters reset page",
          "floor, exact capacity and room type combine with search and status counts",
          "modal opens correct room on later page",
          "compact navbar spacing and no refresh button",
        ],
      },
      null,
      2,
    ),
  );
  console.log(
    "PASS reception room board, modal, metadata and occupancy regression (mocked APIs)",
  );
} finally {
  await browser.close();
}
