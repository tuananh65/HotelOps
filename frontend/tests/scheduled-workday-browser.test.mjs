import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import { day, shift, session } from "./workday-fixtures.mjs";
const result = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: "tsx",
    contents: `import React,{useState}from'react';import{createRoot}from'react-dom/client';import{AuthProvider}from'./src/auth/AuthProvider';import{createAuthStore}from'./src/auth/authStore';import{createAuthApi}from'./src/auth/authApi';import{ScheduledWorkdayPanel}from'./src/workday/ScheduledWorkdayPanel';const s=window.scenario,calls=[],waiters=[];let working=s.working??false,claimed=false;const d=${JSON.stringify(day())},sh=${JSON.stringify(shift())},sess=${JSON.stringify(session())};if(s.unscheduled){d.isUnscheduled=true;d.shiftAssignmentId=null;}const reply=(v,status=200)=>Response.json(v,{status,headers:{ETag:'"AAAAAAAAAAE="'}});window.fetch=async(u,o)=>{calls.push({url:u,method:o.method});if(u==='/api/auth/session')return (s.anonymous||s.revoked)?reply({},401):reply({...sess,mustChangePassword:s.restricted??false});if(u==='/api/auth/csrf'){if(s.csrfFailure==='network')throw Error('SECRET');if(s.csrfFailure==='cancelled')throw new DOMException('SECRET','AbortError');if(s.csrfFailure==='malformed')return reply({headerName:'Wrong',csrfToken:'SECRET'});if(s.csrfStatus){const r=reply({title:'SECRET',detail:'SECRET',traceId:'SECRET',csrfToken:'SECRET'},s.csrfStatus);if(s.csrfUnreadable)r.text=async()=>{throw Error('SECRET')};return r;}return reply({headerName:'X-CSRF-TOKEN',csrfToken:'synthetic'});}const b=Number(u.split('/')[3]);if(u.endsWith('/own-departments'))return reply(s.memberships??[]);if(u.endsWith('/own-shifts'))return s.shiftInvalid?reply({},401):s.shiftDenied?reply({},403):reply((s.noShifts||s.claimOnce&&claimed)?[]:[{...sh,branchId:b}]);if(u.endsWith('/current')){const f=()=>s.currentInvalid?reply({},401):s.currentDenied?reply({},403):working?reply({...d,branchId:b,openInterval:s.open?{intervalId:3,workItemKind:s.kind??'TASK',workItemId:4,openedAtUtc:d.startedAtUtc,rowVersion:d.rowVersion}:null}):new Response(null,{status:204});if(s.late&&b===1)return new Promise(resolve=>waiters.push(()=>resolve(f())));return f();}const end=u.endsWith('/end');const finish=()=>{if(s.network)throw Error('SECRET');if(s.status)return reply({title:'SECRET'},s.status);working=!end;if(!end)claimed=true;const v={...d,branchId:b,status:end?'ENDED':'WORKING',endedAtUtc:end?(s.endedAtUtc??'2026-11-08T09:00:00Z'):null};delete v.openInterval;return reply(v,end?200:201);};if(s.waitPost)return new Promise(resolve=>waiters.push(()=>resolve(finish())));return finish();};const store=createAuthStore(createAuthApi(window.fetch));function App(){const[b,set]=useState(s.invalid?0:1);return <><button onClick={()=>set(2)}>Change branch</button><ScheduledWorkdayPanel branchId={b} dispatchEnabled={s.enabled??false}/></>;}createRoot(document.getElementById('root')).render(<AuthProvider store={store} fallback={<p>Checking session</p>}><App/></AuthProvider>);window.fixture={calls,recover:()=>{s.currentInvalid=false;s.shiftInvalid=false;s.revoked=false;s.csrfStatus=undefined;s.csrfFailure=undefined;},revoke:()=>{s.revoked=true;},finish:()=>waiters.splice(0).forEach(f=>f()),replace:()=>store.revalidate()};`,
  },
  bundle: true,
  write: false,
  outfile: ".test-output/scheduled-workday-panel.js",
  format: "iife",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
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
  const p = await browser.newPage();
  p.setDefaultTimeout(5000);
  const errors = [],
    logs = [];
  p.on("console", (message) => logs.push(message.text()));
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
            throw Error("Storage forbidden");
          },
        });
    }, s);
    await p.addScriptTag({ content: result.outputFiles[0].text });
    await fn(p);
    assert.deepEqual(errors, []);
    assert.ok(!logs.join(" ").includes("SECRET"));
    assert.ok(!(await p.locator("body").innerText()).includes("SECRET"));
  } finally {
    await p.close();
  }
}
const posts = (p) =>
  p.evaluate(() => window.fixture.calls.filter((c) => c.method === "POST"));
