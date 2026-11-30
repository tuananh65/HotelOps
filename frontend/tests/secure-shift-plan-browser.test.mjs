import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import { existsSync } from "node:fs";
import {
  planningFetchSource,
  addPlanningDraft as add,
} from "./shift-planning-fixtures.mjs";
const session = {
  user: { id: "7", username: "actor", name: "Actor" },
  expiresAt: "2099-01-01T00:00:00Z",
  absoluteExpiresAt: "2099-01-02T00:00:00Z",
  mustChangePassword: false,
  csrfToken: "SYNTHETIC-CSRF",
};
const result = await build({
  loader: { ".css": "empty" },
  stdin: {
    resolveDir: process.cwd(),
    loader: "tsx",
    contents: `
import React from'react';import{BrowserRouter}from'react-router-dom';import{createRoot}from'react-dom/client';import{AuthProvider}from'./src/auth/AuthProvider';import{createAuthStore}from'./src/auth/authStore';import{createAuthApi}from'./src/auth/authApi';import{SecureShiftPlanWorkspace}from'./src/workday/SecureShiftPlanWorkspace';
${planningFetchSource}
const s=window.scenario,calls=[],waiting=new Map(),make=r=>{const response=Response.json(r.body??{}, {status:r.status??200});if(r.unreadable)response.text=async()=>{throw Error("SECRET-ERROR")};return response;};
window.fetch=async(url,init)=>{calls.push({url,...init});let r;if(url==='/api/auth/session')r=s.auth??{body:${JSON.stringify(session)}};else if(url==='/api/auth/csrf')r=s.csrf??{body:{headerName:'X-CSRF-TOKEN',csrfToken:'SYNTHETIC-CSRF'}};else if(planningResponse(url)!==undefined)r={body:planningResponse(url)};else if(url.endsWith('/preview'))r=s.previewReply??{body:{rows:JSON.parse(init.body).drafts.map((_,index)=>({index,startUtc:'2028-02-29T08:00:00Z',endUtc:'2028-02-29T16:00:00Z',issues:[]})),requiresServerRevalidation:true}};else r=s.saveReply??{status:201,body:{createdShifts:1,createdAssignments:1,notificationCount:1}};if(r.deferred)return new Promise(resolve=>waiting.set(r.deferred,resolve));return make(r);};
const store=createAuthStore(createAuthApi(window.fetch));const app=<BrowserRouter><SecureShiftPlanWorkspace saveEnabled={s.saveEnabled===true}/></BrowserRouter>;const root=createRoot(document.getElementById('root'));root.render(<AuthProvider store={store} fallback={app}>{app}</AuthProvider>);window.fixture={calls,scenario:s,revalidate:()=>store.revalidate(),finish:(k,v)=>waiting.get(k)(make(v)),unmount:()=>root.unmount()};`,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  define: { "import.meta.env": "{}", "process.env.NODE_ENV": '"production"' },
});
let browser;
before(async () => {
  const executablePath = [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ].find(existsSync);
  browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : {}),
  });
});
after(async () => browser?.close());
async function run(s, fn) {
  const p = await browser.newPage(),
    errors = [];
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) =>
    r.request().resourceType() === "document"
      ? r.fulfill({ contentType: "text/html", body: '<div id="root"></div>' })
      : r.abort(),
  );
  try {
    await p.goto("https://offline.test");
    await p.evaluate((s) => {
      window.scenario = s;
      for (const k of ["localStorage", "sessionStorage"])
        Object.defineProperty(window, k, {
          get() {
            throw Error("storage forbidden");
          },
        });
    }, s);
    await p.addScriptTag({ content: result.outputFiles[0].text });
    await fn(p);
    assert.deepEqual(errors, []);
    assert.ok(
      !(await p.locator("body").innerText()).includes("SYNTHETIC-CSRF"),
    );
    assert.ok(!(await p.locator("body").innerText()).includes("SECRET-ERROR"));
  } finally {
    await p.close();
  }
}
const clear = {
  rows: [
    {
      index: 0,
      startUtc: "2028-02-29T16:00:00Z",
      endUtc: "2028-03-01T00:00:00Z",
      issues: [],
    },
  ],
  requiresServerRevalidation: true,
};
async function preview(p) {
  await add(p);
  await p.getByRole("button", { name: "Kiểm tra phân công" }).click();
  await p.getByRole("region", { name: "Kết quả kiểm tra phân công" }).waitFor();
}
const posts = (p) =>
  p.evaluate(() => window.fixture.calls.filter((c) => c.method === "POST"));
