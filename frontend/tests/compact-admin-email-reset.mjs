// Requires the existing Vite server (default: http://127.0.0.1:5173).
// Every API request is intercepted: no real login, database write or email.
import { before, after, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium, expect } from "@playwright/test";

const base = process.env.UX_BASE || "http://127.0.0.1:5173";
const target = {
  userId: 202,
  username: "reset-recipient",
  fullName: "Nhân viên nhận mật khẩu",
  employeeCode: "NV202",
  email: "recipient@example.invalid",
  accountStatus: "ACTIVE",
  employmentStatus: "ACTIVE",
  rowVersion: "AAAAAAAAAAI=",
};
const reason = "Nhân viên yêu cầu đặt lại mật khẩu";
const appPassword = "abcdefghijklmnop";
const adminPassword = "offline-admin-only";
let browser;
before(async () => {
  const executablePath =
    process.env.HOTELOPS_TEST_BROWSER ||
    [
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    ].find(existsSync);
  browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
});
after(async () => browser?.close());

async function scenario(options, run) {
  const context = await browser.newContext({
    viewport: options.viewport || { width: 1440, height: 1000 },
    serviceWorkers: "block",
  });
  const calls = [],
    unexpected = [],
    errors = [];
  const profile = {
    user: {
      fields: { userId: 101, fullName: "Admin hiện tại", email: options.email },
    },
    roles: [{ code: "SYS_ADMIN", branchId: null }],
    grants: ["USER_VIEW", "USER_MANAGE"].map((code) => ({
      code,
      branchId: null,
      dataScope: "ALL",
    })),
    memberships: [],
    branches: [],
    requiresPasswordChange: false,
  };
  await context.addInitScript(() => {
    sessionStorage.setItem(
      "hotelops.compact.session",
      "offline-fixture-session",
    );
  });
  await context.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const method = request.method();
    if (method === "GET" && path === "/api/v2/auth/me")
      return route.fulfill({ json: profile });
    if (method === "GET" && path === "/api/v2/users")
      return route.fulfill({ json: [{ type: "user", fields: target }] });
    if (method === "GET" && path === `/api/v2/users/${target.userId}`)
      return route.fulfill({
        json: {
          user: { type: "user", fields: target },
          roles: [],
          memberships: [],
          emailConfigured: options.emailConfigured ?? true,
          emailSender: "configured-sender@example.invalid",
        },
      });
    if (
      method === "GET" &&
      path === `/api/v2/invitations/users/${target.userId}`
    )
      return route.fulfill({ json: { items: [] } });
    if (method === "GET" && path === "/api/v2/notifications/unread")
      return route.fulfill({ json: { count: 0 } });
    if (path.startsWith("/api/v2/realtime/notifications"))
      return route.fulfill({ status: 503, json: { title: "OFFLINE_FIXTURE" } });
    if (
      method === "POST" &&
      path === `/api/v2/users/${target.userId}/reset-password`
    ) {
      calls.push(request.postDataJSON());
      return route.fulfill(
        options.failFirst && calls.length === 1
          ? { status: 502, json: { title: "PASSWORD_EMAIL_FAILED" } }
          : {
              json: {
                sent: true,
                recipient: target.email,
                requiresPasswordChange: true,
              },
            },
      );
    }
    unexpected.push(`${method} ${path}`);
    return route.fulfill({
      status: 500,
      json: { title: "UNEXPECTED_TEST_REQUEST" },
    });
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  try {
    await page.goto(`${base}/#users`);
    await page
      .getByRole("row")
      .filter({ hasText: target.username })
      .getByRole("button", { name: "Quản lý", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".account-detail-grid")).toBeVisible();
    await dialog
      .getByRole("button", { name: "Đặt lại mật khẩu", exact: true })
      .click();
    await run({ page, dialog, calls });
    assert.deepEqual(
      unexpected,
      [],
      "All API requests must have explicit offline replies",
    );
    assert.deepEqual(errors, [], "No browser exceptions");
  } finally {
    await context.close();
  }
}

async function fillSecrets(dialog) {
  await dialog.getByLabel("Mã xác nhận", { exact: true }).fill(appPassword);
  await dialog
    .getByLabel("Mật khẩu tài khoản admin", { exact: true })
    .fill(adminPassword);
}
const sendButton = (dialog) =>
  dialog.getByRole("button", { name: "Xác nhận và gửi email", exact: true });

