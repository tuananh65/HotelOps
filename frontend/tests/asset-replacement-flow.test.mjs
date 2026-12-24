import test from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

test("OM approves without reason then confirms installed replacement before submitting", async () => {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {ReplacementPanel} from './src/compact/asset-replacement';createRoot(document.getElementById('root')).render(<ReplacementPanel id={7} showHistory installation={location.hash==='#install'}/>);`,
    },
    bundle: true,
    write: false,
    outfile: "test.js",
    format: "iife",
    jsx: "automatic",
  });
  const browser = await chromium.launch({
    executablePath:
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: true,
  });
  try {
    const page = await browser.newPage();
    const writes = [];
    let install = false;
    await page.route("**/*", (route) => {
      if (route.request().resourceType() === "document")
        return route.fulfill({
          contentType: "text/html",
          body: '<html lang="vi"><meta charset="utf-8"><div id="root"></div></html>',
        });
      if (route.request().method() === "POST") {
        writes.push({
          url: route.request().url(),
          body: route.request().postDataJSON(),
        });
        if (writes.length === 2) return route.abort();
        return route.fulfill({ json: {} });
      }
      return route.fulfill({
        json: {
          rowVersion: "v1",
          assetRowVersion: install ? "asset-v1" : null,
          state: install ? "REPLACEMENT_APPROVED" : "REPLACEMENT_CONFIRMED",
          history: writes.length < 3 ? [] : [{
            eventType: "REPLACEMENT_INSTALLED",
            snapshotJson: JSON.stringify({
              SupplierName: writes[2].body.supplierName,
              PurchaseDocumentNumber: writes[2].body.purchaseDocumentNumber,
              PurchaseCostVnd: writes[2].body.purchaseCostVnd,
              AssetRowVersion: "asset-v1",
              PreviousSerialNumber: "AC-100",
              SerialNumber: writes[2].body.serialNumber,
            }),
          }],
          canDecide: !install,
          canInstall: install && writes.length < 3,
          replacementAssets: [
            { assetId: 8, name: "Điều hòa mới", assetCode: "AC-NEW" },
          ],
        },
      });
    });
    await page.goto("https://replacement.test");
    await page.addScriptTag({
      content: bundle.outputFiles.find((f) => f.path.endsWith(".js")).text,
    });
    await page.getByRole("button", { name: "Đồng ý thay mới" }).click();
    assert.equal(writes.length, 0);
    await page.getByRole("button", { name: "Xác nhận duyệt mua" }).click();
    await expect(page).toHaveURL(/#assets\?replacement=7$/);
    assert.equal(writes[0].body.reason, null);
    assert.equal(writes[0].body.purchaseCostVnd, undefined);
    install = true;
    await page.goto("https://replacement.test/#install");
    await page.reload();
    await page.addScriptTag({
      content: bundle.outputFiles.find((f) => f.path.endsWith(".js")).text,
    });
    assert.equal(await page.getByRole("combobox").count(), 0);
    await page.getByRole("button", { name: "Xác nhận đã thay và gửi kiểm tra" }).click();
    assert.equal(writes.length, 1);
    await page.getByLabel("Số máy mới").fill("  AC-104  ");
    await page.getByLabel("Bảo hành đến").fill("2029-03-12");
    await page.getByLabel(/Ghi chú lắp đặt/).fill("Đã lắp thiết bị tại phòng");
    const confirm = page.getByRole("button", { name: "Xác nhận đã thay và gửi kiểm tra" });
    await page.getByLabel("Nhà cung cấp").fill("  Điện máy An  ");
    await page.getByLabel("Chi phí mua (VND)").fill("5700000");
    await confirm.click();
    assert.equal(writes.length, 1);
    await page.getByLabel("Mã hoặc số chứng từ mua").fill("  HD-104  ");
    for (const cost of ["0", "-5", "7.5"]) {
      await page.getByLabel("Chi phí mua (VND)").fill(cost);
      await confirm.click();
      assert.equal(writes.length, 1);
    }
    await page.getByLabel("Chi phí mua (VND)").fill("5700000");
    await page
      .getByRole("button", { name: "Xác nhận đã thay và gửi kiểm tra" })
      .click();
    await expect.poll(() => writes.length).toBe(2);
    assert.equal(writes[1].body.replacementAssetId, null);
    assert.equal(writes[1].body.serialNumber, "AC-104");
    assert.equal(writes[1].body.warrantyUntil, "2029-03-12");
    assert.equal(writes[1].body.assetRowVersion, "asset-v1");
    assert.equal(writes[1].body.supplierName, "Điện máy An");
    assert.equal(writes[1].body.purchaseDocumentNumber, "HD-104");
    assert.equal(writes[1].body.purchaseCostVnd, 5700000);
    assert.equal(writes[1].body.reason, "Đã lắp thiết bị tại phòng");
    assert.ok(writes[1].url.endsWith("/install"));
    await expect(page.getByLabel("Nhà cung cấp")).toBeDisabled();
    await page.getByRole("button", { name: "Thử lại xác nhận lắp đặt" }).click();
    await expect(page.getByText(/Chứng từ mua: HD-104/)).toBeVisible();
    assert.deepEqual(writes[2], writes[1]);
    await expect(page.getByText(/Chi phí: 5.700.000 VND/)).toBeVisible();
    await expect(page.getByText(/AC-100 → AC-104/)).toBeVisible();
  } finally {
    await browser.close();
  }
});