async function choose(p) {
  await p.getByLabel("Ca đã lên lịch", { exact: true }).selectOption("10");
  await p.getByText("Chưa bắt đầu ca").waitFor();
}
async function openReview(p, operation) {
  const before = await p.evaluate(() => window.fixture.calls.length);
  await p
    .getByRole("button", {
      name:
        operation === "start" ? "Bắt đầu ca đã phân" : "Kết thúc ngày làm việc",
      exact: true,
    })
    .click();
  await p
    .getByRole("region", { name: "Xem lại ngày làm việc theo ca" })
    .waitFor();
  assert.equal(
    await p.evaluate(() => window.fixture.calls.length),
    before,
    "opening review must not bootstrap CSRF or POST",
  );
}
async function perform(p, operation) {
  await openReview(p, operation);
  await p
    .getByRole("button", {
      name:
        operation === "start"
          ? "Xác nhận bắt đầu ca"
          : "Xác nhận kết thúc ngày làm việc",
      exact: true,
    })
    .click();
}
test("OFF zero CSRF/POST", () =>
  run({}, async (p) => {
    await choose(p);
    assert.equal(
      await p.getByRole("button", { name: "Bắt đầu ca đã phân" }).isDisabled(),
      true,
    );
    assert.equal(
      (await p.evaluate(() => window.fixture.calls)).filter(
        (c) => c.method === "POST" || c.url.endsWith("/csrf"),
      ).length,
      0,
    );
  }));
test("confirmed start then end refresh authoritative current", () =>
  run({ enabled: true }, async (p) => {
    await choose(p);
    await perform(p, "start");
    await p.getByText("Đang làm việc", { exact: true }).waitFor();
    assert.equal(
      await p.getByRole("button", { name: "Bắt đầu ca đã phân" }).isDisabled(),
      true,
    );
    await perform(p, "end");
    await p.getByText("Chưa bắt đầu ca").waitFor();
    assert.equal((await posts(p)).length, 2);
  }));
test("unsupported open interval blocks End", () =>
  run(
    { enabled: true, working: true, open: true, kind: "UNSUPPORTED" },
    async (p) => {
      await p.getByRole("alert").waitFor();
      assert.equal(
        await p
          .getByRole("button", { name: "Kết thúc ngày làm việc", exact: true })
          .isDisabled(),
        true,
      );
      assert.equal((await posts(p)).length, 0);
    },
  ));
for (const s of [{ restricted: true }, { anonymous: true }, { invalid: true }])
  test("no protected calls " + JSON.stringify(s), () =>
    run(s, async (p) => {
      await p
        .getByText(
          s.invalid
            ? "Chọn mã chi nhánh hợp lệ."
            : "Cần phiên đăng nhập đã xác minh và không bị hạn chế.",
        )
        .waitFor();
      assert.equal(
        (await p.evaluate(() => window.fixture.calls)).filter((c) =>
          c.url.includes("/workdays"),
        ).length,
        0,
      );
    }),
  );
test("double click one POST", () =>
  run({ enabled: true, waitPost: true }, async (p) => {
    await choose(p);
    await openReview(p, "start");
    await p
      .getByRole("button", { name: "Xác nhận bắt đầu ca", exact: true })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await p.waitForFunction(() =>
      window.fixture.calls.some((c) => c.method === "POST"),
    );
    assert.equal((await posts(p)).length, 1);
    await p.evaluate(() => window.fixture.finish());
    await p.getByText("Đang làm việc", { exact: true }).waitFor();
  }));
