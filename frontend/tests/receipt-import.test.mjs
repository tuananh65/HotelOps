import test from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
register("./inventory-ts-loader.mjs", import.meta.url);
const { receiptQuantity, receiptDate, receiptLines } =
  await import("../src/compact/receipt-lines.ts");
const { checkReceiptImport, applyReceiptImport, readReceiptWorkbook } =
  await import("../src/compact/receipt-excel.ts");

const items = [
  { itemId: 1, code: "SOAP", name: "Xà phòng", baseUnitId: 11 },
  { itemId: 2, code: "TOWEL", name: "Khăn tắm", baseUnitId: 12 },
  {
    itemId: 3,
    code: "OLD",
    name: "Vật tư ngừng dùng",
    baseUnitId: 11,
    isActive: false,
  },
];
const row = (overrides = {}) => ({
  rowNumber: 2,
  code: "SOAP",
  name: "",
  quantity: "2",
  expiresOn: "",
  ...overrides,
});

test("quantity accepts positive decimal values without guessing separators", () => {
  for (const [input, expected] of [
    ["1", 1],
    ["1.25", 1.25],
    ["2,5", 2.5],
    ["0.000001", 0.000001],
  ])
    assert.equal(receiptQuantity(input), expected);
  for (const input of [
    "",
    " ",
    "0",
    "-1",
    "Infinity",
    "NaN",
    "1e3",
    "1,000.5",
    "0.0000001",
    "9007199254740992",
  ])
    assert.equal(receiptQuantity(input), null, input);
});

test("expiry validates calendar days and normalizes Vietnamese dates", () => {
  assert.equal(receiptDate(""), "");
  assert.equal(receiptDate("29/02/2028"), "2028-02-29");
  assert.equal(receiptDate("1/2/2027"), "2027-02-01");
  assert.equal(receiptDate("2027-12-24"), "2027-12-24");
  for (const value of [
    "31/02/2027",
    "2027-02-29",
    "2027-04-31",
    "2027-13-01",
    "0000-01-01",
    "24-12-2027",
    "abc",
  ])
    assert.equal(receiptDate(value), null, value);
});

test("material resolution uses exact code or name and rejects contradictions", () => {
  const [byCode, byName, mismatch] = checkReceiptImport(
    [
      row({ code: " soap " }),
      row({ rowNumber: 3, code: "", name: "KHĂN TẮM" }),
      row({ rowNumber: 4, code: "TOWEL", name: "Xà phòng" }),
    ],
    items,
    {},
  );
  assert.equal(byCode.item.itemId, 1);
  assert.equal(byName.item.itemId, 2);
  assert.match(mismatch.errors.join(" "), /không cùng/);
  assert.ok(
    checkReceiptImport([row({ code: "", name: "Khan tam" })], items, {})[0]
      .errors.length,
  );
});

test("ambiguous names require a unique code", () => {
  const duplicate = [
    ...items,
    { itemId: 4, code: "SOAP-2", name: "Xà phòng", baseUnitId: 11 },
  ];
  assert.match(
    checkReceiptImport(
      [row({ code: "", name: "Xà phòng" })],
      duplicate,
      {},
    )[0].errors.join(" "),
    /nhiều vật tư/,
  );
  assert.deepEqual(
    checkReceiptImport([row({ name: "Xà phòng" })], duplicate, {})[0].errors,
    [],
  );
});

test("duplicates in Excel and the current selection cannot overwrite or auto-sum", () => {
  const selected = { 1: { quantity: "9", expiresOn: "" } };
  const duplicates = checkReceiptImport(
    [row(), row({ rowNumber: 5, code: "", name: "Xà phòng" })],
    items,
    {},
  );
  assert.ok(
    duplicates.every((entry) =>
      entry.errors.some((error) => error.includes("bị lặp")),
    ),
  );
  assert.equal(applyReceiptImport(duplicates, {}), null);
  assert.match(
    checkReceiptImport([row()], items, selected)[0].errors.join(" "),
    /đã có/,
  );
  assert.equal(selected[1].quantity, "9");
});

