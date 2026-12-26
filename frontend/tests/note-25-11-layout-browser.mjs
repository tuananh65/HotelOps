import { browserArtifactPath } from "./browser-artifacts.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
const output = browserArtifactPath("note-25-11-layout");
await fs.mkdir(output, { recursive: true });
const browser = await chromium.launch({ channel: "msedge", headless: true });
const results = [];
const base = "http://127.0.0.1:5173/tests/note-25-11-layout-harness.html";
async function test(name, run) {
  const p = await browser.newPage();
  try {
    await run(p);
    results.push({ name, result: "PASS" });
  } catch (e) {
    results.push({ name, result: "FAIL", error: e.message });
  } finally {
    await p.screenshot({
      path: `${output}/${results.length}.png`,
      fullPage: true,
    });
    await p.close();
  }
}
try {
  await test("Housekeeping workload horizontal bars retain distinct status counts", async (p) => {
    await p.goto(base + "?mode=workload");
    await expect(p.locator(".chart-body.bars")).toBeVisible();
    await expect(p.locator(".chart-values li")).toHaveCount(3);
    await expect(p.locator(".chart-values strong")).toHaveText(["2", "4", "1"]);
    const widths = await p
      .locator(".chart-track > span")
      .evaluateAll((nodes) => nodes.map((n) => n.style.width));
    assert.deepEqual(widths, ["50%", "100%", "25%"]);
    const bounds = await p.locator(".chart-track").evaluateAll((nodes) =>
      nodes.map((n) => ({
        width: n.getBoundingClientRect().width,
        height: n.getBoundingClientRect().height,
      })),
    );
    assert.ok(bounds.every((r) => r.width > r.height));
    await expect(
      p.getByRole("link", { name: "Xem chi tiết →" }),
    ).toHaveAttribute("href", "#cleaning");
  });
  await test("Asset tree collapsed, warnings propagate, unplaced assets retained", async (p) => {
    await p.goto(base + "?mode=assets");
    await expect(p.locator("details[open]")).toHaveCount(0);
    const floor = p.locator("section > details").filter({ hasText: "Tầng 1" });
    await expect(floor.locator(":scope > summary")).toContainText(
      "1 tài sản hỏng",
    );
    await floor.locator(":scope > summary").click();
    const room = floor.locator("details");
    await expect(room.locator("summary")).toContainText("1 tài sản hỏng");
    await room.locator("summary").click();
    await expect(p.getByText("Điều hòa", { exact: true })).toBeVisible();
    await p.getByRole("button", { name: "Chi tiết" }).first().click();
    assert.equal(await p.locator("body").getAttribute("data-selected"), "1");
    const unplaced = p
      .locator("section > details")
      .filter({ hasText: "Khu vực chung / chưa gán tầng" });
    await unplaced.locator(":scope > summary").click();
    await unplaced.locator("details > summary").click();
    await expect(p.getByText("Ấm đun", { exact: true })).toBeVisible();
  });
  await test("Stocktake multi-select persists across search and excludes existing items", async (p) => {
    let payload;
    await p.route("**/api/v2/documents/17/stocktake-items", async (r) => {
      payload = r.request().postDataJSON();
      await r.fulfill({ json: {} });
    });
    await p.goto(base + "?mode=stocktake");
    await expect(p.getByRole("checkbox")).toHaveCount(2);
    await p.getByRole("checkbox", { name: "Chọn Dầu gội" }).check();
    await p.getByLabel("Tìm vật tư").fill("Nước");
    await p.getByRole("checkbox", { name: "Chọn Nước uống" }).check();
    await p.getByRole("button", { name: "Thêm 2 vật tư" }).click();
    await expect(p.getByText("Đã thêm vật tư")).toBeVisible();
    assert.deepEqual(payload, { rowVersion: "AQ==", itemIds: [1, 2] });
  });
  for (const width of [320, 1440])
    await test(`Owner aggregate cards and layout ${width}px`, async (p) => {
      await p.setViewportSize({ width, height: 1000 });
      const metrics = {
        rooms: 48,
        ready: 45,
        occupied: 2,
        assets: 120,
        created: 9,
        completed: 6,
      };
      await p.route("**/api/v2/insights/owner?*", (r) =>
        r.fulfill({
          json: {
            updatedAt: "2026-11-26T00:00:00Z",
            from: "2026-11-01",
            to: "2026-11-26",
            metrics,
            branches: [
              {
                branchId: 1,
                name: "Bùi Viện",
                code: "BV",
                timezone: "Asia/Ho_Chi_Minh",
                metrics,
              },
            ],
            assetStates: [{ condition: "GOOD", count: 120 }],
            timeline: [{ day: "2026-11-25", created: 9, completed: 6 }],
            workItems: [{ title: "SECRET_INDIVIDUAL_WORK" }],
          },
        }),
      );
      await p.goto(base + "?mode=owner");
      await expect(p.locator(".metric-card")).toHaveCount(4);
      await expect(p.getByText("SECRET_INDIVIDUAL_WORK")).toHaveCount(0);
      await expect(p.locator('a[href*="#work"]')).toHaveCount(0);
      const sizes = await p.locator(".metric-card").evaluateAll((nodes) =>
        nodes.map((n) => ({
          height: n.getBoundingClientRect().height,
          right: n.getBoundingClientRect().right,
        })),
      );
      assert.ok(
        sizes.every((s) => s.height >= 64 && s.height <= 80),
        JSON.stringify(sizes),
      );
      assert.ok(
        sizes.every((s) => s.right <= width),
        JSON.stringify(sizes),
      );
    });
  await fs.writeFile(
    `${output}/results.json`,
    JSON.stringify(
      {
        suite: "Real components with mocked API; not full Shell or SQL",
        results,
      },
      null,
      2,
    ),
  );
  console.log(JSON.stringify(results, null, 2));
  if (results.some((r) => r.result === "FAIL")) process.exitCode = 1;
} finally {
  await browser.close();
}