test("connected scoped preview renders and Save is absent by default", () =>
  run({}, async (p) => {
    await preview(p);
    const calls = await posts(p);
    assert.equal(calls.length, 1);
    assert.ok(calls[0].url.endsWith("/preview"));
    assert.equal(
      await p.getByRole("button", { name: "Tiếp tục lưu kế hoạch" }).count(),
      0,
    );
  }));
test("Save review/confirm double click has one POST and staged receipt", () =>
  run({ saveEnabled: true }, async (p) => {
    await preview(p);
    await p.getByRole("button", { name: "Tiếp tục lưu kế hoạch" }).click();
    await p
      .getByRole("button", { name: "Xác nhận lưu kế hoạch" })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await p
      .getByText(
        "Đã lưu 1 phân công; 1 ca mới đã tạo. Thông báo nhân viên đang chờ gửi.",
      )
      .waitFor();
    assert.equal((await posts(p)).length, 2);
    assert.equal(
      await p.getByRole("button", { name: "Xác nhận lưu kế hoạch" }).count(),
      0,
    );
  }));
for (const status of [401, 403, 503])
  test("preview " + status + " removes results and offers no Save", () =>
    run(
      {
        saveEnabled: true,
        previewReply: { status, body: { detail: "SECRET-ERROR" } },
      },
      async (p) => {
        await add(p);
        await p.getByRole("button", { name: "Kiểm tra phân công" }).click();
        await p.getByRole("alert").waitFor();
        assert.equal(
          await p
            .getByRole("region", { name: "Kết quả kiểm tra phân công" })
            .count(),
          0,
        );
        assert.equal(
          await p
            .getByRole("button", { name: "Tiếp tục lưu kế hoạch" })
            .count(),
          0,
        );
        if (status === 401) {
          await p
            .getByRole("button", { name: "Kiểm tra phiên đăng nhập" })
            .waitFor();
          assert.equal(
            await p
              .getByRole("button", { name: "Kiểm tra phân công" })
              .isDisabled(),
            true,
          );
        }
      },
    ),
  );
test("Save unavailable never claims failure certainty or retries", () =>
  run(
    {
      saveEnabled: true,
      saveReply: { status: 503, body: { detail: "SECRET-ERROR" } },
    },
    async (p) => {
      await preview(p);
      await p.getByRole("button", { name: "Tiếp tục lưu kế hoạch" }).click();
      await p.getByRole("button", { name: "Xác nhận lưu kế hoạch" }).click();
      await p
        .getByText(
          "Chưa xác định được kết quả lưu. Kiểm tra mục Lịch đã phân trước khi lập lại để tránh trùng ca.",
        )
        .waitFor();
      assert.equal((await posts(p)).length, 2);
      assert.equal(
        await p
          .getByRole("region", { name: "Kết quả kiểm tra phân công" })
          .count(),
        0,
      );
    },
  ));
test("late Save after session replacement cannot publish receipt", () =>
  run({ saveEnabled: true, saveReply: { deferred: "save" } }, async (p) => {
    await preview(p);
    await p.getByRole("button", { name: "Tiếp tục lưu kế hoạch" }).click();
    await p.getByRole("button", { name: "Xác nhận lưu kế hoạch" }).click();
    await p.waitForFunction(() =>
      window.fixture.calls.some(
        (c) => c.method === "POST" && c.url.endsWith("/shift-plans"),
      ),
    );
    await p.evaluate(() => {
      window.fixture.scenario.auth = { status: 401 };
      void window.fixture.revalidate();
    });
    await p
      .getByRole("heading", { name: "Lập kế hoạch ca" })
      .waitFor({ state: "detached" });
    await p.evaluate(() =>
      window.fixture.finish("save", {
        status: 201,
        body: { createdShifts: 1, createdAssignments: 1, notificationCount: 1 },
      }),
    );
    assert.equal(
      await p
        .getByText(
          "Đã lưu 1 phân công; 1 ca mới đã tạo. Thông báo nhân viên đang chờ gửi.",
        )
        .count(),
      0,
    );
  }));

for (const status of [401, 403, 503])
  test("082 unreadable CSRF " + status + " stops preview dispatch", () =>
    run({ csrf: { status, unreadable: true } }, async (p) => {
      await add(p);
      await p.getByRole("button", { name: "Kiểm tra phân công" }).click();
      await p.getByRole("alert").waitFor();
      assert.equal((await posts(p)).length, 0);
      assert.equal(
        await p
          .getByRole("button", { name: "Kiểm tra phiên đăng nhập" })
          .count(),
        status === 401 ? 1 : 0,
      );
    }),
  );
