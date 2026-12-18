import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { chromium, expect } from "@playwright/test";
import { build } from "esbuild";

const bundle = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: "tsx",
    contents: `
      import { createRoot } from "react-dom/client";
      import { Auth } from "./src/compact/auth";
      import Catalog from "./src/compact/catalog";
      import AccountManagement from "./src/compact/account-management";
      createRoot(document.getElementById("root")).render(<Auth>
        {location.hash === "#catalog"
          ? <Catalog mode="settings" resourceOverride="references" />
          : <AccountManagement user={{userId: 2}} changed={() => {}} close={() => {}} />}
      </Auth>);
    `,
  },
  bundle: true,
  write: false,
  outfile: "test.js",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
});

async function openAdmin(t, view, { temporary = false, conflict } = {}) {
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch(
    existsSync(edge) ? { executablePath: edge } : {},
  );
  t.after(() => browser.close());
  const page = await browser.newPage();
  const errors = [],
    writes = [],
    references = [];
  page.on("pageerror", (error) => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, []));
  page.setDefaultTimeout(4000);
  await page.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "test"),
  );
  await page.route("**/*", (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    if (request.resourceType() === "document")
      return route.fulfill({
        contentType: "text/html",
        body: '<div id="root"></div>',
      });
    if (path === "/api/v2/auth/me")
      return route.fulfill({
        json: {
          user: { fields: { userId: 1 } },
          branches: [],
          memberships: [],
          roles: [{ code: "SYS_ADMIN", branchId: null }],
          grants: ["MASTER_DATA_MANAGE", "USER_MANAGE", "USER_VIEW"].map(
            (code) => ({ code, branchId: null, dataScope: "ALL" }),
          ),
        },
      });
    if (request.method() !== "GET")
      writes.push({ path, body: request.postDataJSON() });
    if (path === "/api/v2/catalog/references") {
      if (request.method() === "POST") {
        const fields = {
          ...request.postDataJSON().fields,
          referenceId: references.length + 1,
          rowVersion: "v1",
          isActive: true,
        };
        references.push({ fields });
        return route.fulfill({ json: { fields } });
      }
      return route.fulfill({
        json: { items: references, total: references.length },
      });
    }
    if (path === "/api/v2/users/2")
      return route.fulfill({
        json: {
          user: {
            fields: {
              userId: 2,
              fullName: "Nhân viên",
              rowVersion: temporary ? "v1" : "v2",
              accountStatus: "ACTIVE",
              employmentStatus: "ACTIVE",
              temporaryPasswordExpiresAt: temporary
                ? "2030-01-10T00:00:00Z"
                : null,
            },
          },
          roles: [],
          memberships: [],
        },
      });
    if (path === "/api/v2/invitations/users/2") {
      const sent = writes.length > 0 && !conflict;
      return route.fulfill({
        json: {
          configurationError: sent ? null : "EMAIL_UNAVAILABLE",
          items: [
            {
              invitationId: 4,
              createdAt: "2026-01-10T00:00:00Z",
              attempts: sent ? 1 : 0,
              usedAt: null,
              revokedAt: null,
              deliveryStatus: sent ? "SENT" : "PENDING",
            },
          ],
        },
      });
    }
    if (path === "/api/v2/invitations/users/2/resend") {
      if (!conflict) return route.fulfill({ json: { queued: true } });
      temporary = false;
      return route.fulfill({ status: 409, json: { title: conflict } });
    }
    errors.push(path);
    return route.abort();
  });
  await page.goto("http://localhost:4173/#" + view);
  await page.addScriptTag({
    content: bundle.outputFiles.find((file) => file.path.endsWith(".js")).text,
  });
  return { page, writes };
}

test("Shared catalog requires a valid, immutable asset type code and generates other codes server-side", async (t) => {
  const { page, writes } = await openAdmin(t, "catalog");
  const create = page.getByRole("button", {
    name: /Thêm danh mục dùng chung/i,
  });
  const kind = page.locator('select[name="kind"]'),
    code = page.locator('input[name="code"]');
  const save = page.getByRole("button", { name: "Lưu thay đổi" });
  await create.click();
  await expect(code).toHaveCount(0);
  await kind.selectOption("ASSET_TYPE");
  await page.locator('input[name="name"]').fill("Đèn ngủ");
  await expect(code).toHaveValue("DN");
  await expect(code).toHaveAttribute("maxlength", "60");
  for (const value of ["", "-DN", "D N"]) {
    await code.fill(value);
    await save.click();
    assert.equal(writes.length, 0);
  }
  await code.fill("dn_01-a");
  await save.click();
  await page.getByRole("button", { name: "Chỉnh sửa", exact: true }).click();
  await expect(code).toHaveJSProperty("readOnly", true);
  assert.deepEqual(writes[0].body.fields, {
    kind: "ASSET_TYPE",
    code: "DN_01-A",
    name: "Đèn ngủ",
    sortOrder: 0,
  });
  await page.keyboard.press("Escape");
  await create.click();
  await kind.selectOption("ASSET_TYPE");
  await code.fill("DN");
  await kind.selectOption("UOM");
  await expect(code).toHaveCount(0);
  await page.locator('input[name="name"]').fill("Cái");
  await save.click();
  await expect.poll(() => writes.length).toBe(2);
  assert.deepEqual(writes[1].body.fields, {
    kind: "UOM",
    name: "Cái",
    sortOrder: 0,
  });
});

test("An administrator can resend an invitation while the temporary password is still pending", async (t) => {
  const { page, writes } = await openAdmin(t, "account", { temporary: true });
  await page.getByRole("button", { name: "Gửi lại lời mời" }).click();
  await expect(page.getByText(/Đã gửi email/)).toBeVisible();
  assert.deepEqual(writes, [
    {
      path: "/api/v2/invitations/users/2/resend",
      body: { userRowVersion: "v1" },
    },
  ]);
});

for (const conflict of [
  null,
  "ACCOUNT_ALREADY_ACTIVATED",
  "STALE_ROW_VERSION",
]) {
  test(`Temporary password changed while invitation is pending (${conflict ?? "fresh detail"})`, async (t) => {
    const { page, writes } = await openAdmin(t, "account", {
      temporary: !!conflict,
      conflict,
    });
    const resend = page.getByRole("button", { name: "Gửi lại lời mời" });
    if (conflict) {
      await expect(page.getByText(/Chờ gửi email/)).toBeVisible();
      await resend.click();
    }
    await expect(
      page.getByText(/Tài khoản đã được kích hoạt/).first(),
    ).toBeVisible();
    if (conflict === "ACCOUNT_ALREADY_ACTIVATED")
      await expect(page.getByText(/Không cần gửi lại lời mời/)).toBeVisible();
    await expect(resend).toHaveCount(0);
    await expect(
      page.getByText(/Chờ gửi email|EMAIL_UNAVAILABLE|Dữ liệu đã thay đổi/),
    ).toHaveCount(0);
    assert.deepEqual(
      writes,
      conflict
        ? [
            {
              path: "/api/v2/invitations/users/2/resend",
              body: { userRowVersion: "v1" },
            },
          ]
        : [],
    );
  });
}
