import { test, before, after } from "node:test";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { calendarDate, displayTime, instant } from "../src/compact/date-display.ts";
import { detailText } from "../src/compact/detail-text.ts";

test("Detail fields omit placeholders and preserve zero and meaningful dashes", () => {
  for (const value of [null, undefined, "  ", " — "]) {
    assert.equal(detailText(value), "");
  }
  assert.equal(detailText(0), "0");
  assert.equal(detailText("Đã sửa — chờ duyệt"), "Đã sửa — chờ duyệt");
});

test("16 · preserve calendar dates, UTC offsets and audit seconds",()=>{
  assert.equal(calendarDate(null), "");
  assert.equal(displayTime(undefined), "");
  assert.equal(displayTime("invalid"), "");
  assert.equal(calendarDate("2026-01-02"),"02/01/2026");
  assert.equal(instant("2026-01-02T00:05:03"),instant("2026-01-02T07:05:03+07:00"));
  assert.equal(displayTime("2026-01-01T17:05:03",true,"Asia/Ho_Chi_Minh"),"02/01/2026 00:05:03");
  assert.equal(displayTime("2026-01-02T07:05:03+07:00",false,"Asia/Ho_Chi_Minh"),"02/01/2026 07:05");
});

let browser;
before(async () => {
  const executablePath = process.env.COMPACT_BROWSER || [
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
  ].find(existsSync);
  browser = await chromium.launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
});
after(async () => browser?.close());

const supervisor = ["CLEANING_VIEW", "CLEANING_ASSIGN", "INSPECTION_VIEW", "INSPECTION_PERFORM"];
const resource = (fields) => ({ fields });
const list = (rows = []) => ({ items: rows.map(resource), total: rows.length, page: 1, pageSize: 100 });
async function render(t, component, { props = {}, role = "HOUSEKEEPING_SUPERVISOR", grants = supervisor, hash = "", respond, setup, timezoneId } = {}) {
  const bundle = await build({
    write: false, bundle: true, format: "iife", platform: "browser", jsx: "automatic",
    outdir: "out",
    external: ["/login-background.jpeg"],
    define: { "import.meta.env": "{}" },
    loader: { ".css": ["app", "workday"].includes(component) ? "css" : "empty", ".png": "empty", ".jpg": "empty" },
    stdin: {
      resolveDir: fileURLToPath(new URL("..", import.meta.url)), loader: "tsx",
      contents: `import {createRoot} from "react-dom/client";
        import ${component === "auth" ? "{ Auth as Screen }" : "Screen"} from "./src/compact/${component}";
        createRoot(document.getElementById("root")).render(<Screen {...window.props}/>);`,
    },
    plugins: [{
      name: "session-fixture",
      setup(builder) {
        builder.onResolve({filter: /^\.\/auth$/}, () => ({path:"auth",namespace:"fixture"}));
        builder.onLoad({filter: /.*/,namespace:"fixture"}, () => ({
          contents: "export const useAuth = () => window.session; export const Auth = ({children})=>children;",
        }));
        builder.onResolve({filter: /^\.\/notification-realtime$/}, () => ({path:"realtime",namespace:"fixture-realtime"}));
        builder.onLoad({filter: /.*/,namespace:"fixture-realtime"}, () => ({
          contents: "export const useNotificationRealtime=()=>({count:window.unreadCount ?? 0});",
        }));
      },
    }],
  });
  const page = await browser.newPage({ timezoneId });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  await page.route("https://operations.test/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!url.pathname.startsWith("/api/v2/"))
      return route.fulfill({contentType:"text/html",body:'<div id="root"></div>'});
    const path = url.pathname.slice(8);
    const result = await respond?.(path, request, url.searchParams);
    if (result?.httpError) return route.fulfill({status: result.httpError, json:{title:result.code}});
    return route.fulfill({json: result ?? (path === "workspace/options" ? {rooms:[],users:[],references:[],departments:[]} : list())});
  });
  await page.goto("https://operations.test/" + hash);
  await page.evaluate(({props,role,grants}) => {
    window.props = props;
    window.session = {
      branch: 1, can: code => grants.includes(code), canGlobal:()=>false,
      profile: {user:{fields:{userId:9,fullName:"Nguyễn An"}},memberships:[],roles:[{code:role,branchId:1}],
        grants:grants.map(code=>({code,branchId:1,dataScope:"BRANCH"})),branches:[{branchId:1,name:"Chi nhánh A"}]},
    };
  }, {props, role, grants});
  await setup?.(page);
  const css=bundle.outputFiles.find(f=>f.path.endsWith(".css"));
  if(css)await page.addStyleTag({content:css.text});
  await page.addScriptTag({content:bundle.outputFiles.find(f=>f.path.endsWith(".js")).text});
  if (component === "app") {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.deepEqual(errors, []);
  }
  return page;
}

const receptionShift = {
  shiftId: 10, roleId: 4, departmentId: 1, roleCode: "RECEPTION",
  role: "Lễ tân", department: "Tiền sảnh", name: "Lễ tân chiều",
  startMinute: 960, endMinute: 1440, capacity: 2, isActive: true, rowVersion: "v1",
};

test("Housekeeping calendar distinguishes blocked starts from working, expired and future assignments", async t => {
  const shifts = [0, 480, 960].map((startMinute, index) => ({
    shiftId: index + 1, departmentId: 2, roleId: 5, roleCode: "HK_STAFF",
    role: "Nhân viên buồng phòng", department: "Buồng phòng", name: ["Ca đêm", "Ca sáng", "Ca chiều"][index],
    startMinute, endMinute: startMinute + 480, capacity: 4, isActive: true,
  }));
  const today = ["Lê Hà", "Nguyễn An", "Trần Lan", "Lý Mai"].map((fullName, index) => ({
    assignmentId: 100 + index, userId: 8 + index, fullName, floorPairLabel: `Tầng ${index + 1}`,
    workDate: "2026-12-23", shiftId: 2, status: index === 0 ? "WORKING" : "PLANNED",
  }));
  const assignments = [
    ...today,
    { ...today[1], assignmentId: 104, workDate: "2026-12-24" },
    { ...today[1], assignmentId: 105, workDate: "2026-12-21", status: "CANCELLED", expiredWithoutStart: true },
  ];
  const startBlocks = {
    101: { code: "WORK_AND_SUPPLIES", workDate: "2026-12-22" },
    102: { code: "WORK_OPEN", workDate: "2026-12-22" },
    103: { code: "SUPPLIES_OPEN", workDate: "2026-12-22" },
  };
  function calendar(canManage) {
    return render(t, "workday", {
      role: canManage ? "OPERATION_MANAGER" : "HK_STAFF", grants: canManage ? ["SHIFT_MANAGE"] : [],
      hash: "#workday?branch=1&date=2026-12-23&audience=2:5",
      async setup(page) {
        for (const name of ["compact", "task-ux", "responsive"])
          await page.addStyleTag({ path: fileURLToPath(new URL(`../src/compact/${name}.css`, import.meta.url)) });
        if (!canManage) await page.setViewportSize({ width: 360, height: 760 });
      },
      respond(path) {
        if (path === "workday/calendar") return { markers: [], notice: "" };
        if (path === "workday/assignments/101/history") return [];
        if (path === "workday") return {
          canManage, today: "2026-12-23", weekStart: "2026-12-21", currentMinute: 600, shifts,
          assignments: canManage ? assignments : assignments.filter(a => a.userId === 9),
          startBlocks: canManage ? startBlocks : { 101: startBlocks[101] },
        };
      },
    });
  }
  const manager = await calendar(true);
  const current = manager.locator("td.today .shift-person");
  await expect(current).toHaveCount(4);
  await expect(current.locator(".badge")).toHaveText(["Đang trong ca", "Chưa vào ca", "Chưa vào ca", "Chưa vào ca"]);
  await expect(current.filter({ hasText: "Nguyễn An" })).toContainText("Ca 22/12/2026 còn việc và vật tư");
  await expect(current.filter({ hasText: "Trần Lan" })).toContainText("Ca 22/12/2026 còn việc dở dang");
  await expect(current.filter({ hasText: "Lý Mai" })).toContainText("Ca 22/12/2026 còn vật tư");
  await expect(manager.locator(".shift-person").filter({ hasText: "Nguyễn An" }).locator(".badge"))
    .toHaveText(["Đã kết thúc · chưa vào ca", "Chưa vào ca", "Đã phân ca"]);
  for (const width of [1280, 360]) {
    await manager.setViewportSize({ width, height: 760 });
    assert.ok(await current.evaluateAll(cards => cards.every(card => card.scrollWidth <= card.clientWidth)));
  }
  await current.filter({ hasText: "Nguyễn An" }).click();
  const dialog = manager.getByRole("dialog");
  await expect(dialog).toContainText("Hoàn thành hoặc bàn giao công việc");
  await expect(dialog).toContainText("kết thúc ca cũ và đối soát vật tư với thủ kho");
  await expect(dialog.getByRole("button", { name: "Hủy phân công" })).toBeVisible();

  const personal = await calendar(false);
  const card = personal.locator(".shift-list article");
  await expect(card.locator(".badge")).toHaveText("Chưa vào ca");
  await expect(card).toContainText("Ca 22/12/2026 còn việc và vật tư");
  assert.ok(await card.locator(".status-actions").evaluate(el => el.scrollWidth <= el.clientWidth));
  await card.getByRole("button", { name: "Chi tiết" }).click();
  await expect(personal.getByRole("dialog")).toContainText("kết thúc ca cũ và đối soát vật tư với thủ kho");
});

