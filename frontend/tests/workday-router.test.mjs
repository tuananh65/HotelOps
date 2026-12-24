import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "@playwright/test";
import { day, shift, session, secret } from "./workday-fixtures.mjs";
const bundles = new Map();
for (const flag of [undefined, "true", "false", "TRUE", "canonical"]) {
  const result = await build({
    entryPoints: [
      flag === "canonical"
        ? "tests/legacy-app-entry.tsx"
        : "src/hotel/main.tsx",
    ],
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    loader: { ".css": "css" },
    outdir: ".test-output/workday-router",
    define: {
      "import.meta.env": JSON.stringify(
        flag === undefined ? {} : { VITE_FE12_READ_ENABLED: flag },
      ),
      "process.env.NODE_ENV": '"production"',
    },
  });
  bundles.set(flag, {
    script: result.outputFiles.find((file) => file.path.endsWith(".js")).text,
    style:
      result.outputFiles.find((file) => file.path.endsWith(".css"))?.text ?? "",
  });
}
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
const workCalls = (p) =>
  p.evaluate(() =>
    window.calls.filter((c) => /\/api\/branches\/\d+\/workdays\//.test(c.url)),
  );
const settle = (p) =>
  p.evaluate(
    () =>
      new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
async function pageTest(
  {
    flag = "true",
    route = "/workday",
    auth = { body: session() },
    responses = {},
  },
  run,
) {
  const p = await browser.newPage(),
    errors = [],
    network = [];
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) => {
    if (r.request().resourceType() === "document")
      return r.fulfill({
        contentType: "text/html",
        body: '<div id="root"></div>',
      });
    if (r.request().url() === "http://offline.test/duc-vuong-logo.jpg")
      return r.fulfill({
        contentType: "image/jpeg",
        body: readFileSync("public/duc-vuong-logo.jpg"),
      });
    network.push(r.request().url());
    return r.abort();
  });
  try {
    await p.goto(`http://offline.test${route}`);
    await p.evaluate(
      ({ auth, responses, day, shift }) => {
        window.calls = [];
        window.waiting = new Map();
        window.responses = responses;
        const respond = (r) =>
          new Response(r.status === 204 ? null : JSON.stringify(r.body), {
            status: r.status ?? 200,
            headers: { "Content-Type": "application/json" },
          });
        window.finish = (label, r) => window.waiting.get(label)(respond(r));
        window.fetch = async (url, init) => {
          const call = {
            url,
            method: init.method,
            credentials: init.credentials,
            cache: init.cache,
            headers: Object.fromEntries(new Headers(init.headers)),
            aborted: false,
          };
          window.calls.push(call);
          init.signal?.addEventListener(
            "abort",
            () => {
              call.aborted = true;
            },
            { once: true },
          );
          let reply = responses[url];
          if (url === "/api/auth/session") reply = auth;
          if (
            !reply &&
            [
              "/api/workdays/workspace-options",
              "/api/workdays/branch-options",
            ].includes(url)
          )
            reply = {
              body: [2, 3].map((branchId) => ({
                branchId,
                name: "Branch " + branchId,
                isPrimary: false,
                canReadShifts: true,
                canReadOwnTime: true,
                correctionDepartments: [],
              })),
            };
          if (!reply && url === "/api/auth/navigation")
            reply = {
              body: {
                paths: ["/profile", "/hotel", "/workday"],
                selectSearchEnabled: false,
              },
            };
          if (!reply && url === "/api/auth/navigation/operation-grants")
            reply = { body: { grants: [] } };
          if (!reply && /\/api\/branches\/\d+\/workdays\//.test(url)) {
            const branch = Number(url.split("/")[3]);
            reply = url.endsWith("own-shifts")
              ? {
                  body: [
                    {
                      ...shift,
                      branchId: branch,
                      shiftId: 100 + branch,
                      shiftAssignmentId: 100 + branch,
                    },
                  ],
                }
              : {
                  body: {
                    ...day,
                    branchId: branch,
                    workdayId: 200 + branch,
                    startedAtUtc: `2026-11-08T0${branch}:00:00Z`,
                  },
                };
          }
          if (!reply) reply = { status: 503, body: {} };
          if (reply.deferred)
            return new Promise((resolve) =>
              window.waiting.set(reply.deferred, resolve),
            );
          return respond(reply);
        };
        for (const name of ["localStorage", "sessionStorage"])
          Object.defineProperty(window, name, {
            get() {
              throw Error("Browser storage forbidden");
            },
          });
      },
      { auth, responses, day: day(), shift: shift() },
    );
    const bundle = bundles.get(flag === "missing" ? undefined : flag);
    // Use the host styles: portaled menus rely on their fixed-position layout.
    await p.addStyleTag({ content: bundle.style });
    await p.addScriptTag({ content: bundle.script });
    await run(p);
    await settle(p);
    assert.deepEqual(errors, []);
    assert.deepEqual(network, []);
    assert.ok(!(await p.locator("body").innerText()).includes(secret));
    for (const call of await workCalls(p)) {
      assert.equal(call.method, "GET");
      assert.equal(call.credentials, "include");
      assert.equal(call.cache, "no-store");
      assert.equal(call.headers.authorization, undefined);
      assert.match(
        call.url,
        /^\/api\/branches\/[1-9][0-9]*\/workdays\/(own-shifts|current|[1-9][0-9]*\/unscheduled-summary)$/,
      );
    }
  } finally {
    await p.close();
  }
}
async function selectBranch(p, id) {
  await p
    .getByRole("combobox", { name: /^(Chi nhánh làm việc|Chọn chi nhánh)$/ })
    .selectOption(id);
}
for (const flag of ["missing", "false", "TRUE"])
  test(`flag ${flag} blocks route and navigation without requests`, () =>
    pageTest({ flag }, async (p) => {
      await p
        .getByRole("heading", { name: "Không gian làm việc HotelOps" })
        .waitFor();
      assert.equal(
        await p
          .getByRole("combobox", { name: "Chi nhánh làm việc", exact: true })
          .count(),
        0,
      );
      await p.evaluate(() => {
        history.pushState(null, "", "/dashboard");
        dispatchEvent(new PopStateEvent("popstate"));
      });
      await p.waitForURL("**/dashboard");
      assert.equal(
        await p
          .getByRole("link", { name: "Ngày làm việc", exact: true })
          .count(),
        0,
      );
      assert.equal((await workCalls(p)).length, 0);
    }));
