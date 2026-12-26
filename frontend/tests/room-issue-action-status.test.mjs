import test from "node:test";
import assert from "node:assert/strict";
import { roomIssueActionStatus } from "../src/compact/room-issue-action-status.ts";

test("maintenance viewing a housekeeping queue gets handoff context, not a conflict", () => {
  const text = roomIssueActionStatus(
    "ROLE_PERMISSION_PATH_REQUIRED",
    "HOUSEKEEPING_SUPERVISOR",
  );
  assert.match(text, /giám sát buồng phòng/);
  assert.doesNotMatch(text, /lịch sử/i);
  assert.doesNotMatch(text, /Dữ liệu đã thay đổi/);
});
test("blocked actions distinguish shift, claimed request and non-actionable state", () => {
  assert.match(roomIssueActionStatus("ACTIVE_SHIFT_REQUIRED"), /trong giờ ca/);
  assert.match(
    roomIssueActionStatus("REQUEST_ALREADY_CLAIMED", undefined, "Nhân viên A"),
    /Nhân viên A đang xử lý/,
  );
  assert.match(
    roomIssueActionStatus("REQUEST_NOT_ACTIONABLE", "MAINTENANCE_SUPERVISOR"),
    /trưởng đội bảo trì/,
  );
  assert.match(
    roomIssueActionStatus("USE_PARENT_REQUEST_WORKFLOW"),
    /sự cố gốc/,
  );
  assert.doesNotMatch(
    roomIssueActionStatus("UNKNOWN_REASON"),
    /Dữ liệu đã thay đổi/,
  );
});
