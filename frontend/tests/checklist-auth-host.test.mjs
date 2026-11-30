import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import { createServer } from "node:http";

const bundle = await build({
  stdin: {
    loader: "tsx",
    resolveDir: process.cwd(),
    contents: `
import React from 'react';import{createRoot}from'react-dom/client';import{BrowserRouter}from'react-router-dom';
import{AuthProvider}from'./src/auth/AuthProvider';import{createAuthStore}from'./src/auth/authStore';import{SharedAuthHost}from'./src/shared-host/SharedAuthHost';
import{bindChecklistSessionInvalidation}from'./src/shared-host/ChecklistAuthRoute';
window.bindChecklistSessionInvalidation=bindChecklistSessionInvalidation;
const session=()=>({user:{id:'7',name:'Trial',username:'trial'},expiresAt:'2030-01-01T00:00:00Z',absoluteExpiresAt:'2030-01-02T00:00:00Z',mustChangePassword:window.initialStatus==='RESTRICTED'});
window.calls=[];window.pending=[];window.reads=0;window.branchReads={};
const store=createAuthStore({invalidateLocalAuthority(){window.invalidations=(window.invalidations||0)+1},getSession:async()=>{window.reads++;if(window.deferSession)await new Promise(r=>window.finishSession=r);return ['ANONYMOUS','EXPIRED_INVALID'].includes(window.initialStatus)?{ok:false,error:{kind:'http',status:401}}:{ok:true,data:session()};},logout:async()=>({ok:true,status:204,data:undefined})});
window.fetch=async(url,init={})=>{window.calls.push({url:String(url),method:init.method||'GET'});const match=String(url).match(/branches\\/(\\d+)\\/inspection-checklists/);if(!match)return new Response('{}',{status:503});const branch=Number(match[1]);
window.branchReads[branch]=(window.branchReads[branch]||0)+1;
if(window.deferBranch===branch||(window.deferCollection===branch&&window.branchReads[branch]>1))await new Promise(resolve=>{const p={branch,resolve,aborted:!!init.signal?.aborted};init.signal?.addEventListener('abort',()=>p.aborted=true);window.pending.push(p)});
const status=window.apiStatus||200;return new Response(JSON.stringify(status===200?{branchId:branch,page:1,pageSize:20,total:1,search:null,isActive:null,status:null,roomTypeId:null,items:[{id:branch,branchId:branch,code:'C'+branch,name:'BRANCH-'+branch,active:true,roomTypeIds:[],versions:[]}]}:{}),{status,headers:{'Content-Type':'application/json'}})};
window.fixture={store,navigate(path){history.pushState(null,'',path);dispatchEvent(new PopStateEvent('popstate'))},release(){window.pending.splice(0).forEach(p=>p.resolve())}};
const host=<SharedAuthHost checklistEnabled={window.enabled}/>;
createRoot(document.getElementById('root')).render(<BrowserRouter><AuthProvider store={store} fallback={host}>{host}</AuthProvider></BrowserRouter>);
`,
  },
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  loader: { ".css": "empty" },
  define: { "process.env.NODE_ENV": '"production"', "import.meta.env": "{}" },
});
let browser, server, origin;
before(async () => {
  server = createServer((req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end(
      '<div id="root"></div><script>' +
        bundle.outputFiles[0].text +
        "</script>",
    );
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  origin = "http://127.0.0.1:" + server.address().port;
  browser = await chromium.launch({
    headless: true,
    executablePath:
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  });
});
after(async () => {
  await browser?.close();
  await new Promise((resolve) => server?.close(resolve));
});
async function open(options = {}, path = "/inspections/checklists?branchId=7") {
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  await page.addInitScript(
    (value) =>
      Object.assign(
        window,
        { enabled: true, initialStatus: "AUTHENTICATED" },
        value,
      ),
    options,
  );
  await page.goto(origin + path);
  await page.waitForFunction(() => !!window.fixture);
  return page;
}
test("default feature OFF sends no protected read", async () => {
  const p = await open({ enabled: false });
  await p
    .getByText("Chức năng danh sách kiểm tra chưa được kích hoạt.")
    .waitFor();
  assert.deepEqual(await p.evaluate(() => window.calls), []);
  await p.close();
});
for (const state of ["ANONYMOUS", "EXPIRED_INVALID", "RESTRICTED"])
  test("guard " + state, async () => {
    const p = await open({ initialStatus: state });
    await p.waitForURL(
      state === "RESTRICTED" ? "**/change-password" : "**/login",
    );
    assert.deepEqual(await p.evaluate(() => window.calls), []);
    await p.close();
  });
for (const query of [
  "?branchId=0",
  "?branchId=01",
  "?branchId=7&branchId=8",
  "?branchId=7&token=x",
  "?branchId=9007199254740992",
])
  test("invalid context " + query, async () => {
    const p = await open({}, "/inspections/checklists" + query);
    await p
      .getByText("Ngữ cảnh chi nhánh của danh sách kiểm tra không hợp lệ.")
      .waitFor();
    assert.deepEqual(await p.evaluate(() => window.calls), []);
    await p.close();
  });

test("branch selector requires explicit valid branch before admission", async () => {
  const p = await open({}, "/inspections/checklists");
  await p
    .getByRole("form", { name: "Chọn chi nhánh của danh sách kiểm tra" })
    .waitFor();
  assert.deepEqual(await p.evaluate(() => window.calls), []);
  await p.getByLabel("Mã chi nhánh", { exact: true }).fill("0");
  await p.getByRole("button", { name: "Tải danh sách kiểm tra" }).click();
  await p.getByText("Nhập mã chi nhánh hợp lệ.").waitFor();
  assert.deepEqual(await p.evaluate(() => window.calls), []);
  await p.getByLabel("Mã chi nhánh", { exact: true }).fill("7");
  await p.getByRole("button", { name: "Tải danh sách kiểm tra" }).click();
  await p.getByText("BRANCH-7", { exact: true }).waitFor();
  await p.close();
});
test("direct open and simulated reload require fresh session and server collection admission", async () => {
  const p = await open();
  await p.getByText("BRANCH-7", { exact: true }).waitFor();
  assert.equal(
    await p
      .getByRole("button", { name: "Tạo checklist", exact: true })
      .isEnabled(),
    true,
  );
  await p.reload();
  await p.getByText("BRANCH-7", { exact: true }).waitFor();
  assert.equal(await p.evaluate(() => window.reads), 1);
  assert.ok(
    (await p.evaluate(() => window.calls)).every((c) => c.method === "GET"),
  );
  await p.close();
});
for (const status of [401, 403, 503])
  test(
    "admission " + status + " hides controls without automatic recovery loop",
    async () => {
      const p = await open({ apiStatus: status });
      if (status === 401) {
        await p.waitForURL("**/login");
        assert.equal(
          await p.evaluate(() => window.fixture.store.getSnapshot().status),
          "EXPIRED_INVALID",
        );
        assert.equal(await p.evaluate(() => window.invalidations), 1);
      } else {
        if (status === 401) await p.waitForURL("**/login");
        else
          await p
            .getByText("Không xác minh được quyền truy cập danh sách kiểm tra.")
            .waitFor();
        assert.equal(
          await p.evaluate(() => window.fixture.store.getSnapshot().status),
          "AUTHENTICATED",
        );
      }
      assert.equal(
        await p
          .getByRole("button", { name: "Tạo checklist", exact: true })
          .count(),
        0,
      );
      assert.equal(await p.evaluate(() => window.reads), 1);
      assert.equal(await p.evaluate(() => window.calls.length), 1);
      await p.close();
    },
  );
test("branch switch aborts pending admission; late 200 cannot reveal old branch", async () => {
  const p = await open({ deferBranch: 7 });
  await p.waitForFunction(() => window.pending.length === 1);
  await p.evaluate(() =>
    window.fixture.navigate("/inspections/checklists?branchId=8"),
  );
  await p.getByText("BRANCH-8", { exact: true }).waitFor();
  assert.equal(await p.evaluate(() => window.pending[0].aborted), true);
  await p.evaluate(() => window.fixture.release());
  await p.waitForTimeout(50);
  assert.equal(await p.getByText("BRANCH-7", { exact: true }).count(), 0);
  await p.close();
});
test("branch replacement removes visible snapshot and form; Browser Back rechecks context", async () => {
  const p = await open();
  await p.getByText("BRANCH-7", { exact: true }).waitFor();
  await p.getByRole("button", { name: "Tạo checklist", exact: true }).click();
  await p.evaluate(() => {
    window.deferBranch = 8;
    window.fixture.navigate("/inspections/checklists?branchId=8");
  });
  await p
    .getByText("Đang kiểm tra quyền truy cập danh sách kiểm tra...")
    .waitFor();
  assert.equal(await p.getByText("BRANCH-7", { exact: true }).count(), 0);
  assert.equal(
    await p.getByRole("button", { name: "Tạo checklist", exact: true }).count(),
    0,
  );
  await p.goBack();
  await p.getByText("BRANCH-7", { exact: true }).waitFor();
  await p.close();
});
test("logout invalidates pending 200 and never restores controls", async () => {
  const p = await open({ deferBranch: 7 });
  await p.waitForFunction(() => window.pending.length === 1);
  await p.evaluate(() => window.fixture.store.logout());
  await p.waitForURL("**/login");
  assert.equal(await p.evaluate(() => window.pending[0].aborted), true);
  await p.evaluate(() => window.fixture.release());
  await p.waitForTimeout(50);
  assert.equal(
    await p.getByRole("button", { name: "Tạo checklist", exact: true }).count(),
    0,
  );
  await p.close();
});
test("same-user revalidation hides snapshot immediately and resets branch admission", async () => {
  const p = await open();
  await p.getByText("BRANCH-7", { exact: true }).waitFor();
  await p.evaluate(() => {
    window.deferSession = true;
    void window.fixture.store.revalidate();
  });
  await p.getByText("Đang kiểm tra phiên đăng nhập của bạn...").waitFor();
  assert.equal(await p.getByText("BRANCH-7", { exact: true }).count(), 0);
  await p.evaluate(() => {
    window.deferSession = false;
    window.apiStatus = 403;
    window.finishSession();
  });
  await p
    .getByText("Không xác minh được quyền truy cập danh sách kiểm tra.")
    .waitFor();
  assert.equal(
    await p.getByRole("button", { name: "Tạo checklist", exact: true }).count(),
    0,
  );
  await p.close();
});
test("checklist is not added to Return URL allowlist", async () => {
  const p = await open({ initialStatus: "ANONYMOUS" });
  await p.waitForURL("**/login");
  assert.equal(new URL(p.url()).search, "");
  await p.close();
});

test("late collection data after successful admission cannot cross a branch switch", async () => {
  const p = await open({ deferCollection: 7 });
  await p.waitForFunction(() => window.pending.length === 1);
  await p.getByRole("button", { name: "Tạo checklist", exact: true }).waitFor();
  await p.evaluate(() =>
    window.fixture.navigate("/inspections/checklists?branchId=8"),
  );
  await p.getByText("BRANCH-8", { exact: true }).waitFor();
  assert.equal(await p.evaluate(() => window.pending[0].aborted), true);
  await p.evaluate(() => window.fixture.release());
  await p.waitForTimeout(50);
  assert.equal(await p.getByText("BRANCH-7", { exact: true }).count(), 0);
  await p.close();
});

test("expired session after visible checklist clears data and blocks old callbacks", async () => {
  const p = await open();
  await p.getByText("BRANCH-7", { exact: true }).waitFor();
  await p.evaluate(() => {
    window.initialStatus = "EXPIRED_INVALID";
    void window.fixture.store.revalidate();
  });
  await p.waitForURL("**/login");
  assert.equal(await p.getByText("BRANCH-7", { exact: true }).count(), 0);
  assert.equal(
    await p.getByRole("button", { name: "Tạo checklist", exact: true }).count(),
    0,
  );
  await p.close();
});

for (const status of [401, 403])
  test(`new admission ${status} cannot be undone by old pending 200`, async () => {
    const p = await open({ deferCollection: 7 });
    await p.waitForFunction(() => window.pending.length === 1);
    await p.evaluate((code) => {
      window.apiStatus = code;
      window.deferCollection = undefined;
      void window.fixture.store.revalidate();
    }, status);
    if (status === 401) await p.waitForURL("**/login");
    else
      await p
        .getByText("Không xác minh được quyền truy cập danh sách kiểm tra.")
        .waitFor();
    assert.equal(await p.evaluate(() => window.pending[0].aborted), true);
    const reads = await p.evaluate(() => window.reads);
    await p.evaluate(() => {
      window.apiStatus = 200;
      window.fixture.release();
    });
    await p.waitForTimeout(50);
    if (status === 401) await p.waitForURL("**/login");
    else
      await p
        .getByText("Không xác minh được quyền truy cập danh sách kiểm tra.")
        .waitFor();
    assert.equal(await p.getByText("BRANCH-7", { exact: true }).count(), 0);
    assert.equal(await p.evaluate(() => window.reads), reads);
    await p.close();
  });

test("repeated close/open replaces pending lifetimes without stale snapshot", async () => {
  const p = await open({ deferBranch: 7 });
  for (let i = 1; i <= 3; i++) {
    await p.waitForFunction((n) => window.pending.length === n, i);
    await p.evaluate(() => window.fixture.navigate("/dashboard"));
    await p.waitForURL("**/dashboard");
    await p.waitForFunction(() =>
      window.pending.every((request) => request.aborted),
    );
    await p.evaluate(() =>
      window.fixture.navigate("/inspections/checklists?branchId=7"),
    );
  }
  await p.waitForFunction(() => window.pending.length === 4);
  await p.evaluate(() => {
    window.deferBranch = undefined;
    window.fixture.release();
  });
  await p.getByText("BRANCH-7", { exact: true }).waitFor();
  assert.equal(await p.getByText("BRANCH-7", { exact: true }).count(), 1);
  await p.close();
});

test("HC03/04 same-user renewal rejects old module401 and current401 hides protected content", async () => {
  const p = await open();
  await p.getByText("BRANCH-7", { exact: true }).waitFor();
  await p.evaluate(async () => {
    window.oldAuthority =
      window.fixture.store.getSnapshot().authorityGeneration;
    await window.fixture.store.revalidate();
  });
  await p.getByText("BRANCH-7", { exact: true }).waitFor();
  await p.evaluate(() =>
    window.fixture.store.invalidateSession(window.oldAuthority),
  );
  assert.equal(
    await p.evaluate(() => window.fixture.store.getSnapshot().status),
    "AUTHENTICATED",
  );
  await p.evaluate(() =>
    window.fixture.store.invalidateSession(
      window.fixture.store.getSnapshot().authorityGeneration,
    ),
  );
  await p.waitForURL("**/login");
  assert.equal(await p.getByText("BRANCH-7", { exact: true }).count(), 0);
  assert.equal(await p.evaluate(() => window.reads), 2);
  assert.ok(
    (await p.evaluate(() => window.calls)).every((c) => c.method === "GET"),
  );
  await p.close();
});

test("HC04 stale admission401 after branch replacement cannot invalidate current host", async () => {
  const p = await open({ deferBranch: 7 });
  await p.waitForFunction(() => window.pending.length === 1);
  await p.evaluate(() =>
    window.fixture.navigate("/inspections/checklists?branchId=8"),
  );
  await p.getByText("BRANCH-8", { exact: true }).waitFor();
  await p.evaluate(() => {
    window.apiStatus = 401;
    window.fixture.release();
  });
  await p.waitForTimeout(50);
  assert.equal(
    await p.evaluate(() => window.fixture.store.getSnapshot().status),
    "AUTHENTICATED",
  );
  await p.getByText("BRANCH-8", { exact: true }).waitFor();
  await p.close();
});

// Proposed FE05 callback contract only; these do not claim FE05 inner API wiring.
for (const operation of [
  "collection",
  "read",
  "create",
  "update",
  "publish",
  "retire",
  "csrf",
])
  test(
    "mock FE05 " +
      operation +
      " callback keeps captured generation and branch lifetime",
    async () => {
      const p = await open();
      try {
        await p.getByText("BRANCH-7", { exact: true }).waitFor();
        await p.evaluate(async () => {
          const store = window.fixture.store;
          const lifetime = new AbortController();
          window.oldCallback = window.bindChecklistSessionInvalidation(
            store.invalidateSession,
            store.getSnapshot().authorityGeneration,
            lifetime.signal,
          );
          await store.revalidate();
          window.oldCallback();
        });
        assert.equal(
          await p.evaluate(() => window.fixture.store.getSnapshot().status),
          "AUTHENTICATED",
        );
        await p.evaluate(() => {
          const store = window.fixture.store;
          const lifetime = new AbortController();
          const callback = window.bindChecklistSessionInvalidation(
            store.invalidateSession,
            store.getSnapshot().authorityGeneration,
            lifetime.signal,
          );
          lifetime.abort(); // Replaced branch/operation: even the same session generation is invalid here.
          callback();
        });
        assert.equal(
          await p.evaluate(() => window.fixture.store.getSnapshot().status),
          "AUTHENTICATED",
        );
        await p.evaluate(() => {
          const store = window.fixture.store;
          const callback = window.bindChecklistSessionInvalidation(
            store.invalidateSession,
            store.getSnapshot().authorityGeneration,
            new AbortController().signal,
          );
          callback();
          if (store.getSnapshot().status !== "EXPIRED_INVALID")
            throw new Error("callback must invalidate synchronously");
        });
        await p.waitForURL("**/login");
        assert.ok(
          (await p.evaluate(() => window.calls)).every(
            (c) => c.method === "GET",
          ),
        );
      } finally {
        await p.close();
      }
    },
  );
