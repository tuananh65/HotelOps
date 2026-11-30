import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "@playwright/test";

const secret = "PRIVATE-ROLE-ERROR";
const token = "PRIVATE-CSRF-TOKEN";
const tag = '"ABCDEF0123456789"',
  nextTag = '"ABCDEF0123456790"';
const profile = (id = 42, fullName = "Server Employee") => ({
  id,
  fullName,
  email: "server@example.test",
  phone: "123",
});
const ok = (id = 42, etag = tag, name = "Server Employee") => ({
  body: profile(id, name),
  headers: { ETag: etag },
});
const problem = (status, fields = {}) => ({
  status,
  body: {
    status,
    title: fields.code ?? secret,
    detail: secret,
    traceId: token,
    ...fields,
  },
});
const session = (restricted = false, id = "7") => ({
  user: { id, username: "manager", name: "Confirmed Manager" },
  expiresAt: "2026-11-07T12:00:00Z",
  absoluteExpiresAt: "2026-11-07T20:00:00Z",
  mustChangePassword: restricted,
  csrfToken: token,
});
const unknown =
  "Chưa xác nhận gán vai trò; vai trò có thể đã được gán. Không tự gửi lại. Nhờ quản trị viên kiểm tra trước khi thay đổi tiếp.";

const bundle = await build({
  loader: { ".css": "empty" },
  stdin: {
    loader: "tsx",
    resolveDir: process.cwd(),
    contents: `
  import React, { StrictMode } from "react";
  import { createRoot } from "react-dom/client";
  import { BrowserRouter } from "react-router-dom";
  import { AuthProvider } from "./src/auth/AuthProvider";
  import { AuthRouteHost } from "./src/auth/AuthRouteHost";
  import { createAuthStore } from "./src/auth/authStore";
  import { createAuthApi } from "./src/auth/authApi";
  import { assignmentBranchId, normalizeAssignmentRole } from "./src/users/useAssignUserRole";
  const s=window.scenario, calls=[], unexpected=[], waiting=new Map();
  const queues={
    "/api/auth/session":[...(s.sessions??[{body:${JSON.stringify(session())}}])],
    "/api/auth/csrf":[...(s.csrf??[{body:{csrfToken:${JSON.stringify(token)},headerName:"X-CSRF-TOKEN"}}])],
    "/api/users/42/profile":[...(s.reads??[${JSON.stringify(ok())}])],
    "/api/users/42/roles":[...(s.posts??[{status:201,body:{id:91,userId:42,branchId:123,roleCode:"HK_STAFF",assignedBy:7,assignedAtUtc:"2026-11-07T04:05:06Z",isActive:true,expiresAtUtc:null},headers:{ETag:${JSON.stringify(nextTag)}}}])],
    "/api/auth/login":[{body:${JSON.stringify(session(false, "8"))}}],
    ...s.responses
  };
  function respond(r){if(r.bodyReadFailure)return{status:r.status,headers:new Headers({"Content-Type":"application/json"}),text:async()=>{throw new Error(${JSON.stringify(secret)});}};if(r.network)throw new Error(${JSON.stringify(secret)});if(r.timeout)throw new DOMException(${JSON.stringify(secret)},"TimeoutError");if(r.cancelled)throw new DOMException(${JSON.stringify(secret)},"AbortError");return new Response(r.raw??JSON.stringify(r.body),{status:r.status??200,headers:{"Content-Type":r.type??"application/json",...r.headers}});}
  const fetcher=async(url,init)=>{const c={url,method:init.method,body:init.body,headers:Object.fromEntries(new Headers(init.headers)),credentials:init.credentials,cache:init.cache,redirect:init.redirect,aborted:init.signal?.aborted??false};calls.push(c);init.signal?.addEventListener("abort",()=>{c.aborted=true;},{once:true});let r=queues[url]?.shift();if(!r && url.startsWith("/api/roles?"))r={body:{items:["HK_STAFF","HK_SUPERVISOR","MAINTENANCE_STAFF","MAINTENANCE_LEAD","STOREKEEPER"].map((roleCode,index)=>({roleId:index+1,roleCode,roleName:roleCode,description:null,isSystemRole:true,isActive:true,assignedUserCount:0,permissionGrantCount:0})),page:1,pageSize:25,total:5}};if(!r && (url.startsWith("/api/users/")&&url.includes("/effective-access")||url==="/api/auth/profile"))r={status:403,body:{status:403,title:"PERMISSION_DENIED"}};if(!r){unexpected.push(url);throw new Error("Unexpected request");}if(r.deferred)return new Promise((resolve,reject)=>waiting.set(r.deferred,{resolve,reject}));return respond(r);};
  window.fetch=fetcher;const store=createAuthStore(createAuthApi(fetcher));const host=<AuthRouteHost/>;const root=createRoot(document.getElementById("root"));
  root.render(<StrictMode><BrowserRouter><AuthProvider store={store} fallback={host}>{host}</AuthProvider></BrowserRouter></StrictMode>);
  window.fixture={calls,unexpected,parseBranch:assignmentBranchId,normalizeRole:normalizeAssignmentRole,snapshot:()=>store.getSnapshot(),revalidate:()=>store.revalidate(),login:()=>store.login({username:"manager",password:"test-only"}),
    navigate(path){history.pushState(null,"",path);dispatchEvent(new PopStateEvent("popstate"));},
    finish(tag,r){const p=waiting.get(tag);if(!p)throw new Error("Missing deferred response");waiting.delete(tag);try{p.resolve(respond(r));}catch(e){p.reject(e);}},unmount(){root.unmount();}
  };
`,
  },
  bundle: true,
  write: false,
  metafile: true,
  format: "iife",
  platform: "browser",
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
async function settle(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
}

async function calls(page, url) {
  return page.evaluate(
    (url) => window.fixture.calls.filter((c) => !url || c.url === url),
    url,
  );
}
async function finish(page, label, reply) {
  await page.evaluate(
    ({ label, reply }) => window.fixture.finish(label, reply),
    { label, reply },
  );
  await settle(page);
}
async function navigate(page, path) {
  await page.evaluate((path) => window.fixture.navigate(path), path);
  await settle(page);
}
const body = (page) => page.locator("body").innerText();
const review = async (page, branchId = "123", roleCode = "HK_STAFF") => {
  await page
    .getByRole("combobox", { name: "Mã vai trò", exact: true })
    .selectOption(roleCode);
  await page
    .getByRole("textbox", { name: "Mã chi nhánh", exact: true })
    .fill(branchId);
  await page
    .getByRole("button", { name: "Xem lại phân công", exact: true })
    .click();
};
const confirm = async (page) => {
  await page
    .getByRole("button", { name: "Xác nhận phân công vai trò", exact: true })
    .click();
  await settle(page);
};
const ready = (page) =>
  page
    .getByRole("form", { name: "Phân công vai trò người dùng", exact: true })
    .waitFor();
async function withAssignment(scenario, run, path = "/users/42/roles/assign") {
  const page = await browser.newPage(),
    errors = [],
    logs = [],
    network = [];
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => logs.push(m.text()));
  await page.route("**/*", (route) => {
    if (route.request().resourceType() === "document")
      return route.fulfill({
        contentType: "text/html",
        body: '<div id="root"></div>',
      });
    network.push(route.request().url());
    return route.abort();
  });
  try {
    await page.goto(`http://hotelops.test${path}`);
    await page.evaluate((scenario) => {
      window.scenario = scenario;
      window.storageTouches = 0;
      for (const key of ["localStorage", "sessionStorage", "indexedDB"])
        Object.defineProperty(window, key, {
          configurable: true,
          get() {
            window.storageTouches++;
            throw new Error("Forbidden storage");
          },
        });
    }, scenario);
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    await settle(page);
    await run(page);
    await settle(page);
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    assert.deepEqual(await page.evaluate(() => window.fixture.unexpected), []);
    assert.equal(await page.evaluate(() => window.storageTouches), 0);
    assert.ok(
      !logs.some((line) => line.includes(secret) || line.includes(token)),
    );
    assert.ok(!(await body(page)).includes(secret));
    assert.ok(!(await body(page)).includes(token));
    for (const c of await calls(page)) {
      assert.equal(
        c.credentials,
        c.url === "/api/auth/profile" ? "same-origin" : "include",
      );
      assert.equal(c.cache, "no-store");
      assert.equal(c.redirect, "error");
      assert.equal(c.headers.authorization, undefined);
      if (c.method === "POST" && c.url.startsWith("/api/users/")) {
        assert.equal(c.headers["x-csrf-token"], token);
        assert.equal(c.headers["content-type"], "application/json");
        assert.ok(/^"[0-9A-F]{16}"$/.test(c.headers["if-match"]));
      }
    }
  } finally {
    await page.close();
  }
}

const assignment = (userId = 42, branchId = 123, etag = nextTag) => ({
  status: 201,
  body: {
    id: 91,
    userId,
    branchId,
    roleCode: "HK_STAFF",
    assignedBy: 7,
    assignedAtUtc: "2026-11-07T04:05:06Z",
    isActive: true,
    expiresAtUtc: null,
  },
  headers: { ETag: etag },
});
const posts = async (p) =>
  (await calls(p)).filter(
    (c) => c.method === "POST" && c.url.startsWith("/api/users/"),
  );
test("canonical graph includes accepted clients without mock Shell or assignment prototypes", () => {
  const paths = Object.keys(bundle.metafile.inputs).map((p) =>
    p.replaceAll("\\", "/"),
  );
  for (const file of [
    "auth/authStore.ts",
    "auth/AuthProvider.tsx",
    "users/userProfileApi.ts",
    "users/userRoleAssignmentApi.ts",
    "users/AssignUserRoleFlowBoundary.tsx",
  ])
    assert.ok(paths.some((p) => p.endsWith(file)));
  assert.ok(
    !paths.some((p) =>
      /src\/(services(?:\/|\.ts)|i18n\.tsx|mocks\/|prototypes\/|screens\/users\/)/.test(
        p,
      ),
    ),
  );
  // Canonical FE04 uses ui.tsx for static PageHeader metadata, not prototype storage.
  assert.ok(paths.some((p) => p.endsWith("shared-host/SharedAuthHost.tsx")));
  assert.ok(!paths.some((p) => p.endsWith("auth/StandaloneAuthRouteHost.tsx")));
});
for (const [restricted, path] of [
  [false, "/login"],
  [true, "/change-password"],
])
  test(`guard ${path} has no management call`, async () => {
    await withAssignment(
      { sessions: [restricted ? { body: session(true) } : problem(401)] },
      async (p) => {
        await p.waitForFunction((path) => location.pathname === path, path);
        assert.equal(
          (await calls(p)).filter((c) => c.url.startsWith("/api/users")).length,
          0,
        );
      },
    );
  });
for (const reply of [{ deferred: "startup" }, problem(503)])
  test(`startup ${reply.status ?? "pending"} hides mutation`, async () => {
    await withAssignment({ sessions: [reply] }, async (p) => {
      assert.equal(await p.locator("input[name=branchId]").count(), 0);
      assert.equal(
        (await calls(p)).filter((c) => c.url.startsWith("/api/users")).length,
        0,
      );
    });
  });
for (const id of ["0", "-1", "1.5", "bad", "9007199254740992"])
  test(`invalid target ${id} no GET/POST`, async () => {
    await withAssignment(
      {},
      async (p) => {
        await p
          .getByRole("heading", {
            name: "Mã người dùng không hợp lệ",
            exact: true,
          })
          .waitFor();
        assert.equal(
          (await calls(p)).filter((c) => c.url.startsWith("/api/users")).length,
          0,
        );
      },
      `/users/${id}/roles/assign`,
    );
  });
for (const etag of [
  undefined,
  "",
  'W/"ABCDEF0123456789"',
  '"abcdef0123456789"',
])
  test(`invalid GET ETag ${String(etag)} cannot Assign`, async () => {
    await withAssignment(
      {
        reads: [
          {
            body: profile(),
            headers: etag === undefined ? {} : { ETag: etag },
          },
        ],
      },
      async (p) => {
        await p.getByRole("alert").waitFor();
        assert.equal(await p.locator("input[name=branchId]").count(), 0);
        assert.equal((await posts(p)).length, 0);
      },
    );
  });
test("wrong target DTO is rejected before showing identity", async () => {
  await withAssignment({ reads: [ok(43, tag, "Wrong Target")] }, async (p) => {
    await p.getByRole("alert").waitFor();
    assert.ok(!(await body(p)).includes("Wrong Target"));
    assert.equal(await p.locator("input[name=branchId]").count(), 0);
  });
});
for (const reply of [problem(403), problem(404), problem(503)])
  test(`GET failure ${reply.status} hides snapshot`, async () => {
    await withAssignment({ reads: [reply] }, async (p) => {
      await p.getByRole("alert").waitFor();
      assert.ok(!(await body(p)).includes("server@example.test"));
      assert.equal((await posts(p)).length, 0);
    });
  });
test("profile-only admission, server identity and exact confirmed POST without permission inference", async () => {
  await withAssignment({}, async (p) => {
    await ready(p);
    const text = await body(p);
    assert.ok(text.includes("Server Employee"));
    assert.ok(text.includes("server@example.test"));
    assert.ok(text.includes("Tải hồ sơ không cấp quyền gán vai trò"));
    assert.ok(
      !/Target is ACTIVE|Branch is active|Membership does not exist/.test(text),
    );
    assert.equal(
      (await calls(p)).filter((c) => c.url === "/api/users").length,
      0,
    );
    await review(p);
    assert.equal((await posts(p)).length, 0);
    const preview = await p
      .getByRole("region", { name: "Xem lại gán vai trò" })
      .innerText();
    assert.ok(preview.includes("Mã tài khoản: 42"));
    assert.ok(preview.includes("Chi nhánh 123"));
    await confirm(p);
    await p.getByRole("status", { name: "Gán vai trò đã xác nhận" }).waitFor();
    const write = (await posts(p))[0];
    assert.equal((await posts(p)).length, 1);
    assert.equal(write.url, "/api/users/42/roles");
    assert.equal(write.body, '{"roleCode":"HK_STAFF","branchId":123}');
    assert.equal(write.headers["if-match"], tag);
    assert.equal((await calls(p, "/api/auth/csrf")).length, 1);
    const result = await p
      .getByRole("status", { name: "Gán vai trò đã xác nhận" })
      .innerText();
    for (const value of [
      "mã: 91",
      "Mã người dùng: 42",
      "Chi nhánh 123",
      "Mã vai trò: Nhân viên buồng phòng",
      "Đang hoạt động: true",
      "Người phân công: 7",
      "Phân công lúc (UTC): 2026-11-07T04:05:06Z",
      "Hết hạn lúc (UTC): null",
    ])
      assert.ok(result.includes(value));
    assert.equal(new URL(p.url()).pathname, "/users/42/roles/assign");
    assert.equal(
      (await p.evaluate(() => window.fixture.snapshot())).session.user.id,
      "7",
    );
  });
});
for (const branch of [
  "",
  "0",
  "-1",
  "1.5",
  "1e3",
  "9007199254740992",
  " 123 ",
  "abc",
  "+123",
])
  test(`invalid decimal destination ${JSON.stringify(branch)} has no confirmation/POST`, async () => {
    await withAssignment({}, async (p) => {
      await ready(p);
      await review(p, branch);
      await p.getByRole("alert").waitFor();
      assert.equal(
        await p
          .getByRole("button", {
            name: "Xác nhận phân công vai trò",
            exact: true,
          })
          .count(),
        0,
      );
      assert.equal((await posts(p)).length, 0);
    });
  });
for (const branch of ["1", "000123", String(Number.MAX_SAFE_INTEGER)])
  test(`valid decimal destination ${branch} snapshotted numerically`, async () => {
    await withAssignment(
      { posts: [assignment(42, Number(branch))] },
      async (p) => {
        await ready(p);
        await review(p, branch);
        await confirm(p);
        await p
          .getByRole("status", { name: "Gán vai trò đã xác nhận" })
          .waitFor();
        assert.equal(
          (await posts(p))[0].body,
          JSON.stringify({ roleCode: "HK_STAFF", branchId: Number(branch) }),
        );
      },
    );
  });
test("editing destination invalidates review; Enter does not POST", async () => {
  await withAssignment({}, async (p) => {
    await ready(p);
    await review(p);
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "detached" });
    await p
      .getByRole("textbox", { name: "Mã chi nhánh", exact: true })
      .fill("456");
    assert.equal(
      await p
        .getByRole("button", {
          name: "Xác nhận phân công vai trò",
          exact: true,
        })
        .count(),
      0,
    );
    await p
      .getByRole("textbox", { name: "Mã chi nhánh", exact: true })
      .press("Enter");
    assert.equal((await posts(p)).length, 0);
  });
});
test("StrictMode, double confirm and repeated Enter never duplicate POST", async () => {
  await withAssignment({ posts: [{ deferred: "post" }] }, async (p) => {
    await ready(p);
    assert.equal((await calls(p, "/api/users/42/profile")).length, 1);
    assert.equal((await posts(p)).length, 0);
    await review(p);
    await p
      .getByRole("button", { name: "Xác nhận phân công vai trò", exact: true })
      .evaluate((b) => {
        b.click();
        b.click();
        b.dispatchEvent(
          new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
        );
      });
    await settle(p);
    assert.equal((await posts(p)).length, 1);
    await finish(p, "post", assignment());
    await p.getByRole("status", { name: "Gán vai trò đã xác nhận" }).waitFor();
    assert.equal((await posts(p)).length, 1);
  });
});
for (const [code, message] of [
  ["TARGET_NOT_ACTIVE", "tài khoản đích không hoạt động"],
  ["PRIMARY_SCOPE_CONFLICT", "Phạm vi không tương thích"],
  ["EXISTING_ROLE_PATH_CONFLICT", "Gán mới yêu cầu chưa có bản ghi"],
  ["LAST_DURABLE_ADMIN", "quản trị viên thường trực cuối cùng"],
])
  test(`known conflict ${code} remains rejected without repair`, async () => {
    await withAssignment({ posts: [problem(409, { code })] }, async (p) => {
      await ready(p);
      await review(p);
      await confirm(p);
      await p.getByRole("alert").waitFor();
      assert.ok((await body(p)).includes(message));
      assert.equal((await posts(p)).length, 1);
      assert.equal(
        await p
          .getByRole("status", { name: "Gán vai trò đã xác nhận" })
          .count(),
        0,
      );
    });
  });