test("unknown outcome stays locked after refresh", () =>
  run({ enabled: true, network: true }, async (p) => {
    await choose(p);
    await perform(p, "start");
    await p.getByText(/Kết quả thao tác chưa rõ/).waitFor();
    await p
      .getByRole("button", { name: "Tải lại dữ liệu" })
      .evaluate((button) => button.click());
    await p.getByText("Chưa bắt đầu ca").waitFor();
    assert.equal(
      await p.getByLabel("Ca đã lên lịch", { exact: true }).isDisabled(),
      true,
    );
    assert.equal(
      await p.getByRole("button", { name: "Bắt đầu ca đã phân" }).isDisabled(),
      true,
    );
    assert.equal((await posts(p)).length, 1);
  }));
test("branch replacement ignores stale current", () =>
  run({ late: true, working: true }, async (p) => {
    await p.waitForFunction(() =>
      window.fixture.calls.some((c) => c.url.endsWith("/current")),
    );
    await p
      .getByRole("button", { name: "Change branch" })
      .evaluate((button) => button.click());
    await p.getByText("Đang làm việc", { exact: true }).waitFor();
    await p.evaluate(() => window.fixture.finish());
    assert.ok(
      await p.evaluate(() =>
        window.fixture.calls.some((c) =>
          c.url.includes("/branches/2/workdays/current"),
        ),
      ),
    );
  }));
test("session replacement ignores late POST", () =>
  run({ enabled: true, waitPost: true }, async (p) => {
    await choose(p);
    await perform(p, "start");
    await p.waitForFunction(() =>
      window.fixture.calls.some((c) => c.method === "POST"),
    );
    await p.evaluate(() => window.fixture.replace());
    await p.getByText("Chưa bắt đầu ca").waitFor();
    await p.evaluate(() => window.fixture.finish());
    assert.equal(await p.getByText(/Đã bắt đầu ca/).count(), 0);
    assert.equal((await posts(p)).length, 1);
  }));
test("current denial blocks Start", () =>
  run({ enabled: true, currentDenied: true }, async (p) => {
    await p
      .getByText(/Bạn chưa được phép ghi nhận ca tại chi nhánh này/)
      .waitFor();
    await p.getByLabel("Ca đã lên lịch", { exact: true }).selectOption("10");
    assert.equal(
      await p.getByRole("button", { name: "Bắt đầu ca đã phân" }).isDisabled(),
      true,
    );
  }));
test("shift denial permits independent End", () =>
  run({ enabled: true, working: true, shiftDenied: true }, async (p) => {
    await p.getByText("Đang làm việc", { exact: true }).waitFor();
    await perform(p, "end");
    await p.getByText("Chưa bắt đầu ca").waitFor();
    assert.equal((await posts(p)).length, 1);
  }));
for (const status of [401, 403, 409, 412, 503])
  test("UI mutation error " + status, () =>
    run({ enabled: true, status }, async (p) => {
      await choose(p);
      await perform(p, "start");
      await p
        .getByRole("alert")
        .filter({
          hasText:
            status === 401
              ? "Phiên đăng nhập không hợp lệ"
              : status === 403
                ? "Máy chủ từ chối"
                : status === 409
                  ? "Trạng thái ngày làm việc đã đổi"
                  : status === 412
                    ? "Phiên bản ngày làm việc đã đổi"
                    : "Chưa xác định kết quả",
        })
        .waitFor();
      assert.equal((await posts(p)).length, 1);
    }),
  );
test("double End dispatches once and cannot end empty current", () =>
  run({ enabled: true, working: true, waitPost: true }, async (p) => {
    await p.getByText("Đang làm việc", { exact: true }).waitFor();
    await openReview(p, "end");
    await p
      .getByRole("button", {
        name: "Xác nhận kết thúc ngày làm việc",
        exact: true,
      })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await p.waitForFunction(() =>
      window.fixture.calls.some((c) => c.method === "POST"),
    );
    assert.equal((await posts(p)).length, 1);
    await p.evaluate(() => window.fixture.finish());
    await p.getByText("Chưa bắt đầu ca").waitFor();
    assert.equal(
      await p
        .getByRole("button", { name: "Kết thúc ngày làm việc", exact: true })
        .isDisabled(),
      true,
    );
  }));
