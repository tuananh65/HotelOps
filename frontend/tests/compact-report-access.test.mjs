import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { chromium, expect } from "@playwright/test";
import { build } from "esbuild";

async function openInsights(t, hash, respond) {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import { createRoot } from "react-dom/client";
        import { Auth, useAuth } from "./src/compact/auth";
        import Insights from "./src/compact/insights";
        function Reports() {
          const { branch, setBranch } = useAuth();
          return <>
            <button onClick={() => setBranch(branch === 1 ? 2 : 1)}>Đổi chi nhánh</button>
            <Insights mode={location.hash === "#audit" ? "audit" : "reports"} />
          </>;
        }
        createRoot(document.getElementById("root")).render(<Auth><Reports /></Auth>);`,
    },
    bundle: true,
    write: false,
    jsx: "automatic",
    loader: { ".css": "empty" },
    define: { "import.meta.env": "{}" },
  });
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch(
    existsSync(edge) ? { executablePath: edge } : {},
  );
  t.after(() => browser.close());
  const page = await browser.newPage();
  const calls = [];
  await page.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "test"),
  );
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (route.request().resourceType() === "document")
      return route.fulfill({
        contentType: "text/html",
        body: '<div id="root"></div>',
      });
    if (url.pathname === "/api/v2/auth/me")
      return route.fulfill({
        json: {
          user: { fields: { userId: 1 } },
          branches: [{ branchId: 1 }, { branchId: 2 }],
          roles: [
            { branchId: 1, code: "OPERATION_MANAGER" },
            { branchId: 1, code: "HOUSEKEEPING_SUPERVISOR" },
            { branchId: 2, code: "HOUSEKEEPING_SUPERVISOR" },
          ],
          grants: [
            "REPORT_VIEW",
            "TASK_VIEW",
            "INVENTORY_VIEW",
            "AUDIT_VIEW",
          ].map((code) => ({
            code,
            branchId: null,
            dataScope: "ALL",
          })),
          memberships: [],
        },
      });
    calls.push([
      url.searchParams.get("branchId"),
      url.pathname.split("/").pop(),
    ]);
    return route.fulfill({ json: respond?.(url) ?? [] });
  });
  await page.goto(`http://localhost:4173/${hash}`);
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  return { page, calls };
}

test("task reports respect the manager role on deep links and branch changes", async (t) => {
  const { page, calls } = await openInsights(t, "#reports?type=tasks");
  const reports = page.getByLabel("Loại báo cáo");
  const change = page.getByRole("button", { name: "Đổi chi nhánh" });
  await expect(reports).toHaveValue("operations-events");
  await expect(reports.locator('option[value="tasks"]')).toHaveCount(0);
  await change.click();
  await reports.selectOption("tasks");
  await expect.poll(() => calls.at(-1)).toEqual(["2", "tasks"]);
  await change.click();
  await expect(reports).toHaveValue("operations-events");
  await expect.poll(() => calls.at(-1)).toEqual(["1", "operations-events"]);
  assert.ok(!calls.some(([id, report]) => id === "1" && report === "tasks"));
});

test("audit displays names, localized actions and subjects, including system events", async (t) => {
  const { page } = await openInsights(t, "#audit", () => [
    {
      auditId: 1,
      action: "CHECK-IN",
      actionLabel: "Nhận phòng",
      entityType: "Room",
      entityKey: "459",
      entityLabel: "Phòng 801",
      actorUserId: 426,
      actorName: "Nguyễn An",
      occurredAt: "2026-12-28T02:00:00Z",
    },
    {
      auditId: 2,
      action: "RESERVE",
      actionLabel: "Đặt phòng",
      entityType: "Room",
      entityKey: "459",
      entityLabel: "Phòng 801",
      actorUserId: null,
      occurredAt: "2026-12-28T01:00:00Z",
    },
  ]);
  const rows = page.locator("tbody tr");
  await expect(rows.first()).toContainText("Nhận phòng");
  await expect(rows.first()).toContainText("Phòng 801");
  await expect(rows.first()).toContainText("Nguyễn An");
  await expect(rows.last()).toContainText("Hệ thống");
  await expect(page.locator("tbody")).not.toContainText(
    /CHECK-IN|RESERVE|459|426/,
  );
});

test("reports show short transfer numbers and the limit only at 10,000 records", async (t) => {
  const code = "91730cb632e5447e9567383b04a7b946";
  const { page } = await openInsights(t, "#reports", (url) => {
    if (url.pathname.endsWith("/operations-events"))
      return Array.from({ length: 10000 }, (_, index) => ({
        subject: `Phiếu #${index + 1}`,
      }));
    return [
      {
        documentId: 608,
        documentNo: code,
        kind: "TRANSFER_RECEIPT",
        sourceDocumentId: 606,
        lines: [{ documentId: 608, item: "Khăn" }],
      },
    ];
  });
  const warning = page.getByText(/đạt giới hạn 10.000/);
  await expect(warning).toBeVisible();
  await expect(page.getByText(/Sự việc được ghi nhận/)).toHaveCount(0);
  await page.getByLabel("Loại báo cáo").selectOption("transfers");
  const row = page.locator("tbody tr").first();
  await expect(row).toContainText("#608");
  await expect(row).toContainText("#606");
  await expect(row).toContainText("Nhận chuyển kho");
  await expect(row).not.toContainText(code);
  await expect(warning).toHaveCount(0);
  const pendingDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Xuất CSV" }).click();
  const download = await pendingDownload;
  const text = await readFile(await download.path(), "utf8");
  assert.ok(text.includes("#608") && text.includes("#606"));
  assert.ok(!text.includes(code));
});
