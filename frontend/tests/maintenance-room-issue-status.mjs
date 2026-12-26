import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const browser = await chromium.launch({ channel: "msedge", headless: true });
let reason = "ROLE_PERMISSION_PATH_REQUIRED";
let stage = "INSPECTION_REQUESTED";
let queueRole = "HOUSEKEEPING_SUPERVISOR";
const errors = [];
const repair = {
  workId: 2,
  kind: "MAINTENANCE",
  branchId: 1,
  title: "Sửa điều hòa phòng 102",
  status: "IN_PROGRESS",
};
try {
  const context = await browser.newContext();
  await context.addInitScript(() =>
    sessionStorage.setItem(
      "hotelops.compact.session",
      "maintenance-status-test",
    ),
  );
  await context.route("**/api/v2/**", async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname.replace("/api/v2/", "");
    if (req.method() !== "GET")
      return route.fulfill({
        status: 503,
        json: { title: "TEST_REALTIME_DISABLED" },
      });
    let json = { items: [], total: 0 };
    if (path === "auth/me")
      json = {
        user: { fields: { userId: 1, fullName: "Bảo trì QA" } },
        roles: [{ code: "MAINTENANCE_SUPERVISOR", branchId: 1 }],
        branches: [{ branchId: 1, name: "Bùi Viện" }],
        memberships: [],
        grants: [
          "MAINTENANCE_VIEW",
          "MAINTENANCE_ASSIGN",
          "MAINTENANCE_EXECUTE",
          "IR_VIEW",
          "INCIDENT_VIEW",
        ].map((code) => ({ code, branchId: 1, dataScope: "BRANCH" })),
        requiresPasswordChange: false,
      };
    else if (path === "work/maintenance-inbox")
      json = { items: [{ ...repair, queue: "doing" }], total: 1 };
    else if (path === "work/2")
      json = {
        work: { fields: repair },
        assignments: [],
        events: [],
        reviews: [],
        attachments: [],
      };
    else if (path === "work/2/related") json = [];
    else if (path === "work/room-issues/1")
      json = {
        canReadWorkflow: true,
        work: {
          fields: {
            workId: 1,
            title: "Sự cố điều hòa phòng 102",
            description: "Cần sửa điều hòa",
            rowVersion: "v1",
          },
        },
        stage,
        room: { code: "102", rowVersion: "r1" },
        info: { kind: "BROKEN", objectName: "Điều hòa" },
        lead: true,
        canCreateRepair: stage === "REPAIR_REQUESTED",
        maintenance: [],
        materials: [],
        events: [],
      };
    else if (path === "requests/1")
      json = {
        request: { queueRole, handlerName: "Nhân viên A" },
        actions: reason ? [] : ["claim"],
        actionBlockedReason: reason || null,
      };
    else if (path === "work/technicians")
      json = {
        items: [{ userId: 2, fullName: "Kỹ thuật viên", busy: false, open: 0 }],
      };
    else if (path === "workday/command-access") json = { canOperate: true };
    else if (path.startsWith("workday"))
      json = { shifts: [], assignments: [], active: null, canManage: false };
    else if (path.startsWith("notifications"))
      json = { items: [], hasMore: false };
    await route.fulfill({ status: 200, json });
  });
  const page = await context.newPage();
  page.on("pageerror", (e) => errors.push(e.message));
  const drawer = page.locator("dialog.room-drawer");
  await page.goto("http://127.0.0.1:5173/#work?kind=INCIDENT&id=1");
  await expect(
    drawer.getByText("Sự cố đang chờ giám sát buồng phòng xử lý."),
  ).toBeVisible();
  await expect(
    drawer.getByText(/Dữ liệu đã thay đổi hoặc đang được sử dụng/),
  ).toHaveCount(0);
  reason = "ACTIVE_SHIFT_REQUIRED";
  await drawer
    .getByRole("button", { name: "Kiểm tra lại", exact: true })
    .click();
  await expect(drawer.getByText(/Bạn cần được phân ca/)).toBeVisible();
  reason = "REQUEST_ALREADY_CLAIMED";
  await drawer
    .getByRole("button", { name: "Kiểm tra lại", exact: true })
    .click();
  await expect(
    drawer.getByText("Nhân viên A đang xử lý yêu cầu này."),
  ).toBeVisible();
  stage = "REPAIR_REQUESTED";
  queueRole = "MAINTENANCE_SUPERVISOR";
  reason = "";
  await drawer
    .getByRole("button", { name: "Kiểm tra lại", exact: true })
    .click();
  await expect(
    drawer.getByRole("button", {
      name: "Tiếp nhận và giao sửa chữa",
      exact: true,
    }),
  ).toBeEnabled();
  await expect(
    drawer.getByRole("button", { name: "Kiểm tra lại", exact: true }),
  ).toHaveCount(0);
  await drawer.getByRole("button", { name: "Đóng", exact: true }).click();
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.getByRole("button", { name: "Xem chi tiết", exact: true }).click();
    await expect(drawer.getByRole("heading", { name: repair.title })).toBeVisible();
    await expect(
      drawer.getByRole("button", { name: /^(Phân công|Hủy công việc)$/ }),
    ).toHaveCount(0);
    await drawer.getByRole("button", { name: "Đóng", exact: true }).click();
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: maintenance handoff, inspection queue, shift/claim reasons, repair intake and supervisor actions on desktop and mobile.",
  );
} finally {
  await browser.close();
}