test("branch change during POST discards old success", () =>
  run({ enabled: true, waitPost: true }, async (p) => {
    await choose(p);
    await perform(p, "start");
    await p.waitForFunction(() =>
      window.fixture.calls.some((c) => c.method === "POST"),
    );
    await p
      .getByRole("button", { name: "Change branch" })
      .evaluate((button) => button.click());
    await p.getByText("Chưa bắt đầu ca").waitFor();
    await p.evaluate(() => window.fixture.finish());
    assert.equal(await p.getByText(/Đã bắt đầu ca/).count(), 0);
    assert.ok(
      await p.evaluate(() =>
        window.fixture.calls.some((c) =>
          c.url.includes("/branches/2/workdays/current"),
        ),
      ),
    );
    assert.equal((await posts(p)).length, 1);
  }));

for (const scenario of [
  { shiftInvalid: true, working: true },
  { currentInvalid: true, working: true },
  { shiftInvalid: true, working: true, late: true },
]) {
  test(
    "read 401 hides all protected snapshots and requires session recovery " +
      JSON.stringify(scenario),
    () =>
      run({ ...scenario, enabled: true }, async (p) => {
        await p
          .getByText(
            "Phiên đăng nhập không hợp lệ. Xác minh lại trước khi xem hoặc thay đổi ngày làm việc.",
          )
          .waitFor();
        await p.evaluate(() => window.fixture.finish());
        assert.equal(
          await p.getByText("Đang làm việc", { exact: true }).count(),
          0,
        );
        assert.equal(
          await p.getByLabel("Ca đã lên lịch", { exact: true }).count(),
          0,
        );
        assert.equal(
          await p
            .getByRole("button", { name: "Tải lại dữ liệu", exact: true })
            .count(),
          0,
        );
        assert.equal((await posts(p)).length, 0);
        const before = await p.evaluate(() => window.fixture.calls.length);
        await p
          .getByRole("button", { name: "Change branch", exact: true })
          .click();
        assert.equal(
          await p.evaluate(() => window.fixture.calls.length),
          before,
        );
        await p.evaluate(() => window.fixture.revoke());
        await p
          .getByRole("button", { name: "Xác minh lại phiên", exact: true })
          .click();
        await p.waitForFunction(
          () =>
            window.fixture.calls.filter((c) => c.url === "/api/auth/session")
              .length === 2,
        );
        assert.equal((await posts(p)).length, 0);
        assert.equal(
          await p.getByText("Đang làm việc", { exact: true }).count(),
          0,
        );
      }),
  );
}

test("mutation 401 removes previous data and prevents repeated End", () =>
  run({ enabled: true, working: true, status: 401 }, async (p) => {
    await p.getByText("Đang làm việc", { exact: true }).waitFor();
    await perform(p, "end");
    await p
      .getByText(
        "Phiên đăng nhập không hợp lệ. Xác minh lại trước khi xem hoặc thay đổi ngày làm việc.",
      )
      .waitFor();
    assert.equal(
      await p.getByText("Đang làm việc", { exact: true }).count(),
      0,
    );
    assert.equal(
      await p
        .getByRole("button", { name: "Kết thúc ngày làm việc", exact: true })
        .count(),
      0,
    );
    assert.equal((await posts(p)).length, 1);
  }));

test("explicit successful session revalidation restores reads without POST replay", () =>
  run({ enabled: true, working: true, currentInvalid: true }, async (p) => {
    await p
      .getByText(
        "Phiên đăng nhập không hợp lệ. Xác minh lại trước khi xem hoặc thay đổi ngày làm việc.",
      )
      .waitFor();
    await p.evaluate(() => window.fixture.recover());
    await p
      .getByRole("button", { name: "Xác minh lại phiên", exact: true })
      .click();
    await p.getByText("Đang làm việc", { exact: true }).waitFor();
    assert.equal((await posts(p)).length, 0);
    assert.equal(
      (await p.evaluate(() => window.fixture.calls)).filter(
        (c) => c.url === "/api/auth/session",
      ).length,
      2,
    );
  }));