for (const [status, code] of [
  [400, "VALIDATION_FAILED"],
  [400, "CSRF_VALIDATION_FAILED"],
  [403, "ROLE_ASSIGNMENT_NOT_ALLOWED"],
  [404, "USER_NOT_FOUND"],
  [428, "IF_MATCH_REQUIRED"],
  [413, "REQUEST_TOO_LARGE"],
  [415, "UNSUPPORTED_MEDIA_TYPE"],
])
  test(`POST rejected ${status}/${code} no replay`, async () => {
    await withAssignment({ posts: [problem(status, { code })] }, async (p) => {
      await ready(p);
      await review(p);
      await confirm(p);
      await p.getByRole("alert").waitFor();
      assert.equal((await posts(p)).length, 1);
      if ([403, 404, 428].includes(status)) {
        assert.ok(!(await body(p)).includes("server@example.test"));
        assert.equal(await p.locator("input[name=branchId]").count(), 0);
      }
      if (status === 403)
        assert.ok(
          (await body(p)).includes(
            "không xác nhận tài khoản có tồn tại hay không",
          ),
        );
    });
  });
test("412 removes old confirmation; explicit Reload and review use fresh ETag", async () => {
  await withAssignment(
    {
      reads: [ok(), ok(42, nextTag, "Changed Target")],
      posts: [problem(412), assignment(42, 456, '"ABCDEF0123456791"')],
      csrf: [
        { body: { csrfToken: token, headerName: "X-CSRF-TOKEN" } },
        { body: { csrfToken: token, headerName: "X-CSRF-TOKEN" } },
      ],
    },
    async (p) => {
      await ready(p);
      await review(p);
      await confirm(p);
      await p.getByRole("alert").waitFor();
      assert.equal((await calls(p, "/api/users/42/profile")).length, 1);
      assert.equal(await p.locator("input[name=branchId]").count(), 0);
      await p
        .getByRole("button", { name: "Tải lại hồ sơ cá nhân", exact: true })
        .click();
      await ready(p);
      assert.ok((await body(p)).includes("Changed Target"));
      assert.equal(
        await p
          .getByRole("textbox", { name: "Mã chi nhánh", exact: true })
          .inputValue(),
        "",
      );
      assert.equal((await posts(p)).length, 1);
      await review(p, "456");
      await confirm(p);
      await p
        .getByRole("status", { name: "Gán vai trò đã xác nhận" })
        .waitFor();
      assert.equal((await posts(p))[1].headers["if-match"], nextTag);
    },
  );
});
for (const recovery of [{ body: session() }, problem(401), problem(503)])
  test(`401 bounded recovery ${recovery.status ?? 200}, no POST replay`, async () => {
    await withAssignment(
      { posts: [problem(401)], sessions: [{ body: session() }, recovery] },
      async (p) => {
        await ready(p);
        await review(p);
        await confirm(p);
        await p.waitForFunction(
          () =>
            window.fixture.calls.filter((c) => c.url === "/api/auth/session")
              .length === 2,
        );
        await settle(p);
        assert.equal((await posts(p)).length, 1);
        assert.equal((await calls(p, "/api/users/42/profile")).length, 1);
        assert.equal(await p.locator("input[name=branchId]").count(), 0);
      },
    );
  });