test("flag ON exposes dashboard link; route waits for explicit branch", () =>
  pageTest({ route: "/dashboard" }, async (p) => {
    await p.getByRole("link", { name: "Ngày làm việc", exact: true }).click();
    await p
      .getByRole("combobox", { name: "Chi nhánh làm việc", exact: true })
      .waitFor();
    assert.equal((await workCalls(p)).length, 0);
    await selectBranch(p, "3");
    await p.getByText(/Bắt đầu lúc.*10:00/).waitFor();
    await p
      .locator('a[href="/workday?branchId=3&shiftAssignmentId=103"]')
      .waitFor();
    assert.equal((await workCalls(p)).length, 2);
  }));
for (const [auth, destination] of [
  [{ status: 401, body: {} }, "/login"],
  [{ body: session(true) }, "/change-password"],
])
  test(`unconfirmed/restricted redirects ${destination} without workday GET`, () =>
    pageTest({ auth }, async (p) => {
      await p.waitForURL(`**${destination}`);
      await settle(p);
      assert.equal(
        await p
          .getByRole("combobox", { name: "Chi nhánh làm việc", exact: true })
          .count(),
        0,
      );
      assert.equal((await workCalls(p)).length, 0);
    }));
test("branch options constrain selection and changing branch clears old data", () =>
  pageTest({}, async (p) => {
    const selector = p.getByRole("combobox", {
      name: "Chi nhánh làm việc",
      exact: true,
    });
    await selector.waitFor();
    assert.deepEqual(
      await selector
        .locator("option")
        .evaluateAll((nodes) => nodes.map((n) => n.value)),
      ["", "2", "3"],
    );
    assert.equal((await workCalls(p)).length, 0);
    await selectBranch(p, "2");
    await p.getByText(/Bắt đầu lúc.*09:00/).waitFor();
    await selectBranch(p, "3");
    await p.getByText(/Bắt đầu lúc.*10:00/).waitFor();
    assert.equal(await p.getByText(/Bắt đầu lúc.*09:00/).count(), 0);
    assert.equal((await workCalls(p)).length, 4);
  }));