test("malformed End calendar locks replay without confirmed success or refresh", () =>
  run(
    { enabled: true, working: true, endedAtUtc: "2027-02-29T09:00:00Z" },
    async (p) => {
      await p.getByText("Đang làm việc", { exact: true }).waitFor();
      await perform(p, "end");
      await p.getByText(/Kết quả thao tác chưa rõ/).waitFor();
      assert.equal(
        await p.getByText(/Đã ghi nhận kết thúc ca thành công/).count(),
        0,
      );
      assert.equal(
        await p
          .getByRole("button", { name: "Kết thúc ngày làm việc", exact: true })
          .isDisabled(),
        true,
      );
      assert.equal((await posts(p)).length, 1);
      assert.equal(
        (await p.evaluate(() => window.fixture.calls)).filter((c) =>
          c.url.endsWith("/current"),
        ).length,
        1,
      );
    },
  ));

async function triggerScheduled(p, operation) {
  if (operation === "start") await choose(p);
  else await p.getByText("Đang làm việc", { exact: true }).waitFor();
  await perform(p, operation);
}
for (const operation of ["start", "end"]) {
  for (const recovered of [false, true]) {
    test(
      "CSRF 401 " +
        operation +
        " requires confirmed session recovery: " +
        recovered,
      () =>
        run(
          { enabled: true, working: operation === "end", csrfStatus: 401 },
          async (p) => {
            await triggerScheduled(p, operation);
            await p
              .getByText(
                "Phiên đăng nhập không hợp lệ. Xác minh lại trước khi xem hoặc thay đổi ngày làm việc.",
              )
              .waitFor();
            assert.equal(
              await p.getByText("Đang làm việc", { exact: true }).count(),
              0,
            );
            assert.equal(
              await p.getByLabel("Ca đã lên lịch", { exact: true }).count(),
              0,
            );
            const before = await p.evaluate(() => window.fixture.calls.length);
            await p
              .getByRole("button", { name: "Change branch", exact: true })
              .click();
            assert.equal(
              await p.evaluate(() => window.fixture.calls.length),
              before,
            );
            await p.evaluate(
              (success) =>
                success ? window.fixture.recover() : window.fixture.revoke(),
              recovered,
            );
            await p
              .getByRole("button", { name: "Xác minh lại phiên", exact: true })
              .click();
            await p.waitForFunction(
              () =>
                window.fixture.calls.filter(
                  (c) => c.url === "/api/auth/session",
                ).length === 2,
            );
            if (recovered)
              await p
                .getByRole("region", { name: "Ca được phân", exact: true })
                .waitFor();
            else {
              await p
                .getByText(
                  "Cần phiên đăng nhập đã xác minh và không bị hạn chế.",
                  {
                    exact: true,
                  },
                )
                .waitFor();
              assert.equal(
                await p
                  .getByRole("region", { name: "Ca được phân", exact: true })
                  .count(),
                0,
              );
            }
            const calls = await p.evaluate(() => window.fixture.calls);
            assert.equal(
              calls.filter((c) => c.url === "/api/auth/csrf").length,
              1,
            );
            assert.equal((await posts(p)).length, 0);
            assert.ok(!JSON.stringify(calls).includes("SECRET"));
          },
        ),
    );
  }
  for (const status of [403, 503]) {
    test(
      "CSRF " +
        status +
        " " +
        operation +
        " remains operation-level with no POST",
      () =>
        run(
          { enabled: true, working: operation === "end", csrfStatus: status },
          async (p) => {
            await triggerScheduled(p, operation);
            await p
              .getByRole("alert")
              .filter({
                hasText:
                  status === 403 ? "Máy chủ từ chối" : "Dịch vụ chưa khả dụng",
              })
              .waitFor();
            assert.equal(
              await p
                .getByText(
                  "Phiên đăng nhập không hợp lệ. Xác minh lại trước khi xem hoặc thay đổi ngày làm việc.",
                )
                .count(),
              0,
            );
            assert.equal(
              await p
                .getByRole("region", { name: "Ca được phân", exact: true })
                .count(),
              1,
            );
            assert.equal((await posts(p)).length, 0);
            assert.equal(
              (await p.evaluate(() => window.fixture.calls)).filter(
                (c) => c.url === "/api/auth/csrf",
              ).length,
              1,
            );
          },
        ),
    );
  }
}
for (const csrfFailure of ["network", "cancelled", "malformed"]) {
  test(
    "CSRF " + csrfFailure + " cannot dispatch or expose sensitive failure",
    () =>
      run({ enabled: true, csrfFailure }, async (p) => {
        await triggerScheduled(p, "start");
        await p
          .getByRole("alert")
          .filter({ hasText: "Chưa xác nhận thao tác" })
          .waitFor();
        assert.equal((await posts(p)).length, 0);
        assert.equal(
          (await p.evaluate(() => window.fixture.calls)).filter(
            (c) => c.url === "/api/auth/csrf",
          ).length,
          1,
        );
      }),
  );
}