test("unreadable POST 401 recovers session once while retaining uncertainty", async () => {
  await withAssignment(
    {
      posts: [{ status: 401, bodyReadFailure: true }],
      sessions: [{ body: session() }, { body: session() }],
      reads: [ok(), ok(42, nextTag)],
    },
    async (p) => {
      await ready(p);
      await review(p);
      await confirm(p);
      await p.getByText(unknown, { exact: true }).waitFor();
      assert.equal((await calls(p, "/api/auth/session")).length, 2);
      assert.equal(await p.locator("input[name=branchId]").count(), 0);
      await p
        .getByRole("button", { name: "Tải lại hồ sơ cá nhân", exact: true })
        .click();
      await p
        .getByText("Email: server@example.test", { exact: true })
        .waitFor();
      assert.equal(await p.locator("input[name=branchId]").count(), 0);
      assert.equal((await posts(p)).length, 1);
      assert.equal((await calls(p, "/api/auth/session")).length, 2);
      assert.equal(
        await p
          .getByRole("status", { name: "Gán vai trò đã xác nhận" })
          .count(),
        0,
      );
    },
  );
});

test("bootstrap failure stays NOT_DISPATCHED without automatic retry", async () => {
  await withAssignment({ csrf: [problem(503)] }, async (p) => {
    await ready(p);
    await review(p);
    await confirm(p);
    await p.getByRole("alert").waitFor();
    assert.ok((await body(p)).includes("Không gửi yêu cầu gán vai trò."));
    assert.equal((await posts(p)).length, 0);
    assert.equal((await calls(p, "/api/auth/csrf")).length, 1);
  });
});
for (const reply of [
  { status: 403, bodyReadFailure: true },
  { status: 503, bodyReadFailure: true },
  { status: 201, bodyReadFailure: true },
  problem(409, { code: "UNKNOWN_CONFLICT" }),
  problem(500),
  problem(503),
  { network: true },
  { timeout: true },
  { cancelled: true },
  { status: 201, raw: "{", headers: { ETag: nextTag } },
])
  test(`uncertain ${JSON.stringify(reply)} stays locked after Reload`, async () => {
    await withAssignment(
      { posts: [reply], reads: [ok(), ok(42, nextTag)] },
      async (p) => {
        await ready(p);
        await review(p);
        await confirm(p);
        await p.getByText(unknown, { exact: true }).waitFor();
        await p
          .getByRole("button", { name: "Tải lại hồ sơ cá nhân", exact: true })
          .click();
        await p
          .getByText("Email: server@example.test", { exact: true })
          .waitFor();
        assert.equal(await p.locator("input[name=branchId]").count(), 0);
        assert.equal(
          await p
            .getByRole("button", {
              name: /Xác nhận phân công vai trò|Xem lại phân công|Retry Assign/,
            })
            .count(),
          0,
        );
        assert.equal((await posts(p)).length, 1);
        assert.equal((await calls(p, "/api/auth/session")).length, 1);
        assert.equal(
          await p
            .getByRole("status", { name: "Gán vai trò đã xác nhận" })
            .count(),
          0,
        );
      },
    );
  });
