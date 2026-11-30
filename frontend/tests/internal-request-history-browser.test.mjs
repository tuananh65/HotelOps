import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { chromium } from "@playwright/test";
import { build } from "esbuild";
const compiled = await build({
  stdin: {
    resolveDir: process.cwd(),
    loader: "tsx",
    contents: `
import React from 'react'; import {createRoot} from 'react-dom/client'; import {BrowserRouter} from 'react-router-dom';
import {AuthProvider} from './src/auth/AuthProvider'; import {createAuthStore} from './src/auth/authStore'; import {AuthRouteHost} from './src/auth/AuthRouteHost';
const store=createAuthStore(); window.historyStore=store; const host=<AuthRouteHost/>;
createRoot(document.getElementById('root')).render(<BrowserRouter><AuthProvider store={store} fallback={host}>{host}</AuthProvider></BrowserRouter>);`,
  },
  bundle: true,
  outfile: ".test-output/ir-history-browser.js",
  write: false,
  format: "iife",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"development"', "import.meta.env": "{}" },
});
let browser;
before(async () => {
  browser = await chromium.launch({
    executablePath:
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: true,
  });
});
after(async () => browser?.close());
async function openAction(page, name) {
  await page.getByRole("button", { name, exact: true }).click();
  const dialog = page.getByRole("dialog", { name, exact: true });
  await dialog.waitFor();
  return dialog;
}
async function fixture(run) {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const state = {
    session: 200,
    history: 200,
    decision: 200,
    canDecide: true,
    decisionPosts: 0,
    postStatus: 200,
    hold: false,
    release: null,
    assignmentPosts: 0,
    assignmentStatus: 200,
    routePosts: 0,
    routeStatus: 200,
  };
  await page.route("**/*", async (route) => {
    const request = route.request(),
      path = new URL(request.url()).pathname;
    const json = (data, status = 200) =>
      route.fulfill({
        status,
        contentType: "application/json",
        body: JSON.stringify(data),
      });
    if (request.resourceType() === "document")
      return route.fulfill({
        contentType: "text/html",
        body: '<div id="root"></div>',
      });
    if (path === "/api/auth/session")
      return json(
        {
          user: { id: "42", username: "staff", name: "Synthetic" },
          expiresAt: "2026-11-17T00:00:00Z",
          absoluteExpiresAt: "2026-11-17T12:00:00Z",
          mustChangePassword: false,
          csrfToken: "test",
        },
        state.session,
      );
    if (path === "/api/auth/csrf")
      return json({ csrfToken: "test", headerName: "X-CSRF-TOKEN" });
    if (path === "/api/internal-requests/1/escalation") {
      if (!state.escalationAllowed) return json({}, 403);
      if (request.method() === "POST") {
        state.escalationPosts = (state.escalationPosts ?? 0) + 1;
        assert.equal(request.headers()["if-match"], '"AAAAAAAAAAA="');
        assert.equal(request.headers()["x-csrf-token"], "test");
        assert.deepEqual(request.postDataJSON(), {
          reason: "Required escalation reason",
          priorityId: 7,
          deadline: null,
          handlerId: null,
          departmentId: null,
        });
        if (state.hold)
          await new Promise((resolve) => {
            state.release = resolve;
          });
        return json({}, 412);
      }
      return json({
        requestId: 1,
        version: "AAAAAAAAAAA=",
        timingStatus: "AT_RISK",
        canEscalate: true,
        hasOpen: false,
        createdAt: "2026-11-15T00:00:00Z",
        deadline: "2026-11-16T00:00:00Z",
        priorityId: null,
        priorities: [{ id: 7, name: "High" }],
        status: "IN_PROGRESS",
        evaluatedAt: "2026-11-16T00:00:00Z",
        departmentId: null,
        departments: [],
        handlerId: null,
        handlers: [],
      });
    }
    if (path === "/api/internal-requests/1/completion") {
      if (request.method() === "POST") {
        state.completionPosts = (state.completionPosts ?? 0) + 1;
        assert.equal(request.headers()["if-match"], '"AAAAAAAAAAA="');
        assert.equal(request.headers()["x-csrf-token"], "test");
        assert.deepEqual(request.postDataJSON(), { result: "Finished work" });
        return json({}, 412);
      }
      return json({
        requestId: 1,
        status: "IN_PROGRESS",
        version: "AAAAAAAAAAA=",
        canComplete: state.completionAllowed ?? false,
        blocker: state.completionBlocker ?? null,
        visibleBlockers: state.visibleCompletionBlockers,
        hasUndisclosedBlockers: state.hiddenCompletionBlockers,
      });
    }
    if (
      path === "/api/internal-requests/1/handover" ||
      path === "/api/internal-requests/1/handover/decision"
    ) {
      if (request.method() === "POST") {
        state.handoverPosts = (state.handoverPosts ?? 0) + 1;
        assert.equal(request.headers()["if-match"], '"AAAAAAAAAAA="');
        assert.equal(request.headers()["x-csrf-token"], "test");
        state.handoverBody = request.postDataJSON();
        return json(
          {
            requestId: 1,
            handoverId: 8,
            state: "PENDING_ACKNOWLEDGMENT",
            version: "AAAAAAAAAAE=",
            message: "MSG08",
          },
          state.handoverPostStatus ?? 412,
        );
      }
      return json(
        {
          requestId: 1,
          version: "AAAAAAAAAAA=",
          handoverId: state.handoverReceiver ? 8 : null,
          state: state.handoverReceiver ? "PENDING_ACKNOWLEDGMENT" : null,
          receiverId: state.handoverReceiver ? 42 : null,
          summary: state.handoverReceiver ? "PRIVATE HANDOVER" : null,
          note: null,
          canSubmit: state.handoverSender ?? false,
          canDecide: state.handoverReceiver ?? false,
          receivers: state.handoverSender
            ? [{ id: 43, name: "Eligible receiver" }]
            : [],
        },
        state.handoverReadStatus ?? 200,
      );
    }
    if (path === "/api/internal-requests/1/withdrawal") {
      if (request.method() === "POST") {
        state.withdrawalPosts = (state.withdrawalPosts ?? 0) + 1;
        assert.equal(request.headers()["if-match"], '"AAAAAAAAAAA="');
        assert.equal(request.headers()["x-csrf-token"], "test");
        assert.deepEqual(request.postDataJSON(), {
          reason: "No longer needed",
        });
        if (state.hold)
          await new Promise((resolve) => {
            state.release = resolve;
          });
        return json(
          {
            requestId: 1,
            status: "CANCELLED",
            version: "AAAAAAAAAAE=",
            message: "MSG08",
          },
          state.withdrawalStatus ?? 200,
        );
      }
      return json({
        requestId: 1,
        status: "PENDING_ACCEPTANCE",
        version: "AAAAAAAAAAA=",
        canWithdraw: state.canWithdraw ?? false,
      });
    }
    if (path === "/api/internal-requests/1/decision") {
      if (request.method() === "POST") {
        state.decisionPosts++;
        if (state.postStatus === 200) state.accepted = true;
        assert.equal(request.headers()["if-match"], '"AAAAAAAAAAA="');
        assert.equal(request.headers()["x-csrf-token"], "test");
        if (state.hold)
          await new Promise((resolve) => {
            state.release = resolve;
          });
        return json(
          {
            requestId: 1,
            status: "ACCEPTED",
            version: "AAAAAAAAAAE=",
            message: "MSG08",
          },
          state.postStatus,
        );
      }
      return json(
        {
          requestId: 1,
          subject: "PRIVATE DECISION",
          description: "PRIVATE DESCRIPTION",
          status: state.assigned
            ? "IN_PROGRESS"
            : state.accepted
              ? "ACCEPTED"
              : "PENDING_ACCEPTANCE",
          submittedAt: "2026-11-16T00:00:00Z",
          deadline: null,
          ageSeconds: 60,
          version: "AAAAAAAAAAA=",
          canDecide: state.canDecide && !state.accepted && !state.routed,
        },
        state.decision,
      );
    }
    if (path === "/api/internal-requests/1/route") {
      if (request.method() === "POST") {
        state.routePosts++;
        if (state.routeStatus === 200) state.routed = true;
        assert.equal(request.headers()["if-match"], '"AAAAAAAAAAA="');
        assert.equal(request.headers()["x-csrf-token"], "test");
        return json(
          {
            requestId: 1,
            departmentId: 5,
            eventId: 1,
            version: "AAAAAAAAAAE=",
          },
          state.routeStatus,
        );
      }
      return json({
        requestId: 1,
        status: "PENDING_ACCEPTANCE",
        version: "AAAAAAAAAAA=",
        departments: [{ departmentId: 5, name: "Receiving team" }],
      });
    }
    if (path === "/api/internal-requests/1/assignment") {
      if (request.method() === "POST") {
        state.assignmentPosts++;
        if (state.assignmentStatus === 200) state.assigned = true;
        assert.equal(request.headers()["if-match"], '"AAAAAAAAAAE="');
        assert.equal(request.headers()["x-csrf-token"], "test");
        return json(
          { requestId: 1, status: "IN_PROGRESS", version: "AAAAAAAAAAI=" },
          state.assignmentStatus,
        );
      }
      return json({
        requestId: 1,
        status: "ACCEPTED",
        version: "AAAAAAAAAAE=",
        handlerId: null,
        handlers: [{ userId: 42, name: "Eligible Handler", openRequests: 2 }],
      });
    }
    if (path === "/api/internal-requests/1/progress") {
      if (request.method() === "POST") {
        state.progressPosts = (state.progressPosts ?? 0) + 1;
        assert.equal(request.headers()["if-match"], '"AAAAAAAAAAA="');
        assert.equal(request.headers()["x-csrf-token"], "test");
        if (state.expectProgressFile) {
          const body = request.postDataJSON();
          assert.equal(body.files.length, 1);
          assert.equal(body.files[0].name, "proof.png");
          assert.equal(body.files[0].mimeType, "image/png");
          assert.equal(Buffer.from(body.files[0].base64, "base64").length, 8);
        }
        if ((state.progressPostStatus ?? 200) === 200)
          state.savedProgress = request.postDataJSON();
        return json(
          { requestId: 1, status: "IN_PROGRESS", version: "AAAAAAAAAAE=" },
          state.progressPostStatus ?? 200,
        );
      }
      const older = new URL(request.url()).searchParams.get("evidenceBefore");
      if (older) {
        state.olderCursor = older;
        state.olderReads = (state.olderReads ?? 0) + 1;
      }
      const evidence = state.evidence
        ? {
            evidenceCount: 2,
            evidence: [
              {
                id: older ? 1 : 2,
                name: older ? "older.png" : "latest.png",
                mimeType: "image/png",
                size: 8,
                downloadPath: `/api/internal-requests/1/progress/evidence/${older ? 1 : 2}`,
              },
            ],
          }
        : {};
      return json(
        {
          requestId: 1,
          status: "IN_PROGRESS",
          version:
            state.savedProgress || (older && state.changedEvidence)
              ? "AAAAAAAAAAE="
              : "AAAAAAAAAAA=",
          percent: state.savedProgress?.percent ?? 25,
          note: state.savedProgress?.note ?? "PRIVATE PROGRESS",
          result: state.savedProgress?.result ?? "PRIVATE RESULT",
          deadline: null,
          canUpdate: state.progressAllowed ?? false,
          canChangeDeadline: false,
          ...evidence,
        },
        older ? (state.olderStatus ?? 200) : (state.progressStatus ?? 200),
      );
    }
    if (path === "/api/internal-requests/1/linked-incidents") {
      if (request.method() === "POST") {
        state.incidentPosts = (state.incidentPosts ?? 0) + 1;
        assert.equal(request.headers()["if-match"], '"AAAAAAAAAAA="');
        assert.equal(request.headers()["x-csrf-token"], "test");
        assert.deepEqual(request.postDataJSON(), {
          incidentId: 7,
          mandatory: true,
        });
        return json({}, 412);
      }
      return json({
        requestId: 1,
        branchId: 1,
        version: "AAAAAAAAAAA=",
        canLink: true,
        page: 1,
        total: 1,
        candidates:
          new URL(request.url()).searchParams.get("candidates") === "true",
        items: [
          {
            incidentId: 7,
            code: "INC7",
            title: "PRIVATE INCIDENT",
            state: "OPEN",
            mandatory: true,
            path: "/operations/incidents/7",
          },
        ],
      });
    }
    if (path === "/api/internal-requests/1/linked-tasks") {
      if (request.method() === "POST") {
        state.linkPosts = (state.linkPosts ?? 0) + 1;
        assert.equal(request.headers()["if-match"], '"AAAAAAAAAAA="');
        assert.equal(request.headers()["x-csrf-token"], "test");
        assert.deepEqual(request.postDataJSON(), {
          taskId: 7,
          mandatory: true,
        });
        return json(
          { requestId: 1, taskId: 7, mandatory: true, version: "AAAAAAAAAAE=" },
          state.linkPostStatus ?? 200,
        );
      }
      return json(
        {
          requestId: 1,
          branchId: 1,
          version: "AAAAAAAAAAA=",
          canLink: state.linkAllowed ?? false,
          page: 1,
          total: 1,
          candidates:
            new URL(request.url()).searchParams.get("candidates") === "true",
          items: [
            {
              taskId: 7,
              code: "TASK7",
              title: "PRIVATE LINKED TASK",
              state: "IN_PROGRESS",
              mandatory: state.legacyTask ? null : true,
              path: "/operational-tasks?branchId=1&taskId=7",
            },
          ],
        },
        state.linkStatus ?? 200,
      );
    }
    if (path === "/api/internal-requests/options")
      return json(
        { statuses: ["SUBMITTED"], types: [], priorities: [], departments: [] },
        state.history,
      );
    if (path === "/api/internal-requests/1/timeline")
      return json(
        {
          requestId: 1,
          canEscalate: state.escalationAllowed ?? false,
          canReopen: state.reopenAllowed ?? false,
          events: [],
          eventTotalCount: 0,
          assignments: [],
          assignmentTotalCount: 0,
          feedback: null,
        },
        state.history,
      );
    if (path === "/api/internal-requests")
      return json(
        {
          items: [
            {
              id: 1,
              number: "IR1",
              branchId: 1,
              receivingDepartmentId: null,
              subject: "PRIVATE REQUEST <script>",
              status: "SUBMITTED",
              deadline: null,
              overdue: false,
              currentAssigneeId: null,
              ...(state.timing ?? {}),
            },
          ],
          totalCount: 1,
          page: 1,
          pageSize: 25,
          snapshotUtc: "2026-11-16T00:00:00Z",
        },
        state.history,
      );
    return json({}, 403);
  });
  try {
    await page.goto("https://history.test/internal-requests");
    await page.addScriptTag({ content: compiled.outputFiles[0].text });
    await page.getByText("PRIVATE REQUEST <script>", { exact: true }).waitFor();
    await page.getByRole("button", { name: /^Bộ lọc/ }).click();
    await run(page, state);
  } finally {
    await page.close();
  }
}
test("time window shows server risk and refresh removes it after deadline change or revoked read", async () =>
  fixture(async (page, state) => {
    state.timing = {
      createdAt: "2026-11-15T00:00:00Z",
      timingStatus: "AT_RISK",
    };
    await page
      .getByRole("button", { name: "Tải lại lịch sử", exact: true })
      .click();
    await page.getByText("Sắp đến hạn", { exact: true }).waitFor();
    state.timing.timingStatus = "ON_TIME";
    await page
      .getByRole("button", { name: "Tải lại lịch sử", exact: true })
      .click();
    await page.getByText("Trong hạn", { exact: true }).waitFor();
    assert.equal(
      await page
        .getByText("Sắp đến hạn", {
          exact: true,
        })
        .count(),
      0,
    );
    state.history = 403;
    await page
      .getByRole("button", { name: "Tải lại lịch sử", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "không có quyền" })
      .waitFor();
    assert.equal(await page.getByText("Trong hạn", { exact: true }).count(), 0);
  }));
