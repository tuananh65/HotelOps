import { browserArtifactPath } from "./browser-artifacts.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, expect } from "@playwright/test";

const out = browserArtifactPath("housekeeping-issue-assignment");
fs.mkdirSync(out, { recursive: true });
const base = process.env.BASE_URL || "http://127.0.0.1:5186";
const title = "Sự cố tài sản · Ấm siêu tốc × 1 bị hỏng · Phòng 303";
const createdAt = new Date(Date.now() - 5 * 60000).toISOString();
let stage = "ROOM_ISSUE_REPORTED", dueAt = null;
const sent = [], errors = [];
const row = () => ({
  workId: 8, requestType: "ROOM_EQUIPMENT_DAMAGE", title, room: "303", structured: true, queueRole: "HOUSEKEEPING_SUPERVISOR",
  status: stage === "ROOM_ISSUE_REPORTED" ? "PENDING_SUPERVISOR" : stage === "ROOM_ISSUE_HOUSEKEEPING_DONE" ? "PENDING_REINSPECTION" : "ACCEPTED",
  roomIssueStage: stage, severity: "Nặng", severityCode: "HIGH", createdAt, updatedAt: createdAt, dueAt,
  assigneeName: dueAt ? "Lê Dọn Phòng" : null,
});
const other = {
  workId: 9, requestType: "GENERAL_INTERNAL_REQUEST", title: "Hỗ trợ đổi ca", structured: true, status: "SUBMITTED",
  createdAt: "2026-12-29T08:00:00Z", updatedAt: "2026-12-29T08:00:00Z", createdByName: "Lễ tân A",
};
const inbox = () => {
  const queue = stage === "ROOM_ISSUE_REPORTED" ? "waiting" : stage === "ROOM_ISSUE_HOUSEKEEPING_DONE" ? "inspection" : "doing";
  return { items: [{ workId: 8, kind: "INCIDENT", title, room: "303", stage, queue, status: "OPEN", severity: "Nặng", severityCode: "HIGH", createdAt, dueAt }],
    counts: [{ queue, count: 1 }, { queue: "done", count: 2 }], total: 1, page: 1 };
};
const working = () => ["ROOM_ISSUE_HOUSEKEEPING_ASSIGNED", "ROOM_ISSUE_HOUSEKEEPING_REWORK"].includes(stage);
const browser = await chromium.launch({ channel: "msedge", headless: true });
async function open(role, userId, grants, hash, viewport) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(() => sessionStorage.setItem("hotelops.compact.session", "ui-fixture"));
  await context.route("**/api/v2/**", async (route) => {
    const request = route.request(), url = new URL(request.url());
    const path = url.pathname.replace("/api/v2/", "");
    let json = { items: [], total: 0 };
    if (path === "auth/me") json = {
      user: { fields: { userId, fullName: role } }, branches: [{ branchId: 1, name: "Chi nhánh 1" }],
      roles: [{ code: role, branchId: 1 }], memberships: [], requiresPasswordChange: false,
      grants: grants.map((code) => ({ code, branchId: 1, dataScope: "BRANCH" })),
    };
    else if (path === "work/housekeeping-inbox" || path === "work/maintenance-inbox") json = inbox();
    else if (path === "notifications") json = { items: [{ notificationId: 5, workId: 21, notificationType: "REQUEST_WORKFLOW",
      title: "Kiểm tra lại phòng", message: "Phòng 303", createdAt }], total: 1 };
    else if (path === "work/21") json = { work: { fields: { workId: 21, kind: "INTERNAL_REQUEST" } }, isRoomIssue: false, roomIssueId: 8, events: [] };
    else if (path === "requests") json = { items: [row(), other], total: 2 };
    else if (path === "requests/8") json = { request: row(), actions: role === "HOUSEKEEPING_SUPERVISOR" ? ["claim"] : [],
      actionBlockedReason: role === "HOUSEKEEPING_SUPERVISOR" ? null : "REQUEST_QUEUE_ROLE_REQUIRED", items: [], history: [] };
    else if (path === "work/cleaning-dispatch-board") json = { groups: [], unmappedRooms: [] };
    else if (path === "work/candidates") json = [{ userId: 2, fullName: "Lê Dọn Phòng", employeeCode: "HK02" }, { userId: 3, fullName: "Võ Dọn Phòng", employeeCode: "HK03" }];
    else if (path === "work/room-issues" && url.searchParams.get("assigned") === "true")
      json = working() ? [{ workId: 8, title, stage, dueAt }] : [];
    else if (path === "work/room-issues/8") json = {
      canReadWorkflow: true, stage, supervisor: role === "HOUSEKEEPING_SUPERVISOR", reporterName: "Nguyễn Lễ Tân", reporterDepartment: "Lễ tân",
      work: { fields: { workId: 8, title, description: "Ấm không sôi", rowVersion: "w1", createdAt, dueAt } },
      room: { code: "303", rowVersion: "r1" }, info: { kind: "BROKEN", objectName: "Ấm siêu tốc", generalIssue: true },
      housekeeping: { assigneeUserId: dueAt ? 2 : null, assigneeName: dueAt ? "Lê Dọn Phòng" : null,
        canAssign: role === "HOUSEKEEPING_SUPERVISOR" && stage !== "ROOM_ISSUE_HOUSEKEEPING_DONE",
        canComplete: role === "HK_STAFF" && working(),
        canReview: role === "HOUSEKEEPING_SUPERVISOR" && stage === "ROOM_ISSUE_HOUSEKEEPING_DONE" },
      maintenance: [], materials: [], events: [], photos: [],
    };
    else if (request.method() === "POST" && path.startsWith("work/room-issues/8/")) {
      const command = path.split("/").at(-1), body = request.postDataJSON();
      sent.push([command, body]);
      if (command === "assign-housekeeping") dueAt = body.dueAt;
      stage = { "assign-housekeeping": "ROOM_ISSUE_HOUSEKEEPING_ASSIGNED", "complete-housekeeping": "ROOM_ISSUE_HOUSEKEEPING_DONE",
        "housekeeping-fail": "ROOM_ISSUE_HOUSEKEEPING_REWORK", "housekeeping-pass": "ROOM_ISSUE_INSPECTION_PASSED" }[command];
      json = {};
    }
    await route.fulfill({ json });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${base}/${hash}`);
  return page;
}
// Reload without the open incident in the address.
const fresh = async (page) => { await page.evaluate(() => history.replaceState(null, "", "#room-issues")); await page.reload(); };
const fits = (page) => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
try {
  const lead = await open("HOUSEKEEPING_SUPERVISOR", 1,
    ["IR_VIEW", "IR_PROCESS", "IR_CREATE", "INCIDENT_VIEW", "CLEANING_ASSIGN", "CLEANING_VIEW", "INSPECTION_PERFORM"], "#requests", { width: 1440, height: 900 });
  await expect(lead.getByRole("heading", { name: "Sự cố phòng" })).toBeVisible({ timeout: 30000 });
  await expect(lead.locator("tbody tr")).toHaveCount(1);
  await expect(lead.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Yêu cầu nội bộ" })).toHaveCount(0);
  await expect(lead.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Sự cố phòng" })).toHaveCount(1);
  for (const name of ["Xem đơn", "Tạo đơn", "Duyệt đơn"]) await expect(lead.getByRole("button", { name })).toHaveCount(0);
  assert.deepEqual(await lead.locator(".housekeeping-tabs button").allTextContents(),
    ["Tất cả 1", "Chờ tiếp nhận 1", "Đang xử lý 0", "Chờ kiểm tra 0", "Lịch sử 2"]);
  assert.deepEqual(await lead.locator("th").allTextContents(),
    ["Sự cố", "Phòng", "Trạng thái", "Mức độ", "Thời gian phát sinh", "Thời gian hoàn thành", "Thao tác"]);
  const incident = lead.locator("tbody tr").filter({ hasText: "Ấm siêu tốc" });
  await expect(incident.locator("td").nth(0)).toHaveText("Sự cố tài sản · Ấm siêu tốc bị hỏng");
  await expect(incident.locator("td").nth(1)).toHaveText("303");
  await expect(incident.locator("td").nth(3)).toHaveText("Nặng");
  await expect(incident.locator("td").nth(5)).toHaveText("—");
  await expect(incident.getByRole("button", { name: "Tiếp nhận" })).toBeVisible();
  const tabs = await lead.locator(".housekeeping-tabs").boundingBox(), search = await lead.getByLabel("Tìm sự cố / phòng").boundingBox();
  assert(search.x >= tabs.x + tabs.width && search.y < tabs.y + tabs.height && search.y + search.height > tabs.y, "search beside tabs");
  await lead.screenshot({ path: `${out}/list-1440.png` });
  const style = (page) => page.evaluate(() => ["h1", "th", "tbody td", "tbody button", ".housekeeping-tabs button", "input[type=search]"].map((s) => {
    const c = getComputedStyle(document.querySelector(s));
    return [s, c.fontSize, c.fontWeight, c.color, c.padding].join("|");
  }));
  const leadStyle = await style(lead);

  await incident.getByRole("button", { name: "Tiếp nhận" }).click();
  const drawer = lead.getByRole("dialog").first();
  await expect(drawer.getByRole("heading", { name: "Sự cố tài sản · Ấm siêu tốc bị hỏng · Phòng 303", exact: true })).toBeVisible();
  const reporter = drawer.getByLabel("Người báo cáo sự cố");
  await expect(reporter.locator("small").first()).toHaveText("Người báo cáo sự cố");
  await expect(reporter).toContainText("Nguyễn Lễ Tân");
  await expect(reporter).toContainText("Lễ tân");
  const badge = await drawer.locator(".room-issue-status .badge").boundingBox(), who = await reporter.boundingBox();
  assert(who.x > badge.x + badge.width && Math.abs(who.y - badge.y) < 12, "reporter opposite the status");
  await expect(drawer.getByText("Ấm không sôi")).toBeVisible();
  await expect(drawer.getByRole("button", { name: /Chuyển bảo trì xử lý|Xác nhận báo cáo/ })).toHaveCount(0);
  await expect(drawer.getByRole("button", { name: "Từ chối báo cáo" })).toHaveCount(0);
  await lead.screenshot({ path: `${out}/assign-1440.png` });
  const maintenance = await open("MAINTENANCE_SUPERVISOR", 4, ["IR_VIEW", "IR_PROCESS", "INCIDENT_VIEW", "MAINTENANCE_VIEW", "MAINTENANCE_ASSIGN"], "#requests", { width: 1440, height: 900 });
  await expect(maintenance.getByRole("heading", { name: "Công việc bảo trì" })).toBeVisible({ timeout: 30000 });
  await expect(maintenance.getByRole("navigation", { name: "Điều hướng chính" }).getByRole("button", { name: "Yêu cầu nội bộ" })).toHaveCount(0);
  await expect(maintenance.locator("tbody tr")).toHaveCount(1);
  assert.deepEqual(leadStyle, await style(maintenance), "same typography as the maintenance page");
  await maintenance.screenshot({ path: `${out}/maintenance-1440.png` });
  await maintenance.locator("tbody button").click();
  await expect(maintenance.getByLabel("Người báo cáo sự cố")).toBeVisible();
  const own = await drawer.boundingBox(), theirs = await maintenance.getByRole("dialog").first().boundingBox();
  assert.equal(own.width, theirs.width, "popup as wide as the maintenance lead's");
  await maintenance.context().close();
  await drawer.getByLabel("Nhân viên dọn phòng").selectOption("2");
  await drawer.getByRole("button", { name: "Tiếp nhận và giao khắc phục" }).click();
  await expect.poll(() => sent.length).toBe(1);
  assert.equal(sent[0][0], "assign-housekeeping");
  assert.equal(sent[0][1].userId, 2);
  assert(new Date(sent[0][1].dueAt) > new Date());
  await expect(drawer.getByText("Nhân viên khắc phục:")).toContainText("Lê Dọn Phòng");
  await expect(drawer.getByLabel("Nhân viên dọn phòng").locator("option")).toHaveCount(2);

  const staff = await open("HK_STAFF", 2, ["IR_VIEW", "IR_PROCESS", "IR_CREATE", "CLEANING_VIEW", "CLEANING_EXECUTE"], "#cleaning", { width: 390, height: 844 });
  await staff.getByRole("region", { name: "Sự cố được giao" }).getByRole("button").click({ timeout: 30000 });
  await expect(staff.getByText(/Sự cố đang chờ/)).toHaveCount(0);
  await staff.getByLabel("Kết quả khắc phục").fill("Đã thay ấm");
  assert(await fits(staff), "staff overflow");
  await staff.screenshot({ path: `${out}/staff-390.png` });
  await staff.getByRole("button", { name: "Báo đã khắc phục xong" }).click();
  await expect.poll(() => sent.at(-1)[0]).toBe("complete-housekeeping");
  await expect(staff.getByRole("button", { name: "Báo đã khắc phục xong" })).toHaveCount(0);

  await fresh(lead);
  await expect(incident.locator("td").nth(2)).toHaveText("Chờ kiểm tra", { timeout: 30000 });
  await expect(incident.locator("td").nth(5)).toContainText("Dự kiến");
  await incident.getByRole("button", { name: "Xem chi tiết" }).click();
  await drawer.getByRole("button", { name: "Chưa đạt — khắc phục lại" }).click();
  const confirm = lead.getByRole("dialog", { name: "Yêu cầu khắc phục lại" });
  await confirm.getByLabel("Lý do chưa đạt (bắt buộc)").fill("Ấm vẫn hỏng");
  await confirm.getByRole("button", { name: "Xác nhận" }).click();
  await expect.poll(() => sent.at(-1)[0]).toBe("housekeeping-fail");
  assert.equal(sent.at(-1)[1].note, "Ấm vẫn hỏng");
  stage = "ROOM_ISSUE_HOUSEKEEPING_DONE";
  await fresh(lead);
  await incident.getByRole("button", { name: "Xem chi tiết" }).click({ timeout: 30000 });
  await drawer.getByRole("button", { name: "Đạt — đóng sự cố" }).click();
  await lead.getByRole("dialog", { name: "Xác nhận đã khắc phục và đóng sự cố" }).getByRole("button", { name: "Xác nhận" }).click();
  await expect.poll(() => sent.at(-1)[0]).toBe("housekeeping-pass");
  assert.equal(sent.at(-1)[1].roomRowVersion, "r1");
  await lead.setViewportSize({ width: 390, height: 844 });
  assert(await fits(lead), "lead overflow");
  await fresh(lead);
  await expect(incident).toBeVisible({ timeout: 30000 });
  await lead.screenshot({ path: `${out}/list-390.png` });
  await lead.setViewportSize({ width: 1440, height: 900 });
  await lead.goto(`${base}/#notifications`);
  await lead.getByRole("button", { name: "Xem", exact: true }).click();
  await expect(lead).toHaveURL(/#room-issues\?id=8$/);
  await expect(drawer.getByLabel("Người báo cáo sự cố")).toBeVisible();
  await expect(lead.getByRole("heading", { name: "Sự cố phòng", exact: true })).toBeAttached();
  assert.deepEqual(errors, []);
  console.log("PASS housekeeping issue list, reporter, assignment, completion and review (mocked APIs)", out);
} finally {
  await browser.close();
}
