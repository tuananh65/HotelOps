import { browserArtifactPath } from "./browser-artifacts.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import { chromium, expect } from "@playwright/test";

const out = browserArtifactPath("maintenance-inbox-table");
fs.mkdirSync(out, { recursive: true });
const items = [
  { workId: 8, kind: "INCIDENT", title: "Hỏng đồ vật · Điều hòa · Phòng 201", room: "201", queue: "waiting",
    severity: "Nặng", severityCode: "HIGH", priority: "Cao", createdAt: "2026-12-30T08:00:00Z" },
  { workId: 9, kind: "INCIDENT", title: "Rò nước · Phòng 202", room: "202", queue: "doing", status: "IN_PROGRESS",
    stage: "ROOM_ISSUE_REPAIR_CREATED", severity: "Nghiêm trọng", severityCode: "CRITICAL",
    createdAt: "2026-12-30T09:00:00Z", dueAt: "2026-12-30T09:30:00Z" },
  { workId: 10, kind: "MAINTENANCE", title: "Bảo trì độc lập", queue: "done", status: "CLOSED",
    createdAt: "2026-12-28T09:00:00Z", completedAt: "2026-12-29T09:30:00Z" },
];
const errors = [], searches = [], submitted = [];
let repair = null, repairStage = "ROOM_ISSUE_REPAIR_CREATED";
let reportedAt = new Date(Date.now() - 5 * 60000).toISOString();
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(() => sessionStorage.setItem("hotelops.compact.session", "ui-fixture"));
  await context.route("**/api/v2/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api/v2/", "");
    let json = { items: [], total: 0 };
    if (path === "auth/me") json = {
      user: { fields: { userId: 1, fullName: "Trưởng đội bảo trì" } },
      branches: [{ branchId: 1, name: "Chi nhánh 1" }],
      roles: [{ code: "MAINTENANCE_SUPERVISOR", branchId: 1 }], memberships: [], requiresPasswordChange: false,
      grants: ["MAINTENANCE_VIEW", "MAINTENANCE_ASSIGN", "INCIDENT_VIEW", "IR_VIEW"]
        .map((code) => ({ code, branchId: 1, dataScope: "BRANCH" })),
    };
    else if (path === "work/maintenance-inbox") {
      searches.push(url.searchParams.get("search"));
      json = { items, total: 3, counts: [{ queue: "waiting", count: 2 }, { queue: "done", count: 1 }] };
    }
    else if (path === "work/room-issues/8") json = {
      canReadWorkflow: true, stage: repair ? repairStage : "ROOM_ISSUE_REPAIR_REQUESTED", lead: true, canCreateRepair: !repair,
      work: { fields: { workId: 8, title: items[0].title, description: "Điều hòa không lạnh", rowVersion: "w1", createdAt: reportedAt } },
      room: { code: "201", rowVersion: "r1" }, info: { kind: "BROKEN", objectName: "Điều hòa" },
      maintenance: repair ? [{ workId: 18, title: "Khắc phục", ...repair }] : [], materials: [], events: [],
    };
    else if (path === "work/18") json = {
      work: { fields: { workId: 18, kind: "MAINTENANCE", title: `Khắc phục · ${items[0].title}`, status: repair.status, assigneeName: "Kỹ thuật viên",
        parentWorkId: 8, rowVersion: "m1", dueAt: "2026-12-31T02:48:00Z" } },
      context: { room: "201" }, maintenance: { asset: { name: "Điều hòa", assetCode: "TS-01" } }, capabilities: {},
      assignments: [], assignmentDetails: [], checklist: [], findings: [], links: [], time: [], events: [], attachments: [], reviews: [],
    };
    else if (path === "work/18/related") json = [{ fields: { workId: 8, kind: "INCIDENT", title: items[0].title, status: "OPEN" } }];
    else if (path === "requests/8") json = { request: {}, actions: ["claim"], actionBlockedReason: null };
    else if (path === "work/technicians") json = { items: [{ userId: 2, fullName: "Kỹ thuật viên", busy: false, open: 0 }] };
    else if (path === "work/room-issues/8/create-repair") {
      submitted.push(route.request().postDataJSON());
      repair = { status: "PENDING" };
      json = {};
    }
    await route.fulfill({ json });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${process.env.BASE_URL || "http://127.0.0.1:5186"}/#work`);
  await expect(page.locator("tbody tr")).toHaveCount(3, { timeout: 30000 });
  assert.deepEqual(await page.locator("table th").allTextContents(),
    ["Sự cố", "Phòng", "Trạng thái", "Mức độ", "Thời gian phát sinh", "Thời gian hoàn thành", "Thao tác"]);
  const cell = (row, column) => page.locator("tbody tr").nth(row).locator("td").nth(column);
  await expect(cell(0, 0)).toContainText("Hỏng đồ vật · Điều hòa");
  await expect(cell(0, 0)).not.toContainText("Phòng 201");
  await expect(cell(0, 3)).toHaveText("Nặng");
  await expect(cell(0, 4)).toContainText("30/12/2026");
  await expect(cell(0, 5)).toHaveText("—");
  await expect(cell(0, 0).locator("small")).toHaveCount(0);
  await expect(cell(1, 5)).toHaveText(/30\/12\/2026 \d\d:30\s*Dự kiến/);
  await expect(cell(2, 3)).toHaveText("—");
  const color = (row) => cell(row, 3).locator(".badge").evaluate((el) => getComputedStyle(el).backgroundColor);
  assert.notEqual(await color(0), await color(1));
  await expect(cell(2, 5)).toContainText("29/12/2026");
  await expect(cell(0, 6).getByRole("button")).toHaveText("Tiếp nhận");
  for (const name of ["Đặt lại", "Tải lại"])
    await expect(page.getByRole("button", { name, exact: true })).toHaveCount(0);
  const search = page.getByRole("searchbox", { name: "Tìm sự cố / phòng" });
  const tabs = await page.locator(".housekeeping-tabs").boundingBox();
  const box = await search.boundingBox();
  assert(box.x >= tabs.x + tabs.width && box.y < tabs.y + tabs.height && box.y + box.height > tabs.y, "search beside tabs");
  await search.fill("202");
  await expect.poll(() => searches.at(-1)).toBe("202");
  await page.screenshot({ path: `${out}/table-1440.png` });

  // Intake: report first, no priority, deadline 30 minutes after the report or after now when that has passed.
  const drawer = page.getByRole("dialog");
  const minutesFromNow = async () => (new Date(await drawer.locator('input[name="dueAt"]').inputValue()) - Date.now()) / 60000;
  await cell(0, 6).getByRole("button").click();
  await expect(drawer.getByText("Điều hòa không lạnh")).toBeVisible();
  assert((await drawer.getByText("Nội dung báo cáo").boundingBox()).y < (await drawer.getByText("Tiếp nhận và phân công sửa chữa").boundingBox()).y);
  await expect(drawer.getByText(/Mức ưu tiên|Chỉ hiển thị nhân viên/)).toHaveCount(0);
  let left = await minutesFromNow();
  assert(left > 23 && left <= 25, `due ${left}`);
  await page.screenshot({ path: `${out}/intake-1440.png` });
  await drawer.getByLabel("Nhân viên bảo trì").selectOption("2");
  await drawer.getByRole("button", { name: "Tiếp nhận và giao sửa chữa" }).click();
  await expect.poll(() => submitted.length).toBe(1);
  assert.equal(submitted[0].priorityId, undefined);
  assert(new Date(submitted[0].dueAt) > new Date());
  // Once assigned, the popup is the repair work; both list buttons reopen it.
  const repairPopup = page.getByRole("dialog", { name: "Khắc phục · Hỏng đồ vật · Điều hòa · Phòng 201" });
  for (const [status, name] of [["PENDING", "Chờ tiếp nhận"], ["IN_PROGRESS", "Đang thực hiện"]]) {
    if (status !== "PENDING") {
      repair = { status };
      await cell(0, 6).getByRole("button").click();
    }
    await expect(repairPopup.getByText("Nhân viên: Kỹ thuật viên")).toBeVisible();
    await expect(repairPopup).toContainText(name);
    await expect(repairPopup).toContainText("Thiết bị: Điều hòa · TS-01");
    await expect(repairPopup.getByRole("button", { name: /Hỏng đồ vật/ })).toHaveCount(0);
    await expect(page.getByRole("dialog")).toHaveCount(1);
    assert.equal(new URL(page.url()).hash, "#work?kind=MAINTENANCE&id=18");
    await page.screenshot({ path: `${out}/assigned-${status}.png` });
    await repairPopup.getByRole("button", { name: "Đóng", exact: true }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  // A submitted repair still opens the issue, where the lead reviews it.
  repair = { status: "COMPLETED", result: "PASS" }, repairStage = "ROOM_ISSUE_REPAIR_REVIEW";
  await cell(0, 6).getByRole("button").click();
  await expect(page.getByRole("dialog", { name: items[0].title, exact: true })).toBeVisible();
  await drawer.getByRole("button", { name: "Đóng", exact: true }).click();
  repair = null;
  reportedAt = "2026-12-01T08:00:00Z";
  await cell(0, 6).getByRole("button").click();
  await expect(drawer.getByText("Điều hòa không lạnh")).toBeVisible();
  left = await minutesFromNow();
  assert(left > 28 && left <= 30, `late due ${left}`);
  await drawer.getByRole("button", { name: "Đóng", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 900 });
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "page overflow");
  await page.screenshot({ path: `${out}/table-390.png` });
  assert.deepEqual(errors, []);
  console.log("PASS maintenance inbox columns, search row and mobile layout (mocked APIs)", out);
} finally {
  await browser.close();
}
