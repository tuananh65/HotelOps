import { test, expect } from "@playwright/test";
const options = {
  taskId: 2,
  roomId: 3,
  taskRevision: '"0000000000000001"',
  cycleRevision: '"0000000000000002"',
  checklistVersionId: 4,
  inspectors: [{ userId: 5, fullName: "Inspector" }],
  responsibleSupervisors: [{ userId: 6, fullName: "Supervisor" }],
  productionMutationAvailable: false,
};
for (const failure of [503, 412, "unknown"] as const)
  test(
    "assignment Review/Confirm " + failure + " stays closed without retry",
    async ({ page }) => {
      let posts = 0;
      await page.route(
        (u) => u.pathname.startsWith("/api/"),
        async (route) => {
          const req = route.request(),
            url = new URL(req.url()).pathname;
          if (url.endsWith("/csrf")) {
            await route.fulfill({
              json: { headerName: "X-CSRF-TOKEN", csrfToken: "test" },
            });
            return;
          }
          if (req.method() === "POST") {
            posts++;
            expect(new URL(req.url()).searchParams.get("roomId")).toBe("3");
            expect(req.headers()["if-match"]).toBe(options.taskRevision);
            expect(req.postDataJSON().responsibleSupervisorId).toBe(6);
            expect(req.postDataJSON().operationId).toMatch(
              /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
            );
            expect(req.postDataJSON()).not.toHaveProperty("inspectionId");
            if (failure === "unknown") await route.abort("failed");
            else
              await route.fulfill({
                status: failure,
                json: { title: "UC041_ASSIGNMENT_NOTIFICATION_NOT_ACCEPTED" },
              });
            return;
          }
          await route.fulfill({
            json: url.endsWith("/2")
              ? options
              : {
                  pending: [{ taskId: 2, roomId: 3 }],
                  assigned: [
                    {
                      inspectionId: 7,
                      roomId: 3,
                      checklistVersionId: 4,
                      inspectionRevision: options.taskRevision,
                    },
                  ],
                },
          });
        },
      );
      await page.goto("/tests/fixtures/inspection-assignment.html");
      await page.getByRole("button", { name: "Room #3 · Task #2" }).click();
      await page
        .getByRole("combobox", { name: "Người kiểm tra", exact: true })
        .selectOption("5");
      await page
        .getByRole("combobox", {
          name: "Giám sát chịu trách nhiệm",
          exact: true,
        })
        .selectOption("6");
      await page.getByLabel("Thời hạn").fill("2030-01-01T12:00");
      await page
        .getByLabel("Lý do", { exact: true })
        .fill("Explicit assignment");
      await page.getByRole("button", { name: "Review assignment" }).click();
      const confirm = page.getByRole("button", {
        name: "Confirm assignment",
        exact: true,
      });
      await expect(confirm).toBeDisabled();
      await page.getByLabel("Tôi xác nhận phân công này").check();
      await confirm.click();
      await expect(page.getByRole("alert")).toContainText(
        failure === 503
          ? "mandatory notification"
          : failure === 412
            ? "source changed"
            : "unconfirmed",
      );
      await expect(confirm).toBeDisabled();
      expect(posts).toBe(1);
      await page.getByRole("button", { name: "Open Inspection #7" }).click();
      await expect(page.locator("#opened")).toHaveText("7");
    },
  );
for (const status of [401, 403])
  test("assignment queue authorization " + status, async ({ page }) => {
    await page.route(
      (u) => u.pathname.startsWith("/api/"),
      (r) => r.fulfill({ status, json: { title: "DENIED" } }),
    );
    await page.goto("/tests/fixtures/inspection-assignment.html");
    await expect(page.getByRole("alert")).toContainText(
      status === 401 ? "session expired" : "cannot assign",
    );
    await expect(
      page.getByRole("button", { name: "Confirm assignment", exact: true }),
    ).toHaveCount(0);
  });