for (const branchId of [0, -1, 1.5, 9007199254740992, " 1", "1e2"]) {
  test(
    "invalid authorized branch option blocks business reads: " + branchId,
    () =>
      pageTest(
        {
          responses: {
            "/api/workdays/workspace-options": {
              body: [
                {
                  branchId,
                  name: "Invalid branch",
                  isPrimary: true,
                  canReadShifts: true,
                  canReadOwnTime: true,
                  correctionDepartments: [],
                },
              ],
            },
          },
        },
        async (p) => {
          await p
            .getByText("Chưa tải được chi nhánh làm việc. Vui lòng thử lại.")
            .waitFor();
          assert.equal((await workCalls(p)).length, 0);
        },
      ),
  );
}
for (const denied of ["own-shifts", "current"])
  test(`router preserves independent permission when ${denied} denied`, () =>
    pageTest(
      {
        responses: {
          [`/api/branches/2/workdays/${denied}`]: {
            status: 403,
            body: { detail: secret },
          },
        },
      },
      async (p) => {
        await p
          .getByRole("combobox", { name: "Chi nhánh làm việc", exact: true })
          .waitFor();
        await selectBranch(p, "2");
        await p.getByRole("alert").waitFor();
        await p
          .getByText(
            denied === "current" ? "Xem chi tiết ca" : /Bắt đầu lúc.*09:00/,
          )
          .waitFor();
        assert.equal((await workCalls(p)).length, 2);
      },
    ));
test("backend inactive 404 is unavailable for both independent reads", () =>
  pageTest(
    {
      responses: {
        "/api/branches/2/workdays/own-shifts": { status: 404, body: {} },
        "/api/branches/2/workdays/current": { status: 404, body: {} },
      },
    },
    async (p) => {
      await p
        .getByRole("combobox", { name: "Chi nhánh làm việc", exact: true })
        .waitFor();
      await selectBranch(p, "2");
      await p.waitForFunction(
        () => document.querySelectorAll("[role=alert]").length === 2,
      );
      assert.equal(await p.getByText("Không có workday đang làm.").count(), 0);
    },
  ));
test("branch change aborts late current and preserves FE01/FE02 navigation", () =>
  pageTest(
    {
      flag: "canonical",
      responses: { "/api/branches/2/workdays/current": { deferred: "old" } },
    },
    async (p) => {
      await p
        .getByRole("combobox", { name: "Chi nhánh làm việc", exact: true })
        .waitFor();
      await selectBranch(p, "2");
      await p
        .locator('a[href="/workday?branchId=2&shiftAssignmentId=102"]')
        .waitFor();
      await selectBranch(p, "3");
      await p.getByText(/Bắt đầu lúc.*10:00/).waitFor();
      await p.evaluate((d) => window.finish("old", { body: d }), day(2));
      await settle(p);
      assert.equal(await p.getByText(/Bắt đầu lúc.*08:00/).count(), 0);
      assert.ok(
        (await workCalls(p)).find(
          (c) => c.url === "/api/branches/2/workdays/current",
        ).aborted,
      );
      await p
        .getByRole("button", { name: "Menu tài khoản", exact: true })
        .click();
      await p
        .getByRole("menuitem", { name: "Hồ sơ cá nhân", exact: true })
        .click();
      await p.waitForURL("**/profile");
      await p
        .getByRole("heading", { name: "Hồ sơ cá nhân", exact: true })
        .waitFor();
      await p.goBack();
      await p.waitForURL("**/workday");
      await p
        .getByRole("combobox", { name: "Chi nhánh làm việc", exact: true })
        .waitFor();
      assert.equal(await p.getByText(/Bắt đầu lúc.*10:00/).count(), 0);
      await selectBranch(p, "3");
      await p.getByText(/Bắt đầu lúc.*10:00/).waitFor();
      await p.getByRole("button", { name: "Khách sạn", exact: true }).click();
      await p
        .getByRole("link", { name: "Cấu trúc khách sạn", exact: true })
        .click();
      await p.waitForURL("**/hotel");
      await p
        .getByRole("heading", { name: "Cấu trúc khách sạn", exact: true })
        .waitFor();
      assert.equal(
        await p
          .getByRole("heading", {
            name: "Lịch ca & ngày làm việc",
            exact: true,
          })
          .count(),
        0,
      );
    },
  ));