test("late unreadable POST 401 cannot recover a replacement identity", async () => {
  await withAssignment(
    {
      posts: [{ deferred: "post" }],
      sessions: [{ body: session() }, { body: session(false, "8") }],
    },
    async (p) => {
      await ready(p);
      await review(p);
      await confirm(p);
      await p.evaluate(() => window.fixture.revalidate());
      await settle(p);
      await finish(p, "post", { status: 401, bodyReadFailure: true });
      await p.getByText(unknown, { exact: true }).waitFor();
      assert.equal((await calls(p, "/api/auth/session")).length, 2);
      assert.equal(
        await p.evaluate(() => window.fixture.snapshot().session.user.id),
        "8",
      );
      assert.equal((await posts(p)).length, 1);
      assert.equal(await p.locator("input[name=branchId]").count(), 0);
    },
  );
});

for (const id of ["7", "8"])
  test(`owner replacement ${id} aborts POST and ignores late 201`, async () => {
    await withAssignment(
      {
        posts: [{ deferred: "post" }],
        sessions: [{ body: session() }, { body: session(false, id) }],
      },
      async (p) => {
        await ready(p);
        await review(p);
        await confirm(p);
        await p.evaluate(() => window.fixture.revalidate());
        await settle(p);
        await finish(p, "post", assignment());
        await p.getByText(unknown, { exact: true }).waitFor();
        assert.equal((await posts(p))[0].aborted, true);
        assert.equal(
          await p
            .getByRole("status", { name: "Gán vai trò đã xác nhận" })
            .count(),
          0,
        );
        assert.equal(await p.locator("input[name=branchId]").count(), 0);
      },
    );
  });