test("unknown, inactive, missing-unit materials and invalid fields report row errors", () => {
  const rows = [
    row({ code: "NONE" }),
    row({ rowNumber: 3, code: "OLD" }),
    row({ rowNumber: 4, quantity: "0", expiresOn: "31/02/2027" }),
  ];
  const checked = checkReceiptImport(rows, items, {});
  assert.ok(checked.every((entry) => entry.errors.length));
  assert.ok(checked[2].errors.some((error) => error.includes("Số lượng")));
  assert.ok(checked[2].errors.some((error) => error.includes("Hạn sử dụng")));
  assert.match(
    checkReceiptImport(
      [row()],
      [{ ...items[0], baseUnitId: null }],
      {},
    )[0].errors.join(" "),
    /đơn vị/,
  );
  assert.equal(applyReceiptImport(checked, {}), null);
});

test("corrected preview applies atomically and creates the agreed API lines", () => {
  const selected = { 2: { quantity: "3", expiresOn: "" } };
  const checked = checkReceiptImport(
    [row({ quantity: "2,5", expiresOn: "24/12/2027" })],
    items,
    selected,
  );
  const next = applyReceiptImport(checked, selected);
  assert.deepEqual(selected, { 2: { quantity: "3", expiresOn: "" } });
  assert.deepEqual(receiptLines(next, items), [
    { itemId: 1, unitId: 11, quantity: 2.5, expiresOn: "2027-12-24" },
    { itemId: 2, unitId: 12, quantity: 3, expiresOn: null },
  ]);
});

test("empty or invalid selection never produces API lines", () => {
  assert.equal(receiptLines({}, items), null);
  assert.equal(
    receiptLines({ 1: { quantity: "0", expiresOn: "" } }, items),
    null,
  );
  assert.equal(
    receiptLines({ 1: { quantity: "1", expiresOn: "2027-02-30" } }, items),
    null,
  );
  assert.equal(
    receiptLines({ 3: { quantity: "1", expiresOn: "" } }, items),
    null,
  );
  assert.equal(
    receiptLines({ 999: { quantity: "1", expiresOn: "" } }, items),
    null,
  );
});

const ExcelJS = (await import("exceljs")).default;
test("real xlsx workbook retains Excel row numbers, numeric cells and date cells", async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Nhập kho");
  sheet.addRow(["Mã vật tư", "Tên vật tư", "Số lượng", "Hạn sử dụng"]);
  sheet.addRow(["SOAP", "Xà phòng", 2.5, new Date("2027-12-24T00:00:00Z")]);
  sheet.addRow([]);
  sheet.addRow(["TOWEL", "", 3, "31/02/2027"]);
  const data = await readReceiptWorkbook(await workbook.xlsx.writeBuffer());
  assert.equal(data[0].name, "Nhập kho");
  assert.equal(data[0].rows[0].expiresOn, "2027-12-24");
  assert.equal(data[0].rows[0].quantity, "2.5");
  assert.equal(data[0].rows[1].rowNumber, 4);
  assert.match(
    checkReceiptImport(data[0].rows, items, {})[1].errors.join(" "),
    /Hạn sử dụng/,
  );
});

test("xlsx rejects missing or duplicate headers and preserves formulas as errors", async () => {
  const missing = new ExcelJS.Workbook();
  missing.addWorksheet("Sai").addRow(["Vật tư", "SL"]);
  await assert.rejects(
    readReceiptWorkbook(await missing.xlsx.writeBuffer()),
    /dòng 1 cần cột/,
  );
  const duplicate = new ExcelJS.Workbook();
  duplicate.addWorksheet("Trùng").addRow(["Mã vật tư", "Số lượng", "Số lượng"]);
  await assert.rejects(
    readReceiptWorkbook(await duplicate.xlsx.writeBuffer()),
    /bị lặp/,
  );
  const formulas = new ExcelJS.Workbook();
  formulas.addWorksheet("Hướng dẫn").addRow(["Bắt đầu nhập trên trang tiếp theo"]);
  const sheet = formulas.addWorksheet("Công thức");
  sheet.addRow(["Mã vật tư", "Số lượng"]);
  sheet.addRow(["SOAP", { formula: "1+1", result: 2 }]);
  const parsed = await readReceiptWorkbook(await formulas.xlsx.writeBuffer());
  assert.match(parsed[0].error, /dòng 1 cần cột/);
  assert.match(parsed[1].rows[0].quantity, /Công thức/);
  assert.ok(checkReceiptImport(parsed[1].rows, items, {})[0].errors.length);
});