test("refresh denial removes previously visible history", async () =>
  fixture(async (page, state) => {
    state.history = 403;
    await page
      .getByRole("button", { name: "Tải lại lịch sử", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "không có quyền" })
      .waitFor();
    assert.equal(
      await page.getByText("PRIVATE REQUEST <script>", { exact: true }).count(),
      0,
    );
  }));

test("escalation validates reason and stale double click never replays", async () =>
  fixture(async (page, state) => {
    state.escalationAllowed = true;
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Chuyển cấp xử lý yêu cầu");
    await panel
      .getByRole("button", { name: "Chuyển cấp xử lý yêu cầu", exact: true })
      .click();
    await panel
      .getByText("Nhập lý do ít nhất 10 ký tự, không chứa ký tự điều khiển.", {
        exact: true,
      })
      .waitFor();
    assert.equal(state.escalationPosts ?? 0, 0);
    await panel
      .getByLabel("Lý do chuyển cấp", { exact: true })
      .fill("Required escalation reason");
    await panel.getByLabel("Độ ưu tiên mới", { exact: true }).selectOption("7");
    await panel
      .getByRole("button", { name: "Chuyển cấp xử lý yêu cầu", exact: true })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await page
      .getByRole("status")
      .filter({ hasText: "Yêu cầu đã đổi. Tải lại trước khi chuyển cấp." })
      .waitFor();
    assert.equal(state.escalationPosts, 1);
    assert.equal(
      await page.getByLabel("Lý do chuyển cấp", { exact: true }).count(),
      0,
    );
  }));
