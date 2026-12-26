import { browserArtifactPath } from "./browser-artifacts.mjs";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import fs from "node:fs";

const base = process.env.UX_BASE || "http://127.0.0.1:5173";
const out = browserArtifactPath("personal-overview-layout");
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.PLAYWRIGHT_EXECUTABLE_PATH ||
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
const errors = [];
const writes = [];
try {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  await context.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "layout-fixture"),
  );
  await context.route("**/api/v2/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace("/api/v2/", "");
    if (
      route.request().method() !== "GET" &&
      path !== "realtime/notifications/negotiate"
    )
      writes.push(path);
    let json = { items: [], total: 0, page: 1, pageSize: 100 };
    if (path === "auth/me")
      json = {
        user: { fields: { userId: 1, fullName: "Nhân viên bảo trì" } },
        branches: [{ branchId: 1, name: "Chi nhánh kiểm thử", isActive: true }],
        roles: [
          { code: "MAINTENANCE_STAFF", name: "Nhân viên bảo trì", branchId: 1 },
        ],
        memberships: [],
        requiresPasswordChange: false,
        grants: ["MAINTENANCE_VIEW", "IR_VIEW", "ATTENDANCE_RECORD"].map(
          (code) => ({ code, branchId: 1, dataScope: "OWN" }),
        ),
      };
    else if (["supplies/allocations", "supplies/handovers", "supplies/returns"].includes(path))
      json = [];
    else if (path === "work" && url.searchParams.get("kind") === "MAINTENANCE")
      json = {
        items: [
          {
            fields: {
              workId: 1,
              title: "Khắc phục · Hỏng đồ vật · Điều hòa phòng 103 · Phòng 103",
              status: "OPEN",
            },
          },
        ],
        total: 1,
        page: 1,
        pageSize: 100,
      };
    else if (path === "workday/personal-summary")
      json = {
        timezone: "Asia/Ho_Chi_Minh",
        updatedAt: "2026-12-01T00:00:00Z",
        periods: ["DAY", "WEEK", "MONTH"].map((period) => ({
          period,
          from: "2026-11-30",
          to: "2026-12-06",
          completedShifts: 0,
          workedHours: 0,
          workingShifts: 1,
        })),
      };
    await route.fulfill({ json });
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  for (const width of [1855, 1280, 768, 375]) {
    await page.setViewportSize({ width, height: 1000 });
    await page.goto(`${base}/#dashboard`);
    await page.getByRole("link", { name: "Mở bảo trì", exact: true }).waitFor();
    await page
      .getByRole("link", { name: "Mở yêu cầu nội bộ", exact: true })
      .waitFor();
    await page
      .getByRole("heading", { name: "Số ca làm việc", exact: true })
      .waitFor();
    await page.screenshot({ path: `${out}/${width}.png`, fullPage: true });
    const result = await page
      .locator(".metrics > article")
      .evaluateAll((cards) =>
        cards.map((card) => {
          const heading = card
            .querySelector(".metric-heading")
            .getBoundingClientRect();
          const content = card
            .querySelector(".query-state")
            .getBoundingClientRect();
          const bounds = card.getBoundingClientRect();
          return {
            headingAboveContent: heading.bottom <= content.top + 1,
            headingReadable: heading.width >= bounds.width - 50,
            contained: card.scrollWidth <= card.clientWidth + 1,
          };
        }),
      );
    assert.equal(result.length, 2);
    const cards = page.locator(".personal-work-card");
    assert.equal(await cards.getByText("Công việc do bạn tạo, được giao hoặc đang chờ nhận bàn giao").count(), 0);
    assert.deepEqual(await cards.locator(".metric").allTextContents(), ["1", "0"]);
    for (const card of result) {
      assert.ok(card.headingAboveContent, `${width}: heading overlaps content`);
      assert.ok(
        card.headingReadable,
        `${width}: heading squeezed into narrow column`,
      );
      assert.ok(card.contained, `${width}: card content overflows`);
    }
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      `${width}: page overflows`,
    );
    assert.equal(
      await page
        .getByRole("link", { name: "Mở bảo trì", exact: true })
        .getAttribute("href"),
      "#work?kind=MAINTENANCE",
    );
    assert.equal(
      await page
        .getByRole("link", { name: "Mở yêu cầu nội bộ", exact: true })
        .getAttribute("href"),
      "#work?kind=INTERNAL_REQUEST",
    );
    console.log(
      `PASS ${width}px: headings, content, links and attendance visible`,
    );
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(writes, []);
} finally {
  await browser.close();
}