for (const nextStatus of [200, 404, 412])
  test(`changing task clears previous assignment context (${nextStatus})`, async ({
    page,
  }) => {
    let posts = 0;
    await page.route(
      (u) => u.pathname.startsWith("/api/"),
      async (route) => {
        if (route.request().method() === "POST") {
          posts++;
          await route.fulfill({ status: 503, json: {} });
          return;
        }
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith("/2")) {
          await route.fulfill({ json: options });
        } else if (path.endsWith("/8")) {
          await route.fulfill({
            status: nextStatus,
            json:
              nextStatus === 200
                ? { ...options, taskId: 8, roomId: 9 }
                : { title: "SOURCE_CHANGED" },
          });
        } else {
          await route.fulfill({
            json: {
              pending: [
                { taskId: 2, roomId: 3 },
                { taskId: 8, roomId: 9 },
              ],
              assigned: [],
            },
          });
        }
      },
    );
    await page.goto("/tests/fixtures/inspection-assignment.html");
    await page.getByRole("button", { name: /Task #2$/ }).click();
    await page
      .getByRole("combobox", { name: "Người kiểm tra", exact: true })
      .selectOption("5");
    await page
      .getByRole("combobox", { name: "Giám sát chịu trách nhiệm", exact: true })
      .selectOption("6");
    await page.getByLabel("Thời hạn").fill("2030-01-01T12:00");
    await page
      .getByLabel("Lý do", { exact: true })
      .fill("Previous task reason");
    await page.getByRole("button", { name: "Review assignment" }).click();
    await page.getByLabel("Tôi xác nhận phân công này").check();
    await page.getByRole("button", { name: /Task #8$/ }).click();
    await expect(
      page.getByRole("button", { name: "Confirm assignment", exact: true }),
    ).toHaveCount(0);
    if (nextStatus === 200) {
      await expect(page.getByLabel("Thời hạn")).toHaveValue("");
      await expect(page.getByLabel("Lý do", { exact: true })).toHaveValue("");
      await expect(
        page.getByRole("combobox", { name: "Người kiểm tra", exact: true }),
      ).toHaveValue("");
      await expect(
        page.getByRole("combobox", {
          name: "Giám sát chịu trách nhiệm",
          exact: true,
        }),
      ).toHaveValue("");
      await expect(
        page.getByRole("button", { name: "Review assignment" }),
      ).toBeDisabled();
    } else {
      await expect(page.getByRole("alert")).toBeVisible();
      await expect(page.getByLabel("Thời hạn")).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: "Reload assignment source" }),
      ).toHaveCount(0);
    }
    expect(posts).toBe(0);
  });
