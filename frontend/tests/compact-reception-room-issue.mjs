import { browserArtifactPath } from "./browser-artifacts.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, expect } from "@playwright/test";

const out = browserArtifactPath("reception-room-issue");
fs.mkdirSync(out, { recursive: true });
const room = (roomId, code, roomTypeId, extra = {}) => ({
  roomId, code, roomTypeId, branchId: 1, canOperate: true, floor: "Tầng 2",
  readiness: "READY", isOccupied: false, operationalStatus: "READY", rowVersion: `v${roomId}`, ...extra,
});
const rooms = [
  room(1, "201", 11, { isOccupied: true, operationalStatus: "OCCUPIED" }),
  room(2, "202", 11),
  room(3, "203", 11),
  room(4, "204", 12),
  room(5, "205", 11, { readiness: "PENDING_CLEANING", operationalStatus: "DIRTY" }),
  room(6, "206", 11, { isReserved: true, operationalStatus: "RESERVED" }),
  room(7, "207", 11, { isOccupied: true, operationalStatus: "OCCUPIED" }),
];
const profile = {
  user: { fields: { userId: 1, fullName: "Lễ tân" } },
  branches: [{ branchId: 1, name: "Chi nhánh 1" }],
  roles: [{ code: "RECEPTION", name: "Lễ tân", branchId: 1 }],
  memberships: [], requiresPasswordChange: false,
  grants: ["ROOM_VIEW", "ROOM_CHECKIN", "ROOM_CHECKOUT", "ROOM_OCCUPANCY_MOVE", "IR_CREATE", "IR_VIEW"]
    .map((code) => ({ code, branchId: 1, dataScope: "BRANCH" })),
};
const title = "Hỏng đồ vật · Điều hòa · Phòng 201";
const writes = [], errors = [];
let failMove = true;
const browser = await chromium.launch({
  executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true,
});
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => sessionStorage.setItem("hotelops.compact.session", "ui-fixture"));
  await context.route("**/api/v2/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace("/api/v2/", "");
    let json = { items: [], total: 0, page: 1, pageSize: 100 };
    if (req.method() !== "GET" && !path.startsWith("realtime")) {
      const body = req.postDataJSON();
      writes.push({ path, body });
      if (path === "work/room-issues/batch") {
        rooms[0].readiness = "BLOCKED";
        json = { workIds: [9] };
      } else if (path === "rooms/1/actions/move") {
        if (failMove) {
          failMove = false;
          return route.fulfill({ status: 409, json: { title: "ROOM_NOT_READY" } });
        }
        Object.assign(rooms[0], { isOccupied: false, operationalStatus: "DIRTY" });
        Object.assign(rooms.find((r) => r.roomId === body.targetRoomId), { isOccupied: true, operationalStatus: "OCCUPIED" });
        json = {};
      }
    } else if (path === "auth/me") json = profile;
    else if (path === "rooms") json = rooms;
    else if (path === "workday/command-access") json = { canOperate: true };
    else if (path === "work/room-issue-types")
      json = [{ referenceId: 5, kind: "BROKEN", isActive: true, name: "Hỏng đồ vật" }];
    else if (path === "work/room-issue-objects")
      json = { code: "201", isOccupied: true, rowVersion: "v1", assets: [{ assetId: 3, name: "Điều hòa" }, { assetId: 4, name: "Tivi" }], reusableItems: [], severities: [] };
    else if (path === "work/room-issues/9")
      json = {
        canReadWorkflow: true, stage: "ROOM_ISSUE_REPAIR_REQUESTED", reporterName: "Nguyễn Lễ Tân", reporterDepartment: "Lễ tân",
        work: { fields: { workId: 9, roomId: 1, title, description: "Hỏng", status: "OPEN", rowVersion: "w1" } },
        room: { code: "201", rowVersion: "v1" }, info: { kind: "BROKEN", objectName: "Điều hòa, Tivi", assetIds: [3, 4] },
        maintenance: [], materials: [], events: [],
      };
    else if (path === "requests/9")
      json = { request: { queueRole: "MAINTENANCE_SUPERVISOR" }, actions: [], actionBlockedReason: "PERMISSION_DENIED" };
    await route.fulfill({ status: 200, json });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${process.env.BASE_URL || "http://127.0.0.1:5186"}/#rooms`);
  const card = page.getByRole("article", { name: "Phòng 201", exact: true });
  const report = page.getByRole("dialog", { name: "Báo cáo sự cố phòng" });

  // The report opens over the room board and closing it stays there.
  await card.getByRole("button", { name: "Báo sự cố" }).click({ timeout: 30000 });
  await expect(report).toContainText("Phòng 201");
  assert.equal(new URL(page.url()).hash, "#rooms");
  await expect(page.locator(".topbar h1")).toHaveText("Tình trạng phòng");
  await page.screenshot({ path: `${out}/report-1440.png` });
  await page.keyboard.press("Escape");
  await expect(report).toHaveCount(0);
  await expect(card).toBeVisible();

  // Same popup from the room drawer.
  await card.locator(".room-tile").click();
  await page.getByRole("dialog", { name: "Phòng 201" }).getByRole("button", { name: "Báo sự cố" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await report.getByRole("combobox").first().selectOption("5");
  await report.getByRole("checkbox", { name: "Điều hòa" }).check();
  // The global 44px input height must not stretch the checkbox or its focus outline.
  const choice = await report.locator(".room-report-item-choice input").first().boundingBox();
  assert(Math.abs(choice.height - 18) < 1 && Math.abs(choice.width - 18) < 1, `checkbox ${choice.width}×${choice.height}`);
  assert((await report.locator(".room-report-item").first().boundingBox()).height <= 60, "compact report row");
  // One photo covers every item on the report.
  await report.getByRole("checkbox", { name: "Tivi" }).check();
  await report.getByLabel("Tiêu đề sự cố").fill("Mất điện");
  await report.locator('input[type="file"]').setInputFiles({ name: "a.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgo=", "base64") });
  await expect(report.getByRole("button", { name: "Bỏ ảnh" })).toBeVisible();
  await expect(report.getByText(/gắn đúng tiêu đề/)).toHaveCount(0);
  await page.screenshot({ path: `${out}/checklist-1440.png` });
  await report.getByRole("button", { name: "Gửi báo cáo" }).click();

  const detail = page.getByRole("dialog", { name: title });
  await expect(detail).toContainText("Nội dung báo cáo");
  await expect(detail).toContainText("Điều hòa, Tivi");
  await expect(detail.getByText("Người báo cáo sự cố")).toHaveCount(0);
  assert.equal(new URL(page.url()).hash, "#rooms");
  await expect(detail.getByText("Sự cố đang chờ")).toHaveCount(0);
  await expect(detail.getByRole("button", { name: "Kiểm tra lại" })).toHaveCount(0);
  const move = detail.getByRole("button", { name: "Chuyển phòng", exact: true });
  await expect(move).toBeVisible();
  assert.ok((await move.boundingBox()).y > (await detail.getByText("Nội dung báo cáo").boundingBox()).y);
  await page.screenshot({ path: `${out}/detail-1440.png` });

  await move.click();
  const picker = page.getByRole("dialog", { name: "Chuyển phòng 201" });
  await expect(picker.locator("label strong")).toHaveText(["Phòng 202", "Phòng 203"]);
  const confirm = picker.getByRole("button", { name: "Chuyển phòng", exact: true });
  await expect(confirm).toBeDisabled();
  await picker.getByRole("radio", { name: /203/ }).check();
  await page.screenshot({ path: `${out}/move-1440.png` });
  await page.setViewportSize({ width: 400, height: 700 });
  await expect(confirm).toBeInViewport();
  assert.ok(await picker.evaluate((el) => el.scrollWidth <= el.clientWidth));
  await page.screenshot({ path: `${out}/move-400.png` });
  await confirm.click();
  await expect(picker).toContainText("Phòng vừa chọn không còn sẵn sàng");
  await confirm.click();
  await expect(picker).toHaveCount(0);
  await expect(detail).toContainText("Đã chuyển khách từ phòng 201 sang phòng 203.");
  await expect(move).toHaveCount(0);
  await page.screenshot({ path: `${out}/moved-400.png` });
  await detail.getByRole("button", { name: "Đóng", exact: true }).first().click();
  await expect(page.getByRole("article", { name: "Phòng 203", exact: true })).toContainText("Có khách");

  assert.deepEqual(writes.map((w) => w.path), ["work/room-issues/batch", "rooms/1/actions/move", "rooms/1/actions/move"]);
  assert.equal(writes[0].body.roomId, 1);
  assert.deepEqual(writes[0].body.lines.map((line) => line.assetId), [3, 4]);
  assert.equal(writes[0].body.title, "Mất điện");
  assert.equal(writes[0].body.photo, "iVBORw0KGgo=");
  const { reason, targetRoomId, targetRowVersion, rowVersion } = writes[2].body;
  assert.deepEqual({ reason, targetRoomId, targetRowVersion, rowVersion },
    { reason: `Chuyển phòng do sự cố: ${title}`, targetRoomId: 3, targetRowVersion: "v3", rowVersion: "v1" });
  assert.deepEqual(errors, []);
  console.log("PASS reception reports an issue in place and moves the guest (mocked APIs)");
} finally {
  await browser.close();
}
