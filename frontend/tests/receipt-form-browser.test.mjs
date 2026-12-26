import test from "node:test";
import { captureScreenshot } from "./browser-artifacts.mjs";
import assert from "node:assert/strict";

import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

const items = [
  { itemId: 1, code: "SOAP", name: "Xà phòng", baseUnitId: 11 },
  { itemId: 2, code: "TOWEL", name: "Khăn tắm", baseUnitId: 12 },
];
const references = [
  { referenceId: 11, name: "Chai" },
  { referenceId: 12, name: "Cái" },
];
async function openForm(legacy = false, failAfter = 0) {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `import React from "react";import {createRoot} from "react-dom/client";
      import "./src/compact/compact.css";import "./src/compact/task-ux.css";import "./src/compact/inventory.css";import "./src/compact/responsive.css";
      import Form from "./src/compact/${legacy ? "receipt-material-picker" : "receipt-create-form"}";
      import {Dialog} from "./src/compact/ui";
      window.saved=[];window.receiptClosed=0;window.changed=0;
      const props=${JSON.stringify({ items, references })};
      createRoot(document.getElementById("root")).render(${
        legacy
          ? '<Form {...props} doc={{documentId:7,rowVersion:"v1"}} existing={[]} close={()=>window.receiptClosed++} changed={()=>window.changed++}/>'
          : '<Dialog title="Tạo phiếu nhập" close={()=>window.receiptClosed++}><Form branchId={1} options={{...props,warehouses:[{warehouseId:9,name:"Kho chính"}]}} pending={false} cancel={()=>window.receiptClosed++} submit={async(path,body)=>{window.saved.push({path,body});await new Promise(resolve=>setTimeout(resolve,100));}}/></Dialog>'
      });`,
    },
    bundle: true,
    write: false,
    outfile: "receipt-test.js",
    format: "iife",
    jsx: "automatic",
    external: ["/login-background.jpeg"],
    define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
  });
  const browser = await chromium.launch({ channel: "msedge", headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  const errors = [],
    writes = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", async (route) => {
    if (route.request().resourceType() === "document")
      return route.fulfill({
        contentType: "text/html",
        body: '<html lang="vi"><meta charset="utf-8"><div id="root"></div></html>',
      });
    if (
      route.request().method() === "POST" &&
      new URL(route.request().url()).pathname === "/api/v2/documents/7/lines"
    ) {
      const body = route.request().postDataJSON();
      writes.push(body);
      if (failAfter && writes.length > failAfter)
        return route.fulfill({
          status: 409,
          json: { title: "ROW_VERSION_CONFLICT" },
        });
      return route.fulfill({
        json: {
          document: { fields: { rowVersion: "v" + (writes.length + 1) } },
        },
      });
    }
    return route.abort();
  });
  await page.goto("http://localhost:4173");
  for (const file of bundle.outputFiles) {
    if (file.path.endsWith(".css"))
      await page.addStyleTag({ content: file.text });
  }
  await page.addScriptTag({
    content: bundle.outputFiles.find((file) => file.path.endsWith(".js")).text,
  });
  await expect(
    page.getByRole("button", { name: "Nhập Excel .xlsx" }),
  ).toBeVisible();
  return { browser, page, errors, writes };
}

