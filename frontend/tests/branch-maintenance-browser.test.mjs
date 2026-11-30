import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
const tag = '"AAAAAAAAAAA="',
  next = '"AQAAAAAAAAA="',
  secret = "SYNTHETIC-BRANCH-PRIVATE";
const branch = (id) => ({
  id,
  code: "B" + id,
  name: "Branch " + id,
  address: "Address " + id,
  phone: null,
  email: null,
  timezone: "Asia/Ho_Chi_Minh",
  isActive: true,
});
const session = (id = "7", restricted = false) => ({
  user: { id, username: "fixture", name: "Fixture" },
  expiresAt: "2026-12-01T12:00:00Z",
  absoluteExpiresAt: "2026-12-01T20:00:00Z",
  mustChangePassword: restricted,
  csrfToken: secret,
});
const bundle = await build({
  loader: { ".css": "empty" },
  stdin: {
    loader: "tsx",
    resolveDir: process.cwd(),
    contents: `
import React,{StrictMode,useState} from 'react';import{createRoot}from'react-dom/client';import{AuthProvider}from'./src/auth/AuthProvider';import{createAuthApi}from'./src/auth/authApi';import{createAuthStore}from'./src/auth/authStore';import{BrowserRouter}from'react-router-dom';import{HotelRouteHost}from'./src/hotel/HotelRouteHost';
const calls=[],waiting=new Map(),scenario=window.scenario;const make=r=>new Response(r.status===204?null:JSON.stringify(r.body),{status:r.status??200,headers:{'Content-Type':'application/json',ETag:r.etag??${JSON.stringify(tag)}}});
window.fetch=async(url,init)=>{const c={url,method:init.method,credentials:init.credentials,cache:init.cache,body:init.body,headers:Object.fromEntries(init.headers),aborted:false};calls.push(c);init.signal?.addEventListener('abort',()=>c.aborted=true,{once:true});let r;if(url==='/api/auth/session')r=scenario.auth??{body:${JSON.stringify(session())}};else if(url==='/api/auth/csrf')r={body:{csrfToken:${JSON.stringify(secret)},headerName:'X-CSRF-TOKEN'}};else if(init.method==='GET'){const id=Number(url.split('/')[3]);r=scenario.read??{body:{...${JSON.stringify(branch(1))},id,code:'B'+id,name:'Branch '+id,address:'Address '+id}}}else r=scenario.write??{body:{...${JSON.stringify(branch(1))},...JSON.parse(init.body)},etag:${JSON.stringify(next)}};if(r.network)throw Error(${JSON.stringify(secret)});if(r.deferred)return new Promise(resolve=>waiting.set(r.deferred,resolve));return make(r)};
const store=createAuthStore(createAuthApi(window.fetch));function App(){window.selectBranch=id=>{history.pushState(null,'','/branches/'+id+'/edit');dispatchEvent(new PopStateEvent('popstate'))};return <HotelRouteHost/>};const app=<BrowserRouter><App/></BrowserRouter>;createRoot(document.getElementById('root')).render(<StrictMode><AuthProvider store={store} fallback={app}>{app}</AuthProvider></StrictMode>);window.fixture={calls,resolve:(name,r)=>waiting.get(name)(make(r)),scenario,revalidate:()=>store.revalidate()};
`,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"development"', "import.meta.env": "{}" },
});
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
async function pageTest(scenario, run) {
  const p = await browser.newPage(),
    errors = [],
    network = [];
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) =>
    r.request().resourceType() === "document"
      ? r.fulfill({ contentType: "text/html", body: '<div id="root"></div>' })
      : (network.push(r.request().url()), r.abort()),
  );
  try {
    await p.goto("http://offline.test/branches/1/edit");
    await p.evaluate((s) => {
      window.scenario = s;
      for (const k of ["localStorage", "sessionStorage"])
        Object.defineProperty(window, k, {
          get() {
            throw Error("Storage forbidden");
          },
        });
    }, scenario);
    await p.addScriptTag({ content: bundle.outputFiles[0].text });
    await run(p);
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    assert.ok(!(await p.locator("body").innerText()).includes(secret));
    for (const c of await p.evaluate(() => window.fixture.calls)) {
      assert.equal(c.credentials, "include");
      assert.equal(c.cache, "no-store");
      assert.equal(c.headers.authorization, undefined);
    }
  } finally {
    await p.close();
  }
}
async function openEditor(p) {
  if (
    (await p
      .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
      .count()) === 0
  )
    await p
      .getByRole("button", { name: "Chỉnh sửa chi nhánh", exact: true })
      .click();
}
async function review(p) {
  await openEditor(p);
  await p
    .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
    .fill("Updated");
  await p
    .getByRole("textbox", { name: "Lý do thay đổi", exact: true })
    .fill("Correct contact information");
  await p
    .getByRole("button", { name: "Xem lại cập nhật", exact: true })
    .click();
  await p.getByRole("region", { name: "Xem lại cập nhật chi nhánh" }).waitFor();
}
const writes = (p) =>
  p.evaluate(() => window.fixture.calls.filter((c) => c.method === "PUT"));
