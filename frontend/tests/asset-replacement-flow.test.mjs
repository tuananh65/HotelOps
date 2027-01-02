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
              SupplierName: "Điện máy An",
              PurchaseDocumentNumber: "HD-104",
              PurchaseCostVnd: 5700000,
              AssetRowVersion: "asset-v1",
              PreviousSerialNumber: "AC-100",
              SerialNumber: "AC-104",
            }),
          }],
          assetNames: ["Quạt", "Tủ lạnh"],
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
    await expect(page.getByText("Thiết bị cần thay: Quạt, Tủ lạnh")).toBeVisible();
    // Purchase details are not asked for at this step.
    assert.equal(await page.locator("input, textarea").count(), 0);
    await page
      .getByRole("button", { name: "Xác nhận đã thay và gửi kiểm tra" })
      .click();
    await expect.poll(() => writes.length).toBe(2);
    assert.equal(writes[1].body.replacementAssetId, null);
    assert.equal(writes[1].body.assetRowVersion, "asset-v1");
    assert.ok(!("supplierName" in writes[1].body));
    assert.equal(writes[1].body.reason, null);
    assert.ok(writes[1].url.endsWith("/install"));
    await page.getByRole("button", { name: "Thử lại xác nhận lắp đặt" }).click();
    await expect(page.getByText(/Chứng từ mua: HD-104/)).toBeVisible();
    assert.deepEqual(writes[2], writes[1]);
    await expect(page.getByText(/Chi phí: 5.700.000 VND/)).toBeVisible();
    await expect(page.getByText(/AC-100 → AC-104/)).toBeVisible();
  } finally {
    await browser.close();
  }
});