for (const denied of [null, "own-shifts", "current"]) {
  test(`canonical workday route preserves scoped independent reads: ${denied ?? "allowed"}`, () =>
    pageTest(
      {
        flag: "canonical",
        responses: denied
          ? {
              [`/api/branches/2/workdays/${denied}`]: {
                status: 403,
                body: { detail: secret },
              },
            }
          : {},
      },
      async (p) => {
        await p
          .getByRole("combobox", { name: "Chi nhánh làm việc", exact: true })
          .waitFor();
        assert.equal((await workCalls(p)).length, 0);
        await selectBranch(p, "2");
        if (denied) await p.getByRole("alert").waitFor();
        if (denied !== "current")
          await p.getByText(/Bắt đầu lúc.*09:00/).waitFor();
        if (denied !== "own-shifts")
          await p
            .locator('a[href="/workday?branchId=2&shiftAssignmentId=102"]')
            .waitFor();
        assert.equal((await workCalls(p)).length, 2);
        assert.equal(
          await p
            .getByRole("button", { name: /^(Bắt đầu|Kết thúc|Tạm dừng)/ })
            .count(),
          0,
        );
      },
    ));
}
test("canonical scheduled route admits review only after explicit branch selection", () =>
  pageTest({ flag: "canonical", route: "/workday/scheduled" }, async (p) => {
    await p
      .getByRole("combobox", { name: "Chọn chi nhánh", exact: true })
      .waitFor();
    assert.equal((await workCalls(p)).length, 0);
    await selectBranch(p, "2");
    await p
      .getByRole("region", { name: "Ngày làm việc hiện tại" })
      .getByText("Đang làm việc", { exact: true })
      .waitFor();
    await p
      .getByRole("button", { name: "Kết thúc ngày làm việc", exact: true })
      .click();
    await p
      .getByRole("region", { name: "Xem lại ngày làm việc theo ca" })
      .waitFor();
    assert.equal(
      await p.evaluate(
        () =>
          window.calls.filter(
            (c) => c.method === "POST" || c.url.endsWith("/csrf"),
          ).length,
      ),
      0,
    );
  }));

for (const status of [200, 403, 401]) {
  test("unscheduled notification summary handles " + status, () =>
    pageTest(
      {
        flag: "canonical",
        route: "/workday?branchId=2&unscheduledId=202",
        responses: {
          "/api/branches/2/workdays/202/unscheduled-summary": {
            status,
            body:
              status === 200
                ? {
                    employeeId: 77,
                    reason: "Emergency coverage",
                    workday: {
                      workdayId: 202,
                      branchId: 2,
                      departmentId: 3,
                      isUnscheduled: true,
                      shiftAssignmentId: null,
                      status: "WORKING",
                      startedAtUtc: "2026-11-16T08:00:00Z",
                      endedAtUtc: null,
                    },
                  }
                : { detail: secret },
          },
        },
      },
      async (p) => {
        if (status === 200)
          await p
            .getByText("Lý do: Emergency coverage", { exact: true })
            .waitFor();
        else if (status === 401) {
          await p.waitForURL("**/login**");
          assert.equal(
            await p
              .getByRole("region", {
                name: "Thông báo ngày làm việc ngoài kế hoạch",
              })
              .count(),
            0,
          );
        } else
          await p
            .getByText(
              "Ngày làm việc chưa khả dụng hoặc bạn không còn quyền.",
              { exact: true },
            )
            .waitFor();
        assert.equal(
          (await workCalls(p)).filter((c) =>
            c.url.endsWith("/unscheduled-summary"),
          ).length,
          1,
        );
      },
    ),
  );
}
