import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium, expect } from "@playwright/test";
import { build } from "esbuild";

test("task reports respect the manager role on deep links and branch changes", async (t) => {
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
            <Insights mode="reports" />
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
          grants: ["REPORT_VIEW", "TASK_VIEW"].map((code) => ({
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
    return route.fulfill({ json: [] });
  });
  await page.goto("http://localhost:4173/#reports?type=tasks");
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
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