test("Weekly and monthly assignments remove only full days and refresh eligible employees", async t => {
  const writes = [];
  const page = await render(t, "workday", {
    role: "OPERATION_MANAGER", grants: ["SHIFT_MANAGE"],
    hash: "#workday?branch=1&date=2026-12-23&audience=1:4",
    respond(path, req, params) {
      if (path === "workday") return {
        canManage: true, today: "2026-12-23", currentMinute: 600, weekStart: "2026-12-21",
        shifts: [receptionShift], assignments: [],
      };
      if (path === "workday/calendar") return { markers: [], notice: "" };
      if (path === "workday/candidates/batch") {
        const dates = params.getAll("dates");
        return {
          slots: dates.map(workDate => ({ workDate, remaining: workDate === "2026-12-24" ? 0 : 1 })),
          users: dates.includes("2026-12-24") ? [] : [{ userId: 5, fullName: "Lê Thu Hà", employeeCode: "NV02" }],
          conflicts: [{ fullName: "Nguyễn An", requestedDate: "2026-12-25", workDate: "2026-12-25",
            shiftName: "Trực muộn", startMinute: 1080, endMinute: 1440 }],
        };
      }
      if (path === "workday/assignments/batch") {
        writes.push(req.postDataJSON());
        return { httpError: 409, code: "SHIFT_EMPLOYEE_NOT_ELIGIBLE" };
      }
    },
  });
  await page.getByRole("button", { name: "Phân Lễ tân chiều ngày 2026-12-23" }).click();
  for (const period of ["week", "month"]) {
    await page.getByLabel("Phạm vi phân ca").selectOption(period);
    const full = page.getByRole("checkbox", { name: /24\/12\/2026/ });
    await expect(full).toBeDisabled();
    await expect(full).not.toBeChecked();
    await expect(page.getByText(/Đã bỏ chọn 1 ngày/)).toBeVisible();
    await page.getByRole("checkbox", { name: /25\/12\/2026/ }).uncheck();
    await page.getByLabel(/Lê Thu Hà/).check();
    await page.getByRole("button", { name: "Xác nhận phân ca" }).click();
    await expect(page.locator(".alert-popup-body")).toContainText(/Lễ tân chiều.*Lê Thu Hà.*trùng lịch/);
    const selected = writes.at(-1).workDates;
    assert.equal(selected.length, period === "week" ? 3 : 7);
    assert.ok(!selected.includes("2026-12-24") && !selected.includes("2026-12-25"));
    assert.ok(selected.includes("2026-12-23"));
  }
});

test("Managers preview only planned shifts in scope and must review again after a stale cancellation", async t => {
  const writes = [];
  const rows = [
    [1, "2026-12-23", "PLANNED", 10, 5],
    [2, "2026-12-24", "PLANNED", 10, 6],
    [3, "2026-12-23", "WORKING", 10, 7],
    [4, "2026-12-24", "ENDED", 10, 8],
    [5, "2026-12-23", "PLANNED", 11, 9],
    [6, "2026-12-23", "CANCELLED", 10, 8],
    [7, "2026-12-31", "PLANNED", 10, 5],
    [8, "2027-01-01", "PLANNED", 10, 6],
  ].map(([assignmentId, workDate, status, shiftId, userId]) => ({
    assignmentId, workDate, status, shiftId, userId, fullName: "An", employeeCode: "NV" + userId, rowVersion: "v" + assignmentId,
  }));
  const page = await render(t, "workday", {
    role: "OPERATION_MANAGER", grants: ["SHIFT_MANAGE"],
    hash: "#workday?branch=1&date=2026-12-23&audience=1:4",
    respond(path, req, params) {
      if (path === "workday/calendar") return { markers: [], notice: "" };
      if (path === "workday/assignments/1/history") return [];
      if (path === "workday") {
        const anchor = params.get("date");
        const monday = new Date(anchor + "T00:00:00Z");
        monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
        const end = new Date(monday);
        end.setUTCDate(end.getUTCDate() + 7);
        return { canManage: true, today: "2026-12-23", currentMinute: 600, weekStart: monday.toISOString().slice(0, 10),
          shifts: [receptionShift, { ...receptionShift, roleId: 7, role: "Kho", shiftId: 11 }],
          assignments: rows.filter(row => Date.parse(row.workDate) >= +monday && Date.parse(row.workDate) < +end) };
      }
      if (path === "workday/assignments/cancel-batch") {
        const body = req.postDataJSON();
        writes.push(body);
        if (writes.length === 1) {
          rows[1].status = "WORKING";
          return { httpError: 409, code: "STALE_ROW_VERSION" };
        }
        for (const row of rows)
          if (body.assignments.some(item => item.assignmentId === row.assignmentId)) row.status = "CANCELLED";
        return { count: body.assignments.length };
      }
    },
  });
  for (const name of ["Tuần trước", "Tuần sau", "Hôm nay"])
    await expect(page.getByRole("button", { name, exact: true })).toHaveCSS("background-color", "rgb(22, 113, 61)");
  await page.locator(".shift-person").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("button", { name: "Hủy phân công" })).toHaveCSS("background-color", "rgb(180, 35, 24)");
  await dialog.getByRole("button", { name: "Đóng" }).click();
  await page.getByRole("button", { name: "Hủy phân ca hàng loạt" }).click();
  const checkAll = dialog.getByRole("checkbox", { name: /Chọn tất cả/ });
  await expect(checkAll).toHaveAccessibleName("Chọn tất cả (1)");
  await dialog.getByLabel("Phạm vi hủy").selectOption("week");
  await expect(checkAll).toHaveAccessibleName("Chọn tất cả (2)");
  await dialog.getByLabel("Phạm vi hủy").selectOption("month");
  await expect(checkAll).toHaveAccessibleName("Chọn tất cả (3)");
  await dialog.getByLabel("Nhân viên").selectOption("5");
  await expect(checkAll).toHaveAccessibleName("Chọn tất cả (2)");
  await dialog.getByLabel("Nhân viên").selectOption("");
  await checkAll.check();
  const submit = dialog.getByRole("button", { name: /Xác nhận hủy/ });
  await expect(submit).toBeDisabled();
  await dialog.getByLabel("Lý do hủy ca").fill("Đổi lịch");
  await submit.click();
  await expect(dialog.getByRole("alert")).toContainText("Lịch đã thay đổi");
  assert.deepEqual(writes[0].assignments.map(a => a.assignmentId), [1, 2, 7]);
  await dialog.getByRole("button", { name: "Tải lại" }).click();
  await expect(checkAll).toHaveAccessibleName("Chọn tất cả (2)");
  await expect(checkAll).not.toBeChecked();
  await checkAll.check();
  await submit.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText("Đã hủy 2 lượt phân công.")).toBeVisible();
  assert.deepEqual(writes[1].assignments, [{ assignmentId: 1, rowVersion: "v1" }, { assignmentId: 7, rowVersion: "v7" }]);
  assert.equal(writes[1].reason, "Đổi lịch");
  assert.equal(writes[1].branchId, 1);
  assert.notEqual(writes[0].operationKey, writes[1].operationKey);
  await expect(page.locator(".shift-person")).toHaveCount(3);
  await expect(page.locator(".shift-person").filter({ hasText: "Đã phân ca" })).toHaveCount(0);
});

