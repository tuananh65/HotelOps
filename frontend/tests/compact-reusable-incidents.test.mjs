import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { createRequire } from "node:module";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
const require = createRequire(import.meta.url);
function compile(file) {
  const source = fs.readFileSync(
    new URL(`../src/compact/${file}`, import.meta.url),
    "utf8",
  );
  return ts.transpileModule(source, {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
}
const compiled = compile("room-issues.tsx");
const ui = {};
vm.runInNewContext(compile("ui.tsx"), {
  exports: ui,
  require: (id) => {
    if (id === "./status-colors") return require("../src/compact/status-colors.ts");
    if (id === "./asset-presentation") return require("../src/compact/asset-presentation.ts");
    if (id === "react" || id === "react/jsx-runtime") return require(id);
    return {};
  },
});
function render(overrides = {}, role = "HOUSEKEEPING_SUPERVISOR") {
  const data = {
    info: { reusable: true, kind: "BROKEN", quantity: 3, objectName: "Linen" },
    work: { fields: { title: "Incident", rowVersion: "v1", status: "OPEN" } },
    room: { code: "101", rowVersion: "r1" },
    stage: "ROOM_ISSUE_REPORTED",
    canReadWorkflow: true,
    canIssueReusable: true,
    store: true,
    reusableRemedy: { issuedQuantity: 0, returnedQuantity: 0 },
    maintenance: [],
    materials: [],
    events: [],
    ...overrides,
  };
  const pass = ({ children }) => children;
  const exports = {};
  const context = {
    exports,
    location: { hash: "#room-issues?id=9" },
    URLSearchParams,
    crypto: globalThis.crypto,
    require: (id) => {
      if (id === "react" || id === "react/jsx-runtime") return require(id);
      if (id.endsWith(".css")) return {};
      if (id === "./detail-text") return require("../src/compact/detail-text.ts");
      if (id === "./auth")
        return {
          useAuth: () => ({
            branch: 1,
            can: () => true,
            profile: {
              roles: [{ code: role, branchId: 1 }],
              memberships: [],
              user: { fields: { userId: 3 } },
            },
          }),
        };
      if (id === "./api")
        return {
          timestamp: () => "",
          message: String,
          ApiError: class extends Error {},
        };
      if (id === "./ui")
        return {
          Badge: ui.Badge,
          label: ui.label,
          Dialog: pass,
          State: pass,
          Empty: pass,
          Pager: () => null,
          ConfirmationActions: () => null,
          useQuery: (path) => ({
            data: !path
              ? null
              : path.startsWith("requests/")
                ? { actions: ["claim"] }
                : path.startsWith("workspace/options")
                  ? { warehouses: [{ warehouseId: 1, name: "Main store" }] }
                  : path === "work/room-issues/9"
                    ? data
                    : { items: [] },
          }),
        };
      if (id === "./incident-fields") return { reportTitle: (title) => title };
      if (id === "./alert-popup") return { AlertPopup: pass };
      if (id === "./asset-replacement") return { ReplacementPanel: () => null };
      return { default: () => null };
    },
  };
  vm.runInNewContext(compiled, context);
  return renderToStaticMarkup(
    React.createElement(exports.default, { detailOnly: true, selectedId: 9 }),
  );
}
test("the current repair determines the manager decision link and room issue status", () => {
  const detail = {
    info: { kind: "BROKEN", objectName: "Điều hòa" },
    stage: "ROOM_ISSUE_REPAIR_CREATED",
    maintenance: [
      { workId: 15, result: "FAIL", status: "COMPLETED", replacementState: "REPLACEMENT_CONFIRMED" },
      { workId: 12, result: "FAIL", status: "CANCELLED", replacementState: "REPLACEMENT_REJECTED" },
    ],
  };
  const html = render(detail, "OPERATION_MANAGER");
  assert.match(html, /Chờ OM xử lý/);
  assert.match(html, /#requests\?domain=replacement&amp;id=15/);
  assert.doesNotMatch(render(detail), /#requests\?domain=replacement/);
  detail.maintenance[0].replacementState = "REPLACEMENT_APPROVED";
  assert.match(render(detail, "OPERATION_MANAGER"), /#assets\?replacement=15/);
  detail.stage = "ROOM_ISSUE_INSPECTION_REQUESTED";
  assert.doesNotMatch(render(detail, "OPERATION_MANAGER"), /#assets\?replacement/);
});
test("warehouse requests replacement for separate approval and physical issue", () => {
  const html = render();
  assert.doesNotMatch(html, /name="returnedQuantity"/);
  assert.match(html, /Main store/);
  assert.match(html, /Tạo yêu cầu cấp đồ thay thế/);
  assert.match(html, /Tạo yêu cầu 3 đồ thay thế/);
  assert.match(html, /Kho duyệt và xác nhận xuất riêng trên phiếu vật tư/);
  assert.match(html, /Gửi yêu cầu chờ kho duyệt/);
  assert.match(html, /Tạo yêu cầu chưa làm thay đổi tồn kho/);
  assert.doesNotMatch(html, /Xác nhận báo cáo/);
});
test("failed inspection allows remaining returns without a second stock issue", () => {
  const html = render({
    stage: "ROOM_ISSUE_INSPECTION_FAILED",
    canIssueReusable: false,
    reusableRemedy: { issuedQuantity: 3, returnedQuantity: 1 },
  });
  const returnInput = html.match(
    /<input\b[^>]*\bname="returnedQuantity"[^>]*>/,
  )?.[0];
  assert.ok(returnInput);
  assert.match(returnInput, /\bmax="2"/);
  assert.match(html, /Chỉ gửi kiểm tra sau khi phiếu đã được duyệt và xuất đủ/);
  assert.match(html, /Ghi nhận số đồ hỏng thực nhận về kho/);
  assert.doesNotMatch(html, /Tạo yêu cầu cấp đồ thay thế/);
});
test("missing items disclose unresolved accounting and have no return input", () => {
  const html = render({
    info: { reusable: true, kind: "MISSING", quantity: 3 },
    reusableRemedy: {
      issuedQuantity: 0,
      returnedQuantity: 0,
      lossAccountingReviewRequired: true,
    },
  });
  assert.doesNotMatch(html, /name="returnedQuantity"/);
  assert.match(html, /chưa được ghi nhận hoàn trả hoặc xóa sổ/);
});
test("supervisor can reopen or cancel warehouse refusal", () => {
  const html = render({
    stage: "ROOM_ISSUE_REPLACEMENT_REJECTED",
    canIssueReusable: false,
    store: false,
  });
  assert.match(html, /Xác minh lại và chuyển kho/);
  assert.match(html, /Hủy báo cáo sai/);
});
test("ordinary reports retain supervisor approval without reusable controls", () => {
  const html = render({
    info: { reusable: false, kind: "BROKEN" },
    canIssueReusable: false,
  });
  assert.match(html, /Xác nhận báo cáo/);
  assert.doesNotMatch(html, /Thay thế đồ tái sử dụng/);
});
test("a previously inspected replacement can reconcile pending repair orders only when authorized", () => {
  const detail = {
    info: { reusable: false, kind: "BROKEN" },
    work: { fields: { status: "CLOSED" } },
    stage: "ROOM_ISSUE_INSPECTION_PASSED",
    canIssueReusable: false,
    store: false,
  };
  const action = /Đóng lệnh sửa cũ sau thay thế/;
  assert.doesNotMatch(render(detail), action);
  const html = render({ ...detail, canReconcileRepair: true });
  assert.match(html, action);
  assert.doesNotMatch(html, /Gửi kết quả kiểm tra/);
});
test("lost assets offer condition recovery before a room move", () => {
  const assets = compile("assets.tsx");
  const pass = ({ children }) => children;
  function detail(conditionCode) {
    const asset = {
      fields: { assetId: 9, name: "TV", conditionCode, isActive: true, serialNumber: " — ", assetCode: "TV-9" },
    };
    const exports = {};
    vm.runInNewContext(assets, {
      exports,
      location: { hash: "#assets?id=9" },
      URLSearchParams,
      require: (id) => {
        if (id === "react" || id === "react/jsx-runtime") return require(id);
        if (id === "./auth")
          return {
            useAuth: () => ({
              branch: 1,
              can: () => true,
              profile: {
                roles: [{ code: "OPERATION_MANAGER", branchId: 1 }],
                branches: [],
              },
            }),
          };
        if (id === "./ui")
          return {
            Badge: ui.Badge,
            Dialog: pass,
            State: pass,
            History: () => null,
            Empty: () => null,
            useQuery: (path) => ({
              data: path === "assets/9" ? { asset } : [],
            }),
          };
        if (id === "./use-catalog-rows")
          return { useCatalogRows: () => ({ data: [] }) };
        if (id === "./detail-text") return require("../src/compact/detail-text.ts");
        if (id === "./detail-history") return require("../src/compact/detail-history.ts");
        if (id === "./api") return { fields: () => [] };
        if (id === "./asset-presentation")
          return { assetConditionLabel: String };
        if (id === "lucide-react") return { SlidersHorizontal: () => null };
        return { default: () => null };
      },
    });
    return renderToStaticMarkup(React.createElement(exports.default));
  }
  const lost = detail("LOST");
  assert.doesNotMatch(lost, /<dt>Số máy<\/dt>/);
  assert.match(lost, /<dd>TV-9<\/dd>/);
  assert.doesNotMatch(lost, />Di chuyển<|Đang sử dụng/);
  assert.match(lost, />Cập nhật tình trạng</);
  assert.match(lost, /Khi tìm thấy tài sản/);
  const found = detail("GOOD");
  assert.match(found, />Di chuyển</);
  assert.doesNotMatch(found, /Khi tìm thấy tài sản/);
});
