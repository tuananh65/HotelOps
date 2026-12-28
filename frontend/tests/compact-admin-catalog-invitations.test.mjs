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
      import Admin from "./src/compact/admin";
      import HotelWorkspace from "./src/compact/hotel-workspace";
      import SchedulingStaff from "./src/compact/scheduling-staff";
      import "./src/compact/compact.css";
      import "./src/compact/task-ux.css";
      import "./src/compact/responsive.css";
      const views = {
        "#catalog": <Catalog mode="settings" resourceOverride="references" />,
        "#roles": <Catalog mode="settings" resourceOverride="roles" />,
        "#branches": <HotelWorkspace />,
        "#users": <Admin />,
        "#staff": <SchedulingStaff />,
      };
      createRoot(document.getElementById("root")).render(<Auth>
        <div className="app-shell">
          <aside className="sidebar" />
          <div className="workspace">
            <header className="topbar topbar-page" />
            <main>
              {views[location.hash] ??
                <AccountManagement user={{userId: 2}} changed={() => {}} close={() => {}} />}
            </main>
          </div>
        </div>
      </Auth>);
    `,
  },
  bundle: true,
  write: false,
  outfile: "test.js",
  jsx: "automatic",
  external: ["/login-background.jpeg"],
  define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
});

async function openAdmin(
  t,
  view,
  { temporary = false, conflict, data = {} } = {},
) {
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
    if (path === "/login-background.jpeg")
      return route.fulfill({ path: "public/login-background.jpeg" });
    if (path === "/api/v2/auth/me")
      return route.fulfill({
        json: {
          user: { fields: { userId: 1 } },
          branches: [{ branchId: 1, name: "Chi nhánh A" }],
          memberships: [],
          roles:
            view === "staff"
              ? [{ code: "OPERATION_MANAGER", branchId: 1 }]
              : [{ code: "SYS_ADMIN", branchId: null }],
          grants:
            view === "staff"
              ? [{ code: "SHIFT_MANAGE", branchId: 1, dataScope: "BRANCH" }]
              : [
                  "MASTER_DATA_MANAGE",
                  "USER_MANAGE",
                  "USER_VIEW",
                  "ROLE_MANAGE",
                ].map((code) => ({ code, branchId: null, dataScope: "ALL" })),
        },
      });
    if (request.method() !== "GET")
      writes.push({ path, body: request.postDataJSON() });
    if (Object.hasOwn(data, path)) return route.fulfill({ json: data[path] });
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
  await page.addStyleTag({
    content: bundle.outputFiles.find((file) => file.path.endsWith(".css")).text,
  });
  await page.addScriptTag({
    content: bundle.outputFiles.find((file) => file.path.endsWith(".js")).text,
  });
  return { page, writes };
}

async function checkLayout(page, selector) {
  for (const width of [1366, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(page.locator(selector).first()).toBeVisible();
    const overflow = await page
      .locator(selector)
      .evaluateAll((elements) =>
        elements
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => [el.className, el.scrollWidth, el.clientWidth]),
      );
    assert.deepEqual(overflow, [], `Horizontal overflow at ${width}px`);
  }
}

const employee = {
  userId: 2,
  employeeCode: "NV02",
  username: "nv02",
  fullName: "Nguyễn Thị Thanh Hương",
  email: "nguyenthithanhhuong@example.test",
  accountStatus: "ACTIVE",
  employmentStatus: "ACTIVE",
};
const role = { roleId: 3, name: "Lễ tân", code: "RECEPTION", isActive: true };
const roles = { items: [{ fields: role }], total: 1 };

test("Account cards and role assignment fit the available width", async (t) => {
  const { page } = await openAdmin(t, "users", {
    data: {
      "/api/v2/users": [{ fields: { ...employee, roles: [role] } }],
      "/api/v2/users/2": {
        user: { fields: employee },
        roles: [],
        memberships: [],
      },
      "/api/v2/invitations/users/2": { items: [] },
      "/api/v2/catalog/roles": roles,
    },
  });
  const row = page.locator("tbody tr").filter({ hasText: employee.fullName });
  await expect(row.getByRole("switch")).toBeChecked();
  await checkLayout(page, "html, .table-scroll, tbody tr");
  const filters = await page.locator(".account-filter-panel").boundingBox();
  const name = await row.getByText(employee.fullName).boundingBox();
  assert(name.y >= filters.y + filters.height);
  await expect(row).toHaveCSS("display", "block");
  await expect(row.getByText("Hoạt động")).toBeVisible();
  await row.getByRole("button", { name: "Quản lý" }).click();
  const assign = page.getByRole("button", { name: "Gán vai trò" });
  await expect(assign).toBeVisible();
  await checkLayout(page, "dialog, .account-management-actions");
  await assign.click();
  await page.locator('select[name="roleId"]').selectOption("3");
  await checkLayout(page, "dialog, .account-management-form");
});

test("Staff cards show shift status and the detail dialog navigates weeks", async (t) => {
  const { page } = await openAdmin(t, "staff", {
    data: {
      "/api/v2/workday/personnel": [true, false].map((working, index) => ({
        ...employee,
        userId: index + 2,
        roles: [role.name],
        department: "Tiền sảnh",
        working,
      })),
      "/api/v2/workday": { assignments: [] },
    },
  });
  const rows = page.locator("tbody tr");
  await expect(rows.first()).toContainText("Đang trong ca");
  await expect(rows.last()).toContainText("Không trong ca");
  await checkLayout(page, "html, .table-scroll, tbody tr");
  await expect(rows.first()).toHaveCSS("display", "block");
  await rows
    .first()
    .getByRole("button", { name: "Thông tin chi tiết" })
    .click();
  const date = page.getByLabel("Ngày trong tuần");
  const today = await date.inputValue();
  await checkLayout(page, "dialog, .workday-controls");
  for (const [name, offset] of [
    ["Tuần trước", -7],
    ["Tuần này", 0],
    ["Tuần sau", 7],
  ]) {
    const button = page.getByRole("button", { name });
    await expect(button).toHaveCSS("background-color", "rgb(22, 113, 61)");
    await button.click();
    const expected = new Date(today);
    expected.setUTCDate(expected.getUTCDate() + offset);
    await expect(date).toHaveValue(expected.toISOString().slice(0, 10));
  }
});

test("Roles distinguish create and edit and keep permissions and scopes together", async (t) => {
  const { page, writes } = await openAdmin(t, "roles", {
    data: {
      "/api/v2/catalog/roles": roles,
      "/api/v2/catalog/permissions": {
        items: [{ fields: { permissionId: 5, code: "MASTER_DATA_MANAGE" } }],
      },
      "/api/v2/users/roles/3/permissions": { permissions: [] },
    },
  });
  await page.getByRole("button", { name: "+ Thêm vai trò" }).click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("button", { name: "Thêm vai trò" }),
  ).toBeEnabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Chỉnh sửa" }).click();
  await expect(
    dialog.getByRole("button", { name: "Lưu thay đổi" }),
  ).toBeEnabled();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Phân quyền" }).click();
  const scope = dialog.getByRole("combobox", { name: /Phạm vi/ });
  await expect(scope).toBeVisible();
  await checkLayout(page, "dialog, dialog .table-scroll, dialog tbody tr");
  const description = await dialog.locator("td small").boundingBox();
  assert((await scope.boundingBox()).y >= description.y + description.height);
  await dialog.getByRole("checkbox").check();
  await scope.selectOption("OWN");
  await dialog.getByRole("button", { name: "Lưu phân quyền" }).click();
  await expect(dialog).toHaveCount(0);
  assert.deepEqual(writes, [
    {
      path: "/api/v2/users/roles/3/permissions",
      body: [{ permissionId: 5, dataScope: "OWN" }],
    },
  ]);
});

test("Branch creation uses one label for the action, dialog and submit button", async (t) => {
  const { page } = await openAdmin(t, "branches", {
    data: { "/api/v2/catalog/branches": { items: [], total: 0 } },
  });
  await page.getByRole("button", { name: "+ Thêm chi nhánh" }).click();
  const dialog = page.getByRole("dialog", { name: "Thêm chi nhánh" });
  await expect(
    dialog.getByRole("button", { name: "Thêm chi nhánh" }),
  ).toBeEnabled();
});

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