for (const operation of ["start", "end"]) {
  test(
    "review " +
      operation +
      " shows server record and cancel dispatches nothing",
    () =>
      run({ enabled: true, working: operation === "end" }, async (p) => {
        if (operation === "start") await choose(p);
        else await p.getByText("Đang làm việc", { exact: true }).waitFor();
        await openReview(p, operation);
        const region = p.getByRole("region", {
          name: "Xem lại ngày làm việc theo ca",
        });
        assert.match(
          await region.innerText(),
          operation === "start"
            ? /Ca đã chọn:.*08:00/
            : /Đã bắt đầu lúc:.*08:00/,
        );
        assert.match(
          await region.innerText(),
          /Thời gian thực tế được ghi nhận khi bạn xác nhận\./,
        );
        await p.getByRole("button", { name: "Quay lại" }).click();
        assert.equal(await region.count(), 0);
        assert.equal((await posts(p)).length, 0);
        assert.equal(
          await p.evaluate(
            () =>
              window.fixture.calls.filter((c) => c.url === "/api/auth/csrf")
                .length,
          ),
          0,
        );
      }),
  );
  test("refresh invalidates " + operation + " review without replay", () =>
    run({ enabled: true, working: operation === "end" }, async (p) => {
      if (operation === "start") await choose(p);
      else await p.getByText("Đang làm việc", { exact: true }).waitFor();
      await openReview(p, operation);
      await p
        .getByRole("button", { name: "Tải lại dữ liệu" })
        .evaluate((button) => button.click());
      assert.equal(
        await p
          .getByRole("region", { name: "Xem lại ngày làm việc theo ca" })
          .count(),
        0,
      );
      assert.equal((await posts(p)).length, 0);
    }),
  );
}
test("changing selected shift invalidates review", () =>
  run({ enabled: true }, async (p) => {
    await choose(p);
    await openReview(p, "start");
    await p.getByLabel("Ca đã lên lịch", { exact: true }).selectOption("");
    assert.equal(
      await p.getByRole("button", { name: "Xác nhận bắt đầu ca" }).count(),
      0,
    );
    assert.equal((await posts(p)).length, 0);
  }));
test("branch replacement discards reviewed identifiers", () =>
  run({ enabled: true }, async (p) => {
    await choose(p);
    await openReview(p, "start");
    await p
      .getByRole("button", { name: "Change branch" })
      .evaluate((button) => button.click());
    await p.getByText("Chưa bắt đầu ca").waitFor();
    assert.equal(
      await p
        .getByRole("region", { name: "Xem lại ngày làm việc theo ca" })
        .count(),
      0,
    );
    assert.equal((await posts(p)).length, 0);
  }));
test("session replacement discards unsubmitted review", () =>
  run({ enabled: true }, async (p) => {
    await choose(p);
    await openReview(p, "start");
    await p.evaluate(() => window.fixture.replace());
    await p.getByText("Chưa bắt đầu ca").waitFor();
    assert.equal(
      await p
        .getByRole("region", { name: "Xem lại ngày làm việc theo ca" })
        .count(),
      0,
    );
    assert.equal((await posts(p)).length, 0);
  }));

