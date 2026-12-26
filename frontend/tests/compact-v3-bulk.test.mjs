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
  await page.addStyleTag({ path: "src/compact/compact.css" });
  for (const file of bundle.outputFiles.filter((f) => f.path.endsWith(".css"))) {
    await page.addStyleTag({ content: file.text });
  }
  await page.addScriptTag({
    content: bundle.outputFiles.find((f) => f.path.endsWith(".js")).text,
  });
  return { browser, page, errors };
}

test("Room allocation keeps compact checkboxes with tappable room labels on mobile and desktop", async () => {
  const { browser, page, errors } = await fixture("room-allocation", (route) =>
    route.fulfill({
      json: {
        items: [],
        warehouses: [],
        departments: [],
        rooms: ["101", "102", "103", "104"].map((code, roomId) => ({ code, roomId: roomId + 1 })),
      },
    }),
  );
  try {
    const first = page.getByRole("checkbox", { name: "Phòng 101" });
    const labels = page.locator('label:has(input[type="checkbox"])');
    await expect(labels).toHaveCount(4);
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 810 });
      const box = await first.boundingBox();
      assert.ok(box.width <= 20 && box.height <= 20, `${width}px checkbox ${box.width}×${box.height}`);
      const firstRoom = await labels.first().boundingBox();
      const secondRoom = await labels.nth(1).boundingBox();
      assert.ok(firstRoom.height >= 44);
      assert.equal(firstRoom.y, secondRoom.y);
      assert.ok(firstRoom.x + firstRoom.width <= secondRoom.x);
      assert.ok(await page.locator("dialog").evaluate((el) => el.scrollWidth <= el.clientWidth));
      await labels.first().click();
      await expect(first).toBeChecked();
      await first.press("Space");
      await expect(first).not.toBeChecked();
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});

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