const destination = "/tests/fixtures/inspection-assignment-destination.html";
test("invalid direct-open and disabled activation do not fetch", async ({
  page,
}) => {
  let requests = 0;
  await page.route(
    (u) => u.pathname.startsWith("/api/"),
    async (r) => {
      requests++;
      await r.fulfill({ json: {} });
    },
  );
  await page.goto(destination + "?branchId=1&roomId=-1");
  await expect(page.getByRole("alert")).toContainText(
    "Invalid assignment context",
  );
  await page.goto(destination + "?branchId=1&roomId=3#disabled");
  await expect(page.getByRole("alert")).toContainText("not activated");
  expect(requests).toBe(0);
});
for (const status of [401, 403, 404, 409, 412])
  test("direct-open context failure " + status, async ({ page }) => {
    await page.route(
      (u) => u.pathname.startsWith("/api/"),
      (r) => r.fulfill({ status, json: { title: "DENIED" } }),
    );
    await page.goto(destination + "?branchId=1&roomId=3");
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByRole("button", { name: /Task #/ })).toHaveCount(0);
    await expect(page.getByLabel("Thời hạn")).toHaveCount(0);
  });
test("multiple candidates require selection; Back reloads clean room context", async ({
  page,
}) => {
  let optionReads = 0,
    posts = 0;
  await page.route(
    (u) => u.pathname.startsWith("/api/"),
    async (r) => {
      const url = new URL(r.request().url());
      if (r.request().method() === "POST") posts++;
      if (url.pathname.endsWith("/2")) {
        optionReads++;
        await r.fulfill({ json: options });
        return;
      }
      expect(url.searchParams.get("roomId")).toMatch(/^(3|9)$/);
      await r.fulfill({
        json: {
          pending:
            url.searchParams.get("roomId") === "3"
              ? [
                  { taskId: 2, roomId: 3 },
                  { taskId: 8, roomId: 3 },
                ]
              : [],
          assigned: [],
        },
      });
    },
  );
  await page.goto(destination + "?branchId=1&roomId=3");
  await expect(page.getByRole("button", { name: /Task #/ })).toHaveCount(2);
  expect(optionReads).toBe(0);
  await page.getByRole("button", { name: /Task #2$/ }).click();
  await page.getByLabel("Lý do", { exact: true }).fill("Old room reason");
  await page.getByRole("link", { name: "Other room" }).click();
  await expect(page.getByText("Không có công việc đang chờ.")).toBeVisible();
  await expect(page.getByLabel("Thời hạn")).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole("button", { name: /Task #/ })).toHaveCount(2);
  await expect(page.getByLabel("Lý do", { exact: true })).toHaveCount(0);
  expect(optionReads).toBe(1);
  expect(posts).toBe(0);
});
test("task options for mismatched room fail closed", async ({ page }) => {
  await page.route(
    (u) => u.pathname.startsWith("/api/"),
    (r) =>
      r.fulfill({
        json: new URL(r.request().url()).pathname.endsWith("/2")
          ? { ...options, roomId: 9 }
          : { pending: [{ taskId: 2, roomId: 3 }], assigned: [] },
      }),
  );
  await page.goto(destination + "?branchId=1&roomId=3");
  await page.getByRole("button", { name: /Task #2$/ }).click();
  await expect(page.getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Thời hạn")).toHaveCount(0);
});

test("destination preserves UUID and room context; source reload creates a new intent", async ({
  page,
}) => {
  const keys: string[] = [];
  await page.route(
    (u) => u.pathname.startsWith("/api/"),
    async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.pathname.endsWith("/csrf")) {
        await route.fulfill({
          json: { headerName: "X-CSRF-TOKEN", csrfToken: "test" },
        });
        return;
      }
      expect(url.searchParams.get("roomId")).toBe("3");
      if (req.method() === "POST") {
        const body = req.postDataJSON();
        expect(body.operationId).toMatch(
          /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
        );
        expect(body.cycleRevision).toBe(options.cycleRevision);
        expect(body.checklistVersionId).toBe(options.checklistVersionId);
        expect(body.responsibleSupervisorId).toBe(6);
        expect(req.headers()["if-match"]).toBe(options.taskRevision);
        expect(body).not.toHaveProperty("inspectionId");
        keys.push(body.operationId);
        await route.fulfill({
          status: 503,
          json: { title: "UC041_ASSIGNMENT_NOTIFICATION_NOT_ACCEPTED" },
        });
        return;
      }
      await route.fulfill({
        json: url.pathname.endsWith("/2")
          ? options
          : { pending: [{ taskId: 2, roomId: 3 }], assigned: [] },
      });
    },
  );
  await page.goto(destination + "?branchId=1&roomId=3");
  await page.getByRole("button", { name: /Task #2$/ }).click();
  for (let attempt = 0; attempt < 2; attempt++) {
    await page
      .getByRole("combobox", { name: "Người kiểm tra", exact: true })
      .selectOption("5");
    await page
      .getByRole("combobox", { name: "Giám sát chịu trách nhiệm", exact: true })
      .selectOption("6");
    await page.getByLabel("Thời hạn").fill("2030-01-01T12:00");
    await page
      .getByLabel("Lý do", { exact: true })
      .fill("Combined source review");
    await page.getByRole("button", { name: "Review assignment" }).click();
    await page.getByLabel("Tôi xác nhận phân công này").check();
    await page
      .getByRole("button", { name: "Confirm assignment", exact: true })
      .click();
    await expect(page.getByRole("alert")).toContainText(
      "mandatory notification",
    );
    await expect(
      page.getByRole("button", { name: "Confirm assignment", exact: true }),
    ).toBeDisabled();
    expect(keys).toHaveLength(attempt + 1);
    if (attempt === 0) {
      await page
        .getByRole("button", { name: "Reload assignment source" })
        .click();
      await expect(page.getByLabel("Lý do", { exact: true })).toHaveValue("");
    }
  }
  expect(keys[0]).not.toBe(keys[1]);
});
