import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const read = (name) =>
  readFile(new URL(`../src/compact/${name}`, import.meta.url), "utf8");
test("room materials are read-only and refresh availability after refill notifications", async () => {
  const source = await read("room-material-verification.tsx");
  assert.doesNotMatch(
    source,
    /<input|<form|onSubmit|usableQuantity|onReady|legacyCompletionAllowed/,
  );
  assert.match(source, /supplies\/room-assessments/);
  assert.match(source, /compact:notification-change/);
  assert.match(source, /CONSUMABLE_REFILL_REQUEST/);
  assert.match(source, /line.shortageQuantity/);
});
test("completion validates photos and HK checklist independently of dispatch readiness", async () => {
  const work = await read("work.tsx");
  const completion = await read("cleaning-completion-report.tsx");
  assert.doesNotMatch(work, /materialReady|setMaterialReady/);
  // Dispatch readiness is independent from completion/material validation.
  assert.doesNotMatch(completion, /onReady|materialReady|setMaterialReady/);
  assert.match(work, /CleaningCompletionReport/);
  assert.doesNotMatch(completion, /STAFF_SUPPLIES_INSUFFICIENT/);
  assert.match(completion, /attachmentIds:\s*draft.current.map/);
  assert.match(completion, /materialReport:\s*materials/);
  assert.match(completion, /!maintenanceOutcome/);
  assert.doesNotMatch(completion, /CONSUMABLE_REFILL_REQUEST/);
});
test("workday explains remaining returns on successful HK end and preserves historical accounting", async () => {
  const workday = await read("workday.tsx");
  const balances = await read("shift-supply-balances.tsx");
  assert.doesNotMatch(workday, /Chờ tự động hoàn trả vật tư|sau 5 phút/);
  assert.match(workday, /Còn vật tư cần đối soát/);
  assert.match(workday, /<ShiftEndConfirmation/);
  const confirmation = await read("shift-end-confirmation.tsx");
  assert.match(confirmation, /Vật tư buồng phòng còn giữ đủ điều kiện sẽ được hoàn về kho trong cùng lần kết thúc ca/);
  assert.doesNotMatch(workday, /không tự hoàn trả hoặc tiêu\s+hao/);
  assert.match(balances, /item.initialIssued \+ item.additionalIssued/);
  for (const value of ["used", "returned", "remaining"])
    assert.ok(balances.includes(`supplyQuantity(item.${value})`));
  assert.match(
    balances,
    /row.assignmentId === activeId && row.status !== "CLOSED"/,
  );
  assert.match(
    balances,
    /row.assignmentId === active\?\.assignmentId && row.status !== "CLOSED"/,
  );
});

test("display distinguishes automatic remaining-to-use from historical recorded usage", async () => {
  const ts = (await import("typescript")).default;
  const source = await read("room-material-verification.tsx");
  const code = source.slice(
    source.indexOf("export function materialQuantity"),
    source.indexOf("export default function"),
  );
  const js = ts.transpileModule(code, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.ESNext,
    },
  }).outputText;
  const { materialQuantity } = await import(
    `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
  );
  assert.equal(
    materialQuantity({ standardQuantity: 4, requiredQuantity: 0 }, true),
    4,
  );
  assert.equal(
    materialQuantity({ standardQuantity: 4, requiredQuantity: 1 }, true, true),
    1,
  );
  assert.equal(
    materialQuantity(
      { standardQuantity: 4, requiredQuantity: null },
      true,
      true,
    ),
    null,
  );
  assert.equal(
    materialQuantity({ standardQuantity: 4, requiredQuantity: null }, false),
    4,
  );
  assert.equal(
    materialQuantity({ standardQuantity: 4, requiredQuantity: 2 }, false),
    2,
  );
});

test("after-shift continuation requires explicit backend capability", async () => {
  const work = await read("work.tsx");
  const guard = await read("shift-command-guard.tsx");
  const completion = await read("cleaning-completion-report.tsx");
  assert.match(work, /canContinueCleaning\s*===\s*true/);
  assert.ok(work.includes('["complete", "resume"].includes(a)'));
  assert.ok(guard.includes('data-cleaning-continuation="true"'));
  assert.ok(completion.includes('canContinueAfterShift ? "true" : undefined'));
});
