import { browserArtifactPath } from "./browser-artifacts.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, expect } from "@playwright/test";

const out = browserArtifactPath("pms-integrated");
fs.mkdirSync(out, { recursive: true });
const rooms = [
  { roomId: 1, code: "101", readiness: "READY", operationalStatus: "READY" },
  { roomId: 2, code: "102", readiness: "READY", operationalStatus: "RESERVED" },
  {
    roomId: 3,
    code: "103",
    readiness: "READY",
    operationalStatus: "OCCUPIED",
    isOccupied: true,
  },
  {
    roomId: 4,
    code: "104",
    readiness: "PENDING_CLEANING",
    operationalStatus: "DIRTY",
  },
].map((r) => ({
  isOccupied: false,
  ...r,
  isReserved: r.operationalStatus === "RESERVED",
  branchId: 1,
  canOperate: true,
  roomTypeId: 11,
  rowVersion: "fixture",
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
    "IR_CREATE",
  ].map((code) => ({ code, branchId: 1, dataScope: "BRANCH" })),
};
const browser = await chromium.launch({
  executablePath:
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
const errors = [],
  writes = [];
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "ui-fixture"),
  );
  await context.route("**/api/v2/**", async (route) => {
    const req = route.request(),
      path = new URL(req.url()).pathname.replace("/api/v2/", "");
    let json = { items: [], total: 0, page: 1, pageSize: 100 };
    if (req.method() !== "GET" && path.startsWith("rooms/")) writes.push(path);
    else if (path === "auth/me") json = profile;
    else if (path === "rooms") json = rooms;
    else if (path.endsWith("/history")) json = { events: [], blocks: [] };
    await route.fulfill({ status: 200, json });
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${process.env.BASE_URL || "http://127.0.0.1:5173"}/#rooms`);
  await expect(page.locator(".room-tile")).toHaveCount(4, { timeout: 30000 });

  for (const [code, badge] of [
    ["101", "Sẵn sàng"],
    ["102", "Đã đặt"],
    ["103", "Có khách"],
    ["104", "Cần dọn dẹp"],
  ]) {
    const tile = page
      .locator(".room-tile")
      .filter({ has: page.locator("strong", { hasText: code }) });
    await expect(tile.locator(".badge").first()).toHaveText(badge);
    await tile.click();
    const drawer = page.getByRole("dialog", { name: `Phòng ${code}` });
    await expect(drawer.getByRole("button", { name: "Khách đến nhận phòng" }))
      .toHaveCount(["101", "102"].includes(code) ? 1 : 0);
    await expect(drawer.getByRole("button", { name: "Trả phòng", exact: true }))
      .toHaveCount(code === "103" ? 1 : 0);
    for (const name of ["Đặt phòng", "Hủy đặt phòng"])
      await expect(
        drawer.getByRole("button", { name, exact: true }),
      ).toHaveCount(0);
    await expect(
      drawer.getByRole("link", { name: "Báo sự cố", exact: true }),
    ).toBeVisible();
    if (code === "103")
      await page.screenshot({ path: `${out}/drawer-occupied.png` });
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
  }

  // Booking đổi trạng thái: bảng phòng tự đọc lại ngầm, không khóa màn hình.
  const first = page.locator(".room-tile").first();
  await page.evaluate(() => {
    window.lockedDuringRefresh = false;
    new MutationObserver(() => {
      if (document.querySelector(".query-state[inert]"))
        window.lockedDuringRefresh = true;
    }).observe(document.body, { attributes: true, subtree: true });
  });
  Object.assign(rooms[0], { operationalStatus: "RESERVED", isReserved: true });
  await expect(first.locator(".badge").first()).toHaveText("Đã đặt", {
    timeout: 8000,
  });
  assert.equal(await page.evaluate(() => window.lockedDuringRefresh), false);
  assert.deepEqual(writes, []);
  assert.deepEqual(errors, []);
  console.log(
    "PASS PMS Integrated mode keeps reception stay operations and keeps room status (mocked APIs)",
  );
} finally {
  await browser.close();
}