test("session unavailable while POST pending stays uncertain after explicit recovery", async () => {
  await withAssignment(
    {
      posts: [{ deferred: "post" }],
      sessions: [{ body: session() }, problem(503), { body: session() }],
    },
    async (p) => {
      await ready(p);
      await review(p);
      await confirm(p);
      await p.evaluate(() => window.fixture.revalidate());
      await settle(p);
      assert.equal(await p.locator("input[name=branchId]").count(), 0);
      assert.ok(!(await body(p)).includes("server@example.test"));
      await finish(p, "post", assignment());
      await p
        .getByRole("button", { name: "Kiểm tra phiên đăng nhập", exact: true })
        .click();
      await p.getByText(unknown, { exact: true }).waitFor();
      assert.equal((await posts(p))[0].aborted, true);
      assert.equal(
        await p
          .getByRole("status", { name: "Gán vai trò đã xác nhận" })
          .count(),
        0,
      );
    },
  );
});
test("expired session during POST cannot be restored by late 201", async () => {
  await withAssignment(
    {
      posts: [{ deferred: "post" }],
      sessions: [{ body: session() }, problem(401)],
    },
    async (p) => {
      await ready(p);
      await review(p);
      await confirm(p);
      await p.evaluate(() => window.fixture.revalidate());
      await settle(p);
      await finish(p, "post", assignment());
      assert.equal(new URL(p.url()).pathname, "/login");
      assert.ok(!(await body(p)).includes("server@example.test"));
      assert.equal((await posts(p))[0].aborted, true);
    },
  );
});
for (const id of ["7", "8"])
  test(`owner replacement ${id} drops late GET`, async () => {
    await withAssignment(
      {
        reads: [{ deferred: "read" }, ok(42, nextTag, "Fresh Owner")],
        sessions: [{ body: session() }, { body: session(false, id) }],
      },
      async (p) => {
        await p.waitForFunction(() =>
          window.fixture.calls.some((c) => c.url === "/api/users/42/profile"),
        );
        await p.evaluate(() => window.fixture.revalidate());
        await ready(p);
        await finish(p, "read", ok(42, tag, "Old Owner"));
        assert.ok((await body(p)).includes("Fresh Owner"));
        assert.ok(!(await body(p)).includes("Old Owner"));
      },
    );
  });
