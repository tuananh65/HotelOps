import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";

const bundle = await build({
  entryPoints: ["src/compact/shift-access-notice.ts"],
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
});
const { shiftAccessNotice } = await import(
  `data:text/javascript;base64,${Buffer.from(bundle.outputFiles[0].text).toString("base64")}`
);

test("completed and upcoming shifts have distinct notices without suggesting reassignment", () => {
  const ended = { code: "SHIFT_ENDED_TODAY" };
  assert.equal(
    shiftAccessNotice({ canOperate: false, block: ended }),
    "Bạn đã kết thúc ca hôm nay.",
  );
  assert.equal(shiftAccessNotice({ canOperate: true, block: ended }), "");
  assert.equal(
    shiftAccessNotice({ canOperate: false, block: { code: "SHIFT_NOT_STARTED" } }),
    "Ca làm việc của bạn chưa bắt đầu.",
  );
});

test("an expired open shift explains manual closure instead of asking for another assignment", () => {
  const message = shiftAccessNotice({
    canOperate: false,
    block: {
      code: "PREVIOUS_SHIFT_OPEN",
      workDate: "2026-11-29",
      shiftName: "Buổi chiều",
    },
  });
  assert.match(message, /29\/11\/2026/);
  assert.match(message, /Buổi chiều/);
  assert.match(message, /Kết thúc ca/);
  assert.match(message, /hoàn phần vật tư còn giữ về kho/);
  assert.doesNotMatch(message, /5 phút/);
  assert.doesNotMatch(message, /cần được phân ca/);
});
test("return wait uses the supplied deadline and remains pending after it, until backend confirms", () => {
  for (const returnDueAt of ["2026-11-30T02:59:00", "2026-11-30T02:59:00Z"]) {
    const message = shiftAccessNotice({
      canOperate: false,
      block: { code: "SUPPLY_RETURN_PENDING", returnDueAt },
    });
    assert.match(message, /mốc xử lý/);
    assert.match(message, /chờ xử lý hoàn trả/);
    assert.match(message, /không cần phân ca lại/);
    assert.doesNotMatch(message, /Invalid Date|đã hoàn trả/);
  }
});
test("active, loading, failed checks and legacy responses have distinct messages", () => {
  assert.equal(
    shiftAccessNotice({
      canOperate: true,
      block: { code: "PREVIOUS_SHIFT_OPEN" },
    }),
    "",
  );
  assert.match(shiftAccessNotice(null), /Đang kiểm tra/);
  assert.match(shiftAccessNotice(null, true), /kết nối/);
  assert.match(shiftAccessNotice({ canOperate: false }), /cần được phân ca/);
  assert.match(
    shiftAccessNotice({
      canOperate: false,
      block: { code: "SUPPLY_VERIFICATION_PENDING" },
    }),
    /chờ xác minh/,
  );
  assert.match(
    shiftAccessNotice({
      canOperate: false,
      block: { code: "OTHER_BRANCH_SHIFT" },
    }),
    /chi nhánh khác/,
  );
});