test("single receipt form supports compact checklist, filtering and exact submission", async () => {
  const { browser, page, errors } = await openForm();
  try {
    await expect(page.locator("form")).toHaveCount(1);
    const submit = page.getByRole("button", { name: "Lưu phiếu nhập" });
    await expect(submit).toBeDisabled();
    await page.getByLabel("Chọn Xà phòng", { exact: true }).check();
    await page.getByRole("button", { name: "Tăng số lượng Xà phòng" }).click();
    await expect(
      page.getByLabel("Số lượng Xà phòng", { exact: true }),
    ).toHaveValue("2");
    await page.getByRole("button", { name: "Giảm số lượng Xà phòng" }).click();
    await page.getByLabel("Số lượng Xà phòng", { exact: true }).fill("0");
    await expect(submit).toBeDisabled();
    await page.getByLabel("Số lượng Xà phòng", { exact: true }).fill("2.5");
    await page
      .getByLabel("Hạn sử dụng Xà phòng", { exact: true })
      .fill("2027-12-24");
    await page.getByLabel("Tìm vật tư", { exact: true }).fill("khan tam");
    await expect(
      page.getByLabel("Chọn Khăn tắm", { exact: true }),
    ).toBeVisible();
    await expect(page.getByLabel("Chọn Xà phòng", { exact: true })).toHaveCount(
      0,
    );
    await page.getByLabel("Tìm vật tư", { exact: true }).fill("");
    await expect(
      page.getByLabel("Số lượng Xà phòng", { exact: true }),
    ).toHaveValue("2.5");
    await page
      .getByLabel("Nhà cung cấp", { exact: true })
      .fill("Nhà cung cấp kiểm thử");
    await page
      .getByLabel("Số phiếu giao (lưu trong ghi chú)", { exact: true })
      .fill("G-01");
    await page.getByLabel("Ghi chú", { exact: true }).fill("Đã kiểm đếm");
    await submit.click();
    const saved = await page.evaluate(() => window.saved);
    assert.equal(saved.length, 1);
    assert.equal(saved[0].path, "documents/receipts");
    assert.deepEqual(saved[0].body.lines, [
      { itemId: 1, unitId: 11, quantity: 2.5, expiresOn: "2027-12-24" },
    ]);
    assert.equal(saved[0].body.branchId, 1);
    assert.equal(saved[0].body.destinationWarehouseId, 9);
    assert.equal(saved[0].body.reason, "Phiếu giao: G-01\nĐã kiểm đếm");
    assert.match(saved[0].body.operationKey, /^[0-9a-f-]{36}$/);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test("receipt checklist fits desktop, tablet and phone without horizontal clipping", async () => {
  const { browser, page, errors } = await openForm();
  try {
    await page.getByLabel("Chọn Xà phòng", { exact: true }).check();
    await page.getByLabel("Chọn Khăn tắm", { exact: true }).check();
    await page.getByLabel("Hạn sử dụng Xà phòng").fill("2027-12-24");
    const table = page.locator(".receipt-table-scroll");
    for (const width of [1440, 768, 375, 320]) {
      await page.setViewportSize({ width, height: width <= 375 ? 568 : 1000 });
      await table.scrollIntoViewIfNeeded();
      await expect(
        page.getByLabel("Số lượng Xà phòng", { exact: true }),
      ).toBeVisible();
      const dimensions = await page.evaluate(() => {
        const dialog = document.querySelector("dialog");
        const checkbox = document.querySelector(
          '.receipt-materials input[type="checkbox"]',
        );
        const table = document.querySelector(".receipt-table-scroll");
        return {
          pageOverflow: document.documentElement.scrollWidth > innerWidth,
          dialogOverflow: dialog.scrollWidth > dialog.clientWidth,
          tableOverflow: table.scrollWidth > table.clientWidth,
          checkboxWidth: checkbox.getBoundingClientRect().width,
          checkboxHeight: checkbox.getBoundingClientRect().height,
        };
      });
      assert.equal(dimensions.pageOverflow, false, "page overflow at " + width);
      assert.equal(
        dimensions.dialogOverflow,
        false,
        "dialog overflow at " + width,
      );
      assert.equal(
        dimensions.tableOverflow,
        false,
        "table overflow at " + width,
      );
      assert.equal(dimensions.checkboxWidth, 16);
      assert.equal(dimensions.checkboxHeight, 16);
      if (width <= 375) {
        const row = table.getByRole("row").filter({ hasText: "Xà phòng" });
        const quantity = await row.getByRole("spinbutton").boundingBox();
        const expiry = await row
          .getByLabel("Hạn sử dụng Xà phòng")
          .boundingBox();
        assert.equal(quantity.y, expiry.y, "quantity and expiry share a row");
        assert.ok(quantity.width >= 40, "quantity has room for direct input");
        const buttons = await row.getByRole("button").all();
        assert.equal(buttons.length, 2);
        for (const button of buttons) {
          const box = await button.boundingBox();
          assert.ok(box.width >= 44 && box.height >= 44);
          assert.ok(box.x + box.width <= expiry.x);
        }
        assert.ok(
          await table.evaluate((el) => el.scrollHeight <= el.clientHeight),
          "two selected materials fit without scrolling at " + width,
        );
      }
      await captureScreenshot(page, `hotelops-receipt-${width}.png`);
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test("invalid file leaves selected materials intact and makes no write", async () => {
  const { browser, page, errors } = await openForm();
  try {
    await page.getByLabel("Chọn Xà phòng", { exact: true }).check();
    await page.getByLabel("Tệp Excel nhập kho").setInputFiles({
      name: "sai.csv",
      mimeType: "text/csv",
      buffer: Buffer.from("Mã vật tư,Số lượng"),
    });
    await expect(page.getByRole("alert")).toContainText(
      "Chỉ nhận tệp Excel .xlsx",
    );
    await expect(
      page.getByLabel("Chọn Xà phòng", { exact: true }),
    ).toBeChecked();
    assert.equal(await page.evaluate(() => window.saved.length), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test("legacy draft preserves per-line API and advances rowVersion", async () => {
  const { browser, page, errors, writes } = await openForm(true);
  try {
    await page.getByLabel("Chọn Xà phòng", { exact: true }).check();
    await page.getByLabel("Chọn Khăn tắm", { exact: true }).check();
    await page
      .getByRole("button", { name: "Thêm 2 vật tư", exact: true })
      .click();
    await expect.poll(() => writes.length).toBe(2);
    assert.equal(writes[0].rowVersion, "v1");
    assert.equal(writes[1].rowVersion, "v2");
    assert.equal(writes[0].unitCost, null);
    assert.equal(writes[0].sourceLineId, null);
    await expect.poll(() => page.evaluate(() => window.receiptClosed)).toBe(1);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test("legacy partial save locks retries and retains the confirmed saved line", async () => {
  const { browser, page, errors, writes } = await openForm(true, 1);
  try {
    await page.getByLabel("Chọn Xà phòng", { exact: true }).check();
    await page.getByLabel("Chọn Khăn tắm", { exact: true }).check();
    await page
      .getByRole("button", { name: "Thêm 2 vật tư", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText(
      "Những dòng đã lưu được giữ lại",
    );
    await expect(
      page.getByRole("button", { name: "Thêm 1 vật tư", exact: true }),
    ).toBeDisabled();
    await expect(page.getByLabel("Chọn Xà phòng", { exact: true })).toHaveCount(
      0,
    );
    assert.equal(writes.length, 2);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test("real Excel upload previews row errors, allows correction and submits only after review", async () => {
  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Nhập kho");
  sheet.addRow(["Mã vật tư", "Tên vật tư", "Số lượng", "Hạn sử dụng"]);
  sheet.addRow(["SOAP", "", 0, "31/02/2027"]);
  sheet.addRow(["TOWEL", "", 3, new Date("2027-12-24T00:00:00Z")]);
  const { browser, page, errors } = await openForm();
  try {
    await page.getByLabel("Tệp Excel nhập kho").setInputFiles({
      name: "nhap-kho.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from(await workbook.xlsx.writeBuffer()),
    });
    await expect(
      page.getByRole("region", { name: "Xem trước Excel" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Áp dụng 2 dòng" }),
    ).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Lưu phiếu nhập" }),
    ).toBeDisabled();
    await expect(page.getByText("2 dòng · 1 dòng cần sửa")).toBeVisible();
    await page.setViewportSize({ width: 375, height: 1000 });
    assert.equal(
      await page
        .locator("dialog")
        .evaluate((dialog) => dialog.scrollWidth > dialog.clientWidth),
      false,
    );
    await page.getByLabel("Số lượng dòng 2", { exact: true }).fill("2.5");
    await page
      .getByLabel("Hạn sử dụng dòng 2", { exact: true })
      .fill("29/02/2028");
    await expect(page.getByText("2 dòng · 0 dòng cần sửa")).toBeVisible();
    await page.getByRole("button", { name: "Áp dụng 2 dòng" }).click();
    await expect(
      page.getByLabel("Số lượng Xà phòng", { exact: true }),
    ).toHaveValue("2.5");
    await expect(
      page.getByLabel("Hạn sử dụng Xà phòng", { exact: true }),
    ).toHaveValue("2028-02-29");
    assert.equal(await page.evaluate(() => window.saved.length), 0);
    await page.getByRole("button", { name: "Lưu phiếu nhập" }).click();
    const saved = await page.evaluate(() => window.saved);
    assert.equal(saved.length, 1);
    assert.deepEqual(saved[0].body.lines, [
      { itemId: 1, unitId: 11, quantity: 2.5, expiresOn: "2028-02-29" },
      { itemId: 2, unitId: 12, quantity: 3, expiresOn: "2027-12-24" },
    ]);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test("corrupt xlsx preserves the checklist and releases the submit lock", async () => {
  const { browser, page, errors } = await openForm();
  try {
    await page.getByLabel("Chọn Xà phòng", { exact: true }).check();
    await page.getByLabel("Tệp Excel nhập kho").setInputFiles({
      name: "loi.xlsx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from("not a workbook"),
    });
    await expect(page.getByRole("alert")).toContainText(
      "Không đọc được tệp .xlsx",
    );
    await expect(
      page.getByLabel("Chọn Xà phòng", { exact: true }),
    ).toBeChecked();
    await expect(
      page.getByRole("button", { name: "Lưu phiếu nhập" }),
    ).toBeEnabled();
    assert.equal(await page.evaluate(() => window.saved.length), 0);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
