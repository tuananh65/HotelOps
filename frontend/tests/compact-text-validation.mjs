import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const base = process.env.UX_BASE || "http://127.0.0.1:5173";
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_PATH ||
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
const errors = [];
const writes = [];
const validation = (input) =>
  input.evaluate((element) => element.validationMessage);
try {
  const context = await browser.newContext({ locale: "en-US" });
  await context.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "fixture"),
  );
  await context.route("**/api/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname.replace("/api/v2/", "");
    if (path.includes("negotiate"))
      return route.fulfill({ status: 503, json: {} });
    if (request.method() !== "GET") {
      writes.push({ path, body: request.postDataJSON() });
      return route.fulfill({ status: 200, json: {} });
    }
    let json = { items: [], total: 0 };
    if (path === "auth/me")
      json = {
        user: { fields: { userId: 1, fullName: "Trưởng bộ phận" } },
        branches: [{ branchId: 1, name: "Chi nhánh A" }],
        roles: [{ code: "DEPT_MANAGER", name: "Trưởng bộ phận", branchId: 1 }],
        memberships: [],
        requiresPasswordChange: false,
        grants: [{ code: "SHIFT_MANAGE", branchId: 1, dataScope: "BRANCH" }],
      };
    else if (path === "workday")
      json = {
        weekStart: "2026-12-07",
        today: "2026-12-10",
        currentMinute: 360,
        canManage: true,
        active: null,
        shifts: [
          {
            shiftId: 10,
            departmentId: 1,
            department: "Buồng phòng",
            roleId: 2,
            role: "Nhân viên",
            name: "Ca sáng",
            startMinute: 480,
            endMinute: 960,
            capacity: 3,
            isActive: true,
          },
        ],
        assignments: [
          {
            assignmentId: 7,
            shiftId: 10,
            workDate: "2026-12-10",
            fullName: "Trần An",
            status: "PLANNED",
            rowVersion: "AAAAAAAAAAE=",
          },
        ],
      };
    else if (path === "workday/calendar") json = { markers: [] };
    else if (path.endsWith("/history")) json = [];
    await route.fulfill({ status: 200, json });
  });
  const page = await context.newPage();
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}/#workday`);
  await expect(page.locator(".shift-person")).toBeVisible({ timeout: 30000 });
  await page.locator(".shift-person").click();
  const reason = page.getByLabel("Lý do hủy ca");
  const cancel = page.getByRole("button", {
    name: "Hủy phân công",
    exact: true,
  });
  await cancel.click();
  assert.equal(
    await validation(reason),
    "Vui lòng nhập hoặc chọn thông tin này.",
  );
  assert.equal(writes.length, 0);
  await reason.fill("   ");
  await cancel.click();
  assert.equal(
    await validation(reason),
    "Vui lòng nhập hoặc chọn thông tin này.",
  );
  assert.equal(writes.length, 0);
  await reason.fill("Hủy");
  assert.equal(await validation(reason), "");
  await cancel.click();
  await expect.poll(() => writes.length).toBe(1);
  assert.equal(writes[0].path, "workday/assignments/7/cancel");
  assert.equal(writes[0].body.reason, "Hủy");
  assert.equal(writes[0].body.rowVersion, "AAAAAAAAAAE=");
  assert.ok(writes[0].body.operationKey);

  await page.goto(`${base}/tests/fixtures/compact-validation.html`);
  const save = page.getByRole("button", { name: "Lưu", exact: true });
  await expect(save).toBeVisible({ timeout: 30000 });
  const name = page.getByLabel("Tên", { exact: true });
  await name.fill("A");
  const email = page.getByLabel("Email", { exact: true });
  await email.fill("sai-email");
  await save.click();
  assert.equal(await validation(email), "Địa chỉ email không hợp lệ.");
  await email.fill("test@example.com");
  assert.equal(await validation(email), "");
  const quantity = page.getByLabel("Số lượng", { exact: true });
  for (const [value, message] of [
    ["0", "Giá trị phải từ 1 trở lên."],
    ["11", "Giá trị không được vượt quá 10."],
    ["1.5", "Vui lòng nhập số hợp lệ."],
  ]) {
    await quantity.fill(value);
    await save.click();
    assert.equal(await validation(quantity), message);
  }
  await quantity.fill("2");
  assert.equal(await validation(quantity), "");
  const code = page.getByLabel("Mã", { exact: true });
  await code.fill("123");
  await save.click();
  assert.equal(
    await validation(code),
    "Thông tin không đúng định dạng yêu cầu.",
  );
  await code.fill("ABC");
  const choice = page.getByRole("combobox", { name: "Lựa chọn", exact: true });
  await choice.selectOption("");
  await save.click();
  assert.equal(
    await validation(choice),
    "Vui lòng nhập hoặc chọn thông tin này.",
  );
  await choice.selectOption("ok");
  assert.equal(await validation(choice), "");
  await save.click();
  await expect(page.getByLabel("Số lần gửi")).toHaveText("1");
  // Programmatic defaults may have no input/change event; submit still rejects whitespace.
  await name.evaluate((element) => {
    element.value = "   ";
  });
  await save.click();
  assert.equal(
    await validation(name),
    "Vui lòng nhập hoặc chọn thông tin này.",
  );
  await expect(page.getByLabel("Số lần gửi")).toHaveText("1");
  await name.fill("B");
  await save.click();
  await expect(page.getByLabel("Số lần gửi")).toHaveText("2");

  // Inspection feedback becomes optional when switching from fail to pass.
  const result = page.locator('select[name="result"]');
  const note = page.getByLabel("Ghi chú", { exact: true });
  await result.selectOption("FAIL");
  await note.fill("   ");
  await save.click();
  assert.equal(
    await validation(note),
    "Vui lòng nhập hoặc chọn thông tin này.",
  );
  await expect(page.getByLabel("Số lần gửi")).toHaveText("2");
  await result.selectOption("PASS");
  await save.click();
  await expect(page.getByLabel("Số lần gửi")).toHaveText("3");
  assert.equal(await validation(note), "");
  await result.selectOption("FAIL");
  await save.click();
  await expect(page.getByLabel("Số lần gửi")).toHaveText("3");
  assert.equal(
    await validation(note),
    "Vui lòng nhập hoặc chọn thông tin này.",
  );
  await note.fill("X");
  await save.click();
  await expect(page.getByLabel("Số lần gửi")).toHaveText("4");

  await page.goto(`${base}/#setup-password?token=${"a".repeat(64)}`);
  const password = page.getByLabel("Mật khẩu mới", { exact: true });
  await expect(password).toHaveAttribute("minlength", "8");
  await expect(password).toHaveAttribute("maxlength", "128");
  await password.pressSequentially("Aa1!");
  await page.getByLabel("Nhập lại mật khẩu").fill("Aa1!");
  await page.getByRole("button", { name: "Lưu mật khẩu", exact: true }).click();
  assert.equal(await validation(password), "Vui lòng nhập ít nhất 8 ký tự.");
  assert.equal(writes.length, 1);
  await password.fill("Aa1!abcd");
  assert.equal(await validation(password), "");
  assert.deepEqual(errors, []);
  console.log(
    "PASS: Hủy reaches intercepted API; required/nonblank, email, number, pattern, select feedback Vietnamese in en-US; input/change clears stale errors; setup password minimum retained.",
  );
} finally {
  await browser.close();
}
