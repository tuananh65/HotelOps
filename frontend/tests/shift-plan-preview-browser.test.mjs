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
import React from'react';import{ShiftPlanningContext}from'./src/workday/shiftPlanningData';import{draftSnapshot}from'./src/workday/shiftPlanPreview';import{createRoot}from'react-dom/client';import{AuthProvider}from'./src/auth/AuthProvider';import{createAuthStore}from'./src/auth/authStore';import{createAuthApi}from'./src/auth/authApi';import{ShiftPlanPreviewPanel}from'./src/workday/ShiftPlanPreviewPanel';
${planningFetchSource}
const s=window.scenario,calls=[],waiting=new Map();window.fetch=async(url,init)=>{calls.push({url,method:init?.method??'GET'});const choice=planningResponse(url);if(choice!==undefined)return Response.json(choice);return Response.json(s.auth?.body??${JSON.stringify(session)},{status:s.auth?.status??200});};
const preview=async(drafts,signal)=>{calls.push({drafts,aborted:false,frozen:Object.isFrozen(drafts)&&drafts.every(Object.isFrozen)});const c=calls.at(-1);signal.addEventListener('abort',()=>c.aborted=true);if(s.throw)throw Error('SECRET-ERROR');if(s.deferred)return new Promise(resolve=>waiting.set(s.deferred,resolve));return s.preview??{rows:drafts.map((_,index)=>({index,startUtc:'2028-02-29T16:00:00Z',endUtc:'2028-03-01T00:00:00Z',issues:[]})),requiresServerRevalidation:true};};
const store=createAuthStore(createAuthApi(window.fetch));const reportBusy=()=>{},reportDrafts=()=>{};function Harness(){const [branch,setBranch]=React.useState(1);window.setScope=setBranch;return <ShiftPlanningContext.Provider key={branch} value={{scope:{branchId:branch,branchName:'Chi nhánh thử nghiệm',departmentId:2,departmentName:'Buồng phòng',timezone:'Asia/Ho_Chi_Minh'},reportBusy,reportDrafts}}><ShiftPlanPreviewPanel adapter={s.enabled?preview:undefined}/></ShiftPlanningContext.Provider>;}const app=<Harness/>;createRoot(document.getElementById('root')).render(<AuthProvider store={store} fallback={app}>{app}</AuthProvider>);window.fixture={calls,scenario:s,draftSnapshot,revalidate:()=>store.revalidate(),finish:(k,v)=>waiting.get(k)(v)};
`,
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
test("default unavailable never fetches worktime or calls adapter", () =>
  run({}, async (p) => {
    await add(p);
    assert.ok(
      await p.getByRole("button", { name: "Kiểm tra phân công" }).isDisabled(),
    );
    assert.equal(
      await p.evaluate(
        () => window.fixture.calls.filter((c) => c.drafts).length,
      ),
      0,
    );
    assert.equal(
      await p
        .getByRole("button", { name: /lưu kế hoạch|bắt đầu ca|kết thúc ca/i })
        .count(),
      0,
    );
  }));
test("multi-row preview uses exact immutable drafts and server intervals", () =>
  run({ enabled: true }, async (p) => {
    await add(p);
    await p.getByLabel("Nhân viên", { exact: true }).selectOption("8");
    await p
      .getByRole("button", { name: "Thêm vào danh sách", exact: true })
      .click();
    await p.getByRole("button", { name: "Kiểm tra phân công" }).click();
    await p
      .getByRole("region", { name: "Kết quả kiểm tra phân công" })
      .waitFor();
    const calls = await p.evaluate(() =>
      window.fixture.calls.filter((c) => c.drafts),
    );
    assert.equal(calls.length, 1);
    assert.equal(calls[0].drafts.length, 2);
    assert.equal(calls[0].frozen, true);
    assert.deepEqual(
      calls[0].drafts,
      [7, 8].map((employeeId) => ({
        employeeId,
        branchId: 1,
        departmentId: 2,
        templateId: 3,
        shiftDate: "2028-02-29",
      })),
    );
    assert.match(
      await p
        .getByRole("region", { name: "Kết quả kiểm tra phân công" })
        .innerText(),
      /23:00/,
    );
    assert.equal(calls[0].drafts[0].employeeId, 7);
    assert.equal(calls[0].drafts[1].employeeId, 8);
    assert.match(
      await p.locator("body").innerText(),
      /Giờ hiển thị theo chi nhánh\. Hệ thống kiểm tra lại xung đột khi lưu\./,
    );
  }));
test("invalid date never invokes adapter", () =>
  run({ enabled: true }, async (p) => {
    await add(p);
    await p.getByRole("button", { name: "Xóa phân công 1" }).click();
    await p.getByLabel("Nhân viên", { exact: true }).selectOption("7");
    const date = p.getByLabel("Ngày làm việc", { exact: true });
    const validity = await date.evaluate((input) => {
      input.value = "2027-02-29";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return { value: input.value, valid: input.checkValidity() };
    });
    assert.deepEqual(validity, { value: "", valid: false });
    await p
      .getByRole("button", { name: "Thêm vào danh sách", exact: true })
      .click();
    assert.equal(
      await p.getByRole("button", { name: "Kiểm tra phân công" }).isDisabled(),
      true,
    );
    assert.equal(
      await p.evaluate(
        () =>
          window.fixture.draftSnapshot([
            {
              employeeId: 7,
              branchId: 1,
              departmentId: 2,
              templateId: 3,
              shiftDate: "2027-02-29",
            },
          ]) === undefined,
      ),
      true,
    );
    assert.equal(
      await p.evaluate(
        () => window.fixture.calls.filter((c) => c.drafts).length,
      ),
      0,
    );
  }));
test("existing and proposed overlaps rendered without save authority", () =>
  run(
    {
      enabled: true,
      preview: { ...clear, rows: [{ ...clear.rows[0], issues: [7, 8] }] },
    },
    async (p) => {
      await add(p);
      await p.getByRole("button", { name: "Kiểm tra phân công" }).click();
      await p
        .getByText("Trùng thời gian với phân công hiện có", { exact: true })
        .waitFor();
      await p
        .getByText("Trùng thời gian với phân công đề xuất", { exact: true })
        .waitFor();
    },
  ));
for (const scenario of [
  { throw: true },
  { preview: { detail: "SECRET-ERROR" } },
  { preview: { ...clear, requiresServerRevalidation: false } },
])
  test("safe unavailable without retry " + JSON.stringify(scenario), () =>
    run({ enabled: true, ...scenario }, async (p) => {
      await add(p);
      await p.getByRole("button", { name: "Kiểm tra phân công" }).click();
      await p
        .getByRole("alert")
        .filter({
          hasText: /Không kiểm tra được phân công|Không xem trước được/,
        })
        .waitFor();
      assert.equal(
        await p.evaluate(
          () => window.fixture.calls.filter((c) => c.drafts).length,
        ),
        1,
      );
    }),
  );
test("double click cannot queue previews, busy fields lock and scope replacement aborts stale result", () =>
  run({ enabled: true, deferred: "old" }, async (p) => {
    await add(p);
    await p
      .getByRole("button", { name: "Kiểm tra phân công" })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await p.getByRole("status", { name: "Đang xử lý kế hoạch ca" }).waitFor();
    assert.equal(
      await p.evaluate(
        () => window.fixture.calls.filter((c) => c.drafts).length,
      ),
      1,
    );
    for (const label of ["Nhân viên", "Ca làm việc", "Ngày làm việc"])
      assert.equal(
        await p.getByLabel(label, { exact: true }).isDisabled(),
        true,
      );
    assert.equal(
      await p.getByRole("button", { name: "Xóa phân công 1" }).isDisabled(),
      true,
    );
    await p.evaluate(() => window.setScope(2));
    await p.waitForFunction(
      () => window.fixture.calls.find((c) => c.drafts).aborted,
    );
    await p.evaluate((v) => window.fixture.finish("old", v), clear);
    assert.equal(
      await p
        .getByRole("region", { name: "Kết quả kiểm tra phân công" })
        .count(),
      0,
    );
    assert.equal(
      await p.evaluate(
        () => window.fixture.calls.find((c) => c.drafts).aborted,
      ),
      true,
    );
  }));
test("remove draft invalidates prior preview", () =>
  run({ enabled: true }, async (p) => {
    await add(p);
    await p.getByRole("button", { name: "Kiểm tra phân công" }).click();
    await p
      .getByRole("region", { name: "Kết quả kiểm tra phân công" })
      .waitFor();
    await p.getByRole("button", { name: "Xóa phân công 1" }).click();
    assert.equal(
      await p
        .getByRole("region", { name: "Kết quả kiểm tra phân công" })
        .count(),
      0,
    );
    assert.ok(
      await p.getByRole("button", { name: "Kiểm tra phân công" }).isDisabled(),
    );
  }));
for (const auth of [
  { status: 401, body: {} },
  { body: { ...session, mustChangePassword: true } },
])
  test("anonymous/restricted no draft or preview " + auth.status, () =>
    run({ enabled: true, auth }, async (p) => {
      await p
        .getByText("Cần phiên đăng nhập đã xác minh và không bị hạn chế.")
        .waitFor();
      assert.equal(await p.getByLabel("Nhân viên", { exact: true }).count(), 0);
      assert.equal(
        await p.evaluate(
          () => window.fixture.calls.filter((c) => c.drafts).length,
        ),
        0,
      );
    }),
  );
test("identity replacement removes drafts and ignores late preview", () =>
  run({ enabled: true, deferred: "old" }, async (p) => {
    await add(p);
    await p.getByRole("button", { name: "Kiểm tra phân công" }).click();
    await p.getByRole("status", { name: "Đang xử lý kế hoạch ca" }).waitFor();
    await p.evaluate(
      async (s) => {
        window.fixture.scenario.auth = { body: s };
        await window.fixture.revalidate();
      },
      { ...session, user: { ...session.user, id: "8" } },
    );
    await p.getByLabel("Nhân viên", { exact: true }).waitFor();
    await p.evaluate((v) => window.fixture.finish("old", v), clear);
    assert.equal(
      await p
        .getByRole("region", { name: "Kết quả kiểm tra phân công" })
        .count(),
      0,
    );
    assert.ok(
      await p.getByRole("button", { name: "Kiểm tra phân công" }).isDisabled(),
    );
  }));