const settle = (p) =>
  p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
test("render, required validation, review-only, edit invalidation, double confirm once", () =>
  pageTest({}, async (p) => {
    await openEditor(p);
    await p
      .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
      .waitFor();
    await p.getByRole("button", { name: "Xem lại cập nhật" }).click();
    assert.equal(
      await p
        .getByRole("textbox", { name: "Lý do thay đổi", exact: true })
        .evaluate((el) => el.validity.valueMissing),
      true,
    );
    assert.equal((await writes(p)).length, 0);
    await review(p);
    assert.equal((await writes(p)).length, 0);
    await p
      .getByRole("button", { name: "Sửa lại thông tin", exact: true })
      .click();
    await p
      .getByRole("textbox", { name: "Địa chỉ", exact: true })
      .fill("New address");
    assert.equal(
      await p.getByRole("button", { name: "Xác nhận cập nhật" }).count(),
      0,
    );
    await review(p);
    await p.getByRole("button", { name: "Xác nhận cập nhật" }).evaluate((b) => {
      b.click();
      b.click();
    });
    await p.getByText("Đã cập nhật thông tin chi nhánh.").waitFor();
    assert.equal((await writes(p)).length, 1);
    assert.equal((await writes(p))[0].headers["if-match"], tag);
  }));
test("412 requires explicit fresh GET and new review, no replay", () =>
  pageTest({ write: { status: 412, body: { detail: secret } } }, async (p) => {
    await review(p);
    await p.getByRole("button", { name: "Xác nhận cập nhật" }).click();
    await p
      .getByText("Phiên bản đã đổi hoặc chưa khả dụng.", { exact: false })
      .waitFor();
    assert.equal(
      await p
        .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
        .count(),
      0,
    );
    assert.equal((await writes(p)).length, 1);
    await p.getByRole("button", { name: "Tải lại thông tin" }).click();
    await openEditor(p);
    await p
      .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
      .waitFor();
    assert.equal(
      await p.getByRole("button", { name: "Xác nhận cập nhật" }).count(),
      0,
    );
    assert.equal((await writes(p)).length, 1);
  }));
test("unknown result remains locked after successful read", () =>
  pageTest({ write: { network: true } }, async (p) => {
    await review(p);
    await p.getByRole("button", { name: "Xác nhận cập nhật" }).click();
    await p
      .getByText("Chưa xác định kết quả cập nhật.", { exact: false })
      .waitFor();
    p.once("dialog", (dialog) => dialog.accept());
    await p.keyboard.press("Escape");
    await p.getByRole("button", { name: "Tải lại thông tin" }).click();
    assert.equal(
      await p.getByRole("button", { name: "Chỉnh sửa chi nhánh" }).isDisabled(),
      true,
    );
    assert.equal((await writes(p)).length, 1);
  }));
for (const status of [401, 403, 404, 503])
  test(`read ${status} no fake form`, () =>
    pageTest({ read: { status, body: { detail: secret } } }, async (p) => {
      await p.getByRole("alert").waitFor();
      assert.equal(
        await p
          .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
          .count(),
        0,
      );
      assert.equal((await writes(p)).length, 0);
    }));
for (const auth of [{ status: 401, body: {} }, { body: session("7", true) }])
  test("anonymous/restricted cannot load branch", () =>
    pageTest({ auth }, async (p) => {
      await p
        .getByText("Cần phiên đăng nhập đã xác minh và không bị hạn chế.")
        .waitFor();
      assert.equal(
        (
          await p.evaluate(() =>
            window.fixture.calls.filter((c) =>
              c.url.startsWith("/api/branches"),
            ),
          )
        ).length,
        0,
      );
    }));
