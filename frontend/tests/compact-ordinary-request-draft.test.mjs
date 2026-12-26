import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

test("ordinary request restores eligible fields after reload and clears the draft at lifecycle boundaries", async () => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client";
        import {Auth, useAuth} from "./src/compact/auth";
        import Requests from "./src/compact/requests";
        function Screen() {
          const { logout } = useAuth();
          return <><button onClick={logout}>Đăng xuất</button><Requests /></>;
        }
        createRoot(document.getElementById("root")).render(<Auth><Screen /></Auth>);
      `,
    },
    bundle: true,
    write: false,
    outfile: "test.js",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
  });
  const executablePath = [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ].find(existsSync);
  const browser = await chromium.launch({ headless: true, executablePath });
  try {
    const page = await browser.newPage({
      locale: "en-US",
      timezoneId: "Asia/Ho_Chi_Minh",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    let userId = 1;
    let branchId = 2;
    let active = true;
    let recipient = 7;
    const submissions = [];
    await page.addInitScript(() =>
      sessionStorage.setItem("hotelops.compact.session", "fixture"),
    );
    await page.route("**/*", async (route) => {
      const req = route.request();
      const path = new URL(req.url()).pathname;
      if (req.resourceType() === "document")
        return route.fulfill({
          contentType: "text/html",
          body: '<meta charset="utf-8"><div id="root"></div><script src="/test.js"></script>',
        });
      if (path === "/test.js")
        return route.fulfill({
          contentType: "application/javascript",
          body: bundle.outputFiles.find((f) => f.path.endsWith(".js")).text,
        });
      if (path.endsWith("/auth/me"))
        return route.fulfill({
          json: {
            user: { fields: { userId } },
            branches: [{ branchId }],
            roles: [{ code: "STOREKEEPER", branchId }],
            memberships: [{ branchId, departmentId: 10, kind: "EMPLOYMENT" }],
            grants: ["IR_VIEW", "IR_CREATE"].map((code) => ({
              code,
              branchId,
              dataScope: "OWN",
            })),
          },
        });
      if (path.endsWith("/workspace/options"))
        return route.fulfill({
          json: {
            departments: [{ departmentId: 10, name: "Kho" }],
            rooms: [{ roomId: 4, code: "101" }],
            checklists: [
              { checklistTemplateId: 5, name: "Mẫu", kind: "INTERNAL_REQUEST" },
            ],
          },
        });
      if (path.endsWith("/internal-request-types"))
        return route.fulfill({
          json: {
            configured: true,
            recipients: [{ userId: recipient, fullName: "An", roleIds: [9] }],
            items: [
              {
                referenceId: 8,
                name: "Hỗ trợ",
                recipientRoleIds: [9],
                requireDescription: true,
                isActive: active,
              },
            ],
          },
        });
      if (path.endsWith("/work") && req.method() === "POST") {
        submissions.push(req.postDataJSON());
        return submissions.length === 1
          ? route.fulfill({ status: 400, json: { title: "INVALID_REQUEST" } })
          : route.fulfill({ json: { fields: { workId: 42 } } });
      }
      if (path.endsWith("/work/42"))
        return route.fulfill({
          json: {
            work: {
              fields: {
                ...submissions.at(-1),
                workId: 42,
                createdBy: userId,
                status: "DRAFT",
              },
            },
            assignments: [],
            events: [],
          },
        });
      if (path.endsWith("/work/42/related") || path.endsWith("/requests/types"))
        return route.fulfill({ json: [] });
      return route.fulfill({ json: { items: [], total: 0 } });
    });

    const field = (name) => page.locator(`dialog [name="${name}"]`);
    const saveDraft = page.getByRole("button", {
      name: "Lưu đơn nháp",
      exact: true,
    });
    const close = page.getByRole("button", { name: "Đóng", exact: true });
    const values = {
      categoryId: "8",
      requestRecipient: "user:7",
      requesterDepartmentId: "10",
      roomId: "4",
      checklistTemplateId: "5",
      title: "Hỗ trợ chuyển hàng",
      description: "Chuyển đến quầy lễ tân",
      dueAt: "2030-06-30T23:59",
    };
    await page.goto("https://request.test/#requests");
    const tabs = page.getByRole("navigation", { name: "Yêu cầu nội bộ" });
    await expect(tabs.getByRole("button")).toHaveText(["Xem đơn", "Tạo đơn"]);
    await tabs.getByRole("button", { name: "Tạo đơn" }).click();
    const findForm = page.getByLabel("Tìm loại đơn");
    await findForm.fill("vật tư");
    await expect(page.getByText("Không tìm thấy loại đơn phù hợp.")).toBeVisible();
    await findForm.fill("THUONG");
    await page
      .getByRole("button", { name: "Tạo yêu cầu thông thường" })
      .click();
    for (const [name, value] of Object.entries(values)) {
      if (name === "dueAt") {
        const date = page.getByLabel("Hạn hoàn thành — ngày");
        const hour = page.getByLabel("Hạn hoàn thành — giờ");
        const minute = page.getByLabel("Hạn hoàn thành — phút");
        await expect(hour.locator("option")).toHaveCount(25);
        await expect(minute.locator("option")).toHaveCount(61);
        await expect(date).toHaveJSProperty("required", false);
        await date.fill("2030-06-30");
        await expect(hour).toHaveJSProperty("required", true);
        await hour.selectOption("23");
        await minute.selectOption("59");
      } else if (["title", "description"].includes(name))
        await field(name).fill(value);
      else await field(name).selectOption(value);
    }
    await page.reload();
    for (const [name, value] of Object.entries(values))
      await expect(field(name)).toHaveValue(value);
    await expect(page.getByLabel("Hạn hoàn thành — giờ")).toHaveValue("23");
    await expect(page.getByLabel("Hạn hoàn thành — phút")).toHaveValue("59");
    await expect(field("description")).toHaveJSProperty("required", true);
    assert.equal(submissions.length, 0);

    branchId = 3;
    await page.reload();
    await expect(field("title")).toHaveValue("");
    await field("title").fill("Nhánh khác");
    branchId = 2;
    userId = 3;
    await page.reload();
    await expect(field("title")).toHaveValue("");
    userId = 1;
    recipient = 11;
    await page.reload();
    await expect(field("categoryId")).toHaveValue("8");
    await expect(field("requestRecipient")).toHaveValue("");
    active = false;
    await page.reload();
    await expect(field("categoryId")).toHaveValue("");
    await expect(field("requestRecipient")).toBeDisabled();
    await expect(field("description")).toHaveJSProperty("required", false);
    active = true;
    await page.reload();
    await field("requestRecipient").selectOption("user:11");
    await saveDraft.click();
    await expect(page.getByRole("alert")).toBeVisible();
    await page.reload();
    await expect(field("title")).toHaveValue(values.title);
    await expect(field("requestRecipient")).toHaveValue("user:11");
    await saveDraft.click();
    await expect(field("title")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Gửi đơn", exact: true }),
    ).toBeEnabled();
    assert.equal(submissions[1].assigneeUserId, 11);
    assert.equal(submissions[1].dueAt, "2030-06-30T16:59:00.000Z");
    await page.reload();
    await expect(field("title")).toHaveValue("");
    await field("title").fill("Bỏ nháp");
    await close.click();
    await page.reload();
    await expect(field("title")).toHaveValue("");
    await close.click();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(
      page.getByRole("heading", { name: "Đăng nhập" }),
    ).toBeVisible();
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