test("target navigation aborts old GET and ignores late identity", async () => {
  await withAssignment(
    {
      reads: [{ deferred: "read" }],
      responses: {
        "/api/users/43/profile": [ok(43, nextTag, "Second Target")],
      },
    },
    async (p) => {
      await p.waitForFunction(() =>
        window.fixture.calls.some((c) => c.url === "/api/users/42/profile"),
      );
      await navigate(p, "/users/43/roles/assign");
      await ready(p);
      await finish(p, "read", ok());
      assert.ok((await body(p)).includes("Second Target"));
      assert.ok(!(await body(p)).includes("Server Employee"));
      assert.equal((await calls(p, "/api/users/42/profile"))[0].aborted, true);
    },
  );
});
for (const destination of ["/profile", "/users/43/roles/assign"])
  test(`navigation ${destination} aborts POST; late result cannot publish or redirect`, async () => {
    await withAssignment(
      {
        posts: [{ deferred: "post" }],
        responses: {
          "/api/users/43/profile": [ok(43, nextTag, "Second Target")],
        },
      },
      async (p) => {
        await ready(p);
        await review(p);
        await confirm(p);
        await navigate(p, destination);
        await finish(p, "post", assignment());
        assert.equal(new URL(p.url()).pathname, destination);
        assert.equal((await posts(p))[0].aborted, true);
        assert.equal(
          await p
            .getByRole("status", { name: "Gán vai trò đã xác nhận" })
            .count(),
          0,
        );
      },
    );
  });
