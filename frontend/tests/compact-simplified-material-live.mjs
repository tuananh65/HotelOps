import assert from "node:assert/strict";
import { browserArtifactPath } from "./browser-artifacts.mjs";
import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chromium, expect } from "@playwright/test";
const f = JSON.parse(
  fs.readFileSync("../deployment/private/simplified-material-session.json"),
);
const base = "http://127.0.0.1:5082/api/v2/";
const out = browserArtifactPath("simplified-results");
fs.mkdirSync(out, { recursive: true });
const results = [];
const pass = (name) => {
  results.push({ name, status: "PASS" });
  console.log("PASS " + name);
  fs.writeFileSync(out + "/results.json", JSON.stringify(results, null, 2));
};
function sql(q) {
  return JSON.parse(
    execFileSync(
      "sqlcmd",
      [
        "-S",
        "lpc:localhost",
        "-E",
        "-C",
        "-b",
        "-d",
        "HotelOpsCompactWorkdayTestMaterials20261127",
        "-y",
        "0",
        "-Q",
        "SET NOCOUNT ON; " + q + " FOR JSON PATH;",
      ],
      { encoding: "utf8", windowsHide: true },
    )
      .replace(/[\r\n]/g, "")
      .trim() || "[]",
  );
}
const snapshot = () => ({
  ledger: sql("SELECT * FROM staff_supply_ledger ORDER BY ledger_id"),
  stock: sql(
    "SELECT * FROM v_stock_balances ORDER BY branch_id,warehouse_id,item_id",
  ),
  documents: sql("SELECT * FROM supply_stock_documents ORDER BY document_id"),
});
async function http(path, body, token = f.staffToken) {
  const r = await fetch(base + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      Authorization: "Bearer " + token,
      ...(body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
    },
    body:
      body === undefined
        ? undefined
        : body instanceof FormData
          ? body
          : JSON.stringify(body),
  });
  return { status: r.status, body: await r.json().catch(() => null) };
}
async function detail(id) {
  const r = await http("work/" + id);
  assert.equal(r.status, 200, JSON.stringify(r));
  return r.body;
}
async function action(id, cmd, extra = {}, token = f.staffToken) {
  const d = await detail(id);
  return http(
    `work/${id}/actions/${cmd}`,
    {
      rowVersion: d.work.fields.rowVersion,
      operationKey: randomUUID(),
      ...extra,
    },
    token,
  );
}
const browser = await chromium.launch({
  executablePath:
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  headless: true,
});
let context;
try {
  const a = await http("supplies/room-assessments/690");
  assert.equal(a.status, 200);
  assert.ok(
    a.body.lines.every((x) => x.usableQuantity === null && x.integerOnly),
  );
  pass("GET canonical norms, blank usable, integer quantities");
  const before = snapshot();
  const payload = (v) => ({
    rowVersion: a.body.rowVersion,
    operationKey: randomUUID(),
    lines: a.body.lines.map((x) => ({ itemId: x.itemId, usableQuantity: v })),
  });
  for (const [name, value] of [
    ["T04 negative", -1],
    ["T05 blank", null],
    ["T06 above norm", 3],
    ["Fractional", 0.5],
  ]) {
    const r = await http("supplies/room-assessments/690", payload(value));
    assert.ok([400, 409].includes(r.status), JSON.stringify(r));
    console.log(r.body?.title);
    pass(name + " rejected");
  }
  assert.deepEqual(snapshot(), before);
  pass("Validation failures leave ledger and warehouse unchanged");
  context = await browser.newContext({
    viewport: { width: 1440, height: 1000 },
  });
  await context.addInitScript(
    (token) => sessionStorage.setItem("hotelops.compact.session", token),
    f.staffToken,
  );
  await context.route("**/api/v2/**", async (route) => {
    const u = new URL(route.request().url());
    try {
      const r = await route.fetch({
        url: "http://127.0.0.1:5082" + u.pathname + u.search,
      });
      await route.fulfill({ response: r });
    } catch {
      await route.abort().catch(() => {});
    }
  });
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:5173/#work?kind=CLEANING&id=690");
  await expect(page.locator(".room-material-verification")).toBeVisible();
  const box = page.locator(".room-material-verification");
  assert.equal(await box.locator("thead th").count(), 5);
  const inputs = box.locator("input");
  assert.equal(await inputs.count(), a.body.lines.length);
  for (const input of await inputs.all())
    assert.equal(await input.inputValue(), "");
  pass("Browser 5 columns, only usable inputs, initially blank");
  for (const input of await inputs.all()) await input.fill("1");
  await page.screenshot({ path: out + "/draft.png", fullPage: true });
  assert.deepEqual(snapshot(), before);
  pass("Editing draft creates no consumption");
  const body = payload(1);
  const concurrent = await Promise.all([
    http("supplies/room-assessments/690", body),
    http("supplies/room-assessments/690", body),
    http("supplies/room-assessments/690", {
      ...body,
      operationKey: randomUUID(),
    }),
  ]);
  fs.writeFileSync(out + "/confirm.json", JSON.stringify(concurrent, null, 2));
  assert.equal(concurrent[0].status, 200, JSON.stringify(concurrent));
  assert.equal(concurrent[1].status, 200, JSON.stringify(concurrent));
  assert.equal(concurrent[2].status, 409, JSON.stringify(concurrent));
  const after = snapshot();
  const uses = after.ledger.filter(
    (x) => x.work_id === 690 && x.kind === "USE",
  );
  assert.equal(uses.length, a.body.lines.length);
  assert.ok(uses.every((x) => x.quantity === 1));
  assert.deepEqual(after.stock, before.stock);
  assert.deepEqual(after.documents, before.documents);
  pass(
    "T02 T09 T10 actual use=1/item, same-key replay, different-key locked, no second warehouse issue",
  );
  const retry = await http("supplies/room-assessments/690", body);
  assert.equal(retry.status, 200);
  assert.deepEqual(snapshot(), after);
  pass("Reload/retry does not deduct again");
  await page.reload();
  await expect(box.locator("input")).toHaveCount(0);
  await page.screenshot({ path: out + "/locked.png", fullPage: true });
  pass("Confirmed browser table read-only");
  const noPhoto = await action(690, "complete");
  assert.equal(noPhoto.status, 400, JSON.stringify(noPhoto));
  assert.equal(noPhoto.body.title, "CLEANING_PHOTO_REQUIRED");
  pass("T12 no-photo completion rejected");
  const png = await page.screenshot();
  const form = new FormData();
  form.set("branchId", String(f.branchId));
  form.set("workId", "690");
  form.set("file", new Blob([png], { type: "image/png" }), "room.png");
  const uploaded = await http("evidence", form);
  assert.equal(uploaded.status, 200, JSON.stringify(uploaded));
  const photoId = uploaded.body.fields.attachmentId;
  const complete = await action(690, "complete", {
    attachmentIds: [photoId],
    reason: "Isolated actual material verification",
  });
  assert.equal(complete.status, 200, JSON.stringify(complete));
  assert.equal((await detail(690)).work.fields.status, "PENDING_INSPECTION");
  assert.deepEqual(snapshot(), after);
  pass("T13 T14 completion with photo succeeds without double consumption");
  const supervisor = await http("work/690", undefined, f.supervisorToken);
  assert.equal(supervisor.status, 200);
  assert.ok(
    supervisor.body.attachments.some((x) => x.attachmentId === photoId),
  );
  const inspection = await http(
    "work/690/inspection-result",
    {
      rowVersion: supervisor.body.work.fields.rowVersion,
      operationKey: randomUUID(),
      result: "FAIL",
      note: "Test rework: desk dust",
    },
    f.supervisorToken,
  );
  assert.equal(inspection.status, 200, JSON.stringify(inspection));
  assert.equal((await detail(690)).work.fields.status, "REWORK_REQUIRED");
  assert.deepEqual(snapshot(), after);
  pass("T18 supervisor sees photo and records FAIL without supply mutation");
  const rework = await http(
    "work",
    {
      branchId: f.branchId,
      kind: "REWORK",
      title: "Isolated simplified material rework",
      roomId: a.body.roomId,
      parentWorkId: 690,
      assigneeUserId: f.staffId,
      durationMinutes: 20,
    },
    f.supervisorToken,
  );
  fs.writeFileSync(out + "/rework.json", JSON.stringify(rework, null, 2));
  assert.equal(rework.status, 200, JSON.stringify(rework));
  const rid = rework.body.fields.workId;
  const accept = await action(rid, "accept");
  assert.equal(accept.status, 200, JSON.stringify(accept));
  const start = await action(rid, "start");
  assert.equal(start.status, 200, JSON.stringify(start));
  assert.deepEqual(snapshot(), after);
  pass("T16 rework start no repeated material deduction");
} catch (e) {
  results.push({ status: "FAIL", name: e.message });
  fs.writeFileSync(out + "/results.json", JSON.stringify(results, null, 2));
  console.error(e);
  process.exitCode = 1;
} finally {
  if (context) await context.unrouteAll({ behavior: "ignoreErrors" });
  await browser.close();
}