test("status filter has an accessible name and sends the selected value", async () =>
  fixture(async (page) => {
    const request = page.waitForRequest(
      (r) =>
        new URL(r.url()).pathname === "/api/internal-requests" &&
        new URL(r.url()).searchParams.get("status") === "SUBMITTED",
    );
    await page
      .getByLabel("Trạng thái", { exact: true })
      .selectOption("SUBMITTED");
    await request;
    await page.getByText("PRIVATE REQUEST <script>", { exact: true }).waitFor();
  }));

test("At Risk filter sends server predicate and excludes Overdue selection", async () =>
  fixture(async (page) => {
    const first = page.waitForRequest(
      (r) =>
        new URL(r.url()).pathname === "/api/internal-requests" &&
        new URL(r.url()).searchParams.get("atRisk") === "true",
    );
    await page
      .getByLabel("Chỉ hiện có nguy cơ trễ hạn", { exact: true })
      .check();
    const request = await first;
    assert.equal(request.method(), "GET");
    assert.equal(new URL(request.url()).searchParams.has("overdue"), false);
    await page.getByText("PRIVATE REQUEST <script>", { exact: true }).waitFor();
    const second = page.waitForRequest(
      (r) =>
        new URL(r.url()).pathname === "/api/internal-requests" &&
        new URL(r.url()).searchParams.get("overdue") === "true",
    );
    await page.getByLabel("Chỉ hiện quá hạn", { exact: true }).check();
    assert.equal(
      new URL((await second).url()).searchParams.has("atRisk"),
      false,
    );
    assert.equal(
      await page
        .getByLabel("Chỉ hiện có nguy cơ trễ hạn", { exact: true })
        .isChecked(),
      false,
    );
  }));