test("Room type settings show the saved cleaning time and submit numeric minutes", async t => {
  const type = { roomTypeId: 7, code: "DBL", name: "Phòng đôi", capacity: 2, isActive: true, cleaningMinutes: 25, rowVersion: "v1" };
  let saved;
  const page = await render(t, "catalog", {
    props: { mode: "settings", embedded: true, resourceOverride: "room-types" },
    role: "SYS_ADMIN",
    grants: ["ROOM_VIEW", "MASTER_DATA_MANAGE"],
    respond(path, req) {
      if (path === "catalog/room-types") return list([type]);
      if (path === "catalog/room-types/7" && req.method() === "PUT") {
        saved = req.postDataJSON();
        Object.assign(type, saved.fields);
        return resource(type);
      }
    },
  });
  await expect(page.getByRole("row").filter({ hasText: "Phòng đôi" })).toContainText("25 phút");
  await page.getByRole("button", { name: "Chỉnh sửa" }).click();
  const time = page.locator('select[name="cleaningMinutes"]');
  await expect(time).toHaveValue("25");
  await time.selectOption("20");
  await page.getByRole("button", { name: "Lưu thay đổi" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Phòng đôi" })).toContainText("20 phút");
  assert.equal(saved.fields.cleaningMinutes, 20);
  assert.equal(saved.rowVersion, "v1");
  await page.getByRole("button", { name: /Thêm loại phòng/i }).click();
  await expect(time).toHaveValue("30");
});

test("01 · supervisor sees pending handovers and follows the correct work", async t => {
  const row = { kind:"REWORK",workId:42,roomCode:"502",assigneeName:"Nguyễn An",dueAt:"2020-02-01T03:00:00Z",handoverRequestedAt:"2020-02-01T02:00:00Z" };
  let waiting = true;
  const page = await render(t,"housekeeping-overview",{
    respond: path => path==="work" ? list(waiting ? [row, {workId:39}] : []) : { metrics:{} },
  });
  const panel = page.getByRole("region",{name:"Bàn giao cần xử lý"});
  await expect(panel).toContainText(/Phòng 502.*Nguyễn An.*2020.*Quá hạn/);
  await expect(panel.getByRole("link",{name:"Tiếp nhận"})).toHaveAttribute("href","#work?kind=REWORK&id=42&handover=1");
  waiting = false;
  await page.evaluate(()=>dispatchEvent(new Event("compact:notification-change")));
  await expect(panel).toHaveCount(0);
});

const emptyBoard = { groups: [], unmappedRooms: [], timeZone: "Asia/Ho_Chi_Minh" };
test("01 · staff sees the blocker until the supervisor accepts", async t => {
  const work = {kind:"CLEANING",workId:62,roomId:2,title:"Dọn phòng 602",status:"ASSIGNED",handoverRequestedAt:"2026-12-18T02:00:00Z"};
  let waiting = true;
  const page = await render(t,"cleaning-personal",{
    grants:["CLEANING_VIEW","CLEANING_EXECUTE"],role:"HK_STAFF",
    respond: path => path==="work" ? list(waiting ? [work] : []) : path.endsWith("dispatch-board") ? emptyBoard : undefined,
  });
  await expect(page.getByText(/Đang chờ bàn giao.*Chặn kết thúc ca/)).toBeVisible();
  waiting = false;
  await page.evaluate(()=>dispatchEvent(new Event("compact:notification-change")));
  await expect(page.getByText("Dọn phòng 602")).toHaveCount(0);
});

test("02 · explicit inspection decision, reason and fresh reopen", async t => {
  const writes = [];
  const page = await render(t,"paper-inspection",{
    props:{work:{workId:7,status:"PENDING_INSPECTION",rowVersion:"v1"},room:"301",related:[],reviews:[]},
    setup: page=>page.evaluate(()=>window.props.saved=()=>{}),
    respond: (path,request)=>{writes.push(request.postDataJSON());return {};},
  });
  const open=page.getByText("Kiểm tra phòng", {exact:true});
  await open.click();
  const save=page.getByText("Lưu không đạt");
  await expect(save).toHaveCount(0);
  await page.getByRole("button", {name:"Không đạt", exact:true}).click();
  await expect(save).toBeDisabled();
  await page.locator("textarea").fill("   ");
  await expect(save).toBeDisabled();
  await page.locator("textarea").fill(" Sàn bẩn ");
  await expect(page.getByText("Phòng 301")).toBeVisible();
  await save.click();
  await expect(save).toHaveCount(0);
  assert.equal(writes[0].note,"Sàn bẩn");
  assert.equal(writes[0].result,"FAIL");
  assert.equal(writes[0].autoAssignRework,true);
  await open.click();
  await expect(page.locator("textarea")).toHaveValue("");
  await page.getByRole("button", {name:"Đạt", exact:true}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  assert.equal(writes[1].result,"PASS");
  await open.click();
  await page.getByRole("button", {name:"Không đạt", exact:true}).click();
  await page.getByRole("checkbox", {name:"Gương"}).check();
  await expect(save).toBeDisabled();
  await page.locator("textarea").fill("X".repeat(2000));
  await expect(save).toBeDisabled();
  await page.locator("textarea").fill("Còn vệt nước");
  await save.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  assert.equal(writes[2].note, "Cần làm lại: Gương. Còn vệt nước");
  await open.click();
  await page.getByRole("button", {name:"Không đạt", exact:true}).click();
  await expect(page.getByRole("checkbox", {name:"Gương"})).not.toBeChecked();
});

const person = (id, support=false) => ({
  userId:id,fullName:"Nhân viên "+id,employeeCode:"HK"+id,shiftName:"Ca 1",
  floorPair:{label:support?"Tầng 3–4":"Tầng 1–2"},isSupport:support,isBusy:false,
  expectedStartAt:"2026-12-18T07:00:00Z",expectedEndAt:"2026-12-18T07:30:00Z",shiftEndAt:"2026-12-18T10:00:00Z",remainingMinutes:140,
});
const dispatchResult = (candidates) => ({candidates,timeZone:emptyBoard.timeZone,rejectionReasons:[],canRequestAssistance:true,overlapActive:false});
const room = {roomId:1,room:"101",code:"101",floor:"Tầng 1",isRoom:true,status:"PENDING_CLEANING",rowVersion:"r1"};
const queue = (items) => ({items,total:items.length,counts:[],pageSize:50,page:1});
const workProps = { housekeeping:true,hideKindTabs:true,allowedKinds:["CLEANING","REWORK","INSPECTION"] };
test("Room issue details omit the muted preamble and retain the report and actions", async t => {
  const page = await render(t, "room-issues", {
    props: { detailOnly: true, selectedId: 9 },
    grants: [...supervisor, "IR_PROCESS"],
    respond(path) {
      if (path === "work/room-issues/9") return {
        work: resource({workId: 9, title: "Điều hòa hỏng", description: "Máy không làm lạnh", status: "OPEN"}),
        stage: "ROOM_ISSUE_REPORTED", room: {code: "101"}, info: {kind: "BROKEN", objectName: "Điều hòa phòng 101"},
        isOccupied: false, isBlocked: true, severity: "Nhẹ", priority: "Thấp",
        maintenance: [], materials: [], events: [],
      };
      if (path === "requests/9") return {actions: ["claim"], request: {handlerUserId: 9, handlerName: "Nguyễn An"}};
    },
  });
  const dialog = page.getByRole("dialog", {name: "Điều hòa hỏng"});
  for (const width of [1366, 375]) {
    await page.setViewportSize({width, height: 768});
    await expect(dialog.getByRole("button", {name: "Xác nhận báo cáo"})).toBeEnabled();
    await expect(dialog).toContainText("Máy không làm lạnh");
    await expect(dialog).not.toContainText(/Điều hòa phòng 101|Chưa có khách|Mức độ Nhẹ|Ưu tiên Thấp|Chưa có hạn xử lý|Người đang xử lý/);
  }
});

test("Action center omits missing times and keeps real deadlines", async t => {
  const page = await render(t, "operations-action-center", {
    props: { data: { actionCenter: {
      activeAssets: 0, retiredAssets: 0, lowStockItems: 0, transfersInTransit: 0,
      groups: [{ code: "WORK_HANDOVERS", count: 2, items: [
        { id: 8, title: "Phòng 101", kind: "CLEANING", status: "OPEN", dueAt: null },
        { id: 9, title: "Phòng 102", kind: "CLEANING", status: "OPEN", dueAt: "2026-12-24T02:00:00Z" },
      ] }],
    } } },
  });
  await page.locator("summary").click();
  const times = page.locator("li small");
  await expect(times.first()).toHaveText("Theo dõi");
  await expect(times.last()).toHaveText(/^Theo dõi · Hạn: 24\/12\/2026 \d\d:\d\d$/);
});

test("Ordinary request details hide cancellation and keep the separate conflict resolution step", async t => {
  for (const conflict of [false, true]) {
    const page = await render(t, "work", {
      props: { onlyKind: "INTERNAL_REQUEST", detailOnly: true },
      hash: "#requests?tab=ordinary&id=9",
      role: "STOREKEEPER",
      grants: ["IR_VIEW", "IR_PROCESS"],
      respond(path) {
        if (path === "work/9/related") return [];
        if (path === "work/9") return {
          work: resource({ kind: "INTERNAL_REQUEST", workId: 9, status: "SUBMITTED", title: "Hỗ trợ bàn giao", description: "Nội dung gốc", createdBy: 12, rowVersion: "v1" }),
          assignments: [], events: [],
          capabilities: { requestAssignmentConflict: conflict, canHandleRequest: true },
        };
      },
    });
    const dialog = page.getByRole("dialog", { name: "Hỗ trợ bàn giao" });
    await expect(dialog).toBeVisible();
    await expect(dialog).not.toContainText(/#9|Nội dung gốc|Lịch sử xử lý/);
    await expect(dialog.getByRole("button", { name: /^Hủy/ })).toHaveCount(0);
    const resolve = dialog.getByRole("button", { name: "Xử lý phân công trùng" });
    await expect(resolve).toHaveCount(conflict ? 1 : 0);
    if (conflict) {
      await resolve.click();
      const confirmation = page.getByRole("dialog", { name: "Hủy công việc" });
      await expect(confirmation.getByRole("textbox")).toHaveJSProperty("required", true);
    }
  }
});

test("Work without a deadline has no orphan deadline label", async t => {
  const page = await render(t, "work", {
    props: workProps, hash: "#work?kind=CLEANING&id=9",
    respond(path) {
      if (path === "work/9") return {
        work: resource({kind:"CLEANING", workId:9, status:"ASSIGNED", roomId:1, title:"Dọn phòng 101", rowVersion:"v1", dueAt:null}),
        assignments: [], context:{room:"101",floor:"Tầng 1"},
      };
      return cleaningApi(path);
    },
  });
  const dialog = page.getByRole("dialog", {name:"Dọn phòng 101"});
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText(/Hạn:|Kết thúc dự kiến:|—/);
});
test("supervisor defaults to due order and excludes the accepted handover requester", async t => {
  const sorts = [];
  const page = await render(t, "work", {
    props: workProps,
    respond(path, request, params) {
      if (path === "work/cleaning-queue") {
        sorts.push(params.get("sort"));
        return queue([{...room, isRoom:false, workId:9, kind:"CLEANING", status:"PENDING_ASSIGNMENT"}]);
      }
      if (path === "work/9") return {
        work:resource({kind:"CLEANING",workId:9,roomId:1,title:"Dọn phòng 101",status:"PENDING_ASSIGNMENT",rowVersion:"v2"}),
        assignments:[resource({assignmentStatus:"REASSIGNED",assigneeUserId:2})],
        events:[
          resource({workEventId:5,eventType:"SUPERVISOR_HANDOVER_ACCEPTED",relatedEventId:4,actorUserId:9}),
          resource({workEventId:4,eventType:"SUPERVISOR_HANDOVER_REQUESTED",actorUserId:2}),
        ],
      };
      if (path === "work/cleaning-dispatch" && params.get("support") === "true")
        return dispatchResult([person(2,true),person(3,true)]);
      return cleaningApi(path);
    },
  });
  await expect.poll(() => sorts.at(-1)).toBe("due");
  await page.getByLabel("Sắp xếp công việc").selectOption("latest");
  await expect.poll(() => sorts.at(-1)).toBe("latest");
  await page.getByRole("button",{name:"Phân công",exact:true}).click({timeout:5000});
  const form = page.locator(".action-form");
  await expect(form).toContainText("Nhân viên 2 vừa đề nghị bàn giao");
  await expect(form.getByRole("button",{name:"Xác nhận"})).toBeDisabled();
  await form.getByRole("checkbox").check();
  await expect(form.locator("option[value='3']")).toHaveCount(1);
  await expect(form.locator("option[value='2']")).toHaveCount(0);
});

test("cleaning staff defaults to due order and can request room order", async t => {
  const sorts = [];
  const page = await render(t, "cleaning-personal", {
    grants: ["CLEANING_VIEW", "CLEANING_EXECUTE"], role: "HK_STAFF",
    respond(path, request, params) {
      if (path !== "work") return cleaningApi(path);
      sorts.push(params.get("sort"));
      return list();
    },
  });
  await expect.poll(() => sorts.at(-1)).toBe("due");
  await page.getByRole("button", { name: "Bộ lọc" }).click();
  await page.getByLabel("Sắp xếp").selectOption("room");
  await expect.poll(() => sorts.at(-1)).toBe("room");
});

test("cleaning supervisor closes an outstanding job with a reason and the current version", async t => {
  const writes = [];
  const page = await render(t, "work", {
    props: workProps, hash: "#work?kind=CLEANING&id=9",
    respond(path, request) {
      if (path === "work/9") return {
        work: resource({kind:"CLEANING",workId:9,status:"ASSIGNED",roomId:1,title:"Dọn phòng 101",rowVersion:"v1"}),
        assignments: [resource({assignmentId:1,assignmentStatus:"ACTIVE"})],
        context: {room:"101"},
      };
      if (path === "work/9/actions/cancel") {
        writes.push(request.postDataJSON());
        return {};
      }
      return cleaningApi(path);
    },
  });
  await page.getByRole("button", {name:"Đóng việc", exact:true}).click({timeout:5000});
  const reason = page.getByLabel("Lý do đóng việc (bắt buộc)");
  await expect(reason).toHaveAttribute("required", "");
  await reason.fill("Tạo trùng phòng 101");
  await page.locator(".action-form").getByRole("button", {name:"Xác nhận"}).click();
  await expect.poll(() => writes.length).toBe(1);
  assert.equal(writes[0].reason, "Tạo trùng phòng 101");
  assert.equal(writes[0].rowVersion, "v1");
});

function cleaningApi(path) {
  if(path==="work/cleaning-creation-options") return {canCreate:true,candidates:[]};
  if(path==="work/cleaning-dispatch-board") return emptyBoard;
  if(path==="work/cleaning-queue") return queue([room]);
  if(path==="work/cleaning-dispatch") return dispatchResult([person(2)]);
  if(path.endsWith("/related")) return [];
}

for (const role of ["HOUSEKEEPING_SUPERVISOR", "OPERATION_MANAGER"]) {
  test(`${role} sees the completed cleaning assignment and inspection guidance`, async t => {
    const page = await render(t, "app", {
      timezoneId: "Asia/Ho_Chi_Minh",
      role, hash: "#work?kind=CLEANING&id=71",
      grants: role === "HOUSEKEEPING_SUPERVISOR" ? supervisor : ["CLEANING_VIEW", "INSPECTION_VIEW"],
      respond(path) {
        if (path === "work/71") return {
          work: resource({
            workId: 71, branchId: 1, kind: "CLEANING", status: "PENDING_INSPECTION", title: "Dọn phòng 101",
            plannedStartAt: "2026-12-19T02:50:00Z", dueAt: "2026-12-19T03:20:00Z",
          }),
          context: { branch: "Chi nhánh A", floor: "Tầng 1", room: "101" },
          assignmentDetails: [
            { assignmentStatus: "COMPLETED", assignedBy: "Giám sát QA", assignedAt: "2026-12-19T02:48:00Z",
              assignee: "Nguyễn An", acceptedAt: "2026-12-19T02:51:00Z" },
            { assignmentStatus: "REASSIGNED", assignee: "Người nhận cũ" },
          ],
        };
        return cleaningApi(path);
      },
    });
    const detail = page.getByRole("dialog", { name: "Dọn phòng 101" });
    await expect(detail).toContainText("Chi nhánh A · Tầng 1 · Phòng 101");
    await expect(detail).toContainText("Hạn: 19/12/2026 10:20");
    await expect(detail).toContainText("Bắt đầu dự kiến: 19/12/2026 09:50");
    await expect(detail).toContainText("Người giao: Giám sát QA · 19/12/2026 09:48");
    await expect(detail).toContainText("Người nhận: Nguyễn An · Giờ nhận: 09:51");
    await expect(detail).not.toContainText("Người nhận cũ");
    await expect(detail.locator(".workflow-next > p")).toBeVisible();
  });
}

for (const width of [320, 390]) {
  test(`HK staff confirms start and opens cleaning completion as a three-step page at ${width}px`, async t => {
    const kind = width === 320 ? "REWORK" : "CLEANING";
    const hash = `#cleaning?kind=${kind}&id=71`;
    const work = {
      workId: 71, kind, title: "Dọn phòng 101", branchId: 1, roomId: 1,
      status: kind === "REWORK" ? "PENDING_ACCEPTANCE" : "ASSIGNED", rowVersion: "v1",
      dueAt: width === 320 ? "2026-12-20T03:20:00Z" : "2026-12-19T03:20:00Z",
      plannedStartAt: "2026-12-19T02:50:00Z",
      description: "Dọn phòng sau khi trả phòng",
    };
    const assignment = { assignmentId: 15, assigneeUserId: 9, assignmentStatus: "ACTIVE", acceptedAt: null };
    const starts = [];
    const consumables = [
      ["DEMO-ITEM-2", "Dầu gội", "Chai", 10],
      ["P0-FILL-BODYWASH", "Sữa tắm", "Chai", 10],
      ["P0-FILL-TOOTHBRUSH", "Bàn chải đánh răng", "Cái", 10],
      ["P0-FILL-TOOTHPASTE", "Kem đánh răng", "Tuýp", 10],
      ["DEMO-ITEM-4", "Nước uống đóng chai", "Chai", 10],
      ["P0-FILL-TOILETPAPER", "Giấy vệ sinh", "Cuộn", 5],
    ].map(([code, name, unit, available], index) => ({
      itemId: index + 1, code, name, unit, available, purpose: "CONSUMABLE", recorded: 0, reference: 2,
    }));
    const linen = [
      ["LIN-SHEET", "Ga giường", 1], ["LIN-PILLOWCASE", "Vỏ gối", 2], ["DEMO-ITEM-3", "Khăn tắm", 2],
    ].map(([code, name, roomQuantity], index) => ({
      itemId: index + 7, code, name, unit: "Cái", available: roomQuantity * 5, purpose: "LINEN",
      recorded: 0, reference: null, roomQuantity, recoverable: roomQuantity,
    }));
    const page = await render(t, "app", {
      hash, role: "HK_STAFF", grants: ["CLEANING_VIEW", "CLEANING_EXECUTE", "ATTENDANCE_RECORD"],
      setup: page => page.setViewportSize({ width, height: width === 320 ? 568 : 844 }),
      respond: (path, request) => {
        if (path === "workday/command-access") return { canOperate: true };
        if (path === "workday") return {
          today: "2026-12-19", currentMinute: 600,
          shifts: [{ shiftId: 1, roleCode: "HK_STAFF", startMinute: 360, endMinute: 840 }],
          active: { shiftId: 1, assignmentId: 12, name: "Ca sáng", status: "WORKING", workDate: "2026-12-19", canEnd: false },
        };
        if (path === "work") return list([work]);
        if (path === "work/71") return {
          work: resource(work), assignments: [resource(assignment)],
          assignmentDetails: [
            { assignmentId: 14, assignmentStatus: "REASSIGNED", assignee: "Người nhận cũ" },
            { ...assignment, assignedBy: "Giám sát QA", assignee: "Nguyễn An" },
          ],
          capabilities: { canReportRoomIssue: true },
          context: { branch: "Chi nhánh A", floor: "Tầng 1", room: "101" },
        };
        if (path === "work/71/actions/start") {
          starts.push(request.postDataJSON());
          work.status = "IN_PROGRESS";
          work.actualStartAt = "2026-12-19T02:50:00Z";
          assignment.acceptedAt = work.actualStartAt;
          work.rowVersion = "v2";
          return resource(work);
        }
        if (path === "work/71/material-checklist") return {
          workId: work.workId, roomId: work.roomId, assignmentId: assignment.assignmentId, userId: assignment.assigneeUserId,
          executionStartedAt: work.actualStartAt, version: "preview-v1", lines: [...consumables, ...linen],
        };
        if (path === "evidence") return resource({ attachmentId: 91 });
        if (path === "work/71/actions/complete") {
          work.status = "PENDING_INSPECTION";
          return resource(work);
        }
        return cleaningApi(path);
      },
    });
    const button = name => page.getByRole("button", { name, exact: true });
    const checks = page.getByRole("checkbox", { name: /^Đã kiểm tra / });
    const start = button("Bắt đầu");
    const prompt = "Xác nhận bắt đầu công việc?";
    const popup = page.getByRole("dialog", { name: prompt, exact: true });
    const detail = page.locator("dialog.room-drawer");
    const assignmentInfo = /Chi nhánh A|Tầng 1|Hạn:|dự kiến|Người giao|Giám sát QA|Người nhận|Giờ nhận|Dọn phòng sau khi trả phòng/;
    await expect(detail).toBeVisible();
    await expect(detail).not.toContainText(assignmentInfo);
    await start.click({ timeout: 5000 });
    await expect(popup.getByRole("heading")).toHaveText([prompt]);
    await expect(popup.getByRole("button")).toHaveText(["Xác nhận", "Hủy"]);
    await expect(popup.locator("input, textarea, select")).toHaveCount(0);
    assert.ok(await popup.evaluate(el => el.scrollWidth <= el.clientWidth));
    await popup.getByRole("button", { name: "Hủy" }).click();
    await expect(popup).toHaveCount(0);
    await expect(start).toBeFocused();
    assert.equal(starts.length, 0);
    await start.click();
    await popup.getByRole("button", { name: "Xác nhận" }).click();
    await expect(popup).toHaveCount(0);
    assert.equal(starts.length, 1);
    assert.equal(starts[0].rowVersion, "v1");
    const open = button("Gửi hoàn thành");
    await expect(open).toBeVisible();
    await expect(detail).not.toContainText(/Báo cáo ảnh hoàn thành|Lần làm lại #/);
    await expect(detail).not.toContainText(assignmentInfo);
    const status = page.locator("dialog .work-status");
    await expect(status.getByRole("link", { name: "Báo sự cố" })).toBeVisible();
    await expect(status.getByRole("button", { name: "Gửi hoàn thành" })).toBeVisible();
    const centers = await status.locator(":scope > :is(.badge, a, button)").evaluateAll(nodes =>
      nodes.map(node => {
        const rect = node.getBoundingClientRect();
        return rect.top + rect.height / 2;
      }),
    );
    assert.ok(centers.length >= 3 && Math.max(...centers) - Math.min(...centers) <= 1);
    assert.ok(await status.evaluate(row => row.scrollWidth <= row.clientWidth));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await expect(page.locator(".topbar-heading p")).toHaveCount(0);
    await expect(page.locator("dialog button.popup-close svg")).toBeVisible();
    await expect(button("Kết thúc ca")).toHaveCSS("background-color", "rgb(22, 113, 61)");
    await expect(checks).toHaveCount(0);
    await open.click();
    await expect(page).toHaveURL("https://operations.test/" + hash + "&action=complete");
    const expectStep = async (name, lines) => {
      const heading = page.getByRole("heading", { name, exact: true });
      await expect(heading).toBeVisible();
      await expect.poll(() => heading.evaluate(element =>
        element.getBoundingClientRect().top >= document.querySelector("header.topbar").getBoundingClientRect().bottom
      ), { message: name + " must be below the sticky header" }).toBe(true);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(checks).toHaveCount(lines.length);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name);
      if (!lines.length) {
        await expect(button("Tích tất cả")).toHaveCount(0);
        return;
      }
      const table = page.locator("form.cleaning-completion").getByRole("table");
      await expect(table.locator("tbody").getByRole("checkbox")).toHaveCount(lines.length);
      assert.ok(await table.evaluate(element => {
        const bounds = element.getBoundingClientRect();
        return bounds.left >= 0 && bounds.right <= innerWidth &&
          Array.from(element.querySelectorAll("input, button")).every(control => {
            const rect = control.getBoundingClientRect();
            return rect.left >= bounds.left && rect.right <= bounds.right;
          });
      }), `${name} controls fit the table at ${width}px`);
      await expect(page.getByText(`Đã kiểm 0/${lines.length}`, { exact: true })).toBeVisible();
      await checks.first().check();
      if (name === "Đồ vải") {
        await expect(button("Tích tất cả")).toHaveCount(0);
        const header = table.locator("thead").getByRole("checkbox", { name: "Tích tất cả", exact: true });
        await expect(header).toHaveJSProperty("indeterminate", true);
        await header.click();
      } else {
        await button("Tích tất cả").click();
      }
      await expect(page.getByText(`Đã kiểm ${lines.length}/${lines.length}`, { exact: true })).toBeVisible();
      for (const check of await checks.all()) await expect(check).toBeChecked();
    };
    await expectStep("Vật tư tiêu hao", consumables);
    await button("Tăng Dầu gội").click();
    await button("Bỏ tích tất cả").click();
    await expect(page.getByText("Đã kiểm 0/6", { exact: true })).toBeVisible();
    await button("Tích tất cả").click();
    await expect(page.getByLabel("Thực tế Dầu gội", { exact: true })).toHaveValue("1");
    await checks.last().uncheck();
    await expect(page.getByText("Đã kiểm 5/6", { exact: true })).toBeVisible();
    await button("Tích tất cả").click();
    for (const name of ["Tăng Dầu gội", "Giảm Dầu gội"]) {
      const bounds = await button(name).boundingBox();
      assert.ok(bounds.width >= 44 && bounds.height >= 44, name);
    }
    await button("Tiếp tục").click();
    await expectStep("Đồ vải", linen);
    const table = page.getByRole("table", { name: "Đồ vải", exact: true });
    await expect(table.getByRole("spinbutton")).toHaveCount(2 * linen.length);
    await expect(button("Bỏ tích tất cả")).toHaveCount(0);
    const header = table.locator("thead").getByRole("checkbox");
    await expect(header).toHaveAccessibleName("Bỏ tích tất cả");
    await expect(header).toBeChecked();
    await expect(header).toHaveJSProperty("indeterminate", false);
    await header.click();
    await expect(page.getByText("Đã kiểm 0/3", { exact: true })).toBeVisible();
    for (const check of await checks.all()) await expect(check).not.toBeChecked();
    for (const name of ["Thay Ga giường", "Thu hỏng Ga giường"]) {
      const input = table.getByRole("spinbutton", { name, exact: true });
      await button(`Tăng ${name}`).click();
      await expect(input).toHaveValue("1");
      await button(`Giảm ${name}`).click();
      await expect(input).toHaveValue("0");
      await expect(button(`Giảm ${name}`)).toBeDisabled();
      await button(`Tăng ${name}`).click();
    }
    await expect(page.getByText("Đã kiểm 0/3", { exact: true })).toBeVisible();
    await header.check();
    await checks.last().uncheck();
    await expect(page.getByText("Đã kiểm 2/3", { exact: true })).toBeVisible();
    await expect(header).toHaveJSProperty("indeterminate", true);
    await header.click();
    await expect(page.getByText("Đã kiểm 3/3", { exact: true })).toBeVisible();
    await expect(table.getByLabel("Thay Ga giường", { exact: true })).toHaveValue("1");
    await expect(table.getByLabel("Thu hỏng Ga giường", { exact: true })).toHaveValue("1");
    await button("Tiếp tục").click();
    await expectStep("Ảnh và gửi", []);
    await expect(button("Xác nhận hoàn thành")).toBeDisabled();
    if (kind === "CLEANING") {
      await page.locator('input[type="file"][multiple]').setInputFiles({
        name: "101.png", mimeType: "image/png",
        buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl2MAAAAASUVORK5CYII=", "base64"),
      });
      await button("Xác nhận hoàn thành").click();
      await expect(page).toHaveURL("https://operations.test/" + hash);
      await expect(page.getByRole("dialog").locator(".work-status")).toContainText("Chờ kiểm tra");
      await expect(detail).not.toContainText(assignmentInfo);
      await expect(detail).not.toContainText("Công việc đã được gửi kiểm tra");
      await expect(detail.getByRole("heading", { name: "Kiểm tra phòng", exact: true })).toHaveCount(0);
      await expect(open).toHaveCount(0);
      return;
    }
    await button("Quay lại").click();
    await expect(page.getByLabel("Đã kiểm tra Ga giường", { exact: true })).toBeChecked();
    await button("Quay lại").click();
    await expect(page.getByLabel("Đã kiểm tra Dầu gội", { exact: true })).toBeChecked();
    await button("Quay lại").click();
    await expect(page).toHaveURL("https://operations.test/" + hash);
    await expect(open).toBeVisible();
    await expect(checks).toHaveCount(0);
  });
}

test("04 · stale room creation reloads the picker and sends only a fresh version", async t=>{
  const writes=[];
  const page=await render(t,"work",{props:workProps,hash:"#work?kind=CLEANING&create=1&room=1",
    respond:(path,req)=>{
      if(path==="work/cleaning-rooms") return queue([{...room,rowVersion:writes.length?"r2":"r1"}]);
      if(path==="work"&&req.method()==="POST"){
        writes.push(req.postDataJSON());
        return {httpError:409,code:"STALE_ROW_VERSION"};
      }
      return cleaningApi(path);
    }});
  const modal=page.locator("dialog");
  const save=modal.getByRole("button",{name:"Tạo công việc",exact:true});
  await save.click({timeout:4000});
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(modal).toContainText("Phòng vừa thay đổi hoặc đã được giao");
  await expect(modal.getByText("Tải lại danh sách phòng")).toBeVisible();
  await expect(modal.getByText("Thử lại")).toHaveCount(0);
  await modal.getByText("Tạo yêu cầu",{exact:true}).click({timeout:4000});
  await save.click({timeout:4000});
  await expect.poll(()=>writes.length).toBe(2);
  assert.deepEqual(writes.map(w=>w.roomRowVersion),["r1","r2"]);
});

test("room creation verifies the new recipient after an uncertain response", async t => {
  let assigned = false;
  const page = await render(t,"work",{props:workProps,hash:"#work?kind=CLEANING&create=1&room=1",
    respond(path, request) {
      if (path === "work/cleaning-rooms") return queue(assigned ? [] : [room]);
      if (path === "work" && request.method() === "POST") {
        assigned = true;
        return {httpError:500,code:"INTERNAL_ERROR"};
      }
      if (path === "work/cleaning-queue" && assigned)
        return queue([{...room,workId:21,status:"ASSIGNED",isRoom:false,assignee:"Lan"}]);
      return cleaningApi(path);
    },
  });
  const modal = page.locator("dialog");
  await modal.getByRole("button",{name:"Tạo công việc",exact:true}).click({timeout:5000});
  await expect(modal.getByRole("alert")).toContainText("Phòng 101 đã được giao cho Lan");
  await expect(modal.getByRole("button",{name:"Tải lại danh sách phòng"})).toBeVisible();
});

test("paper review hides verified zero linen but keeps recovery and unknown quantities", async t => {
  const lines = ["Ga giường","Khăn tắm","Vỏ gối"].map((Name, ItemId) => ({ItemId,Name,Purpose:"LINEN"}));
  const answers = [
    {ItemId:0,Actual:0,Checked:true,RecoveredDirty:0,RecoveredDamaged:0},
    {ItemId:1,Actual:0,Checked:true,RecoveredDirty:1,RecoveredDamaged:0},
    {ItemId:2,Actual:0,Checked:true},
  ];
  const page = await render(t,"work",{props:workProps,hash:"#work?kind=CLEANING&id=9",
    respond:path => path === "work/9" ? {
      work:resource({workId:9,kind:"CLEANING",title:"Dọn phòng 101",status:"PENDING_INSPECTION"}),
      capabilities:{canRecordPaperInspection:true},
      context:{room:"101"},
      assignmentDetails:[{assignmentId:274,assignee:"Nguyễn An"}],
      events:[resource({workEventId:1,eventType:"COMPLETE",snapshotJson:{
        assignmentId:274,executionEventId:472,materials:{preview:{Lines:lines},answers},
      }})],
    } : cleaningApi(path),
  });
  const report = page.locator(".cleaning-report-history");
  await expect(report.getByText("Phòng 101 · Nguyễn An", { exact:true })).toBeVisible();
  await expect(report).not.toContainText(/Phân công #|Lần thực hiện #|#274|#472/);
  await expect(report).toContainText("Khăn tắm");
  await expect(report).toContainText("Báo cáo cũ chưa ghi thu hồi");
  await expect(report).not.toContainText("Ga giường");
});

test("05 · floor filter precedes paging, one current room entry and compact board",async t=>{
  const paths=[];
  const page=await render(t,"cleaning-queue",{props:{revision:0,search:"",sort:"due"},
    respond:(path,req,params)=>{
      if(path==="work/cleaning-queue"){
        paths.push(params.get("floorId"));
        return {...queue([room,{...room,isRoom:false,workId:21,status:"IN_PROGRESS",title:"Dọn hiện tại",dueAt:"2020-01-01T01:00:00Z"}]),floors:[{locationId:5,name:"Tầng 1"}]};
      }
      if(path.endsWith("dispatch-board"))return {...emptyBoard,groups:[{key:"1",label:"Tầng trống",waitingRooms:[],staff:[]}]};
    }});
  await expect(page.getByText("Phòng 101",{exact:true})).toHaveCount(1);
  await expect(page.getByText("Quá hạn",{exact:true})).toBeVisible();
  await page.getByRole("combobox",{name:"Tầng"}).selectOption("5");
  await expect.poll(()=>paths.at(-1)).toBe("5");
  await page.getByText("Điều phối theo cặp tầng",{exact:true}).click();
  await expect(page.getByText("Không có phòng chờ phù hợp.")).toBeVisible();
  await expect(page.getByText(/Tầng trống/)).toHaveCount(0);
});

test("06 · supervisor sees one workload alert and can call help only for an unstarted room",async t=>{
  const workload={assigneeUserId:2,queuedCount:1,remainingMinutes:48,availableMinutes:35,
    expectedEndAt:"2026-12-18T08:58:00Z",cutoffAt:"2026-12-18T08:45:00Z",overCapacity:true,canTransfer:true};
  const waiting={...room,isRoom:false,workId:9,kind:"CLEANING",title:"Dọn 101",status:"ASSIGNED",assignee:"Lan",workload};
  const running={...waiting,roomId:2,room:"102",workId:10,status:"IN_PROGRESS",workload:{...workload,canTransfer:false}};
  const page=await render(t,"work",{props:workProps,respond:(path,req,params)=>{
    if(path==="work/cleaning-queue")return {...queue([running,waiting]),timeZone:"Asia/Ho_Chi_Minh",overloadAlerts:[{assignee:"Lan",floors:"Tầng 1",workload,
      deadlines:[{room:"101",workId:9,dueAt:"2026-12-18T08:40:00Z",overdue:true}]}]};
    if(path==="work/9")return {work:resource({...waiting,rowVersion:"v1"}),context:{room:"101"},
      assignments:[resource({assignmentId:1,assignmentStatus:"ACTIVE"})],assignmentDetails:[{assignmentId:1,assignmentStatus:"ACTIVE",assignee:"Lan"}]};
    if(path==="work/cleaning-dispatch" && params.get("workId")==="9" && params.get("support")==="true")
      return dispatchResult([person(3,true)]);
    return cleaningApi(path);
  }});
  await expect(page.locator(".cleaning-overload li")).toHaveCount(1);
  await expect(page.locator(".cleaning-overload")).toContainText(/Lan · Tầng 1.*15:45.*Phòng 101.*Quá hạn.*15:40/);
  await expect(page.locator(".cleaning-overload")).not.toContainText("Dự kiến xong");
  const assist=page.getByRole("button",{name:"Hỗ trợ dọn phòng",exact:true});
  await expect(assist).toHaveCount(1);
  await assist.click({timeout:3000});
  await expect(page.locator(".action-form")).toContainText("Phòng 101 · Người nhận hiện tại: Lan");
  await expect(page.getByLabel("Nhân viên hỗ trợ khác tầng").locator("option")).toHaveCount(2);
});

test("07 · reassignment explains blockers and refreshes the current recipient after conflict",async t=>{
  let version=1,available=false;
  const writes=[];
  const page=await render(t,"work",{props:workProps,hash:"#work?kind=CLEANING&id=9&assign=1",
    respond:(path,req,params)=>{
      if(path==="work/9")return {work:resource({kind:"CLEANING",workId:9,status:"ASSIGNED",title:"Dọn phòng",roomId:1,rowVersion:"v"+version}),
        context:{room:"101"},assignments:[resource({assignmentId:1,assignmentStatus:"ACTIVE"})],
        assignmentDetails:[{assignmentId:1,assignmentStatus:"ACTIVE",assignee:"An "+version}]};
      if(path==="work/cleaning-dispatch")return available||params.get("support")==="true"
        ?dispatchResult([person(3,true)]):{...dispatchResult([]),rejectionReasons:[{code:"late",message:"Việc đã quá hạn",count:1}]};
      if(path.endsWith("/actions/assign")){
        writes.push(req.postDataJSON());version++;
        return writes.length===1?{httpError:409,code:"STALE_ROW_VERSION"}:{};
      }
      return cleaningApi(path);
    }});
  const form=page.locator(".action-form");
  const save=form.getByText("Xác nhận",{exact:true});
  await expect(form).toContainText("Phòng 101 · Người nhận hiện tại: An 1");
  await expect(save).toBeDisabled();
  await expect(form.getByText(/Việc đã quá hạn/)).toHaveCount(1);
  available=true;
  await form.getByRole("checkbox").check({timeout:3000});
  await expect(form).toContainText("Chọn nhân viên hỗ trợ để xác nhận.");
  await form.locator("select").selectOption("3",{timeout:3000});
  await expect(form).toContainText("Người nhận mới: Nhân viên 3");
  await save.click({timeout:3000});
  await expect(form).toContainText("Người nhận hiện tại: An 2");
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(save).toBeDisabled();
  await form.getByRole("checkbox").check({timeout:3000});
  await form.locator("select").selectOption("3",{timeout:3000});
  await save.click({timeout:3000});
  await expect(page.getByText(/Người nhận: An 3/)).toBeVisible();
  assert.deepEqual(writes.map(w=>w.rowVersion),["v1","v2"]);
});

test("A checkout notice refreshes the floor owner's current cleaning jobs", async t => {
  const jobs = [];
  const page = await render(t, "cleaning-personal", {
    grants: ["CLEANING_VIEW", "CLEANING_EXECUTE"], role: "HK_STAFF",
    respond: path => path === "work" ? list(jobs) : cleaningApi(path),
  });
  await expect(page.getByRole("navigation", { name: "Công việc dọn phòng" })).toBeVisible();
  jobs.push({ kind: "CLEANING", workId: 7, status: "ASSIGNED", roomId: 1, roomCode: "101", title: "Dọn phòng 101" });
  await page.evaluate(() => window.dispatchEvent(new Event("compact:notification-change")));
  await expect(page.getByText(/Dọn phòng 101/).first()).toBeVisible();
});

test("08 · cross-floor support identifies home floors and destination on both lists",async t=>{
  const work={kind:"CLEANING",workId:6,status:"ASSIGNED",roomId:1,roomCode:"101",title:"Dọn phòng",supportFloors:"Tầng 3–4"};
  const staff=await render(t,"cleaning-personal",{grants:["CLEANING_VIEW","CLEANING_EXECUTE"],role:"HK_STAFF",
    respond:path=>path==="work"?list([work]):cleaningApi(path)});
  await expect(staff.getByText(/Phụ trách Tầng 3–4 → Phòng 101/)).toBeVisible();
  const page=await render(t,"cleaning-queue",{props:{revision:0,search:"",sort:"due"},
    respond:path=>path==="work/cleaning-queue"?queue([{...room,...work,isRoom:false}]):cleaningApi(path)});
  await expect(page.locator("tr").last()).toContainText(/Phòng 101.*Hỗ trợ khác tầng.*Tầng 3–4/);
});

test("09 · history links visible rework and the original cleaning",async t=>{
  const original={workId:7,title:"Dọn 101",kind:"CLEANING",status:"REWORK_REQUIRED"};
  const rework={workId:9,title:"Dọn lại 101",kind:"REWORK",status:"IN_PROGRESS"};
  const page=await render(t,"housekeeping-history",{props:{personal:true},
    respond:path=>path.endsWith("/related")?[resource(original),resource(rework)]:{date:"2026-12-18",items:[original],total:1}});
  await page.locator("summary").click({timeout:3000});
  await expect(page.getByRole("link",{name:/Làm lại #9/})).toHaveAttribute("href","#cleaning?kind=REWORK&id=9");
  const detail=await render(t,"work",{props:workProps,hash:"#work?kind=REWORK&id=9",
    respond:path=>path==="work/9"?{work:resource(rework),reviews:[{workId:10,result:"FAIL",completionNote:"Sai lượt"},{workId:8,result:"FAIL",completionNote:"Sàn bẩn"}]}:cleaningApi(path)});
  await expect(detail.getByText("Lý do không đạt: Sàn bẩn")).toBeVisible();
});

test("10 · blocked shift lists the pending room and cannot end",async t=>{
  const page=await render(t,"shift-close",{role:"HK_STAFF",grants:["ATTENDANCE_RECORD"],
    respond:()=>({today:"2026-12-18",currentMinute:600,shifts:[{shiftId:1,roleCode:"HK_STAFF",startMinute:360,endMinute:900}],
      active:{shiftId:1,assignmentId:12,status:"WORKING",name:"Ca sáng",workDate:"2026-12-18",canEnd:false,endBlockedReason:"SHIFT_WORK_OPEN",
        blockingWork:[{workId:9,kind:"CLEANING",room:"102",title:"Dọn sàn",status:"ASSIGNED",waitingHandover:true}]}})});
  await page.getByText("Kết thúc ca",{exact:true}).click({timeout:4000});
  await expect(page.getByRole("dialog")).toContainText("Đang chờ bàn giao");
  await expect(page.getByText("Xác nhận kết thúc ca")).toHaveCount(0);
  await page.getByRole("link",{name:"Phòng 102 · Dọn sàn"}).click();
  await expect(page).toHaveURL(/#cleaning\?kind=CLEANING&id=9/);
});

test("Housekeeping requests keep search, balances and supply controls usable on a narrow phone", async t => {
  const item = { section: "ROOM", itemId: 3, name: "Dầu gội", quantity: 10, unit: "Chai" };
  const page = await render(t, "app", {
    role: "HK_STAFF", hash: "#requests",
    grants: ["IR_VIEW", "IR_CREATE", "MR_VIEW", "MR_CREATE", "CLEANING_VIEW", "INCIDENT_VIEW"],
    setup: p => p.setViewportSize({ width: 320, height: 740 }),
    respond(path) {
      if (path === "requests" || path === "work") return list([
        { workId: 40, requestType: "GENERAL_INTERNAL_REQUEST", title: "Hỗ trợ đổi ca", status: "SUBMITTED" },
        { workId: 41, requestType: "CONSUMABLE_REFILL_REQUEST", title: "Cấp thêm dầu gội", status: "SUBMITTED", structured: true },
        { workId: 42, requestType: "GENERAL_INTERNAL_REQUEST", title: "Yêu cầu đồ vải — phối hợp bàn giao", branchId: 1, createdBy: 9 },
      ]);
      if (path === "documents") return list([{
        documentId: 7, branchId: 1, createdBy: 9, kind: "MATERIAL_REQUEST", reason: "Vật tư ca sáng",
        status: "PENDING_APPROVAL", submission: [{ resource: "work", id: 42, documentId: 7 }],
      }]);
      if (path === "requests/materials") return list();
      if (path === "workday" || path === "workday/me") return {
        shifts: [{ shiftId: 4, roleCode: "HK_STAFF" }], assignments: [],
        active: { name: "Ca sáng", shiftId: 4, assignmentId: 12, status: "WORKING" },
      };
      if (path === "requests/refill-options") return {
        branchId: 1, assignmentId: 12, warehouseId: 2, workDate: "2026-12-18", shiftName: "Ca sáng",
        kit: { lines: [item], version: "kit-v1" },
        categories: [{ id: 10, code: "PERSONAL", name: "Vật tư tiêu hao" }],
        items: [{ ...item, categoryId: 10, purpose: "CONSUMABLE", categoryCode: "ROOM" }],
      };
      if (path === "supplies/allocations") return [{ assignmentId: 12, items: [
        { balanceId: 1, name: item.name, remaining: 9, initialIssued: 10, additionalIssued: 0, used: 1, returned: 0 },
      ], reusableItems: [] }];
      if (path.startsWith("supplies/")) return [];
    },
  });
  const search = page.getByLabel("Tìm yêu cầu", { exact: true });
  await expect(search).toBeVisible();
  const field = await search.boundingBox();
  const filter = await page.getByRole("button", { name: "Bộ lọc", exact: true }).boundingBox();
  assert.ok(field.width >= 160 && field.x + field.width <= filter.x && Math.abs(field.y - filter.y) < 4);
  await expect(page.locator("tr.request-row")).toHaveCount(1);
  await expect(page.locator("tr.request-row")).toContainText("Hỗ trợ đổi ca");
  await expect(page.getByLabel("Nhóm đơn").locator('option[value="materials"]')).toHaveCount(0);
  await page.getByRole("button", { name: "Bộ lọc", exact: true }).click();
  await expect(page.getByLabel("Loại yêu cầu")).toBeVisible();
  await expect(page.getByLabel("Loại yêu cầu")).not.toContainText(/Yêu cầu vật tư|Bổ sung vật tư giữa ca/);
  await page.getByLabel("Nhóm đơn").selectOption("ordinary");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toContainText("Hỗ trợ đổi ca");
  await page.getByRole("navigation", { name: "Yêu cầu nội bộ" }).getByRole("button", { name: "Tạo đơn" }).click();
  await expect(page.locator(".request-catalog tbody tr")).toHaveCount(1);
  await expect(page.locator(".request-catalog")).toContainText("Yêu cầu thông thường");
  await page.evaluate(() => { location.hash = "#requests?tab=materials"; });
  await expect(page).toHaveURL(/#my-materials$/);
  await expect(page.getByRole("link", { name: "Xem phiếu vật tư" })).toHaveAttribute("href", "#documents?kind=MATERIAL_REQUEST");
  const balance = page.locator('.request-stock td[data-label="Còn giữ"]').first();
  await expect(balance).toHaveText("9");
  assert.ok(await balance.evaluate(cell => getComputedStyle(cell, "::before").content.includes("Còn giữ")));
  assert.ok(await page.locator(".table-scroll:has(.request-stock)").first().evaluate(el => el.scrollWidth <= el.clientWidth));
  await page.getByRole("button", { name: "Yêu cầu vật tư đầu ca" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("columnheader")).toHaveCount(4);
  await expect(dialog.locator("tbody td").first()).toHaveCSS("display", "table-cell");
  await dialog.getByRole("button", { name: "Hủy" }).click();
  await page.getByRole("button", { name: "Bổ sung vật tư giữa ca" }).click();
  await dialog.getByRole("checkbox", { name: /Chọn tất cả/ }).check();
  await expect(dialog.getByRole("checkbox", { name: "Chọn Dầu gội" })).toBeChecked();
  assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
  await dialog.getByRole("button", { name: "Hủy", exact: true }).click();
  await page.evaluate(() => { location.hash = "#requests?tab=materials&kind=MATERIAL_REQUEST&create=1"; });
  await expect(page).toHaveURL(/#my-materials\?create=1$/);
  await expect(page.getByRole("dialog", { name: "Yêu cầu vật tư đầu ca" })).toBeVisible();
});

test("Housekeeping can open and correct a material request from a legacy notification without IR_VIEW", async t => {
  const doc = { documentId: 61, branchId: 1, createdBy: 9, kind: "MATERIAL_REQUEST", status: "NEEDS_INFORMATION" };
  const paths = [];
  const page = await render(t, "app", {
    role: "HK_STAFF", hash: "#requests?tab=materials&kind=MATERIAL_REQUEST&id=61",
    grants: ["MR_VIEW", "MR_CREATE"],
    respond(path) {
      paths.push(path);
      if (path === "documents") return list([doc]);
      if (path === "documents/61") return { document: resource(doc), lines: [], fulfillment: [] };
    },
  });
  await expect(page).toHaveURL(/#documents\?kind=MATERIAL_REQUEST&id=61$/);
  const dialog = page.getByRole("dialog", { name: "Yêu cầu vật tư", exact: true });
  await expect(dialog.getByRole("button", { name: "Gửi duyệt" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Yêu cầu nội bộ" })).toHaveCount(0);
  assert.ok(paths.includes("documents/61"));
  assert.ok(!paths.some(path => path.startsWith("requests")));
});

test("11 · double click sends the entire initial kit once and shows a single receipt",async t=>{
  const writes=[];
  const lines=[
    {section:"LINEN",itemId:1,name:"Ga",quantity:5},
    {section:"TOOLS",itemId:2,name:"Cây lau",quantity:1},
    {section:"ROOM",itemId:3,name:"Dầu gội",quantity:10},
    {section:"CLEANING",itemId:4,name:"Găng tay",quantity:0}
  ];
  const page=await render(t,"personal-material-request",{role:"HK_STAFF",grants:["IR_CREATE","MR_CREATE"],props:{initial:true},
    setup:page=>page.evaluate(()=>{window.props.saved=()=>{};window.props.close=()=>{};}),
    respond:(path,request)=>{
      if(path==="requests/refill-options")return {branchId:1,assignmentId:12,warehouseId:2,workDate:"2026-12-18",shiftName:"Ca sáng",
        kit:{lines,version:"kit-v1"}};
      if(path==="requests/materials"){
        writes.push(request.postDataJSON());
        return {documentId:7,groups:[{purpose:"PERSONAL",resource:"document",id:7}],
          receipts:[{documentId:7,documentNo:"MR-7",status:"PENDING_APPROVAL"}]};
      }
    }});
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole("table")).toHaveCount(1);
  await expect(page.locator("tbody tr")).toHaveCount(3);
  await expect(page.getByRole("combobox")).toHaveCount(0);
  const submit=page.getByText("Gửi yêu cầu",{exact:true});
  await expect(submit).toBeEnabled();
  await submit.evaluate(button=>{button.click();button.click();});
  await expect(page.getByText("MR-7")).toBeVisible();
  await expect(page.getByText("Chờ duyệt")).toHaveCount(1);
  await expect(page.getByRole("link",{name:"Xem phiếu"})).toHaveAttribute("href","#documents?kind=MATERIAL_REQUEST&id=7");
  await expect(submit).toHaveCount(0);
  assert.equal(writes.length,1);
  assert.deepEqual(writes[0].items,lines.slice(0,3).map(({itemId,quantity})=>({itemId,quantity})));
  assert.equal(writes[0].kitVersion,"kit-v1");
});

test("12 · work history is visible only to the operations manager of this branch", async t=>{
  const detail = {
    props:workProps, hash:"#work?kind=CLEANING&id=9",
    respond:path=>path==="work/9"?{
      work:resource({workId:9,kind:"CLEANING",title:"Dọn phòng 101",status:"ASSIGNED",roomId:1}),
      events:[resource({eventType:"SUPERVISOR_HANDOVER_REQUESTED",actor:"Thảo",actorUserId:427})],
      reviews:[{workId:10,status:"CLOSED",completionNote:"Kiểm tra lại gương"}],
    }:cleaningApi(path),
  };
  const manager = await render(t,"work",{...detail,role:"OPERATION_MANAGER"});
  await expect(manager.locator(".history").last()).toContainText(/Đã đề nghị giám sát tiếp nhận bàn giao.*Thảo/);
  const supervisor = await render(t,"work",{
    ...detail,
    setup:page=>page.evaluate(()=>window.session.profile.roles.push({code:"OPERATION_MANAGER",branchId:2})),
  });
  const dialog = supervisor.getByRole("dialog",{name:"Dọn phòng 101"});
  await expect(dialog).toContainText("Kiểm tra lại gương");
  await expect(dialog.locator(".history")).toHaveCount(0);
  await expect(dialog).not.toContainText(/Lịch sử xử lý|Thảo/);
});

test("13 · material rows show receipt, requester, shift, room and elapsed waiting time", async t=>{
  const row={documentId:42,documentNo:"MR-42",status:"PENDING_APPROVAL",initial:false,shiftName:"Ca 2",room:"305",floor:"Tầng 3",requester:"Lê Mai",submittedAt:new Date(Date.now()-90*60000).toISOString()};
  const page=await render(t,"material-request-summary",{props:{row}});
  await expect(page.locator("body")).toContainText(/MR-42.*Lê Mai.*Bổ sung giữa ca.*Ca 2.*Tầng 3.*Phòng 305.*Chờ 1 giờ 30 phút/);
});

test("14 · dashboard separates approvals and issues and opens a scoped filtered list",async t=>{
  const grants=["MR_VIEW","INVENTORY_VIEW"];
  const respond=()=>({branchId:1,counts:{PENDING_APPROVAL:4,PARTIALLY_ISSUED:2}});
  for (const role of ["STOREKEEPER","OPERATION_MANAGER"]){
    const keeper=role==="STOREKEEPER";
    const page=await render(t,"material-metrics",{role,grants,respond});
    await expect(page.getByRole("link")).toHaveCount(2);
    await expect(page.locator(".metric-heading .metric-icon")).toHaveCount(2);
    await expect(page.getByRole("link",{name:/Chờ duyệt/})).toContainText("4");
    await expect(page.getByRole("link",{name:/Đã duyệt/})).toContainText("0");
    await expect(page.getByRole("link",{name:/Đã duyệt/})).toHaveAttribute("href",/status=APPROVED$/);
    const hash=await page.getByRole("link",{name:/Chờ duyệt/}).getAttribute("href");
    let status;
    const listPage=await render(t,keeper?"inventory-documents":"documents",{role,grants,
      props:keeper?{group:"fulfillment"}:{materialOnly:true},hash,respond:(path,req,params)=>{
        if(path==="documents"){status=params.get("status");return list();}
        if(path==="documents/material-history")return queue([]);
      }});
    await expect.poll(()=>status).toBe("PENDING_APPROVAL");
    await expect(listPage.getByRole("combobox",{name:"Trạng thái"}).first()).toHaveValue("PENDING_APPROVAL");
  }
});

test("15 · empty login focuses the first invalid field and clears errors individually", async t=>{
  let attempts=0;
  const page=await render(t,"auth",{respond:()=>{attempts++;return {httpError:401,code:"INVALID_CREDENTIALS"};}});
  const username=page.locator('[name="username"]'),password=page.locator('[name="password"]');
  await page.getByRole("button",{name:"Đăng nhập",exact:true}).click({timeout:3000});
  await expect(username).toBeFocused();
  await expect(page.getByRole("alert")).toHaveCount(2);
  await username.fill("   ");
  await expect(username).toHaveAttribute("aria-invalid","true");
  await username.fill("test");
  await expect(page.getByRole("alert")).toHaveCount(1);
  await username.press("Enter");
  await expect(password).toBeFocused();
  assert.equal(attempts,0);
  await password.fill("test");
  await expect(page.getByRole("alert")).toHaveCount(0);
  await password.press("Enter");
  await expect(page.getByText("Tên đăng nhập hoặc mật khẩu chưa đúng.")).toBeVisible();
  assert.equal(attempts,1);
});

test("17 · header shows branch on desktop and hides it with mobile navigation",async t=>{
  const page=await render(t,"app",{role:"STOREKEEPER",grants:["MR_VIEW","INVENTORY_VIEW"],hash:"#requests?tab=materials",
    setup:page=>page.evaluate(()=>{window.session.profile.branches[0].code="CN01";}),
    respond:path=>path==="documents"?list():undefined});
  const current=page.locator("header.topbar .topbar-branch");
  await expect(current).toHaveText("Chi nhánh A · CN01");
  await page.getByRole("button",{name:"Thu gọn điều hướng"}).click({timeout:3000});
  await expect(current).toBeVisible();
  await page.setViewportSize({width:375,height:760});
  await expect(current).toBeHidden();
  await expect(page.getByRole("button",{name:"Đổi khách sạn"})).toHaveCount(0);
  const menu = page.getByRole("button", { name: "Mở điều hướng" });
  await menu.click({ timeout: 3000 });
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator("#app-navigation")).toBeVisible();
});

test("Mobile navigation keeps all active shift controls in one row", async t => {
  const page = await render(t, "app", {
    role: "HK_STAFF", grants: ["CLEANING_VIEW", "ATTENDANCE_RECORD"], hash: "#cleaning",
    setup: page => page.evaluate(() => {
      window.session.profile.user.fields.fullName = "Nguyễn Hoàng Khánh Linh";
      window.session.profile.roles[0].name = "Nhân viên buồng phòng";
      window.unreadCount = 123;
    }),
    respond: path => {
      if (path === "workday") return {
        today: "2026-12-19", currentMinute: 600,
        shifts: [{ shiftId: 1, roleCode: "HK_STAFF", startMinute: 360, endMinute: 840 }],
        active: { shiftId: 1, assignmentId: 12, name: "Ca sáng", status: "WORKING", workDate: "2026-12-19" },
      };
      return cleaningApi(path);
    },
  });
  const header = page.locator("header.topbar");
  await expect(header.getByRole("button", { name: "Kết thúc ca" })).toBeVisible();
  await expect(header.locator(".notification-bell span")).toHaveText("99+");
  for (const width of [320, 375, 390, 600, 760]) {
    await page.setViewportSize({ width, height: 740 });
    await expect(header.locator(".topbar-branch")).toBeHidden();
    for (const name of ["Mở điều hướng", "Đăng xuất"]) {
      const button = header.getByRole("button", { name });
      await expect(button.locator("svg")).toBeVisible();
      assert.equal(await button.evaluate(el => getComputedStyle(el, "::after").content), "none");
    }
    const centers = await header.getByRole("button").evaluateAll(buttons => buttons.map(button => {
      const rect = button.getBoundingClientRect();
      return rect.top + rect.height / 2;
    }));
    assert.equal(centers.length, 5);
    assert.ok(Math.max(...centers) - Math.min(...centers) <= 1, `Navbar wrapped at ${width}px`);
    assert.ok(await header.evaluate(el => el.scrollWidth <= el.clientWidth));
  }
});

test("17 · owner context follows the existing monitoring selector",async t=>{
  const page=await render(t,"app",{role:"OWNER",grants:[],hash:"#notifications",
    setup:page=>page.evaluate(()=>{window.session.setBranch=id=>{window.session.branch=id;};}),
    respond:path=>path==="notifications"?list():undefined});
  const current=page.locator("header.topbar .topbar-branch");
  await expect(current).toHaveText("Tất cả chi nhánh");
  await page.getByRole("combobox",{name:"Chi nhánh giám sát"}).selectOption("1",{timeout:3000});
  await expect(current).toHaveText("Chi nhánh A");
});

test("07 · a concurrent submission for inspection ends reassignment without another dispatch request", async t => {
  let writes = 0, staleReads = 0;
  const page = await render(t, "work", {
    props: workProps, hash: "#work?kind=CLEANING&id=9&assign=1",
    respond: (path) => {
      if (path === "work/9") return {
        work: resource({kind:"CLEANING",workId:9,status:writes ? "PENDING_INSPECTION" : "ASSIGNED",
          title:"Dọn phòng",roomId:1,rowVersion:writes ? "v2" : "v1"}),
        context: {room:"101"}, assignments: [], assignmentDetails: [],
      };
      if (path.endsWith("/actions/assign")) {
        writes++;
        return {httpError:409,code:"STALE_ROW_VERSION"};
      }
      if (path === "work/cleaning-dispatch" && writes) {
        staleReads++;
        return {httpError:409,code:"ASSIGNMENT_NOT_ALLOWED"};
      }
      return cleaningApi(path);
    },
  });
  const form = page.locator(".action-form");
  const save = form.getByText("Xác nhận", {exact:true});
  await save.click({timeout:5000});
  await expect(form).toContainText("không thể phân công lại");
  await expect(save).toBeDisabled();
  await expect(page.getByRole("alert")).toHaveCount(1);
  await expect(form.getByRole("checkbox")).toHaveCount(0);
  await form.evaluate(element => element.requestSubmit());
  assert.equal(writes, 1);
  assert.equal(staleReads, 0);
});