test("032 scheduled claim stays consumed after End; receipt retains server times", () =>
  run({ enabled: true, claimOnce: true }, async (p) => {
    await choose(p);
    await perform(p, "start");
    await p.getByText("Đang làm việc", { exact: true }).waitFor();
    await p
      .getByRole("region", { name: "Kết quả ngày làm việc đã xác nhận" })
      .getByText("Đã bắt đầu ca")
      .waitFor();
    await perform(p, "end");
    await p.getByText("Chưa bắt đầu ca").waitFor();
    await p.getByText("Hôm nay chưa có ca có thể bắt đầu").waitFor();
    const receipt = p.getByRole("region", {
      name: "Kết quả ngày làm việc đã xác nhận",
    });
    await receipt.getByText("Đã kết thúc ca").waitFor();
    assert.equal(await receipt.locator("time").count(), 2);
    assert.equal(
      await p.getByRole("button", { name: "Bắt đầu ca đã phân" }).isDisabled(),
      true,
    );
    assert.equal((await posts(p)).length, 2);
  }));
test("032 confirmed receipt is removed on branch replacement", () =>
  run({ enabled: true }, async (p) => {
    await choose(p);
    await perform(p, "start");
    await p
      .getByRole("region", { name: "Kết quả ngày làm việc đã xác nhận" })
      .waitFor();
    await p
      .getByRole("button", { name: "Change branch" })
      .evaluate((button) => button.click());
    await p.getByText("Đang làm việc", { exact: true }).waitFor();
    assert.equal(
      await p
        .getByRole("region", { name: "Kết quả ngày làm việc đã xác nhận" })
        .count(),
      0,
    );
  }));
test("032 confirmed receipt is removed on session replacement", () =>
  run({ enabled: true }, async (p) => {
    await choose(p);
    await perform(p, "start");
    await p
      .getByRole("region", { name: "Kết quả ngày làm việc đã xác nhận" })
      .waitFor();
    await p.evaluate(() => window.fixture.replace());
    await p.getByText("Đang làm việc", { exact: true }).waitFor();
    assert.equal(
      await p
        .getByRole("region", { name: "Kết quả ngày làm việc đã xác nhận" })
        .count(),
      0,
    );
  }));
test("032 unknown Start outcome creates no confirmed receipt", () =>
  run({ enabled: true, network: true }, async (p) => {
    await choose(p);
    await perform(p, "start");
    await p.getByText(/Kết quả thao tác chưa rõ/).waitFor();
    assert.equal(
      await p
        .getByRole("region", { name: "Kết quả ngày làm việc đã xác nhận" })
        .count(),
      0,
    );
    assert.equal((await posts(p)).length, 1);
  }));

for (const operation of ["start", "end"])
  test(
    "unreadable CSRF401 " + operation + " locks snapshots without POST",
    () =>
      run(
        {
          enabled: true,
          working: operation === "end",
          csrfStatus: 401,
          csrfUnreadable: true,
        },
        async (p) => {
          await triggerScheduled(p, operation);
          await p
            .getByText(
              "Phiên đăng nhập không hợp lệ. Xác minh lại trước khi xem hoặc thay đổi ngày làm việc.",
            )
            .waitFor();
          assert.equal(
            await p.getByText("Đang làm việc", { exact: true }).count(),
            0,
          );
          assert.equal(
            await p.getByLabel("Ca đã lên lịch", { exact: true }).count(),
            0,
          );
          const before = await p.evaluate(() => window.fixture.calls.length);
          await p
            .getByRole("button", { name: "Change branch", exact: true })
            .click();
          assert.equal(
            await p.evaluate(() => window.fixture.calls.length),
            before,
          );
          assert.equal((await posts(p)).length, 0);
        },
      ),
  );

test("unscheduled current workday can End without a new shift assignment", () =>
  run(
    { enabled: true, working: true, unscheduled: true, shiftDenied: true },
    async (p) => {
      await p.getByText("Đang làm việc", { exact: true }).waitFor();
      await perform(p, "end");
      await p.getByText("Chưa bắt đầu ca").waitFor();
      assert.equal((await posts(p)).length, 1);
      assert.equal(
        await p
          .getByRole("button", {
            name: "Làm việc ngoài kế hoạch ca",
            exact: true,
          })
          .count(),
        0,
      );
    },
  ));