test("direction filter sends Sent and Received as scoped reads and clears history on denial", async () =>
  fixture(async (page, state) => {
    for (const direction of ["SENT", "RECEIVED"]) {
      const sent = page.waitForRequest(
        (r) =>
          new URL(r.url()).pathname === "/api/internal-requests" &&
          new URL(r.url()).searchParams.get("direction") === direction,
      );
      await page
        .getByLabel("Phạm vi yêu cầu", { exact: true })
        .selectOption(direction);
      const request = await sent;
      assert.equal(request.method(), "GET");
      assert.equal(new URL(request.url()).searchParams.get("page"), "1");
      await page
        .getByText("PRIVATE REQUEST <script>", { exact: true })
        .waitFor();
    }
    state.history = 403;
    await page
      .getByRole("button", { name: "Tải lại lịch sử", exact: true })
      .click();
    await page
      .getByRole("alert")
      .filter({ hasText: "không có quyền" })
      .waitFor();
    assert.equal(
      await page.getByText("PRIVATE REQUEST <script>", { exact: true }).count(),
      0,
    );
  }));

test("session revalidation removes request history before login", async () =>
  fixture(async (page, state) => {
    state.session = 401;
    await page.evaluate(() => window.historyStore.revalidate());
    await page
      .getByRole("button", { name: "Đăng nhập", exact: true })
      .waitFor();
    assert.equal(
      await page.getByText("PRIVATE REQUEST <script>", { exact: true }).count(),
      0,
    );
  }));
test("request notification deep link loads only the selected authorized timeline and back clears it", async () =>
  fixture(async (page, state) => {
    await page.goto("https://history.test/internal-requests?requestId=1");
    await page.addScriptTag({ content: compiled.outputFiles[0].text });
    await page
      .getByRole("heading", { name: "PRIVATE DECISION", exact: true })
      .waitFor();
    await page
      .getByRole("button", { name: "Quay lại yêu cầu", exact: true })
      .click();
    await page.getByText("PRIVATE REQUEST <script>", { exact: true }).waitFor();
    assert.equal(new URL(page.url()).search, "");
    state.history = 404;
    await page.goto("https://history.test/internal-requests?requestId=1");
    await page.addScriptTag({ content: compiled.outputFiles[0].text });
    await page
      .getByRole("alert")
      .filter({ hasText: "Yêu cầu chưa khả dụng" })
      .waitFor();
    assert.equal(
      await page
        .getByRole("region", { name: "Dòng thời gian yêu cầu", exact: true })
        .count(),
      0,
    );
  }));