test("route unmount aborts GET; late profile stays hidden", async () => {
  await withAssignment({ reads: [{ deferred: "read" }] }, async (p) => {
    await p.waitForFunction(() =>
      window.fixture.calls.some((c) => c.url === "/api/users/42/profile"),
    );
    await navigate(p, "/profile");
    await finish(p, "read", ok());
    assert.equal((await calls(p, "/api/users/42/profile"))[0].aborted, true);
    assert.ok(!(await body(p)).includes("server@example.test"));
  });
});
test("confirmed assignment receipt is removed on ownership replacement", async () => {
  await withAssignment(
    { sessions: [{ body: session() }, { body: session(false, "8") }] },
    async (p) => {
      await ready(p);
      await review(p);
      await confirm(p);
      await p
        .getByRole("status", { name: "Gán vai trò đã xác nhận" })
        .waitFor();
      await p.evaluate(() => window.fixture.revalidate());
      await settle(p);
      assert.equal(
        await p
          .getByRole("status", { name: "Gán vai trò đã xác nhận" })
          .count(),
        0,
      );
    },
  );
});

test("decimal parser rejects newline and whitespace rather than normalizing selectors", async () => {
  await withAssignment({}, async (p) => {
    await ready(p);
    const values = await p.evaluate(() =>
      ["123\n", "123\r", "123\t", " 123", "123 ", "1e3", "-1", "1.5"].map(
        window.fixture.parseBranch,
      ),
    );
    assert.deepEqual(values, Array(8).fill(null));
    assert.equal((await posts(p)).length, 0);
  });
});

for (const role of [
  "HK_STAFF",
  "HK_SUPERVISOR",
  "MAINTENANCE_STAFF",
  "MAINTENANCE_LEAD",
  "STOREKEEPER",
])
  test(`exact V1 role ${role} reviewed and assigned from the active server catalog`, async () => {
    const reply = assignment();
    reply.body.roleCode = role;
    await withAssignment({ posts: [reply] }, async (p) => {
      await ready(p);
      await review(p, "123", role);
      const preview = await p
        .getByRole("region", { name: "Xem lại gán vai trò" })
        .innerText();
      for (const value of [
        "Mã tài khoản: 42",
        "Server Employee",
        "server@example.test",
        `Mã vai trò: ${role}`,
        "Chi nhánh 123",
        "Các vai trò hiện có vẫn được giữ nguyên",
        "Phân công chỉ áp dụng trong chi nhánh này",
      ])
        assert.ok(preview.includes(value));
      assert.equal((await posts(p)).length, 0);
      await confirm(p);
      await p
        .getByRole("status", { name: "Gán vai trò đã xác nhận" })
        .waitFor();
      assert.equal(
        (await posts(p))[0].body,
        JSON.stringify({ roleCode: role, branchId: 123 }),
      );
      assert.equal(
        (await calls(p)).filter((c) => /\/api\/permissions/.test(c.url)).length,
        0,
      );
    });
  });

for (const role of [
  "",
  "hk_staff",
  "Hk_Staff",
  "RECEPTION",
  "OWNER",
  "ADMIN",
  "OPERATIONS_MANAGER",
  "CUSTOM_ROLE",
  "HK_STAFF\uFEFF",
  "HK_ STAFF",
])
  test(`unsupported or wrong-case role ${JSON.stringify(role)} cannot confirm`, async () => {
    await withAssignment({}, async (p) => {
      await ready(p);
      assert.equal(
        await p
          .getByRole("combobox", { name: "Mã vai trò", exact: true })
          .locator("option")
          .evaluateAll(
            (options, value) => options.filter((o) => o.value === value).length,
            role,
          ),
        role === "" ? 1 : 0,
      );
      await p
        .getByRole("button", { name: "Xem lại phân công", exact: true })
        .click();
      await p.getByRole("alert").waitFor();
      assert.equal(
        await p
          .getByRole("button", {
            name: "Xác nhận phân công vai trò",
            exact: true,
          })
          .count(),
        0,
      );
      assert.equal((await posts(p)).length, 0);
    });
  });

test("role normalization matches .NET Trim and preserves arbitrary catalog codes", async () => {
  await withAssignment({}, async (p) => {
    await ready(p);
    const result = await p.evaluate(() => {
      const trim =
        "\u0009\u000A\u000B\u000C\u000D\u0020\u0085\u00A0\u1680\u2000\u2001\u2002\u2003\u2004\u2005\u2006\u2007\u2008\u2009\u200A\u2028\u2029\u202F\u205F\u3000";
      return [
        window.fixture.normalizeRole(trim + "HK_STAFF" + trim),
        window.fixture.normalizeRole("\uFEFFHK_STAFF"),
        window.fixture.normalizeRole("hk_staff"),
      ];
    });
    assert.deepEqual(result, ["HK_STAFF", "\uFEFFHK_STAFF", "hk_staff"]);
    await review(p, "123", "HK_STAFF");
    assert.ok(
      (
        await p.getByRole("region", { name: "Xem lại gán vai trò" }).innerText()
      ).includes("Mã vai trò: HK_STAFF"),
    );
    await confirm(p);
    await p.getByRole("status", { name: "Gán vai trò đã xác nhận" }).waitFor();
    assert.equal(
      (await posts(p))[0].body,
      '{"roleCode":"HK_STAFF","branchId":123}',
    );
  });
});