test("unscheduled unsupported open interval still blocks End", () =>
  run(
    {
      enabled: true,
      working: true,
      unscheduled: true,
      open: true,
      kind: "UNSUPPORTED",
    },
    async (p) => {
      await p.getByRole("alert").waitFor();
      assert.equal(
        await p
          .getByRole("button", { name: "Kết thúc ngày làm việc", exact: true })
          .isDisabled(),
        true,
      );
      assert.equal((await posts(p)).length, 0);
    },
  ));

test("task Pause All reviews before End", () =>
  run({ enabled: true, working: true, open: true }, async (p) => {
    await p
      .getByRole("button", {
        name: "Tạm dừng tất cả và kết thúc ngày làm việc",
        exact: true,
      })
      .click();
    await p.getByText(/Công việc đang chạy sẽ được tạm dừng/).waitFor();
    assert.equal((await posts(p)).length, 0);
    await p
      .getByRole("button", {
        name: "Xác nhận kết thúc ngày làm việc",
        exact: true,
      })
      .click();
    await p.getByText("Chưa bắt đầu ca").waitFor();
    assert.equal((await posts(p)).length, 1);
  }));

test("unscheduled start uses verified membership and reason", () =>
  run(
    {
      enabled: true,
      unscheduled: true,
      noShifts: true,
      memberships: [{ departmentId: 12, code: "HK", name: "Housekeeping" }],
    },
    async (p) => {
      await p.getByText("Chưa bắt đầu ca").waitFor();
      await p
        .getByRole("button", {
          name: "Làm việc ngoài kế hoạch ca",
          exact: true,
        })
        .click();
      await p
        .getByLabel("Lý do", { exact: true })
        .fill("Cover an unexpected absence");
      await p
        .getByRole("button", {
          name: "Xem lại thông tin bắt đầu ngoài ca",
          exact: true,
        })
        .click();
      assert.equal((await posts(p)).length, 0);
      await p
        .getByRole("button", { name: "Xác nhận bắt đầu ngoài ca", exact: true })
        .click();
      await p.getByText("Đang làm việc", { exact: true }).waitFor();
      assert.equal((await posts(p)).length, 1);
    },
  ));

test("Cleaning Pause All uses a hold before ending workday", () =>
  run(
    { enabled: true, working: true, open: true, kind: "CLEANING" },
    async (p) => {
      await p
        .getByRole("button", {
          name: "Tạm dừng tất cả và kết thúc ngày làm việc",
          exact: true,
        })
        .click();
      await p.getByText(/Công việc đang chạy sẽ được tạm dừng/).waitFor();
      assert.equal((await posts(p)).length, 0);
      await p
        .getByRole("button", {
          name: "Xác nhận kết thúc ngày làm việc",
          exact: true,
        })
        .click();
      await p.getByText("Chưa bắt đầu ca").waitFor();
      assert.equal((await posts(p)).length, 1);
    },
  ));

test("Rework Pause All reviews before ending workday", () =>
  run(
    { enabled: true, working: true, open: true, kind: "REWORK" },
    async (p) => {
      await p
        .getByRole("button", {
          name: "Tạm dừng tất cả và kết thúc ngày làm việc",
          exact: true,
        })
        .click();
      await p.getByText(/Công việc đang chạy sẽ được tạm dừng/).waitFor();
      assert.equal((await posts(p)).length, 0);
      await p
        .getByRole("button", {
          name: "Xác nhận kết thúc ngày làm việc",
          exact: true,
        })
        .click();
      await p.getByText("Chưa bắt đầu ca").waitFor();
      assert.equal((await posts(p)).length, 1);
    },
  ));

test("Maintenance Pause All reviews before ending workday", () =>
  run(
    { enabled: true, working: true, open: true, kind: "MAINTENANCE" },
    async (p) => {
      await p
        .getByRole("button", {
          name: "Tạm dừng tất cả và kết thúc ngày làm việc",
          exact: true,
        })
        .click();
      await p.getByText(/Công việc đang chạy sẽ được tạm dừng/).waitFor();
      assert.equal((await posts(p)).length, 0);
      await p
        .getByRole("button", {
          name: "Xác nhận kết thúc ngày làm việc",
          exact: true,
        })
        .click();
      await p.getByText("Chưa bắt đầu ca").waitFor();
      assert.equal((await posts(p)).length, 1);
    },
  ));
