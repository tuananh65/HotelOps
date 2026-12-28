import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { existsSync } from "node:fs";
import { chromium, expect } from "@playwright/test";

test("shift notice follows backend reasons, keeps continuation and closes stale access after network failure", async () => {
  const bundle = await build({
    stdin: {
      loader: "tsx",
      resolveDir: process.cwd(),
      contents: `
      import React from 'react';import {createRoot} from 'react-dom/client';
      import Guard from './src/compact/shift-command-guard';
      const root = createRoot(document.getElementById('root'));
      window.navigateTo = page => root.render(
        <main key={page} id="main-content">
          <Guard page={page}/>
          <button>Tạo yêu cầu</button>
          <div data-cleaning-continuation="true"><button>Gửi hoàn thành</button></div>
          <button>Kết thúc ca</button>
        </main>
      );
      window.navigateTo("dashboard");
    `,
    },
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    plugins: [
      {
        name: "shift-profile-fixture",
        setup(build) {
          build.onResolve({ filter: /^\.\/auth$/ }, (args) =>
            args.importer.endsWith("shift-command-guard.tsx")
              ? { path: "auth", namespace: "fixture" }
              : undefined,
          );
          build.onLoad({ filter: /.*/, namespace: "fixture" }, () => ({
            contents:
              'export const useAuth=()=>({branch:1,profile:{user:{fields:{userId:9}},roles:[{code:"HK_STAFF",branchId:1}]},can:()=>true});',
            loader: "js",
          }));
        },
      },
    ],
  });
  const executablePath =
    process.env.HOTELOPS_TEST_BROWSER ||
    [
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
    ].find(existsSync);
  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let reply = {
        canOperate: false,
        block: { code: "PREVIOUS_SHIFT_OPEN", workDate: "2026-11-29" },
      },
      fail = false,
      deferNext = false,
      delayed = null;
    await page.route("**/*", (route) => {
      if (route.request().resourceType() === "document")
        return route.fulfill({
          contentType: "text/html",
          body: '<div id="root"></div>',
        });
      if (deferNext) {
        deferNext = false;
        delayed = route;
        return;
      }
      return fail
        ? route.abort()
        : route.fulfill({
            contentType: "application/json",
            body: JSON.stringify(reply),
          });
    });
    await page.goto("http://fixture.test/");
    await page.addStyleTag({ path: "src/compact/shift-status.css" });
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    const command = page.getByRole("button", { name: "Tạo yêu cầu" });
    await expect(page.getByRole("status")).toContainText("29/11/2026");
    await expect(command).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Kết thúc ca" }),
    ).toBeEnabled();
    await expect(
      page.getByRole("button", { name: "Gửi hoàn thành" }),
    ).toBeEnabled();
    reply = {
      canOperate: false,
      block: {
        code: "SUPPLY_RETURN_PENDING",
        returnDueAt: "2026-11-30T03:00:00Z",
      },
    };
    await page.evaluate(() =>
      window.dispatchEvent(new Event("compact:shift-required")),
    );
    await expect(page.getByRole("status")).toContainText("chờ xử lý hoàn trả");
    await expect(command).toBeDisabled();
    reply = { canOperate: true };
    await page.evaluate(() =>
      window.dispatchEvent(new Event("compact:shift-required")),
    );
    await expect(page.getByRole("status")).toHaveCount(0);
    await expect(command).toBeEnabled();
    reply = { canOperate: false, reason: "ACTIVE_SHIFT_REQUIRED", block: null };
    await page.evaluate(() => {
      window.dispatchEvent(new CustomEvent("compact:shift-ended", { detail: { branch: 1, userId: 9 } }));
      window.dispatchEvent(new Event("compact:shift-required"));
    });
    await expect(page.getByRole("status")).toHaveText("Bạn đã kết thúc ca hôm nay.");
    await expect(command).toBeDisabled();
    reply = {
      canOperate: false,
      checkedAt: "2026-12-28T03:00:00Z",
      block: { code: "SHIFT_ENDED_TODAY" },
    };
    for (const route of ["work", "requests", "dashboard"]) {
      const refreshed = page.waitForResponse(response => response.url().includes("workday/command-access"));
      await page.evaluate(name => window.navigateTo(name), route);
      await refreshed;
      const notice = page.getByRole("status");
      await expect(notice).toHaveText("Bạn đã kết thúc ca hôm nay.");
      await expect(command).toBeDisabled();
      await expect(command).toHaveAttribute("title", "Bạn đã kết thúc ca hôm nay.");
      const box = await notice.boundingBox();
      assert.ok((await command.boundingBox()).y > box.y + box.height);
    }
    reply = { canOperate: false, checkedAt: "2026-12-28T17:00:00Z", block: null };
    await page.evaluate(() => window.dispatchEvent(new Event("compact:shift-required")));
    await expect(page.getByRole("status")).toContainText("Bạn cần được phân ca");
    reply = { canOperate: false, block: { code: "SHIFT_NOT_STARTED" } };
    await page.evaluate(() => window.dispatchEvent(new Event("compact:shift-required")));
    await expect(page.getByRole("status")).toHaveText("Ca làm việc của bạn chưa bắt đầu.");
    await expect(command).toBeDisabled();
    reply = { canOperate: true };
    await page.evaluate(() => window.dispatchEvent(new Event("compact:shift-required")));
    await expect(command).toBeEnabled();
    fail = true;
    await page.evaluate(() =>
      window.dispatchEvent(new Event("compact:shift-required")),
    );
    await expect(page.getByRole("status")).toContainText("kiểm tra kết nối");
    await expect(command).toBeDisabled();
    fail = false;
    deferNext = true;
    await page.evaluate(() =>
      window.dispatchEvent(new Event("compact:shift-required")),
    );
    await expect.poll(() => delayed !== null).toBe(true);
    reply = {
      canOperate: false,
      block: { code: "SUPPLY_VERIFICATION_PENDING" },
    };
    await page.evaluate(() =>
      window.dispatchEvent(new Event("compact:shift-required")),
    );
    await expect(page.getByRole("status")).toContainText("chờ xác minh");
    const staleResponse = page.waitForResponse((response) =>
      response.url().includes("workday/command-access"),
    );
    await delayed.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ canOperate: true }),
    });
    await (await staleResponse).finished();
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await expect(command).toBeDisabled();
    await expect(page.getByRole("status")).toContainText("chờ xác minh");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
});
