import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

const profile = {
  user: { fields: { userId: 1, fullName: "V3 test" } },
  branches: [{ branchId: 1, name: "Chi nhánh", isActive: true }],
  roles: [{ code: "OPERATION_MANAGER", branchId: 1 }],
  memberships: [{ kind: "EMPLOYMENT", branchId: 1, departmentId: 3 }],
  grants: [],
};
async function fixture(component, respond) {
  const bundle = await build({
    stdin: {
      resolveDir: process.cwd(),
      loader: "tsx",
      contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {Auth} from './src/compact/auth';import Form from './src/compact/${component}';createRoot(document.getElementById('root')).render(<Auth><Form branch={1} close={()=>{}} saved={()=>{}}/></Auth>);`,
    },
    bundle: true,
    write: false,
    outfile: "test.js",
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
  });
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({
    headless: true,
    ...(existsSync(edge) ? { executablePath: edge } : {}),
  });
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() =>
    sessionStorage.setItem("hotelops.compact.session", "fixture"),
  );
  await page.route("**/*", async (route) => {
    const req = route.request();
    if (req.resourceType() === "document")
      return route.fulfill({
        contentType: "text/html",
        body: '<html lang="vi"><meta charset="utf-8"><div id="root"></div></html>',
      });
    if (new URL(req.url()).pathname.endsWith("/auth/me"))
      return route.fulfill({ json: profile });
    return respond(route);
  });
  // localhost is a secure context, as required by crypto.randomUUID in the production forms.
  await page.goto("http://localhost:4173");
  await page.addScriptTag({
    content: bundle.outputFiles.find((f) => f.path.endsWith(".js")).text,
  });
  return { browser, page, errors };
}

test("V3 room allocation filters reusable stock and retries an uncertain request with identical key and payload", async () => {
  const writes = [];
  const { browser, page, errors } = await fixture(
    "room-allocation",
    async (route) => {
      const req = route.request();
      if (req.method() === "GET")
        return route.fulfill({
          json: {
            items: [
              { itemId: 8, name: "Khăn tắm", classification: "REUSABLE" },
              { itemId: 9, name: "Dầu gội", classification: "CONSUMABLE" },
            ],
            warehouses: [{ warehouseId: 2, name: "Kho chính" }],
            departments: [{ departmentId: 3, name: "Buồng phòng" }],
            rooms: [
              { roomId: 4, code: "101" },
              { roomId: 5, code: "102" },
            ],
          },
        });
      assert.ok(req.url().endsWith("/documents/room-allocation"));
      writes.push(req.postDataJSON());
      return writes.length === 1
        ? route.fulfill({ status: 503, json: { title: "UNAVAILABLE" } })
        : route.fulfill({
            json: { documentIds: [21, 22], alreadyApplied: true },
          });
    },
  );
  try {
    await expect(
      page.locator('select[name=item] option[value="9"]'),
    ).toHaveCount(0);
    await page.locator("select[name=item]").selectOption("8");
    await page.locator("select[name=warehouse]").selectOption("2");
    await page.locator("select[name=department]").selectOption("3");
    await page.locator("select[name=mode]").selectOption("target");
    await page.locator("input[name=quantity]").fill("3");
    await page
      .getByRole("checkbox", { name: "Phòng 101", exact: true })
      .check();
    await page
      .getByRole("checkbox", { name: "Phòng 102", exact: true })
      .check();
    await page
      .getByRole("button", { name: "Gửi thủ kho duyệt", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Thử lại cùng yêu cầu" }),
    ).toBeEnabled();
    assert.equal(writes.length, 1);
    await expect(page.locator("input[name=quantity]")).toBeDisabled();
    await page.getByRole("button", { name: "Đóng thông báo" }).click();
    await page.getByRole("button", { name: "Thử lại cùng yêu cầu" }).click();
    await expect(
      page.getByRole("link", { name: "Xem yêu cầu 21" }),
    ).toBeVisible();
    assert.equal(writes.length, 2);
    assert.deepEqual(writes[0], writes[1]);
    assert.deepEqual(writes[0].roomIds, [4, 5]);
    assert.equal(writes[0].target, true);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

test("V3 asset registration sends each physical identity and room without a warehouse mutation", async () => {
  const writes = [];
  const { browser, page, errors } = await fixture(
    "asset-bulk-registration",
    async (route) => {
      const req = route.request();
      if (req.method() === "GET") {
        const rows = req.url().includes("catalog/rooms")
          ? [
              { roomId: 4, code: "101", isActive: true },
              { roomId: 5, code: "102", isActive: true },
            ]
          : [
              {
                referenceId: 6,
                kind: "ASSET_TYPE",
                name: "TV",
                isActive: true,
              },
            ];
        return route.fulfill({
          json: {
            items: rows.map((fields) => ({ fields })),
            total: rows.length,
          },
        });
      }
      assert.ok(req.url().endsWith("/assets/register-bulk"));
      writes.push(req.postDataJSON());
      return route.fulfill({ json: { assetIds: [11, 12, 13] } });
    },
  );
  try {
    await expect(page.locator("select[name=type]")).toBeVisible();
    assert.deepEqual(errors, []);
    await page.locator("select[name=type]").selectOption("6");
    await page.getByLabel("Tên thiết bị", { exact: true }).fill("TV thực tế");
    await page
      .getByRole("checkbox", { name: "Phòng 101", exact: true })
      .check();
    await page
      .getByRole("checkbox", { name: "Phòng 102", exact: true })
      .check();
    await page.getByLabel("Mã tài sản tại phòng 101").fill("TV-A\nTV-B");
    await page.getByLabel("Mã tài sản tại phòng 102").fill("TV-C");
    await page
      .getByRole("button", { name: "Xác nhận tài sản thực tế" })
      .click();
    await expect(page.getByRole("status")).toContainText("Đã ghi nhận tài sản");
    assert.equal(writes.length, 1);
    assert.deepEqual(
      writes[0].rooms.map((r) => [r.roomId, r.assets.map((a) => a.assetCode)]),
      [
        [4, ["TV-A", "TV-B"]],
        [5, ["TV-C"]],
      ],
    );
    assert.equal(writes[0].targetQuantity, null);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