test("editing Role Code consumes review; Enter in either field cannot POST", async () => {
  await withAssignment({}, async (p) => {
    await ready(p);
    await review(p);
    await p.keyboard.press("Escape");
    await p.getByRole("dialog").waitFor({ state: "detached" });
    await p
      .getByRole("combobox", { name: "Mã vai trò", exact: true })
      .selectOption("STOREKEEPER");
    assert.equal(
      await p
        .getByRole("button", {
          name: "Xác nhận phân công vai trò",
          exact: true,
        })
        .count(),
      0,
    );
    await p
      .getByRole("combobox", { name: "Mã vai trò", exact: true })
      .press("Enter");
    await p
      .getByRole("textbox", { name: "Mã chi nhánh", exact: true })
      .press("Enter");
    assert.equal((await posts(p)).length, 0);
  });
});

for (const fields of [
  { code: "TARGET_NOT_ACTIVE", title: "PRIMARY_SCOPE_CONFLICT" },
  { code: "TARGET_NOT_ACTIVE", title: "UNKNOWN" },
  { code: "UNKNOWN", title: "TARGET_NOT_ACTIVE" },
  { code: "TARGET_NOT_ACTIVE", title: null },
  { code: {}, title: "TARGET_NOT_ACTIVE" },
  { code: "TARGET_NOT_ACTIVE", title: "TARGET_NOT_ACTIVE", status: 400 },
])
  test(`strict B-1R uncertainty ${JSON.stringify(fields)} stays locked after reload`, async () => {
    await withAssignment(
      { posts: [problem(409, fields)], reads: [ok(), ok(42, nextTag)] },
      async (p) => {
        await ready(p);
        await review(p);
        await confirm(p);
        await p.getByText(unknown, { exact: true }).waitFor();
        await p
          .getByRole("button", { name: "Tải lại hồ sơ cá nhân", exact: true })
          .click();
        await p
          .getByText("Email: server@example.test", { exact: true })
          .waitFor();
        assert.equal(await p.locator("input").count(), 0);
        assert.equal((await posts(p)).length, 1);
        assert.equal(
          await p
            .getByRole("status", { name: "Gán vai trò đã xác nhận" })
            .count(),
          0,
        );
      },
    );
  });

test("NOT_DISPATCHED requires an explicit new review and confirmation", async () => {
  await withAssignment(
    {
      csrf: [
        problem(503),
        { body: { csrfToken: token, headerName: "X-CSRF-TOKEN" } },
      ],
    },
    async (p) => {
      await ready(p);
      await review(p);
      await confirm(p);
      await p.getByRole("alert").waitFor();
      assert.equal((await posts(p)).length, 0);
      assert.equal(
        await p
          .getByRole("button", {
            name: "Xác nhận phân công vai trò",
            exact: true,
          })
          .count(),
        0,
      );
      await review(p);
      assert.equal((await posts(p)).length, 0);
      await confirm(p);
      await p
        .getByRole("status", { name: "Gán vai trò đã xác nhận" })
        .waitFor();
      assert.equal((await posts(p)).length, 1);
    },
  );
});

test("root unmount aborts mutation; late 201 cannot publish", async () => {
  await withAssignment({ posts: [{ deferred: "post" }] }, async (p) => {
    await ready(p);
    await review(p);
    await confirm(p);
    await p.evaluate(() => window.fixture.unmount());
    await finish(p, "post", assignment());
    assert.equal((await posts(p))[0].aborted, true);
    assert.equal(await p.locator("#root").innerText(), "");
    assert.equal((await posts(p)).length, 1);
  });
});

for (const status of [401, 403, 503]) {
  test(`093 unreadable bootstrap ${status} preserves recovery boundary and sends no POST`, async () => {
    await withAssignment(
      {
        csrf: [{ status, bodyReadFailure: true }],
        sessions: [{ body: session() }, { body: session() }],
      },
      async (p) => {
        await ready(p);
        await review(p);
        await confirm(p);
        if (status === 401)
          await p.waitForFunction(
            () =>
              window.fixture.calls.filter((c) => c.url === "/api/auth/session")
                .length === 2,
          );
        else await p.getByRole("alert").waitFor();
        await settle(p);
        const all = await calls(p);
        assert.equal(all.filter((c) => c.method === "POST").length, 0);
        assert.equal(all.filter((c) => c.url === "/api/auth/csrf").length, 1);
        assert.equal(
          all.filter((c) => c.url === "/api/auth/session").length,
          status === 401 ? 2 : 1,
        );
        if (status === 401)
          assert.equal(await p.locator("input[name=branchId]").count(), 0);
      },
    );
  });
}