test("decision stale response requires reload without replay or retained details", async () =>
  fixture(async (page, state) => {
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Tiếp nhận hoặc từ chối yêu cầu");
    await panel
      .getByRole("button", { name: "Tiếp nhận yêu cầu", exact: true })
      .waitFor();
    state.postStatus = 412;
    await panel
      .getByRole("button", { name: "Tiếp nhận yêu cầu", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Yêu cầu đã đổi" })
      .waitFor();
    assert.equal(state.decisionPosts, 1);
    assert.equal(
      await page.getByText("PRIVATE DESCRIPTION", { exact: true }).count(),
      0,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Tiếp nhận yêu cầu", exact: true })
        .count(),
      0,
    );
  }));
test("decision double click sends once and session loss hides details while request is pending", async () =>
  fixture(async (page, state) => {
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Tiếp nhận hoặc từ chối yêu cầu");
    const button = panel.getByRole("button", {
      name: "Tiếp nhận yêu cầu",
      exact: true,
    });
    await button.waitFor();
    state.hold = true;
    const sent = page.waitForRequest(
      (r) =>
        r.method() === "POST" &&
        new URL(r.url()).pathname.endsWith("/decision"),
    );
    await button.evaluate((b) => {
      b.click();
      b.click();
    });
    await sent;
    await page.waitForTimeout(100);
    assert.equal(state.decisionPosts, 1);
    assert.equal(await button.isDisabled(), true);
    state.session = 401;
    await page.evaluate(() => window.historyStore.revalidate());
    await page
      .getByRole("button", { name: "Đăng nhập", exact: true })
      .waitFor();
    state.release?.();
    assert.equal(
      await page.getByText("PRIVATE DESCRIPTION", { exact: true }).count(),
      0,
    );
  }));
test("read access without processing authority exposes no decision action", async () =>
  fixture(async (page, state) => {
    state.canDecide = false;
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = page.getByRole("region", {
      name: "Thông tin yêu cầu",
      exact: true,
    });
    await panel.getByText("PRIVATE DESCRIPTION", { exact: true }).waitFor();
    assert.equal(
      await page
        .getByRole("button", {
          name: "Tiếp nhận hoặc từ chối yêu cầu",
          exact: true,
        })
        .count(),
      0,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Tiếp nhận yêu cầu", exact: true })
        .count(),
      0,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Từ chối yêu cầu", exact: true })
        .count(),
      0,
    );
  }));

test("accept offers assignment; stale assign clears form without replay", async () =>
  fixture(async (page, state) => {
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const decision = await openAction(page, "Tiếp nhận hoặc từ chối yêu cầu");
    await decision
      .getByRole("button", { name: "Tiếp nhận yêu cầu", exact: true })
      .click();
    const panel = await openAction(page, "Phân công người xử lý yêu cầu");
    await panel
      .getByLabel("Người xử lý yêu cầu", { exact: true })
      .selectOption("42");
    state.assignmentStatus = 412;
    await panel
      .getByRole("button", {
        name: "Phân công người xử lý yêu cầu",
        exact: true,
      })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Yêu cầu đã đổi" })
      .waitFor();
    assert.equal(state.assignmentPosts, 1);
    assert.equal(
      await page.getByLabel("Người xử lý yêu cầu", { exact: true }).count(),
      0,
    );
  }));

test("accepted request assignment succeeds with ETag and CSRF then requires fresh load", async () =>
  fixture(async (page, state) => {
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const decision = await openAction(page, "Tiếp nhận hoặc từ chối yêu cầu");
    await decision
      .getByRole("button", { name: "Tiếp nhận yêu cầu", exact: true })
      .click();
    const panel = await openAction(page, "Phân công người xử lý yêu cầu");
    await panel
      .getByLabel("Người xử lý yêu cầu", { exact: true })
      .selectOption("42");
    await panel
      .getByRole("button", {
        name: "Phân công người xử lý yêu cầu",
        exact: true,
      })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await page
      .getByRole("status")
      .filter({ hasText: "Đã phân công người xử lý" })
      .waitFor();
    await page.getByText("Đang thực hiện", { exact: true }).waitFor();
    assert.equal(state.assignmentPosts, 1);
    assert.equal(
      await page.getByLabel("Người xử lý yêu cầu", { exact: true }).count(),
      0,
    );
  }));

test("route requires reason then clears old decision authority after committed response", async () =>
  fixture(async (page, state) => {
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Chuyển yêu cầu");
    await panel.getByLabel("Bộ phận đích", { exact: true }).selectOption("5");
    await panel
      .getByRole("button", { name: "Chuyển yêu cầu", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "ít nhất 10 ký tự" })
      .waitFor();
    assert.equal(state.routePosts, 0);
    await panel
      .getByLabel("Lý do chuyển bộ phận", { exact: true })
      .fill("Route to responsible team");
    await panel
      .getByRole("button", { name: "Chuyển yêu cầu", exact: true })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await page
      .getByRole("status")
      .filter({ hasText: "Đã chuyển yêu cầu" })
      .waitFor();
    assert.equal(state.routePosts, 1);
    assert.equal(
      await page
        .getByRole("button", { name: "Tiếp nhận yêu cầu", exact: true })
        .count(),
      0,
    );
  }));

test("stale route response hides target options and never replays mutation", async () =>
  fixture(async (page, state) => {
    state.routeStatus = 412;
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Chuyển yêu cầu");
    await panel.getByLabel("Bộ phận đích", { exact: true }).selectOption("5");
    await panel
      .getByLabel("Lý do chuyển bộ phận", { exact: true })
      .fill("Route to responsible team");
    await panel
      .getByRole("button", { name: "Chuyển yêu cầu", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Yêu cầu đã đổi" })
      .waitFor();
    assert.equal(state.routePosts, 1);
    assert.equal(
      await page.getByLabel("Bộ phận đích", { exact: true }).count(),
      0,
    );
  }));

test("progress read does not grant mutation and reload denial removes private snapshot", async () =>
  fixture(async (page, state) => {
    await page.goto("https://history.test/internal-requests?requestId=1");
    await page.addScriptTag({ content: compiled.outputFiles[0].text });
    const panel = await openAction(
      page,
      state.progressAllowed ? "Cập nhật tiến độ" : "Xem tiến độ",
    );
    await panel.getByText("PRIVATE RESULT", { exact: true }).waitFor();
    assert.equal(
      await panel
        .getByRole("button", { name: "Lưu tiến độ", exact: true })
        .count(),
      0,
    );
    state.progressStatus = 403;
    const deniedRead = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          "/api/internal-requests/1/progress" && response.status() === 403,
    );
    await panel
      .getByRole("button", { name: "Tải lại tiến độ", exact: true })
      .click();
    await deniedRead;
    await panel.waitFor({ state: "detached" });
    assert.equal(
      await page
        .getByRole("button", { name: /^(Xem tiến độ|Cập nhật tiến độ)$/ })
        .count(),
      0,
    );
    assert.equal(
      await page.getByText("PRIVATE RESULT", { exact: true }).count(),
      0,
    );
  }));
test("older evidence preserves unsaved progress and disappears after authority loss", async () =>
  fixture(async (page, state) => {
    state.progressAllowed = true;
    state.evidence = true;
    await page.goto("https://history.test/internal-requests?requestId=1");
    await page.addScriptTag({ content: compiled.outputFiles[0].text });
    const panel = await openAction(
      page,
      state.progressAllowed ? "Cập nhật tiến độ" : "Xem tiến độ",
    );
    await panel
      .getByLabel("Ghi chú tiến độ", { exact: true })
      .fill("Unsaved work");
    await panel
      .getByRole("button", { name: "Tải tệp đính kèm trước đó", exact: true })
      .click();
    await panel.getByRole("link", { name: "older.png", exact: true }).waitFor();
    assert.equal(state.olderCursor, "2");
    assert.equal(state.olderReads, 1);
    assert.equal(
      await panel.getByLabel("Ghi chú tiến độ", { exact: true }).inputValue(),
      "Unsaved work",
    );
    assert.equal(
      await panel
        .getByRole("button", { name: "Tải tệp đính kèm trước đó", exact: true })
        .count(),
      0,
    );
    state.progressStatus = 403;
    const deniedRead = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          "/api/internal-requests/1/progress" && response.status() === 403,
    );
    await panel
      .getByRole("button", { name: "Tải lại tiến độ", exact: true })
      .click();
    await deniedRead;
    await panel.waitFor({ state: "detached" });
    assert.equal(
      await page
        .getByRole("button", { name: /^(Xem tiến độ|Cập nhật tiến độ)$/ })
        .count(),
      0,
    );
    assert.equal(
      await page
        .getByRole("link", {
          name: /PRIVATE LINKED TASK|older\.png|latest\.png/,
        })
        .count(),
      0,
    );
  }));
for (const denied of [true, false])
  test(`older evidence rejects ${denied ? "revoked access" : "changed version"} without retaining private content`, async () =>
    fixture(async (page, state) => {
      state.evidence = true;
      state.olderStatus = denied ? 403 : 200;
      state.changedEvidence = !denied;
      await page.goto("https://history.test/internal-requests?requestId=1");
      await page.addScriptTag({ content: compiled.outputFiles[0].text });
      const panel = await openAction(
        page,
        state.progressAllowed ? "Cập nhật tiến độ" : "Xem tiến độ",
      );
      await panel
        .getByRole("button", { name: "Tải tệp đính kèm trước đó", exact: true })
        .click();
      await page
        .getByRole("status")
        .filter({
          hasText:
            "Bằng chứng hoặc quyền đã đổi. Tải lại tiến độ trước khi tiếp tục.",
        })
        .waitFor();
      assert.equal(
        await page
          .getByRole("link", {
            name: /PRIVATE LINKED TASK|older\.png|latest\.png/,
          })
          .count(),
        0,
      );
      assert.equal(state.olderReads, 1);
    }));
for (const status of [200, 403, 412])
  test(`progress ${status} uses CSRF/ETag, prevents double submit and requires reload`, async () =>
    fixture(async (page, state) => {
      state.progressAllowed = true;
      state.progressPostStatus = status;
      await page.goto("https://history.test/internal-requests?requestId=1");
      await page.addScriptTag({ content: compiled.outputFiles[0].text });
      const panel = await openAction(
        page,
        state.progressAllowed ? "Cập nhật tiến độ" : "Xem tiến độ",
      );
      await panel.getByLabel("Phần trăm tiến độ", { exact: true }).fill("100");
      await panel
        .getByLabel("Ghi chú tiến độ", { exact: true })
        .fill("Updated note");
      await panel
        .getByLabel("Ghi chú kết quả", { exact: true })
        .fill("Updated result");
      state.expectProgressFile = true;
      await panel
        .getByLabel("Tệp đính kèm tiến độ", { exact: true })
        .setInputFiles({
          name: "proof.png",
          mimeType: "image/png",
          buffer: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        });
      assert.equal(
        await page.getByLabel("Thời hạn mới (UTC)", { exact: true }).count(),
        0,
      );
      await panel
        .getByRole("button", { name: "Lưu tiến độ", exact: true })
        .evaluate((b) => {
          b.click();
          b.click();
        });
      if (status === 200) {
        await page
          .getByRole("status")
          .filter({ hasText: "Đã lưu tiến độ" })
          .waitFor();
        await openAction(page, "Cập nhật tiến độ");
        await panel
          .getByText("Tiến độ đã lưu: 100%", { exact: true })
          .waitFor();
        assert.equal(
          await panel
            .getByLabel("Ghi chú kết quả", { exact: true })
            .inputValue(),
          "Updated result",
        );
      } else {
        await page
          .getByRole("status")
          .filter({
            hasText:
              status === 403
                ? "Quyền hiện tại không cho phép cập nhật"
                : "Yêu cầu đã đổi",
          })
          .waitFor();
        assert.equal(
          await page.getByLabel("Phần trăm tiến độ", { exact: true }).count(),
          0,
        );
      }
      assert.equal(state.progressPosts, 1);
    }));

test("linked task read grants no mutation and revoked read clears target metadata", async () =>
  fixture(async (page, state) => {
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    await page
      .locator("summary")
      .filter({ hasText: /^Công việc liên quan$/ })
      .click();
    const panel = page.getByRole("region", {
      name: "Công việc vận hành liên quan",
      exact: true,
    });
    await panel
      .getByRole("link", { name: "TASK7: PRIVATE LINKED TASK", exact: true })
      .waitFor();
    assert.equal(
      await panel
        .getByRole("button", {
          name: "Liên kết công việc hiện có",
          exact: true,
        })
        .count(),
      0,
    );
    state.linkStatus = 404;
    await panel
      .getByRole("button", { name: "Tải lại công việc liên quan", exact: true })
      .click();
    await panel
      .getByRole("status")
      .filter({ hasText: "Chưa có công việc liên quan" })
      .waitFor();
    assert.equal(
      await page
        .getByRole("link", {
          name: /PRIVATE LINKED TASK|older\.png|latest\.png/,
        })
        .count(),
      0,
    );
  }));
for (const status of [200, 412])
  test(`link ${status} requires explicit mandatory flag, sends once and clears stale options`, async () =>
    fixture(async (page, state) => {
      state.linkAllowed = true;
      state.linkPostStatus = status;
      await page.getByRole("button", { name: "IR1", exact: true }).click();
      await page
        .locator("summary")
        .filter({ hasText: /^Công việc liên quan$/ })
        .click();
      const panel = page.getByRole("region", {
        name: "Công việc vận hành liên quan",
        exact: true,
      });
      await panel
        .getByRole("button", {
          name: "Liên kết công việc hiện có",
          exact: true,
        })
        .click();
      const dialog = await openAction(
        page,
        "Liên kết công việc và điều kiện hoàn tất",
      );
      await dialog
        .getByLabel("Mở công việc", { exact: true })
        .selectOption("7");
      await dialog
        .getByRole("button", { name: "Lưu liên kết công việc", exact: true })
        .click();
      await page
        .getByRole("status")
        .filter({ hasText: "Chọn công việc và xác định" })
        .waitFor();
      assert.equal(state.linkPosts ?? 0, 0);
      await dialog
        .getByLabel("Điều kiện hoàn tất", { exact: true })
        .selectOption("required");
      await dialog
        .getByRole("button", { name: "Lưu liên kết công việc", exact: true })
        .evaluate((b) => {
          b.click();
          b.click();
        });
      await page
        .getByRole("status")
        .filter({
          hasText: status === 200 ? "Đã liên kết công việc" : "Yêu cầu đã đổi",
        })
        .waitFor();
      assert.equal(state.linkPosts, 1);
      assert.equal(
        await page.getByLabel("Mở công việc", { exact: true }).count(),
        0,
      );
    }));
test("withdrawal requires reason and stale response is not replayed", async () =>
  fixture(async (page, state) => {
    state.canWithdraw = true;
    state.withdrawalStatus = 412;
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Rút yêu cầu");
    await panel
      .getByRole("button", { name: "Rút yêu cầu", exact: true })
      .click();
    await panel.getByText("Nhập lý do rút yêu cầu.", { exact: true }).waitFor();
    assert.equal(state.withdrawalPosts ?? 0, 0);
    await panel
      .getByLabel("Lý do rút yêu cầu", { exact: true })
      .fill("  No longer needed  ");
    await panel
      .getByRole("button", { name: "Rút yêu cầu", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Yêu cầu đã đổi. Tải lại trước khi rút." })
      .waitFor();
    assert.equal(state.withdrawalPosts, 1);
    assert.equal(
      await page
        .getByRole("button", { name: "Rút yêu cầu", exact: true })
        .count(),
      0,
    );
  }));
test("withdrawal double click sends once and loses authority with session", async () =>
  fixture(async (page, state) => {
    state.canWithdraw = true;
    state.hold = true;
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Rút yêu cầu");
    await panel
      .getByLabel("Lý do rút yêu cầu", { exact: true })
      .fill("No longer needed");
    const sent = page.waitForRequest(
      (r) =>
        r.method() === "POST" &&
        new URL(r.url()).pathname.endsWith("/withdrawal"),
    );
    await panel
      .getByRole("button", { name: "Rút yêu cầu", exact: true })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await sent;
    state.session = 401;
    await page.evaluate(() => window.historyStore.revalidate());
    await page
      .getByRole("button", { name: "Đăng nhập", exact: true })
      .waitFor();
    state.release?.();
    assert.equal(state.withdrawalPosts, 1);
    assert.equal(
      await page.getByLabel("Lý do rút yêu cầu", { exact: true }).count(),
      0,
    );
  }));

test("incident linking requires explicit mandatory selection and never replays stale submission", async () =>
  fixture(async (page, state) => {
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    await page
      .locator("summary")
      .filter({ hasText: /^Công việc liên quan$/ })
      .click();
    const panel = page.getByRole("region", {
      name: "Sự cố liên quan",
      exact: true,
    });
    await panel
      .getByRole("button", { name: "Liên kết sự cố hiện có", exact: true })
      .click();
    const dialog = await openAction(
      page,
      "Liên kết sự cố và điều kiện hoàn tất",
    );
    await dialog.getByLabel("Mở sự cố", { exact: true }).selectOption("7");
    await dialog
      .getByRole("button", { name: "Lưu liên kết sự cố", exact: true })
      .click();
    await page
      .getByRole("status")
      .filter({ hasText: "Chọn sự cố và xác định" })
      .waitFor();
    assert.equal(state.incidentPosts ?? 0, 0);
    await dialog
      .getByLabel("Điều kiện hoàn tất", { exact: true })
      .selectOption("required");
    await dialog
      .getByRole("button", { name: "Lưu liên kết sự cố", exact: true })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await page
      .getByRole("status")
      .filter({ hasText: "Yêu cầu đã đổi" })
      .waitFor();
    assert.equal(state.incidentPosts, 1);
    assert.equal(await page.getByLabel("Mở sự cố", { exact: true }).count(), 0);
  }));

test("handover sender validates input, uses CSRF/ETag and never replays a stale write", async () =>
  fixture(async (page, state) => {
    state.handoverSender = true;
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Yêu cầu bàn giao");
    assert.equal(
      await panel
        .getByRole("button", { name: "Gửi bàn giao", exact: true })
        .isDisabled(),
      true,
    );
    assert.equal(state.handoverPosts ?? 0, 0);
    await panel
      .getByLabel("Người xử lý mới", { exact: true })
      .selectOption("43");
    await panel
      .getByLabel("Tổng hợp trạng thái", { exact: true })
      .fill("  Pending inspection  ");
    await panel
      .getByRole("button", { name: "Gửi bàn giao", exact: true })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await page
      .getByRole("status")
      .filter({ hasText: "Yêu cầu đã đổi. Tải lại trước khi quyết định." })
      .waitFor();
    assert.equal(state.handoverPosts, 1);
    assert.deepEqual(state.handoverBody, {
      receiverId: 43,
      summary: "Pending inspection",
      note: null,
    });
    assert.equal(
      await page.getByLabel("Người xử lý mới", { exact: true }).count(),
      0,
    );
  }));

test("handover receiver requires rejection reason and removes receipt after read revocation", async () =>
  fixture(async (page, state) => {
    state.handoverReceiver = true;
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Yêu cầu bàn giao");
    await panel.getByText("PRIVATE HANDOVER", { exact: true }).waitFor();
    assert.equal(
      await panel
        .getByRole("button", { name: "Từ chối bàn giao", exact: true })
        .isDisabled(),
      true,
    );
    assert.equal(state.handoverPosts ?? 0, 0);
    state.handoverReadStatus = 403;
    const deniedRead = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          "/api/internal-requests/1/handover" && response.status() === 403,
    );
    await panel
      .getByRole("button", { name: "Tải lại bàn giao", exact: true })
      .click();
    await deniedRead;
    await panel.waitFor({ state: "detached" });
    assert.equal(
      await page.getByRole("button", { name: /^Yêu cầu bàn giao$/ }).count(),
      0,
    );
    assert.equal(
      await page.getByText("PRIVATE HANDOVER", { exact: true }).count(),
      0,
    );
    assert.equal(
      await page
        .getByRole("button", { name: "Xác nhận đã nhận bàn giao", exact: true })
        .count(),
      0,
    );
  }));

test("completion lists authorized blockers and keeps undisclosed work blocking", async () =>
  fixture(async (page, state) => {
    state.completionBlocker = "MSG34";
    state.visibleCompletionBlockers = [
      { kind: "MATERIAL", id: 7, code: "MATERIAL_COMPLETION_UNPROVEN" },
    ];
    state.hiddenCompletionBlockers = true;
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Hoàn tất yêu cầu");
    await panel
      .getByText(/Chưa xác nhận bằng chứng hoàn tất vật tư\./, { exact: true })
      .waitFor();
    await panel.getByText(/Hồ sơ bị ẩn vẫn có thể chặn hoàn tất/).waitFor();
    assert.equal(
      await panel
        .getByRole("button", { name: "Hoàn tất yêu cầu", exact: true })
        .count(),
      0,
    );
  }));
test("completion refuses contradictory permission and blocker response", async () =>
  fixture(async (page, state) => {
    state.completionAllowed = true;
    state.visibleCompletionBlockers = [
      { kind: "TASK", id: 7, code: "MANDATORY_WORK_NOT_CLOSED" },
    ];
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = page;
    await panel
      .getByText(
        /Không tải được điều kiện hoàn tất\. Tải lại để kiểm tra quyền và trạng thái\./,
      )
      .waitFor();
    assert.equal(
      await panel
        .getByRole("button", { name: "Hoàn tất yêu cầu", exact: true })
        .count(),
      0,
    );
  }));
test("completion requires result and never replays a stale double click", async () =>
  fixture(async (page, state) => {
    state.completionAllowed = true;
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Hoàn tất yêu cầu");
    await panel
      .getByRole("button", { name: "Hoàn tất yêu cầu", exact: true })
      .click();
    await panel.getByText("Nhập kết quả hoàn tất.", { exact: true }).waitFor();
    assert.equal(state.completionPosts ?? 0, 0);
    await panel
      .getByLabel("Kết quả hoàn tất", { exact: true })
      .fill(" Finished work ");
    await panel
      .getByRole("button", { name: "Hoàn tất yêu cầu", exact: true })
      .evaluate((b) => {
        b.click();
        b.click();
      });
    await page
      .getByRole("status")
      .filter({ hasText: "Yêu cầu đã đổi. Tải lại trước khi đóng." })
      .waitFor();
    assert.equal(state.completionPosts, 1);
    assert.equal(
      await page.getByLabel("Kết quả hoàn tất", { exact: true }).count(),
      0,
    );
  }));

test("completion blockers hide mutation without disclosing target identifiers", async () =>
  fixture(async (page, state) => {
    state.completionBlocker = "MSG34";
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    const panel = await openAction(page, "Hoàn tất yêu cầu");
    await page
      .getByRole("status")
      .filter({ hasText: "Công việc bắt buộc hoặc bàn giao chưa xử lý xong" })
      .waitFor();
    assert.equal(
      await panel
        .getByRole("button", { name: "Hoàn tất yêu cầu", exact: true })
        .count(),
      0,
    );
    assert.equal(
      await page.getByLabel("Kết quả hoàn tất", { exact: true }).count(),
      0,
    );
  }));

test("historical task requirement is unclassified rather than optional", async () =>
  fixture(async (page, state) => {
    state.legacyTask = true;
    await page.getByRole("button", { name: "IR1", exact: true }).click();
    await page
      .locator("summary")
      .filter({ hasText: /^Công việc liên quan$/ })
      .click();
    const panel = page.getByRole("region", {
      name: "Công việc vận hành liên quan",
      exact: true,
    });
    await panel.getByText(/Chưa phân loại điều kiện hoàn tất/).waitFor();
    assert.equal(
      await panel.getByText("Không bắt buộc", { exact: true }).count(),
      0,
    );
    state.linkStatus = 403;
    await panel
      .getByRole("button", { name: "Tải lại công việc liên quan", exact: true })
      .click();
    await panel
      .getByRole("status")
      .filter({ hasText: "Chưa có công việc liên quan" })
      .waitFor();
    assert.equal(
      await page
        .getByRole("link", {
          name: /PRIVATE LINKED TASK|older\.png|latest\.png/,
        })
        .count(),
      0,
    );
  }));