test("branch change during write prevents stale success from publishing", () =>
  pageTest({ write: { deferred: "old" } }, async (p) => {
    await review(p);
    await p.getByRole("button", { name: "Xác nhận cập nhật" }).click();
    await p.waitForFunction(() =>
      window.fixture.calls.some((c) => c.method === "PUT"),
    );
    await p.evaluate(() => window.selectBranch(2));
    await p.getByText("Branch 2", { exact: true }).first().waitFor();
    assert.equal(
      await p
        .getByRole("button", { name: "Chỉnh sửa chi nhánh", exact: true })
        .isDisabled(),
      true,
    );
    await p.evaluate((r) => window.fixture.resolve("old", r), {
      body: { ...branch(1), name: "Old success" },
      etag: next,
    });
    await settle(p);
    assert.equal(
      await p.getByText("Branch 2", { exact: true }).first().innerText(),
      "Branch 2",
    );
    assert.equal(
      await p.getByText("Đã cập nhật thông tin chi nhánh.").count(),
      0,
    );
    assert.equal(
      await p.getByRole("button", { name: "Chỉnh sửa chi nhánh" }).isDisabled(),
      true,
    );
  }));
test("session replacement clears review and late read from former identity", () =>
  pageTest({ read: { deferred: "oldRead" } }, async (p) => {
    await p.waitForFunction(() =>
      window.fixture.calls.some((c) => c.url.includes("/edit")),
    );
    await p.evaluate(
      ({ s, b }) => {
        window.fixture.scenario.auth = { body: s };
        window.fixture.scenario.read = { body: b };
        return window.fixture.revalidate();
      },
      { s: session("8"), b: { ...branch(1), name: "New identity branch" } },
    );
    await p.getByText("New identity branch", { exact: true }).first().waitFor();
    await openEditor(p);
    await p.evaluate((r) => window.fixture.resolve("oldRead", r), {
      body: branch(1),
    });
    await settle(p);
    assert.equal(
      await p
        .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
        .inputValue(),
      "New identity branch",
    );
    assert.equal((await writes(p)).length, 0);
  }));
for (const status of [401, 403])
  test(`update ${status} clears protected branch fields`, () =>
    pageTest({ write: { status, body: { detail: secret } } }, async (p) => {
      await review(p);
      await p.getByRole("button", { name: "Xác nhận cập nhật" }).click();
      await p
        .getByText("Dữ liệu chi nhánh đã ẩn sau khi máy chủ từ chối.", {
          exact: false,
        })
        .waitFor();
      assert.equal(
        await p
          .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
          .count(),
        0,
      );
      assert.equal(
        await p.getByRole("button", { name: "Xác nhận cập nhật" }).count(),
        0,
      );
      assert.equal((await writes(p)).length, 1);
    }));
test("invalid branch URL does not request branch data", () =>
  pageTest({}, async (p) => {
    await openEditor(p);
    await p
      .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
      .waitFor();
    const before = await p.evaluate(() => window.fixture.calls.length);
    await p.evaluate(() => window.selectBranch("not-a-number"));
    await p.getByText("Chọn mã chi nhánh là số nguyên dương hợp lệ.").waitFor();
    assert.equal(await p.evaluate(() => window.fixture.calls.length), before);
  }));
test("FE02 structure navigation reaches editor; FE01 Profile remains available", () =>
  pageTest({}, async (p) => {
    await openEditor(p);
    await p
      .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
      .waitFor();
    await p.evaluate(() => {
      history.pushState(null, "", "/hotel?branchId=1");
      dispatchEvent(new PopStateEvent("popstate"));
    });
    await p
      .getByRole("link", { name: "Cập nhật thông tin chi nhánh", exact: true })
      .click();
    await p.waitForURL("**/branches/1/edit");
    await openEditor(p);
    await p
      .getByRole("textbox", { name: "Tên chi nhánh", exact: true })
      .waitFor();
    await p.evaluate(() => {
      history.pushState(null, "", "/profile");
      dispatchEvent(new PopStateEvent("popstate"));
    });
    await p
      .getByRole("heading", { name: /profile|hồ sơ/i })
      .first()
      .waitFor();
    assert.equal((await writes(p)).length, 0);
  }));
