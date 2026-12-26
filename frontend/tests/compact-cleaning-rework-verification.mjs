import { browserArtifactPath } from "./browser-artifacts.mjs";
import fs from "node:fs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chromium, expect } from "@playwright/test";
const dir = "../deployment/private/",
  f = JSON.parse(fs.readFileSync(dir + "cleaning-bf03-http-session.json")),
  base = "http://127.0.0.1:5082";
const out = browserArtifactPath("cleaning-bf03");
fs.mkdirSync(out, { recursive: true });
const results = [];
function pass(name) {
  results.push({ name, status: "PASS" });
  fs.writeFileSync(
    out + "/rework-results.json",
    JSON.stringify(results, null, 2),
  );
  console.log("PASS " + name);
}
async function call(path, body, token = f.staffToken) {
  const r = await fetch(base + "/api/v2/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: "Bearer " + token,
      ...(!(body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
    },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
}
async function detail(id, token = f.staffToken) {
  const r = await call("work/" + id, undefined, token);
  assert.equal(r.status, 200, JSON.stringify(r));
  return r.body;
}
async function act(action, extra = {}) {
  const d = await detail(694),
    r = await call("work/694/actions/" + action, {
      rowVersion: d.work.fields.rowVersion,
      operationKey: randomUUID(),
      ...extra,
    });
  assert.equal(r.status, 200, JSON.stringify(r));
  pass(action);
}
function supply() {
  return execFileSync(
    "sqlcmd",
    [
      "-S",
      "lpc:localhost",
      "-E",
      "-C",
      "-d",
      "HotelOpsCompactWorkdayTestCleaning20261127",
      "-h",
      "-1",
      "-W",
      "-Q",
      "SET NOCOUNT ON; SELECT ledger_id,balance_id,kind,quantity,work_id,reservation_id FROM staff_supply_ledger ORDER BY ledger_id; SELECT reservation_id,balance_id,work_id,quantity,status FROM supply_reservations ORDER BY reservation_id; SELECT * FROM staff_supply_balances ORDER BY balance_id;",
    ],
    { encoding: "utf8", windowsHide: true },
  );
}
let browser;
try {
  const before = supply();
  fs.writeFileSync(out + "/rework-supply-before.txt", before);
  const original = (await detail(690, f.supervisorToken)).attachments;
  assert.ok(original.length);
  await act("accept");
  await act("start");
  const d = await detail(694);
  assert.equal(d.work.fields.status, "IN_PROGRESS");
  const no = await call("work/694/actions/complete", {
    rowVersion: d.work.fields.rowVersion,
    operationKey: randomUUID(),
  });
  assert.equal(no.status, 400);
  assert.equal(no.body.title, "CLEANING_PHOTO_REQUIRED");
  pass("Rework photo required");
  const proof = out + "/proof-photo.png";
  const png = fs.readFileSync(
      fs.existsSync(proof)
        ? proof
        : "../artifacts/cleaning-bf03/proof-photo.png",
    ),
    form = new FormData();
  form.set("branchId", String(f.branchId));
  form.set("workId", "694");
  form.set("file", new Blob([png], { type: "image/png" }), "rework-proof.png");
  const up = await call("evidence", form);
  assert.equal(up.status, 200, JSON.stringify(up));
  await act("complete", {
    attachmentIds: [up.body.fields.attachmentId],
    reason: "Isolated rework photo completion",
  });
  assert.equal((await detail(694)).work.fields.status, "PENDING_REINSPECTION");
  assert.deepEqual(
    (await detail(690, f.supervisorToken)).attachments,
    original,
  );
  pass("Original photos retained after rework");
  const after = supply();
  fs.writeFileSync(out + "/rework-supply-after.txt", after);
  assert.equal(after, before);
  pass("All supply ledger reservations balances unchanged");
  browser = await chromium.launch({
    executablePath:
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    headless: true,
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.addInitScript(
    (token) => sessionStorage.setItem("hotelops.compact.session", token),
    f.supervisorToken,
  );
  await context.route("**/api/v2/**", async (route) => {
    const u = new URL(route.request().url());
    const r = await route.fetch({ url: base + u.pathname + u.search });
    await route.fulfill({ response: r });
  });
  const page = await context.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [id, kind] of [
    [690, "CLEANING"],
    [694, "REWORK"],
  ]) {
    await page.goto(`http://127.0.0.1:5173/#work?kind=${kind}&id=${id}`);
    await expect(page.getByRole("dialog")).toBeVisible();
    fs.writeFileSync(
      out + `/rework-supervisor-${id}.txt`,
      await page.locator("body").innerText(),
    );
    await expect(
      page.locator(".cleaning-photo-grid img").first(),
    ).toBeVisible();
    await expect
      .poll(() =>
        page
          .locator(".cleaning-photo-grid img")
          .evaluateAll(
            (xs) =>
              xs.length > 0 &&
              xs.every((i) => i.complete && i.naturalWidth > 0),
          ),
      )
      .toBe(true);
    await page.screenshot({
      path: out + `/rework-supervisor-${id}.png`,
      fullPage: true,
    });
    pass("Supervisor renders photos " + id);
  }
  assert.deepEqual(errors, []);
  await context.unrouteAll({ behavior: "ignoreErrors" });
  await context.close();
  await browser.close();
  browser = null;
  const parent = await detail(690, f.supervisorToken),
    r = await call(
      "work/690/inspection-result",
      {
        rowVersion: parent.work.fields.rowVersion,
        operationKey: randomUUID(),
        result: "PASS",
        note: "Isolated reinspection PASS",
      },
      f.supervisorToken,
    );
  assert.equal(r.status, 200, JSON.stringify(r));
  assert.equal(
    (await detail(690, f.supervisorToken)).work.fields.status,
    "COMPLETED",
  );
  assert.equal(
    (await detail(694, f.supervisorToken)).work.fields.status,
    "COMPLETED",
  );
  assert.deepEqual(
    (await detail(690, f.supervisorToken)).attachments,
    original,
  );
  assert.equal(supply(), before);
  pass(
    "Supervisor PASS completes both with original photos and supply totals unchanged",
  );
} catch (e) {
  results.push({ name: e.message, status: "FAIL" });
  fs.writeFileSync(
    out + "/rework-results.json",
    JSON.stringify(results, null, 2),
  );
  throw e;
} finally {
  if (browser) await browser.close();
}