for (const [name, email, emailConfigured] of [
  ["Gmail without server SMTP", "current-admin@gmail.com", false],
  [
    "trimmed Google Workspace with server SMTP",
    "  administrator@hotel.example  ",
    true,
  ],
]) {
  test(`reset uses current admin email: ${name}`, async () =>
    scenario({ email, emailConfigured }, async ({ dialog, calls }) => {
      const form = dialog.locator(".account-management-form");
      await expect(form.getByRole("checkbox")).toHaveCount(0);
      await expect(form.locator('[name="gmailAddress"]')).toHaveCount(0);
      await expect(form).not.toContainText("Người gửi mặc định");
      await expect(form).not.toContainText("configured-sender@example.invalid");
      await expect(form).not.toContainText("founder@blackgrid.site");
      await expect(form.locator('input[type="email"]')).toHaveCount(1);
      await expect(
        form.getByLabel("Email người nhận", { exact: true }),
      ).toHaveValue(target.email);
      await expect(
        form.getByLabel("Email người nhận", { exact: true }),
      ).toHaveAttribute("readonly", "");
      await expect(
        form.getByLabel("Mã xác nhận", { exact: true }),
      ).toHaveAttribute("type", "password");
      await expect(
        form.getByLabel("Mã xác nhận", { exact: true }),
      ).toHaveAttribute("required", "");
      await expect(form.locator("#gmail-password-help")).toContainText(
        "16 ký tự",
      );
      await expect(form.locator("#gmail-password-help")).toContainText(
        "không phải mã OTP",
      );
      await dialog
        .getByLabel("Lý do đặt lại mật khẩu", { exact: true })
        .fill(reason);
      await dialog
        .getByLabel("Mật khẩu tài khoản admin", { exact: true })
        .fill(adminPassword);
      await sendButton(dialog).click();
      assert.equal(
        calls.length,
        0,
        "Missing app password must block submission",
      );
      await fillSecrets(dialog);
      await sendButton(dialog).click();
      await expect(dialog.getByRole("status")).toContainText(
        `Đã gửi mật khẩu tạm đến ${target.email}`,
      );
      assert.deepEqual(calls, [
        {
          rowVersion: target.rowVersion,
          adminPassword,
          gmailAddress: email.trim(),
          gmailAppPassword: appPassword,
          reason,
        },
      ]);
      await expect(dialog.locator('input[type="password"]')).toHaveCount(0);
      await dialog
        .getByRole("button", { name: "Đặt lại mật khẩu", exact: true })
        .click();
      await expect(
        dialog.getByLabel("Mã xác nhận", { exact: true }),
      ).toHaveValue("");
      await expect(
        dialog.getByLabel("Mật khẩu tài khoản admin", { exact: true }),
      ).toHaveValue("");
    }));
}

for (const [name, email] of [
  ["missing", null],
  ["blank", "   "],
  ["invalid", "admin-without-email"],
]) {
  test(`${name} current admin email blocks reset despite configured SMTP`, async () =>
    scenario({ email }, async ({ dialog, calls }) => {
      await expect(dialog.getByRole("alert")).toContainText(
        "email Gmail hoặc Google Workspace hợp lệ",
      );
      await fillSecrets(dialog);
      await dialog
        .getByLabel("Lý do đặt lại mật khẩu", { exact: true })
        .fill(reason);
      await expect(sendButton(dialog)).toBeDisabled();
      // Exercise the submit handler too, even if the disabled button is bypassed.
      await dialog.locator("form").evaluate((form) => form.requestSubmit());
      await expect(dialog.getByRole("alert")).toContainText(
        "email Gmail hoặc Google Workspace hợp lệ",
      );
      assert.equal(calls.length, 0);
    }));
}

test("delivery failure clears both secrets, retains reason and allows retry", async () =>
  scenario(
    { email: "admin@hotel.example", failFirst: true },
    async ({ dialog, calls }) => {
      await fillSecrets(dialog);
      await dialog
        .getByLabel("Lý do đặt lại mật khẩu", { exact: true })
        .fill(reason);
      await sendButton(dialog).click();
      await expect(dialog.getByRole("alert")).toContainText(
        "Mật khẩu cũ vẫn được giữ",
      );
      await expect(
        dialog.getByLabel("Mã xác nhận", { exact: true }),
      ).toHaveValue("");
      await expect(
        dialog.getByLabel("Mật khẩu tài khoản admin", { exact: true }),
      ).toHaveValue("");
      await expect(
        dialog.getByLabel("Lý do đặt lại mật khẩu", { exact: true }),
      ).toHaveValue(reason);
      await expect(
        dialog.getByLabel("Email người nhận", { exact: true }),
      ).toHaveValue(target.email);
      assert.equal(calls.length, 1);
      await fillSecrets(dialog);
      await sendButton(dialog).click();
      await expect(dialog.getByRole("status")).toContainText(
        `Đã gửi mật khẩu tạm đến ${target.email}`,
      );
      assert.equal(calls.length, 2);
      assert.deepEqual(calls[1], calls[0]);
      await expect(dialog.locator('input[type="password"]')).toHaveCount(0);
    },
  ));

test("reset form fits a mobile viewport and its submit control remains reachable", async () =>
  scenario(
    { email: "admin@hotel.example", viewport: { width: 375, height: 812 } },
    async ({ page, dialog }) => {
      const box = await dialog.boundingBox();
      assert.ok(box && box.x >= 0 && box.x + box.width <= 376);
      assert.equal(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        true,
      );
      for (const field of [
        "Email người nhận",
        "Mã xác nhận",
        "Mật khẩu tài khoản admin",
        "Lý do đặt lại mật khẩu",
      ]) {
        const bounds = await dialog
          .getByLabel(field, { exact: true })
          .boundingBox();
        assert.ok(
          bounds && bounds.x >= 0 && bounds.x + bounds.width <= 376,
          field,
        );
      }
      await sendButton(dialog).scrollIntoViewIfNeeded();
      await expect(sendButton(dialog)).toBeInViewport();
      await fillSecrets(dialog);
      await dialog
        .getByLabel("Lý do đặt lại mật khẩu", { exact: true })
        .fill(reason);
      await sendButton(dialog).click();
      await expect(dialog.getByRole("status")).toContainText(
        `Đã gửi mật khẩu tạm đến ${target.email}`,
      );
    },
  ));
