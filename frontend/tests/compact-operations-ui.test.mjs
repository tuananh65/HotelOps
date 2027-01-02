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

test("Weekly assignment skips an overlap only for the busy employee and reports the date", async t => {
  const writes = [];
  const busy = "2026-12-30";
  const page = await render(t, "workday", {
    role: "OPERATION_MANAGER", grants: ["SHIFT_MANAGE"],
    hash: "#workday?branch=1&date=2026-12-28&audience=1:4",
    respond(path, req, params) {
      if (path === "workday") return {
        canManage: true, today: "2026-12-28", currentMinute: 600, weekStart: "2026-12-28",
        shifts: [receptionShift], assignments: [],
      };
      if (path === "workday/calendar") return {
        markers: params.get("year") === "2026" ? [{ date: busy, name: "Ngày lễ" }] : [],
        notice: "",
      };
      if (path === "workday/candidates/batch") {
        const dates = params.getAll("dates");
        return {
          slots: dates.map(workDate => ({ workDate, remaining: workDate === busy ? 1 : 2 })),
          users: [
            { userId: 5, fullName: "Nguyễn An", employeeCode: "NV01", skippedDates: dates.includes(busy) ? [busy] : [] },
            { userId: 6, fullName: "Lê Thu Hà", employeeCode: "NV02" },
          ],
        };
      }
      if (path === "workday/assignments/batch") {
        writes.push(req.postDataJSON());
        return { count: 13, skipped: [{ userId: 5, workDate: busy, reason: "SHIFT_OVERLAP" }] };
      }
    },
  });
  await page.getByRole("button", { name: "Phân Lễ tân chiều ngày 2026-12-28" }).click();
  await page.getByLabel("Phạm vi phân ca").selectOption("week");
  const people = page.locator(".workday-people");
  await expect(people).toContainText(/Nguyễn An.*Phân 6\/7 ngày.*Bỏ qua 30\/12\/2026 do trùng lịch/);
  const everyone = page.getByRole("checkbox", { name: "Chọn tất cả (2)" });
  await expect(everyone).toBeEnabled();
  await people.getByLabel(/Nguyễn An/).check();
  const submit = page.getByRole("button", { name: "Xác nhận phân ca" });
  await expect(submit).toBeEnabled();
  await expect(page.getByText(/Sẽ tạo 6 lượt phân công/)).toBeVisible();
  await people.getByLabel(/Nguyễn An/).uncheck();
  await people.getByLabel(/Lê Thu Hà/).check();
  await expect(people.getByLabel(/Nguyễn An/)).toBeEnabled();
  await everyone.check();
  await expect(submit).toBeDisabled();
  await page.getByRole("checkbox", { name: /Tôi đã xem 1 ngày có mốc lễ/ }).check();
  await expect(page.getByText(/Sẽ tạo 13 lượt phân công.*Bỏ qua 1 lượt do trùng lịch/)).toBeVisible();
  await submit.click();
  await expect(page.locator(".alert-popup-body")).toContainText(/Đã tạo 13 lượt phân công.*trùng lịch.*Nguyễn An.*30\/12\/2026/);
  assert.equal(writes.length, 1);
  assert.deepEqual(writes[0].userIds, [5, 6]);
  assert.deepEqual(writes[0].expectedSkippedDates, { 5: [busy] });
  assert.equal(writes[0].workDates.length, 7);
  assert.ok(writes[0].workDates.includes(busy));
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
test("Reception room filters match the status names and colors on room cards", async t => {
  const rooms = [
    {readiness: "READY"},
    {readiness: "READY", isReserved: true},
    {readiness: "READY", isOccupied: true},
    {readiness: "PENDING_CLEANING"},
    {readiness: "BLOCKED"},
  ].map((room, index) => ({ ...room, roomId: index + 1, code: String(101 + index) }));
  const page = await render(t, "app", {
    hash: "#rooms", role: "RECEPTION", grants: ["ROOM_VIEW", "ROOM_CHECKIN", "ROOM_CHECKOUT"],
    respond(path) {
      if (path === "rooms") return rooms;
    },
  });
  await expect(page.locator(".reception-card")).toHaveCount(rooms.length);
  const colors = node => [getComputedStyle(node).backgroundColor, getComputedStyle(node).color];
  for (const state of ["READY", "RESERVED", "OCCUPIED", "TO_SERVICE", "BLOCKED"]) {
    const filter = page.locator(`.reception-filters button[data-state="${state}"]`);
    const badge = page.locator(`.reception-card[data-state="${state}"] .badge`);
    await expect(filter).toContainText(await badge.innerText());
    assert.deepEqual(await filter.evaluate(colors), await badge.evaluate(colors), state);
  }
});

test("Reception menu matches the internal requests page on desktop and mobile", async t => {
  const page = await render(t, "app", {
    hash: "#rooms", role: "RECEPTION", grants: ["ROOM_VIEW", "IR_VIEW"],
    respond(path) {
      if (path === "rooms") return [];
    },
  });
  const menu = page.getByRole("navigation", { name: "Điều hướng chính" });
  const requests = menu.getByRole("button", { name: "Yêu cầu nội bộ", exact: true });
  const heading = page.getByRole("heading", { level: 1 });
  const openMenu = page.getByRole("button", { name: "Mở điều hướng" });
  for (const width of [1280, 360]) {
    await page.setViewportSize({ width, height: 760 });
    await page.evaluate(() => { location.hash = "#rooms"; });
    await expect(heading).toHaveText("Tình trạng phòng");
    if (width === 360) await openMenu.click();
    await expect(requests).toBeVisible();
    await requests.click();
    await expect(page).toHaveURL(/#requests$/);
    await expect(heading).toHaveText("Yêu cầu nội bộ");
    if (width === 360) await openMenu.click();
    await expect(requests).toHaveAttribute("aria-current", "page");
  }
  await menu.getByRole("button", { name: "Phòng", exact: true }).click();
  await expect(heading).toHaveText("Tình trạng phòng");
  await page.evaluate(() => { location.hash = "#work"; });
  await expect(heading).toHaveText("Yêu cầu nội bộ");
  await openMenu.click();
  await expect(requests).toHaveAttribute("aria-current", "page");
});

test("The request inbox and room issue list and detail share one supervisor status", async t => {
  const request = {
    workId: 9, title: "Hỏng điều hòa phòng 201", requestType: "ROOM_EQUIPMENT_DAMAGE",
    status: "PENDING_SUPERVISOR", queueRole: "HOUSEKEEPING_SUPERVISOR", structured: true,
  };
  const issue = {workId: 9, title: request.title, stage: "ROOM_ISSUE_REPORTED", status: "OPEN"};
  const options = {
    grants: [...supervisor, "IR_VIEW", "IR_PROCESS", "INCIDENT_VIEW"],
    respond(path) {
      if (path === "requests") return list([request]);
      if (path === "requests/9") return {request, actions: ["claim"], items: []};
      if (path === "work/room-issues") return {items: [issue], total: 1};
      if (path === "work/room-issues/9") return {
        ...issue, canReadWorkflow: true, work: resource(issue), room: {code: "201"}, info: {kind: "BROKEN"},
        maintenance: [], materials: [], events: [],
      };
    },
  };
  let page = await render(t, "app", {...options, hash: "#requests?tab=inbox"});
  async function readStatus(selector) {
    const badge = page.locator(selector).first();
    await expect(badge).toHaveText("Chờ giám sát buồng phòng xác nhận");
    return badge.evaluate(node => {
      const style = getComputedStyle(node);
      return [style.backgroundColor, style.color];
    });
  }
  const colors = await readStatus(".request-list .request-status");
  await page.getByRole("button", {name: request.title}).click();
  assert.deepEqual(await readStatus(".room-issue-detail .badge"), colors);
  await page.evaluate(() => { location.hash = "#room-issues?id=9"; });
  assert.deepEqual(await readStatus(".room-issue-detail .badge"), colors);
  // Other roles keep the card list.
  page = await render(t, "app", {...options, role: "OPERATION_MANAGER", hash: "#room-issues"});
  assert.deepEqual(await readStatus(".room-issue-card .badge"), colors);
  await page.setViewportSize({width: 375, height: 768});
  await page.locator(".room-issue-card").first().click();
  assert.deepEqual(await readStatus(".room-issue-detail .badge"), colors);
});

const repairChoices = [
  { label: "Hoàn thành", title: "Xác nhận sửa chữa và đóng sự cố", approve: true },
  { label: "Hoàn thành + Cần dọn lại phòng", approve: true, cleaning: true },
  { label: "Từ chối", title: "Yêu cầu sửa lại", approve: false },
];

for (const canReadWorkflow of [false, undefined]) {
  test(`Maintenance overview opens a reported incident without workflow access (${canReadWorkflow})`, async t => {
    const issue = { workId: 9, title: "Hỏng đồ vật · Điều hòa phòng 106 · Phòng 106", kind: "INCIDENT", status: "OPEN", stage: "ROOM_ISSUE_REPORTED" };
    const queries = [];
    const page = await render(t, "app", {
      hash: "#dashboard", role: "MAINTENANCE_SUPERVISOR",
      grants: ["DASHBOARD_VIEW", "MAINTENANCE_VIEW", "INCIDENT_VIEW", "IR_VIEW"],
      respond(path) {
        queries.push(path);
        if (path === "insights/maintenance") return { metrics: {}, incidents: [issue], progress: [] };
        if (path === "work/maintenance-inbox") return { items: [], total: 0 };
        if (path === "work/room-issues/9") return {
          work: resource(issue), stage: issue.stage, canReadWorkflow,
          room: {code: "106"}, info: {kind: "BROKEN"}, maintenance: [], materials: [], events: [],
        };
      },
    });
    await page.setViewportSize({width: 375, height: 768});
    await page.getByRole("link", { name: /Điều hòa phòng 106/ }).click({timeout: 5000});
    await expect(page.getByRole("dialog", {name: issue.title})).toBeVisible();
    await expect(page.locator(".room-issue-detail")).toContainText("Chờ giám sát buồng phòng xác nhận");
    assert.ok(!queries.includes("requests/9"));
  });
}

test("Maintenance supervisor history and the history tab show the same team repairs", async t => {
  const repairs = [
    {workId: 9, kind: "INCIDENT", title: "Quạt phòng 501", stage: "ROOM_ISSUE_REPAIR_APPROVED", status: "CLOSED"},
    {workId: 14, kind: "MAINTENANCE", title: "Bảo dưỡng điều hòa", result: "PASS", status: "COMPLETED"},
  ];
  const page = await render(t, "app", {
    hash: "#history", role: "MAINTENANCE_SUPERVISOR", grants: ["MAINTENANCE_VIEW", "INCIDENT_VIEW"],
    respond(path, request, params) {
      if (path === "work/maintenance-inbox" && params.get("branchId") === "1" && params.get("queue") === "done")
        return {items: repairs.map(row => ({...row, queue: "done"})), total: repairs.length};
      if (path === "work/14") return {work: resource(repairs[1]), assignments: [], events: [], attachments: []};
      if (path === "work/14/related") return [];
    },
  });
  const titles = page.locator("tbody tr td:first-child");
  await expect(titles).toHaveText(repairs.map(row => row.title));
  await page.getByRole("button", {name: "Xem chi tiết"}).last().click();
  await expect(page.getByRole("dialog")).toContainText("Đã sửa chữa thành công");
  await page.getByRole("button", {name: "Đóng", exact: true}).click();
  await expect(page).toHaveURL(/#history$/);
  await page.getByRole("button", {name: "Công việc bảo trì"}).click({timeout: 5000});
  await page.getByRole("group", {name: "Trạng thái bảo trì"}).getByRole("button", {name: /^Lịch sử/}).click({timeout: 5000});
  await expect(titles).toHaveText(repairs.map(row => row.title));
});

test("Maintenance supervisor sees matching status text and colors in the inbox and detail", async t => {
  const work = {workId: 14, kind: "MAINTENANCE", title: "Bảo dưỡng điều hòa định kỳ", status: "PENDING"};
  const page = await render(t, "app", {
    hash: "#work", role: "MAINTENANCE_SUPERVISOR", grants: ["MAINTENANCE_VIEW", "INCIDENT_VIEW"],
    respond(path) {
      if (path === "work/maintenance-inbox") return {items: [{...work, queue: "waiting"}], total: 1};
      if (path === "work/14") return {work: resource(work), assignments: [], events: [], attachments: []};
      if (path === "work/14/related") return [];
    },
  });
  const row = page.locator("tbody .badge");
  await expect(row).toHaveText("Chờ tiếp nhận");
  await page.getByRole("button", {name: "Xem chi tiết"}).click();
  const detail = page.locator("dialog .work-status .badge");
  await expect(detail).toHaveText("Chờ tiếp nhận");
  for (const property of ["background-color", "color"])
    await expect(detail).toHaveCSS(property, await row.evaluate((el, key) => getComputedStyle(el).getPropertyValue(key), property));
});

test("Maintenance asset detail explains an empty maintenance plan", async t => {
  const page = await render(t, "assets", {
    props: {maintenance: true}, hash: "#assets?id=2", role: "MAINTENANCE_SUPERVISOR", grants: ["ASSET_VIEW"],
    respond(path) {
      if (path === "assets/types") return [];
      if (path === "assets/2") return {asset: resource({name: "Điều hòa", isActive: true, conditionCode: "GOOD"}), plans: []};
    },
  });
  await expect(page.getByRole("dialog", {name: "Điều hòa"})).toContainText("Chưa có kế hoạch bảo trì");
});

test("A supervisor with personal maintenance access only reads their own repair history", async t => {
  const calls = [];
  const page = await render(t, "app", {
    hash: "#history", role: "MAINTENANCE_SUPERVISOR", grants: ["MAINTENANCE_VIEW"],
    setup: page => page.evaluate(() => {
      window.session.can = (code, own = true) => code === "MAINTENANCE_VIEW" && own;
      window.session.profile.grants[0].dataScope = "OWN";
    }),
    respond(path) {
      calls.push(path);
      if (path === "work") return list([{workId: 11, kind: "MAINTENANCE", title: "Sửa đèn bàn", status: "CLOSED", result: "PASS"}]);
    },
  });
  await expect(page.getByText("Sửa đèn bàn", {exact: true}).first()).toBeVisible();
  assert.ok(!calls.includes("work/maintenance-inbox"));
});

test("A newly assigned room repair is waiting for acceptance in both list and detail", async t => {
  const issue = { workId: 9, title: "Quạt phòng 505", stage: "ROOM_ISSUE_REPAIR_CREATED", repairStatus: "PENDING" };
  const page = await render(t, "room-issues", {
    role: "RECEPTION", grants: ["IR_VIEW"],
    respond(path) {
      if (path === "work/room-issues") return {items: [issue], total: 1};
      if (path === "requests/9") return {
        actions: [], request: {queueRole: "MAINTENANCE_SUPERVISOR"}, actionBlockedReason: "ROLE_PERMISSION_PATH_REQUIRED",
      };
      if (path === "work/room-issues/9") return {
        work: resource({...issue, status: "IN_PROGRESS"}), stage: issue.stage, canReadWorkflow: true,
        room: {code: "505"}, info: {kind: "BROKEN"}, materials: [], events: [],
        maintenance: [{workId: 14, title: "Sửa quạt", status: issue.repairStatus}],
      };
    },
  });
  await expect(page.locator(".room-issue-card .badge")).toHaveText("Chờ tiếp nhận");
  await page.locator(".room-issue-card").click();
  const dialog = page.getByRole("dialog", {name: issue.title});
  await expect(dialog.locator(".badge")).toHaveText(["Chờ tiếp nhận", "Chờ tiếp nhận"]);
  await expect(dialog.getByRole("button", {name: "Kiểm tra lại"})).toHaveCount(0);
});

test("Reception sees the active repair stage even when a supervisor owns the request queue", async t => {
  const page = await render(t, "room-issues", {
    props: {detailOnly: true, selectedId: 9}, role: "RECEPTION", grants: ["IR_VIEW"],
    respond(path) {
      if (path === "work/room-issues/9") return {
        work: resource({workId: 9, title: "Quạt phòng 505", status: "IN_PROGRESS"}),
        stage: "ROOM_ISSUE_REPAIR_CREATED", canReadWorkflow: true, room: {code: "505"}, info: {kind: "BROKEN"},
        maintenance: [{workId: 14, title: "Sửa quạt", status: "IN_PROGRESS"}], materials: [], events: [],
      };
      if (path === "requests/9") return {
        actions: [], request: {queueRole: "MAINTENANCE_SUPERVISOR"}, actionBlockedReason: "ROLE_PERMISSION_PATH_REQUIRED",
      };
    },
  });
  const dialog = page.getByRole("dialog", {name: "Quạt phòng 505"});
  await expect(dialog.locator(".badge")).toHaveText(["Đang khắc phục", "Đang khắc phục"]);
  await expect(dialog.getByRole("status")).toHaveCount(0);
  await expect(dialog).not.toContainText(/chờ trưởng đội|Đang thực hiện/);
});

test("The maintenance lead reads a reported repair on its room issue, without the job list or the asset page", async t => {
  const page = await render(t, "app", {
    hash: "#notifications",
    role: "MAINTENANCE_SUPERVISOR",
    grants: ["MAINTENANCE_VIEW", "MAINTENANCE_ASSIGN", "INCIDENT_VIEW", "ASSET_VIEW"],
    respond(path) {
      if (path === "notifications") return list([{notificationId: 7, notificationType: "WORK_COMPLETE", workId: 14, title: "Sửa quạt"}]);
      if (path === "work/maintenance-inbox") return {items: [], total: 0};
      if (path === "work/14") return {
        work: resource({workId: 14, kind: "MAINTENANCE", title: "Sửa quạt", status: "COMPLETED", result: "FAIL"}), roomIssueId: 9,
      };
      if (path === "work/14/replacement") return {state: "NONE", technicianReason: "Cháy động cơ", canPropose: true, history: []};
      if (path === "work/room-issues/9") return {
        work: resource({workId: 9, title: "Quạt hỏng"}), stage: "ROOM_ISSUE_REPAIR_CREATED", lead: true,
        repairReport: {technician: "Nguyễn An", completedAt: "2026-12-30T21:16:00", result: "FAIL", note: "Cháy động cơ", materials: [], attachmentIds: []},
        room: {code: "101"}, info: {kind: "BROKEN"}, materials: [], events: [],
        maintenance: [{workId: 14, title: "Khắc phục quạt", status: "COMPLETED", result: "FAIL"}],
      };
    },
  });
  await expect(page.getByRole("button", {name: "Tài sản & Thiết bị"})).toHaveCount(0);
  await page.getByRole("button", {name: "Xem", exact: true}).click();
  await expect(page).toHaveURL(/#room-issues\?id=9$/);
  const issue = page.getByRole("dialog", {name: "Quạt hỏng"});
  await expect(issue).toContainText("Không thể sửa");
  await expect(issue).toContainText("Không dùng vật tư");
  await expect(issue.getByRole("heading", {name: "Công việc bảo trì"})).toHaveCount(0);
  await expect(issue.getByRole("button", {name: "Gửi OM yêu cầu thay thế"})).toBeVisible();
  await expect(issue.getByText("Cháy động cơ", {exact: true}).locator("visible=true")).toHaveCount(2);
  await page.evaluate(() => { location.hash = "#assets"; });
  await expect(page.getByRole("group", {name: "Trạng thái bảo trì"})).toBeVisible();
});

test("A technician's finished repair shows only the submitted photos, without captions", async t => {
  const photo = id => ({attachmentId: id, originalName: `photo-${id}.png`, mimeType: "image/png"});
  const page = await render(t, "work", {
    props: {onlyKind: "MAINTENANCE", personal: true, technicalStaff: true},
    hash: "#work?kind=MAINTENANCE&id=14", role: "MAINTENANCE_STAFF", grants: ["MAINTENANCE_VIEW", "MAINTENANCE_EXECUTE"],
    respond(path) {
      if (path === "work/14") return {
        work: resource({workId: 14, kind: "MAINTENANCE", title: "Sửa quạt", status: "COMPLETED", result: "PASS", completedAt: "2026-12-30T21:16:00"}),
        completionReport: {eventType: "COMPLETE", occurredAt: "2026-12-30T21:16:00", content: {attachmentIds: [6]}},
        assignments: [], events: [], attachments: [photo(5), photo(6)],
      };
      if (path === "work/14/related") return [];
    },
  });
  const dialog = page.getByRole("dialog", {name: "Sửa quạt"});
  await expect(dialog.locator(".cleaning-report-history figure")).toHaveCount(1);
  await expect(dialog).toContainText("Báo cáo ảnh hoàn thành");
  await expect(dialog).not.toContainText(/chưa gắn báo cáo|Ảnh minh chứng/);
});

test("A technician marks which items cannot be repaired and no longer sees the replacement proposal", async t => {
  let status = "IN_PROGRESS", report;
  // The full app loads the styles that size the radio buttons.
  const page = await render(t, "app", {
    hash: "#work?kind=MAINTENANCE&id=14", role: "MAINTENANCE_STAFF", grants: ["MAINTENANCE_VIEW", "MAINTENANCE_EXECUTE"],
    respond(path, request) {
      if (path === "work/14") return {
        work: resource({workId: 14, branchId: 1, kind: "MAINTENANCE", title: "Khắc phục · Sự cố kỹ thuật", status, assetId: 3,
          rowVersion: "v1", ...(status === "COMPLETED" && {result: "FAIL", completedAt: "2026-12-31T13:20:00"})}),
        maintenance: {asset: {name: "Tivi", assetCode: "TV-1"}, assetNames: ["Quạt", "Tivi"], assignees: [], reviews: [],
          repairAssets: [{assetId: 4, name: "Quạt"}, {assetId: 3, name: "Tivi"}]},
        capabilities: {actions: status === "IN_PROGRESS" ? ["complete", "unrepairable"] : []},
        assignments: [resource({assigneeUserId: 9, assignmentStatus: "ACTIVE", acceptedAt: "2026-12-31T13:00:00"})], attachments: [],
        events: status === "COMPLETED" ? [resource({workEventId: 3, eventType: "MAINTENANCE_UNREPAIRABLE", occurredAt: "2026-12-31T13:20:00", snapshotJson: "{}"})] : [],
      };
      if (path === "work/14/related") return [];
      if (path === "evidence") return resource({attachmentId: 81});
      if (path === "supplies/work/14/materials") return {branchId: 1, items: [], requests: [], confirmed: false, holdings: [], requirements: []};
      if (path === "work/14/actions/unrepairable") { report = request.postDataJSON(); status = "COMPLETED"; return {}; }
    },
  });
  const dialog = page.getByRole("dialog", {name: "Khắc phục · Sự cố kỹ thuật"});
  await expect(dialog).toContainText("Thiết bị: Quạt, Tivi");
  await dialog.getByRole("button", {name: "Báo cáo kết quả"}).click();
  const popup = page.getByRole("dialog", {name: "Báo cáo kết quả"});
  const radio = popup.getByRole("radio", {name: "Không thể sửa"});
  await radio.check();
  await radio.focus();
  const box = await radio.boundingBox();
  assert.deepEqual([Math.round(box.width), Math.round(box.height)], [18, 18]);
  const item = popup.getByRole("checkbox", {name: "Quạt"});
  assert.equal(Math.round((await item.boundingBox()).height), 18);
  if (process.env.SHOT) await page.screenshot({path: process.env.SHOT + "/result.png"});
  await popup.locator('input[type="file"]').setInputFiles({name: "a.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgo=", "base64")});
  await popup.getByLabel(/Lý do không thể sửa/).fill("Cháy bo mạch");
  await popup.getByRole("button", {name: "Xác nhận", exact: true}).click();
  await expect(popup).toContainText("Chọn đồ vật không thể sửa.");
  assert.equal(report, undefined);
  await item.check();
  await popup.getByRole("button", {name: "Xác nhận", exact: true}).click();
  await expect.poll(() => report?.assetIds).toEqual([4]);
  await expect(popup).toHaveCount(0);
  await expect(dialog).toContainText("Không thể sửa");
  await expect(dialog.getByRole("heading", {name: "Đề xuất thay mới thiết bị"})).toHaveCount(0);
});

test("The technician's repair list has its own room and severity columns", async t => {
  const page = await render(t, "app", {
    hash: "#work", role: "MAINTENANCE_STAFF", grants: ["MAINTENANCE_VIEW", "MAINTENANCE_EXECUTE"],
    respond(path) {
      if (path === "work") return list([{workId: 14, kind: "MAINTENANCE", status: "CLOSED", result: "PASS",
        title: "Khắc phục · Hỏng đồ vật · Điều hòa · Phòng 201", roomId: 5, roomCode: "201", assetName: "Máy lạnh",
        priorityName: "Bình thường", assigneeName: "Nguyễn An", severity: "Nặng", severityCode: "HIGH"}]);
    },
  });
  const cells = page.locator("tbody tr").first().locator("td");
  await expect(cells.nth(0)).toHaveText("Khắc phục · Hỏng đồ vật · Điều hòa");
  await expect(cells.nth(1)).toHaveText("201");
  await expect(cells.nth(2).locator(".severity-badge")).toHaveText("Nặng");
  await expect(page.locator("thead th")).toHaveText(["Công việc", "Phòng", "Mức độ", "Trạng thái", "Thao tác"]);
  if (process.env.SHOT) await page.screenshot({path: process.env.SHOT + "/repair-list.png"});
});

test("Room repair review opens the parent issue from the technician job", async t => {
  const page = await render(t, "app", {
    hash: "#work?kind=MAINTENANCE&id=14",
    role: "MAINTENANCE_SUPERVISOR",
    grants: ["MAINTENANCE_VIEW", "MAINTENANCE_REVIEW", "INCIDENT_VIEW"],
    respond(path) {
      if (path === "work/14/related") return [resource({workId: 9, kind: "INCIDENT", title: "Quạt hỏng"})];
      if (path === "work/14") return {
        work: resource({workId: 14, roomIssueId: 9, title: "Sửa quạt", kind: "MAINTENANCE",
          pendingRepairReview: true, status: "COMPLETED", result: "PASS", assigneeName: "Nguyễn An"}),
        assignments: [], events: [], attachments: [], maintenance: {reviews: []},
      };
      if (path === "work/room-issues/9") return {
        work: resource({workId: 9, title: "Quạt hỏng"}),
        stage: "ROOM_ISSUE_REPAIR_REVIEW", canReviewRepair: false,
        room: {code: "101"}, info: {kind: "BROKEN"}, maintenance: [], materials: [], events: [],
      };
    },
  });
  const issue = page.getByRole("dialog", {name: "Quạt hỏng"});
  await expect(issue).toContainText("Chờ trưởng đội xác nhận");
  for (const {label} of repairChoices) {
    await expect(issue.getByRole("button", {name: label, exact: true})).toHaveCount(0);
  }
});

for (const {label, title, approve, cleaning} of repairChoices) {
  test(`Room repair review: ${label}`, async t => {
    const stage = "ROOM_ISSUE_REPAIR_REVIEW";
    const issue = { workId: 9, title: "Điều hòa phòng 101", kind: "INCIDENT", stage, queue: "inspection" };
    const actions = [];
    const page = await render(t, "app", {
      timezoneId: "Asia/Ho_Chi_Minh",
      hash: approve ? "#notifications" : "#work",
      role: "MAINTENANCE_SUPERVISOR",
      grants: ["MAINTENANCE_VIEW", "MAINTENANCE_REVIEW", "INCIDENT_VIEW"],
      respond(path, request) {
        if (path === "notifications") return list([{notificationId: 7, notificationType: stage, workId: 9, title: issue.title}]);
        if (path === "work/maintenance-inbox") return {items: [issue], total: 1};
        if (path === "work/room-issues/9") return {
          work: resource({...issue, rowVersion: "issue-version"}),
          stage: !actions.length ? stage : approve ? "ROOM_ISSUE_REPAIR_APPROVED" : "ROOM_ISSUE_REPAIR_CREATED",
          canReviewRepair: !actions.length,
          repairReport: {
            technician: "Nguyễn An", attachmentIds: [12], note: "Đã thay quạt", completedAt: "2026-12-30T21:16:00", result: "PASS",
            materials: [{itemId: 4, name: "Bóng đèn", unit: "Cái", quantity: 2}],
          },
          currentReason: actions[0]?.body.note,
          room: {code: "101", rowVersion: "room-version"}, info: {kind: "BROKEN"},
          maintenance: [], materials: [], events: [],
        };
        if (path.startsWith("work/room-issues/9/")) {
          actions.push({path, method: request.method(), body: request.postDataJSON()});
          return {};
        }
      },
    });
    await page.setViewportSize({ width: approve ? 375 : 1366, height: 800 });
    await page.getByRole("button", {name: approve ? "Xem" : "Xem kết quả sửa chữa", exact: true}).click({timeout: 5000});
    const drawer = page.getByRole("dialog", {name: issue.title});
    await expect(drawer).toContainText("Chờ trưởng đội xác nhận");
    await expect(drawer).toContainText("Đã thay quạt");
    await expect(drawer.getByRole("img", {name: "Ảnh bằng chứng hoàn thành"})).toHaveCount(1);
    await expect(drawer.locator(".room-repair-report dd")).toHaveText(
      ["Nguyễn An", /31\/12\/2026/, /Đã sửa chữa thành công.*Đã thay quạt/s, "Bóng đèn: 2 Cái"]);
    if (process.env.SHOT) await drawer.screenshot({path: process.env.SHOT + "/report-" + approve + ".png"});
    for (const width of approve ? [1366, 375] : [375, 1366]) {
      await page.setViewportSize({width, height: 800});
      for (const choice of repairChoices) {
        const button = drawer.getByRole("button", {name: choice.label, exact: true});
        await expect(button).toBeVisible();
        assert.ok(await button.evaluate(el => el.scrollWidth <= el.clientWidth));
      }
      assert.ok(await drawer.evaluate(el => el.scrollWidth <= el.clientWidth));
    }
    await drawer.getByRole("button", {name: label, exact: true}).click();
    const confirm = page.getByRole("dialog", {name: title ?? label, exact: true});
    const submit = confirm.getByRole("button", {name: "Xác nhận", exact: true});
    if (!approve) {
      await confirm.getByRole("textbox").fill("   ");
      await expect(submit).toBeDisabled();
      assert.equal(actions.length, 0);
      await confirm.getByRole("textbox").fill("  Quạt còn kêu  ");
    }
    assert.equal(actions.length, 0);
    await submit.click();
    await expect(drawer).toContainText(approve ? "Trưởng đội đã xác nhận sửa chữa" : "Quạt còn kêu");
    for (const choice of repairChoices) {
      await expect(drawer.getByRole("button", {name: choice.label, exact: true})).toHaveCount(0);
    }
    assert.equal(actions.length, 1);
    const [{path, method, body}] = actions;
    assert.equal(method, "POST");
    assert.equal(path, "work/room-issues/9/" + (approve ? "review-pass" : "review-fail"));
    assert.equal(body.rowVersion, "issue-version");
    assert.ok(body.operationKey);
    assert.equal(body.roomRowVersion, "room-version");
    assert.equal(body.requiresCleaning, cleaning);
    if (!approve) assert.equal(body.note, "Quạt còn kêu");
  });
}

test("Room issue details omit the muted preamble and retain the report and actions", async t => {
  const page = await render(t, "room-issues", {
    props: { detailOnly: true, selectedId: 9 },
    grants: [...supervisor, "IR_PROCESS"],
    respond(path) {
      if (path === "work/room-issues/9") return {
        work: resource({workId: 9, title: "Điều hòa hỏng", description: "Máy không làm lạnh", status: "OPEN"}),
        stage: "ROOM_ISSUE_REPORTED", canReadWorkflow: true, room: {code: "101"}, info: {kind: "BROKEN", objectName: "Điều hòa phòng 101"},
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
  await dialog.getByRole("button", {name: "Xác nhận báo cáo"}).click();
  const confirmation = page.getByRole("dialog", {name: "Xác nhận xử lý báo cáo"});
  await expect(confirmation).toContainText("Phòng 101");
  await expect(confirmation).toContainText("Đang chặn phòng");
  await expect(confirmation).not.toContainText("Hệ thống tự giao theo tầng");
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

test("Ordinary request details show the message below status and keep conflict resolution separate", async t => {
  const description = "Hỗ trợ đóng đồ phòng 101.\nBàn giao tại quầy lễ tân.";
  for (const conflict of [false, true]) {
    const page = await render(t, "work", {
      props: { onlyKind: "INTERNAL_REQUEST", detailOnly: true },
      hash: "#requests?tab=ordinary&id=9",
      role: "STOREKEEPER",
      grants: ["IR_VIEW", "IR_PROCESS"],
      respond(path) {
        if (path === "requests/9") return { request: { workId: 9, requestType: "GENERAL_INTERNAL_REQUEST" } };
        if (path === "work/9/related") return [];
        if (path === "work/9") return {
          work: resource({ kind: "INTERNAL_REQUEST", workId: 9, status: "SUBMITTED", title: "Hỗ trợ bàn giao", description, createdBy: 12, rowVersion: "v1" }),
          assignments: [], events: [],
          capabilities: { requestAssignmentConflict: conflict, canHandleRequest: true },
        };
      },
    });
    const dialog = page.getByRole("dialog", { name: "Hỗ trợ bàn giao" });
    await expect(dialog).toBeVisible();
    const message = dialog.locator(".status-actions + div p");
    await expect(message).toHaveJSProperty("textContent", description);
    await expect(message).toHaveCSS("white-space", "pre-wrap");
    await expect(dialog).not.toContainText(/#9|Lịch sử xử lý/);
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

test("Ordinary request inbox links show only the submitted message, including on narrow phones", async t => {
  const message = "Nhờ hỗ trợ phòng 101.\n" + "A".repeat(120);
  for (const [role, requestType, description, visible] of [
    ["HK_STAFF", "GENERAL_INTERNAL_REQUEST", message, true],
    ["OPERATION_MANAGER", "GENERAL_INTERNAL_REQUEST", message, true],
    ["HK_STAFF", "GENERAL_INTERNAL_REQUEST", "   ", false],
    ["STOREKEEPER", "CONSUMABLE_REFILL_REQUEST", message, false],
  ]) {
    const page = await render(t, "app", {
      role, grants: ["IR_VIEW"], hash: "#requests?tab=inbox&id=40",
      setup: p => p.setViewportSize({ width: 320, height: 740 }),
      respond(path) {
        if (path === "reusable-inventory/write-offs") return [];
        if (path === "requests/40") return {
          request: { workId: 40, requestType, title: "Hỗ trợ phòng", createdBy: role === "HK_STAFF" ? 9 : 12, status: "SUBMITTED" },
          description, actions: [], items: [], history: [],
        };
      },
    });
    const dialog = page.getByRole("dialog", { name: "Hỗ trợ phòng" });
    await expect(dialog, role).toBeVisible();
    await expect(dialog).not.toContainText("Đã kết thúc xử lý");
    await expect(dialog.locator(".request-meta")).toHaveCount(0);
    if (visible) {
      await expect(dialog.locator(".status-actions + div p")).toHaveJSProperty("textContent", message);
      await expect(dialog.getByText(message, { exact: true })).toHaveCount(1);
      assert.ok(await dialog.evaluate(el => el.scrollWidth <= el.clientWidth));
    } else {
      await expect(dialog).not.toContainText("Nội dung yêu cầu");
      await expect(dialog).not.toContainText(message);
    }
  }
});

test("Request popup shows completion only for completed requests and keeps available handler details", async t => {
  const finished = "Đã kết thúc xử lý";
  for (const [status, details, expected] of [
    ["IN_PROGRESS", { queueRole: "UNKNOWN", handlerUserId: 15, handlerName: "Lan" }, "Lan"],
    ["PENDING_STOREKEEPER", { queueRole: "STOREKEEPER", handlerUserId: 16, handlerName: "An" }, "Thủ kho · An"],
    ["REJECTED", {}, ""],
    ["CANCELLED", {}, ""],
    ["COMPLETED", {}, finished],
    ["CLOSED", {}, finished],
    ["FULFILLED", {}, finished],
  ]) {
    const structured = ["PENDING_STOREKEEPER", "FULFILLED"].includes(status);
    const page = await render(t, "requests", {
      role: "OPERATION_MANAGER", grants: ["IR_VIEW"], hash: "#requests?tab=inbox&id=40",
      respond(path) {
        if (path === "reusable-inventory/write-offs") return [];
        if (path === "requests/40") return {
          request: {
            workId: 40, title: "Đơn hỗ trợ", status, structured, ...details,
            requestType: structured ? "CONSUMABLE_REFILL_REQUEST" : "GENERAL_INTERNAL_REQUEST",
          },
          actions: [], items: [], history: [],
        };
      },
    });
    const dialog = page.getByRole("dialog", { name: "Đơn hỗ trợ" });
    await expect(dialog, status).toBeVisible();
    await expect(dialog.locator(".request-meta"), status).toHaveText(expected ? [expected] : []);
  }
});

test("Ordinary request links keep warehouse replenishment descriptions hidden", async t => {
  const request = { workId: 9, requestType: "WAREHOUSE_REPLENISHMENT_REQUEST", structured: true };
  const page = await render(t, "app", {
    role: "STOREKEEPER", grants: ["IR_VIEW"], hash: "#requests?tab=ordinary&id=9",
    respond(path) {
      if (path === "requests") return list([request]);
      if (path === "requests/9") return { request };
      if (path === "work/9/related") return [];
      if (path === "work/9") return {
        work: resource({ workId: 9, kind: "INTERNAL_REQUEST", title: "Bổ sung hàng", description: "Ghi chú kho", status: "SUBMITTED" }),
        assignments: [], events: [],
      };
    },
  });
  const dialog = page.getByRole("dialog", { name: "Bổ sung hàng" });
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toContainText(/Nội dung yêu cầu|Ghi chú kho/);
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
        events:[],
        handoverRequesterId:2,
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

for (const personal of [true, false]) {
  test(`Repair cleaning is marked in the ${personal ? "employee" : "supervisor"} list`, async t => {
    const row = {...room, isRoom:false, workId:91, kind:"REWORK", status:"PENDING_ACCEPTANCE",
      title:"Dọn lại phòng 101 sau bảo trì", afterRepair:true, assignee:"Nguyễn An"};
    const page = await render(t, personal ? "cleaning-personal" : "cleaning-queue", {
      ...(personal ? {role:"HK_STAFF", grants:["CLEANING_VIEW","CLEANING_EXECUTE"]} : {props:{revision:0,search:""}}),
      respond(path) {
        if (path === "work") return list([row]);
        if (path === "work/cleaning-queue") return queue([row]);
        if (path.endsWith("dispatch-board")) return emptyBoard;
      }
    });
    await page.setViewportSize({width:375,height:800});
    const entry = page.locator("tbody tr").filter({hasText:row.title});
    await expect(entry.getByText("Dọn dẹp lại",{exact:true})).toBeVisible();
    await expect(entry.getByText("Chờ nhận",{exact:true})).toBeVisible();
  });
}

test("Cleaning pagination follows the last card across phone sizes", async t => {
  const jobs = [301, 302, 303, 304].map(roomId => ({
    roomId, workId: roomId, kind: "CLEANING", status: "ASSIGNED",
    title: `Dọn phòng ${roomId}`, dueAt: "2026-12-28T05:00:00Z",
  }));
  const page = await render(t, "app", {
    hash: "#cleaning", role: "HK_STAFF", grants: ["CLEANING_VIEW", "CLEANING_EXECUTE"],
    respond: path => path === "work" ? list(jobs) : cleaningApi(path),
  });
  const cards = page.locator(".staff-work-list tbody tr");
  const pager = page.locator(".staff-work-list + .pager");
  await expect(cards).toHaveCount(jobs.length);
  await expect(pager).toContainText("Hiển thị 1–4 / 4");
  for (const [width, height] of [[390, 844], [320, 568], [375, 812], [600, 740]]) {
    await page.setViewportSize({ width, height });
    await pager.scrollIntoViewIfNeeded();
    const last = await cards.last().boundingBox();
    const bar = await pager.boundingBox();
    assert.ok(bar.y >= last.y + last.height,
      `${width}px: pager starts at ${bar.y}, last card ends at ${last.y + last.height}`);
  }
  await expect(page.locator(".cleaning-dispatch-board")).toContainText("Chưa có cặp tầng");
  await expect(page.locator(".cleaning-dispatch-board")).not.toContainText("Phòng trả được tự động");
});

test("Cleaning history uses branch time and compact task links and badges", async t => {
  const job = {
    workId: 754, kind: "CLEANING", title: "Dọn phòng 401", status: "PENDING_INSPECTION",
    completedAt: "2026-12-28T02:15:00", room: "401", performer: "Nguyễn An",
  };
  const page = await render(t, "app", {
    hash: "#cleaning?section=history", role: "HK_STAFF", grants: ["CLEANING_VIEW", "CLEANING_EXECUTE"],
    timezoneId: "UTC", setup: page => page.setViewportSize({ width: 390, height: 844 }),
    respond(path) {
      if (path === "work/housekeeping-history")
        return { date: "2026-12-28", timezone: "Asia/Ho_Chi_Minh", items: [job], total: 1 };
      if (path === "work/754/related")
        return [resource({workId: 755, kind: "REWORK", title: "Dọn lại phòng 401", status: "COMPLETED"})];
    },
  });
  const history = page.locator(".housekeeping-history");
  const title = history.locator("tbody a").first();
  await expect(title).toHaveText(job.title);
  await expect(title).toHaveAttribute("href", "#cleaning?kind=CLEANING&id=754");
  await expect(title).toHaveCSS("text-decoration-line", "none");
  await expect(title).toHaveCSS("color", await page.evaluate(() => getComputedStyle(document.body).color));
  await expect(history).not.toContainText("Asia/Ho_Chi_Minh");
  await expect(history).toContainText("28/12/2026 09:15");
  const badge = history.locator("td[data-label='Trạng thái'] .badge");
  await expect(badge).toHaveText("Chờ kiểm tra");
  assert.ok(await badge.evaluate(el => {
    const style = getComputedStyle(el);
    return el.offsetHeight <= Math.ceil(parseFloat(style.lineHeight) + parseFloat(style.paddingBlockStart) + parseFloat(style.paddingBlockEnd));
  }));
  await history.locator("summary").click();
  await expect(history.locator("details a")).toContainText("Dọn lại phòng 401");
  await expect(history).not.toContainText(/#754|#755/);
  assert.ok(await history.evaluate(el => el.scrollWidth <= el.clientWidth));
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
      timezoneId: "Asia/Ho_Chi_Minh",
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
          assignment.assignmentStatus = "COMPLETED";
          return resource(work);
        }
        return cleaningApi(path);
      },
    });
    const button = name => page.getByRole("button", { name, exact: true });
    const checks = page.getByRole("checkbox", { name: /^Đã kiểm tra / });
    const start = button("Bắt đầu");
    const prompt = "Bạn có chắc chắn muốn bắt đầu công việc dọn phòng không?";
    const popup = page.getByRole("dialog", { name: prompt, exact: true });
    const detail = page.locator("dialog.room-drawer");
    const deadline = kind === "REWORK" ? "20/12/2026 10:20" : "19/12/2026 10:20";
    const receivedAt = kind === "REWORK" ? "19/12/2026 09:50" : "09:50";
    async function expectAssignment(recipient) {
      await expect(detail.locator(".work-status + .cleaning-assignment > div")).toHaveText([
        `Hạn: ${deadline}`, `Người nhận: ${recipient}`,
      ]);
      await expect(detail).not.toContainText(/Chi nhánh A|Tầng 1|dự kiến|Người giao|Giám sát QA|Người nhận cũ|Dọn phòng sau khi trả phòng/);
    }
    await expect(detail).toBeVisible();
    await expectAssignment("Nguyễn An");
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
    await expectAssignment(`Nguyễn An · Giờ nhận: ${receivedAt}`);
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
      await expectAssignment(`Nguyễn An · Giờ nhận: ${receivedAt}`);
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
  const lines = ["Ga giường","Khăn tắm","Vỏ gối"].map((Name, ItemId) => ({ItemId,Name,Unit:"Cái",Purpose:"LINEN"}));
  lines.push({itemId:3,name:"Chăn",unit:"Cái",purpose:"LINEN"}, {itemId:4,name:"Sữa tắm",unit:"Chai",purpose:"CONSUMABLE"});
  const answers = [
    {ItemId:0,Actual:0,Checked:true,RecoveredDirty:0,RecoveredDamaged:0},
    {ItemId:1,Actual:0,Checked:true,RecoveredDirty:1,RecoveredDamaged:0},
    {ItemId:2,Actual:0,Checked:true},
    {itemId:3,actual:3,checked:true,recoveredDirty:2,recoveredDamaged:1},
    {itemId:4,actual:1,checked:true},
  ];
  const page = await render(t,"work",{props:workProps,hash:"#work?kind=CLEANING&id=9",
    respond:path => path === "work/9" ? {
      work:resource({workId:9,kind:"CLEANING",title:"Dọn phòng 101",status:"PENDING_INSPECTION"}),
      capabilities:{canRecordPaperInspection:true},
      context:{room:"101"},
      assignmentDetails:[{assignmentId:274,assignee:"Nguyễn An"}],
      events:[],
      completionReport:{eventType:"COMPLETE",content:{
        assignmentId:274,materials:{preview:{lines},answers},
      }},
    } : cleaningApi(path),
  });
  const report = page.locator(".cleaning-report-history");
  await expect(report.getByText("Phòng 101 · Nguyễn An", { exact:true })).toBeVisible();
  await expect(report).not.toContainText(/Phân công #|Lần thực hiện #|#274|#472/);
  await expect(report).toContainText("Báo cáo cũ chưa ghi thu hồi");
  await expect(report).not.toContainText("Ga giường");
  await expect(report).not.toContainText("Thu hồi bẩn");
  const linen = report.locator("table").filter({hasText:"Chăn"});
  await expect(linen.locator("th")).toHaveText(["Vật tư", "Đã kiểm tra", "Thay", "Thu hỏng"]);
  const towels = linen.getByRole("row").filter({hasText:"Khăn tắm"});
  await expect(towels.getByText("Đã thu về 1 Cái", {exact:true})).toBeVisible();
  await expect(towels.locator("td").nth(2)).toHaveText("0 Cái");
  await expect(towels.locator("td").nth(3)).toHaveText("0 Cái");
  await expect(linen.locator("tr").filter({hasText:"Chăn"}).locator("td")).toHaveText(["Chăn", "Đã kiểm tra", "3 Cái", "1 Cái"]);
  await expect(report.locator("table").filter({hasText:"Sữa tắm"}).locator("th")).toHaveText(["Vật tư", "Đã kiểm tra", "Thực tế"]);
});

test("Room linen history keeps the reference and shows replacements and damaged returns", async t => {
  const lines = [
    {itemId: 1, name: "Ga giường", purpose: "LINEN", unit: "Cái", actual: 2, checked: true, recoveredDirty: 2, recoveredDamaged: 0},
    {itemId: 2, name: "Sữa tắm", purpose: "CONSUMABLE", unit: "Chai", actual: 1, checked: true, reference: 2},
  ];
  const page = await render(t, "room-operational-detail", {
    props: {roomId: 1},
    respond: path => path === "rooms/1/operational-detail" ? {
      overview: {code: "101", turnoverNo: 2, operationalStatus: "AVAILABLE", readiness: "READY"},
      blocks: [], openIncidents: [], assets: [], assetEvents: [], workHistory: [], movements: [], events: [],
      reports: [{workEventId: 7, workId: 9, turnoverNo: 2, materials: {lines}}], workTotal: 1, pageSize: 25,
    } : undefined,
  });
  const linen = page.getByRole("table", {name: "Đồ vải"});
  await expect(linen.locator("th")).toHaveText(["Vật tư", "Tham chiếu khi báo cáo", "Đã kiểm tra", "Thay", "Thu hỏng"]);
  await expect(linen.locator("td")).toHaveText(["Ga giường", "Chưa có định mức", "Đã kiểm tra", "2 Cái", "0 Cái"]);
  await expect(page.getByRole("table", {name: "Vật tư tiêu hao"}).locator("td")).toHaveText(["Sữa tắm", "2 Chai", "Đã kiểm tra", "1 Chai"]);
});

test("Cleaning queue replaces stale forecasts with elapsed time only for overdue work", async t => {
  const job = {
    ...room, isRoom:false, workId:9, kind:"CLEANING", title:"Dọn phòng 106", status:"IN_PROGRESS",
    dueAt:"2026-12-21T08:14:00", workload:{remainingMinutes:0,expectedEndAt:"2026-12-28T05:37:00Z"},
  };
  const page = await render(t, "cleaning-queue", {
    props:{revision:0,search:""}, timezoneId:"UTC",
    setup: page => page.clock.setFixedTime(new Date("2026-12-28T05:37:00Z")),
    respond: () => ({...queue([
      job,
      {...job, roomId:2, workId:10, dueAt:"2026-12-28T06:00:00Z", workload:{remainingMinutes:20,expectedEndAt:"2026-12-28T05:57:00Z"}},
      {...job, roomId:3, workId:11, status:"PENDING_INSPECTION", workload:null},
      {...job, roomId:4, workId:12, dueAt:"2026-12-28T05:36:45Z", workload:null},
    ]),timeZone:"Asia/Ho_Chi_Minh"}),
  });
  const rows = page.locator("tbody tr");
  await expect(rows.nth(0)).toContainText("Quá hạn 6 ngày 21 giờ 23 phút");
  await expect(rows.nth(0)).not.toContainText(/Dự kiến xong|Tổng còn 0 phút/);
  await expect(rows.nth(1)).toContainText("Tổng còn 20 phút · Dự kiến xong 28/12/2026 12:57");
  await expect(rows.nth(2)).not.toContainText("Quá hạn");
  await expect(rows.nth(3)).toContainText("Quá hạn dưới 1 phút");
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
  await expect(page.getByText(/^Quá hạn \d+ ngày/)).toBeVisible();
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
  await expect(page.getByRole("link",{name:/Dọn lại 101/})).toHaveAttribute("href","#cleaning?kind=REWORK&id=9");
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

const transferRequest = {
  documentId: 42, documentNo: "DC-0042", kind: "TRANSFER_REQUEST", status: "PENDING_APPROVAL",
  branchId: 1, destinationBranchId: 2, createdBy: 8, creator: "Trần Bình",
  sourceWarehouse: "Kho Huế", destinationWarehouse: "Kho Đà Nẵng",
  reason: "Bổ sung khăn", createdAt: "2026-12-26T09:00:00Z", rowVersion: "transfer-v1",
};

function transferDetail(row, { canApprove = false, canCancel = false, shipped = 0 } = {}) {
  const { sourceWarehouse, destinationWarehouse, creator, ...document } = row;
  const approved = row.status === "APPROVED";
  const progress = [
    { lineId: 51, itemId: 71, name: "Khăn tắm", requestedQuantity: 10, approvedQuantity: approved ? 6 : null, shippedQuantity: shipped },
    { lineId: 52, itemId: 72, name: "Khăn mặt", requestedQuantity: 4, approvedQuantity: approved ? 0 : null, shippedQuantity: 0 },
  ].map(line => ({ ...line, receivedQuantity: line.shippedQuantity, pendingReconciliationQuantity: 0 }));
  return {
    document: resource(document),
    lines: progress.map(line => resource({
      lineId: line.lineId, itemId: line.itemId, requestedQty: line.requestedQuantity,
      actualQty: line.requestedQuantity, approvedQty: line.approvedQuantity,
    })),
    transfer: {
      sourceBranchId: row.branchId, destinationBranchId: row.destinationBranchId,
      workflowStatus: row.workflowStatus ?? row.status, canApprove, canReject: canApprove, canCancel, progress,
      children: shipped ? [resource({ documentId: 60, kind: "TRANSFER", status: "RECEIVED" })] : [],
    },
    inventory: {
      sourceWarehouse, destinationWarehouse, creator,
      // Older responses could still advertise TRANSFER after the last dispatch.
      derivations: shipped ? ["TRANSFER"] : [],
      lines: progress.map(line => ({
        lineId: line.lineId, name: line.name, unit: "cái",
        remaining: shipped ? { TRANSFER: line.approvedQuantity - line.shippedQuantity } : {},
      })),
    },
  };
}

test("OM transfer review lists independent pending requests at the issuing branch and opens the transfer decision", async t => {
  const grants = ["INVENTORY_VIEW", "TRANSFER_REQUEST_APPROVE"];
  const transfer = transferRequest;
  const pages = [];
  const page = await render(t, "app", {
    role: "OPERATION_MANAGER", grants: ["IR_VIEW", ...grants], hash: "#requests",
    respond(path, request, params) {
      if (path === "reusable-inventory/write-offs") return [{
        writeOffId: 42, name: "Ga hỏng", quantity: 1, status: "PENDING", createdBy: 8,
        createdAt: transfer.createdAt,
      }];
      if (path === "documents" && params.get("status") === "PENDING_APPROVAL") {
        const page = Number(params.get("page"));
        pages.push([params.get("branchId"), params.get("kind"), page]);
        const rows = page === 1 ? Array.from({ length: 100 }, (_, i) => ({
          ...transfer, documentId: 200 - i, branchId: 2, destinationBranchId: 1,
        })) : [
          { ...transfer, documentId: 44, createdBy: 9 },
          { ...transfer, documentId: 43, status: "APPROVED" },
          transfer,
        ];
        return { ...list(rows), page, total: 103 };
      }
      if (path === "documents/42") return transferDetail(transfer, { canApprove: true });
    },
  });
  await page.getByRole("button", { name: "Duyệt đơn" }).click();
  const rows = page.locator(".request-list tbody tr");
  await expect(rows).toHaveCount(2);
  assert.ok(pages.some(([branch, kind, page]) => branch === "1" && kind === "TRANSFER_REQUEST" && page === 2));
  await expect(rows.filter({ hasText: "Ga hỏng" })).toHaveCount(1);
  await page.getByRole("button", { name: "Bộ lọc" }).click();
  await page.getByLabel("Loại yêu cầu").selectOption("TRANSFER_REQUEST");
  await expect(rows).toHaveCount(1);
  for (const text of ["DC-0042", "Kho Huế → Kho Đà Nẵng", "Trần Bình", "Chờ duyệt", "Quản lý vận hành"]) {
    await expect(rows).toContainText(text);
  }
  const search = page.getByLabel("Tìm yêu cầu");
  await search.fill("không khớp");
  await expect(page.getByText("Không có đơn chờ duyệt trong phạm vi đã chọn.")).toBeVisible();
  await search.fill("bo sung khan");
  await rows.getByRole("button", { name: "Chi tiết" }).click({ timeout: 5000 });
  await expect(page).toHaveURL(/#documents\?kind=TRANSFER_REQUEST&id=42&transfer=1$/);
  await expect(page.getByRole("dialog").getByRole("button", { name: "Duyệt điều chuyển" })).toBeVisible();
});

test("Issuing OM opens a transfer notification and approves each requested quantity independently", async t => {
  const page = await render(t, "app", {
    role: "OPERATION_MANAGER", grants: ["INVENTORY_VIEW", "TRANSFER_REQUEST_APPROVE"], hash: "#notifications",
    respond(path) {
      if (path === "notifications") return list([{
        notificationId: 7, notificationType: "TRANSFER_SUBMIT", documentId: 42, title: "Đề nghị điều chuyển",
      }]);
      if (path === "documents") return list([transferRequest]);
      if (path === "documents/42") return transferDetail(transferRequest, { canApprove: true });
      if (path === "documents/42/actions/approve") return resource({ ...transferRequest, status: "APPROVED" });
    },
  });
  await page.getByRole("button", { name: "Xem", exact: true }).click({ timeout: 5000 });
  await expect(page).toHaveURL(/#documents\?kind=TRANSFER_REQUEST&id=42&transfer=1$/);
  const detail = page.getByRole("dialog");
  await expect(detail.getByRole("button", { name: "Duyệt điều chuyển" })).toBeVisible();
  await expect(detail.getByRole("button", { name: "Hủy đề nghị" })).toHaveCount(0);
  await detail.getByRole("button", { name: "Duyệt điều chuyển" }).click();
  const confirm = page.getByRole("dialog", { name: "Duyệt điều chuyển" });
  await confirm.getByRole("spinbutton", { name: /Khăn tắm/ }).fill("6");
  await confirm.getByRole("spinbutton", { name: /Khăn mặt/ }).fill("0");
  const [request] = await Promise.all([
    page.waitForRequest("**/documents/42/actions/approve", { timeout: 5000 }),
    confirm.getByRole("button", { name: "Xác nhận" }).click(),
  ]);
  assert.equal(request.method(), "POST");
  assert.equal(request.postDataJSON().rowVersion, transferRequest.rowVersion);
  assert.deepEqual(request.postDataJSON().approvedLines, [{ lineId: 51, quantity: 6 }, { lineId: 52, quantity: 0 }]);
});

test("Destination OM can cancel their transfer request with a reason when allowed", async t => {
  const ownRequest = { ...transferRequest, branchId: 2, destinationBranchId: 1, createdBy: 9, creator: "Nguyễn An" };
  const page = await render(t, "app", {
    role: "OPERATION_MANAGER", grants: ["INVENTORY_VIEW", "TRANSFER_REQUEST_CREATE"], hash: "#documents?transfer=1",
    respond(path) {
      if (path === "documents") return list([ownRequest]);
      if (path === "documents/transfer-catalog") return { warehouses: [], items: [], units: [], balances: [] };
      if (path === "documents/42") return transferDetail(ownRequest, { canCancel: true });
      if (path === "documents/42/actions/cancel") return resource({ ...ownRequest, status: "CANCELLED" });
    },
  });
  await page.getByRole("button", { name: "DC-0042" }).click({ timeout: 5000 });
  const detail = page.getByRole("dialog");
  await expect(detail.getByRole("button", { name: "Hủy đề nghị" })).toBeVisible();
  await expect(detail.getByRole("button", { name: "Duyệt điều chuyển" })).toHaveCount(0);
  await detail.getByRole("button", { name: "Hủy đề nghị" }).click();
  const confirm = page.getByRole("dialog", { name: "Hủy đề nghị" });
  const reason = confirm.getByRole("textbox", { name: "Lý do hủy" });
  await expect(reason).toHaveAttribute("required", "");
  await reason.fill("Kho nhận đã đủ khăn");
  const [request] = await Promise.all([
    page.waitForRequest("**/documents/42/actions/cancel", { timeout: 5000 }),
    confirm.getByRole("button", { name: "Xác nhận" }).click(),
  ]);
  assert.equal(request.method(), "POST");
  assert.equal(request.postDataJSON().reason, "Kho nhận đã đủ khăn");
  assert.equal(request.postDataJSON().rowVersion, ownRequest.rowVersion);
});

test("Storekeeper transfer history shows both warehouses and approved quantities and limits dispatch to the remaining amount", async t => {
  const complete = {
    ...transferRequest, documentNo: "7e57ad2e78014e4fa69ac95c157ebd22",
    status: "APPROVED", approvedBy: 7, workflowStatus: "COMPLETED",
  };
  const partial = { ...complete, documentId: 43, documentNo: "DC-0043", workflowStatus: "IN_TRANSIT" };
  const page = await render(t, "app", {
    role: "STOREKEEPER", grants: ["INVENTORY_VIEW", "STOCK_TRANSFER_POST"], hash: "#documents?transfer=1",
    respond(path, request, params) {
      if (path === "documents" && params.get("kind") === "TRANSFER_REQUEST") return list([complete, partial]);
      if (path === "documents/42") return transferDetail(complete, { shipped: 6 });
      if (path === "documents/43") return transferDetail(partial, { shipped: 2 });
    },
  });
  await page.getByRole("button", { name: "Lịch sử điều chuyển" }).click({ timeout: 5000 });
  const row = page.getByRole("row").filter({ hasText: "#42" });
  for (const label of ["Kho Huế", "Kho Đà Nẵng", "Trần Bình", "Hoàn thành"]) await expect(row).toContainText(label);
  await row.getByRole("button", { name: /#42/ }).click();
  const detail = page.getByRole("dialog");
  await expect(detail.getByText("Đề nghị: 10 · Được duyệt: 6")).toBeVisible();
  await expect(detail.getByText("Đề nghị: 4 · Được duyệt: 0")).toBeVisible();
  await expect(detail.getByRole("columnheader", { name: "Được duyệt" })).toBeVisible();
  await expect(detail.getByRole("row").filter({ hasText: "Khăn tắm" }).getByRole("cell"))
    .toHaveText(["Khăn tắm", "10", "6", "6", "6", "0"]);
  await expect(detail.getByRole("row").filter({ hasText: "Khăn mặt" }).getByRole("cell"))
    .toHaveText(["Khăn mặt", "4", "0", "0", "0", "0"]);
  await expect(detail.getByRole("button", { name: "Chuẩn bị xuất kho" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "DC-0043" }).click();
  await expect(detail).toContainText("Đang chuyển");
  await expect(detail.getByRole("row").filter({ hasText: "Khăn tắm" }).getByRole("cell"))
    .toHaveText(["Khăn tắm", "10", "6", "2", "2", "0"]);
  await detail.getByRole("button", { name: "Chuẩn bị xuất kho" }).click({ timeout: 5000 });
  const dispatch = page.getByRole("dialog", { name: "Chuẩn bị xuất kho" });
  await expect(dispatch.getByRole("spinbutton")).toHaveCount(1);
  await expect(dispatch.getByRole("spinbutton", { name: /Khăn tắm/ })).toHaveAttribute("max", "4");
});

test("OM transfer review requires inventory and approval grants independently of internal request access", async t => {
  for (const grants of [
    ["INVENTORY_VIEW", "TRANSFER_REQUEST_APPROVE"],
    ["IR_VIEW", "INVENTORY_VIEW"],
    ["IR_VIEW", "TRANSFER_REQUEST_APPROVE"],
  ]) {
    const transferOnly = !grants.includes("IR_VIEW");
    const calls = [];
    const page = await render(t, "app", {
      role: "OPERATION_MANAGER", grants, hash: transferOnly ? "#requests" : "#requests?tab=review",
      respond(path, request, params) {
        if (path === "documents") calls.push(params.get("kind"));
        if (path === "requests") calls.push(path);
        if (path === "reusable-inventory/write-offs") return [];
      },
    });
    await expect(page.getByRole("button", { name: "Duyệt đơn" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Không có đơn chờ duyệt trong phạm vi đã chọn.")).toBeVisible();
    assert.deepEqual(calls, transferOnly ? ["TRANSFER_REQUEST"] : ["requests"]);
  }
});

test("Request tabs explain the shift lock for visible actions and clear it when the shift starts", async t => {
  for (const { role, permissions, actions } of [
    { role: "HOUSEKEEPING_SUPERVISOR", permissions: ["IR_CREATE", "IR_PROCESS"], actions: ["Tạo đơn", "Duyệt đơn"] },
    { role: "HK_STAFF", permissions: ["IR_CREATE"], actions: ["Tạo đơn"] },
    { role: "HOUSEKEEPING_SUPERVISOR", permissions: ["IR_PROCESS"], actions: ["Duyệt đơn"] },
  ]) {
    let canOperate = false;
    const page = await render(t, "app", {
      role, hash: "#requests?tab=ordinary", grants: ["ATTENDANCE_RECORD", "IR_VIEW", ...permissions],
      setup: p => p.setViewportSize({ width: 320, height: 740 }),
      respond(path) {
        if (path === "workday/command-access") return { canOperate, block: canOperate ? null : { code: "ACTIVE_SHIFT_REQUIRED" } };
      },
    });
    const navigation = page.locator(".request-navigation");
    const hint = navigation.getByRole("note");
    const view = navigation.getByRole("button", { name: "Xem đơn" });
    await expect(view).toBeEnabled();
    await expect(navigation.getByRole("button")).toHaveCount(actions.length + 1);
    for (const name of actions) {
      const button = navigation.getByRole("button", { name });
      await expect(button).toBeDisabled();
      await expect(button).toHaveAccessibleDescription(/đang trong giờ ca/);
    }
    await expect(hint).toBeVisible();
    await expect(hint).toHaveText(`${actions.join(" và ")} chỉ mở trong ca làm việc tại chi nhánh này.`);
    const noteBox = await hint.boundingBox();
    const groupBox = await navigation.getByLabel("Nhóm đơn").boundingBox();
    assert.ok(noteBox.y + noteBox.height <= groupBox.y);
    assert.ok(await navigation.evaluate(el => el.scrollWidth <= el.clientWidth));

    canOperate = true;
    await page.evaluate(() => window.dispatchEvent(new Event("compact:shift-required")));
    await expect(hint).toBeHidden();
    for (const name of actions) await expect(navigation.getByRole("button", { name })).toBeEnabled();
  }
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
        status: "APPROVED", initial: true, handlerName: "Nguyễn Thanh Mai", handlerDepartment: "Kho vật tư", submission: [{ resource: "work", id: 42, documentId: 7 }],
      }]);
      if (path === "documents/7") return {
        document: resource({ documentId: 7, branchId: 1, createdBy: 9, kind: "MATERIAL_REQUEST", status: "APPROVED" }),
        history: { initial: true, lines: [] }, inventory: null, lines: [], fulfillment: [],
      };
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
  const requests = page.locator("tr.request-row");
  await expect(requests).toHaveCount(2);
  await expect(page.locator(".request-list th")).toHaveText(
    ["Đơn", "Người / bộ phận xử lý", "Ngày tạo", "Cập nhật", "Trạng thái", "Thao tác"]);
  const narrow = page.viewportSize();
  await page.setViewportSize({ width: 1280, height: 720 });
  const queue = await page.getByRole("button", { name: "Tất cả", exact: true }).boundingBox();
  const wide = await search.boundingBox();
  assert.ok(wide.width <= 300 && Math.abs(wide.y + wide.height / 2 - queue.y - queue.height / 2) < 4);
  await page.setViewportSize(narrow);
  await expect(requests.filter({ hasText: "Yêu cầu nội bộ" })).toBeVisible();
  const sent = requests.filter({ hasText: "Yêu cầu vật tư" });
  await expect(sent.locator('[data-label="Xử lý"]')).toHaveText("Kho vật tư - Nguyễn Thanh Mai");
  await expect(sent).toContainText("Chờ cấp đồ");
  await sent.getByRole("button", { name: "Chi tiết" }).click();
  const detail = page.getByRole("dialog", { name: "Yêu cầu vật tư", exact: true });
  await expect(detail.locator(".badge")).toHaveText("Chờ cấp đồ");
  await expect(detail.getByRole("button", { name: "Xác nhận cấp" })).toHaveCount(0);
  await page.evaluate(() => { location.hash = "#requests"; });
  await expect(sent).toBeVisible();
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
  const balance = page.locator('.held-stock td[data-label="Còn giữ"]').first();
  await expect(balance).toHaveText("9");
  assert.ok(await balance.evaluate(cell => cell.closest("tr").getBoundingClientRect().height <= 48));
  assert.equal(await page.locator(".personal-material-actions").evaluate(el => getComputedStyle(el).position), "sticky");
  assert.ok(await page.locator(".table-scroll:has(.held-stock)").first().evaluate(el => el.scrollWidth <= el.clientWidth));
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

test("Housekeeping material history hides warehouse creation even with a create link", async t => {
  const page = await render(t, "documents", {
    role: "HK_STAFF", grants: ["MR_VIEW", "MR_CREATE"],
    props: { materialOnly: true }, hash: "#documents?kind=MATERIAL_REQUEST&create=1",
    respond(path) {
      if (path === "workspace/options") return { departments: [], warehouses: [] };
    },
  });
  await expect(page.getByLabel("Tìm yêu cầu vật tư")).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Tạo chứng từ", exact: true, includeHidden: true })).toHaveCount(0);
  await expect(page.getByRole("dialog", { name: "Tạo chứng từ" })).toHaveCount(0);
});

test("Material requesters can use the request catalog without a warehouse creation button", async t => {
  const page = await render(t, "app", {
    role: "MAINTENANCE_STAFF", grants: ["IR_VIEW", "MR_VIEW", "MR_CREATE", "INVENTORY_VIEW"],
    hash: "#requests?tab=materials",
    respond(path) {
      if (path === "workspace/options") return { departments: [], warehouses: [] };
    },
  });
  await expect(page.getByLabel("Tìm yêu cầu vật tư")).toBeVisible();
  await expect(page.getByRole("button", { name: "+ Tạo chứng từ", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Tạo đơn", exact: true }).click();
  await page.getByRole("button", { name: "Tạo yêu cầu vật tư", exact: true }).click();
  await expect(page.locator('dialog select[name="departmentId"]')).toBeVisible();
});

test("Storekeepers can still create a warehouse receipt with the matching grant", async t => {
  const page = await render(t, "documents", {
    role: "STOREKEEPER", grants: ["INVENTORY_VIEW", "STOCK_RECEIPT_POST"],
    hash: "#documents?kind=RECEIPT",
    respond(path) {
      if (path === "workspace/options") return { departments: [], warehouses: [] };
    },
  });
  await page.getByRole("button", { name: "+ Tạo chứng từ", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Tạo chứng từ" })).toBeVisible();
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
  await expect(page.getByRole("button", { name: "+ Tạo chứng từ", exact: true, includeHidden: true })).toHaveCount(0);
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

test("13b · internal material requests give each fact its own column", async t=>{
  const base={kind:"MATERIAL_REQUEST",branchId:1,createdBy:9,requester:"Lê Mai",createdAt:"2026-12-31T03:28:00",floor:"Tầng 2",room:"201"};
  const rows=[
    {...base,documentId:575,status:"COMPLETED",workRequest:true,reason:"Yêu cầu vật tư bảo trì · Phòng 201"},
    {...base,documentId:574,status:"PENDING_APPROVAL",initial:false,shiftName:"Ca 2",reason:null,submittedAt:new Date(Date.now()-90*60000).toISOString()},
    {...base,documentId:573,status:"REJECTED",initial:true,room:null,floor:null,reason:"Đầu ca",rejectedBy:"Mai",rejectedAt:"2026-12-31T04:00:00",rejectionReason:"Hết hàng"},
  ];
  const respond=path=>path==="documents"?list(rows):path==="documents/material-history"?queue([]):undefined;
  for(const [screen,role,props] of [["inventory-documents","STOREKEEPER",{group:"fulfillment"}],["documents","MAINTENANCE_STAFF",{materialOnly:true}]]){
    const page=await render(t,screen,{role,grants:["MR_VIEW"],props,respond});
    await expect(page.locator("thead th")).toHaveText(["Mã chứng từ","Yêu cầu","Người gửi","Nội dung","Trạng thái","Ngày tạo","Thao tác"]);
    const cells=n=>page.locator("tbody tr").nth(n).locator("td");
    await expect(cells(0).nth(0)).toHaveText("#575");
    await expect(cells(0).nth(1)).toHaveText("Vật tư bảo trì");
    await expect(cells(0).nth(2)).toHaveText("Lê Mai");
    await expect(cells(0).nth(3)).toHaveText("Yêu cầu vật tư bảo trì · Phòng 201 · Tầng 2");
    await expect(cells(1).nth(3)).toHaveText("Ca 2 · Tầng 2 · Phòng 201");
    await expect(cells(1).nth(4)).toContainText(/Chờ 1 giờ 30 phút.*Hạn duyệt/);
    await expect(cells(2).nth(4)).toContainText(/Mai từ chối.*Hết hàng/);
  }
});

test("13c · the storekeeper opens internal requests on one list of requests and shift returns", async t=>{
  const doc={kind:"MATERIAL_REQUEST",branchId:1,createdBy:9,requester:"Lê Mai",status:"COMPLETED"};
  const docs=[{...doc,documentId:575,createdAt:"2026-12-31T03:00:00"},{...doc,documentId:570,createdAt:"2026-12-30T03:00:00"}];
  const back={userId:9,employee:"Lê Mai",assignmentId:15,shiftName:"Buồng phòng • sáng",workDate:"2026-12-30",quantity:2,confirmed:0,condition:"GOOD",canConfirm:true,createdAt:"2026-12-30T10:00:00"};
  const returns=[{...back,returnId:902,itemName:"Dầu gội"},{...back,returnId:901,itemName:"Khăn tắm"}];
  const page=await render(t,"app",{role:"STOREKEEPER",grants:["IR_VIEW","MR_VIEW","INVENTORY_VIEW","STOCK_RETURN_POST"],hash:"#requests",
    respond:path=>path==="documents"?list(docs):path==="supplies/returns"?returns:undefined});
  const codes=page.locator('td[data-label="Mã chứng từ"]');
  await expect(codes).toHaveText(["#575","TV-901","#570"]);
  await expect(page.locator('td[data-label="Nội dung"]').nth(1)).toHaveText("Trả cuối ca - Buồng phòng");
  await expect(page.getByText("Nhận trả vật tư từ nhân viên")).toHaveCount(0);
  await page.getByRole("combobox",{name:"Nhóm đơn"}).selectOption("inbox");
  await expect(page.getByLabel("Tìm yêu cầu")).toBeVisible();
  await page.getByRole("button",{name:"Xem đơn"}).click();
  await expect(codes).toHaveCount(3);
});

test("13d · the storekeeper finds staff returns under the stock document type Trả vật tư", async t=>{
  const back={userId:9,employee:"Lê Mai",assignmentId:null,shiftName:"Buồng phòng • chiều",workDate:"2027-01-01",quantity:2,confirmed:2,condition:"GOOD",canConfirm:false,createdAt:"2027-01-01T14:53:00"};
  const returns=[{...back,returnId:361,itemName:"Dầu gội"},{...back,returnId:360,itemName:"Vỏ gối"}];
  const page=await render(t,"inventory-documents",{role:"STOREKEEPER",grants:["INVENTORY_VIEW","STOCK_RETURN_POST"],props:{group:"transactions"},
    respond:path=>path==="documents"?list():path==="supplies/returns"?returns:undefined});
  await expect(page.locator("tbody tr")).toHaveCount(0);
  await page.getByRole("combobox",{name:"Loại chứng từ"}).selectOption("RETURN");
  await expect(page.locator("tbody td")).toHaveText(["TV-360","Trả cuối ca - Buồng phòngLê Mai","Đã nhận đủ",/01\/01\/2027/,"Chi tiết"]);
  await page.getByLabel("Tìm chứng từ").fill("vo goi");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button",{name:"Chi tiết"}).click();
  await expect(page.getByRole("dialog",{name:"Trả vật tư TV-360"}).locator("tbody tr")).toHaveCount(2);
  await page.getByRole("button",{name:"Đóng",exact:true}).click();
  await page.getByLabel("Tìm chứng từ").fill("");
  await page.getByRole("combobox",{name:"Loại chứng từ"}).selectOption("RECEIPT");
  await expect(page.locator("tbody tr")).toHaveCount(0);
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
