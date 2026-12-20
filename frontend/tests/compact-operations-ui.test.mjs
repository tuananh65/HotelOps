import { test, before, after } from "node:test";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";
import assert from "node:assert/strict";
import { calendarDate, displayTime, instant } from "../src/compact/date-display.ts";

test("16 · preserve calendar dates, UTC offsets and audit seconds",()=>{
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
async function render(t, component, { props = {}, role = "HOUSEKEEPING_SUPERVISOR", grants = supervisor, hash = "", respond, setup } = {}) {
  const bundle = await build({
    write: false, bundle: true, format: "iife", platform: "browser", jsx: "automatic",
    outdir: "out",
    external: ["/login-background.jpeg"],
    define: { "import.meta.env": "{}" },
    loader: { ".css": component === "app" ? "css" : "empty", ".png": "empty", ".jpg": "empty" },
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
          contents: "export const useNotificationRealtime=()=>({count:0});",
        }));
      },
    }],
  });
  const page = await browser.newPage();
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

for (const width of [320, 390]) {
  test(`HK staff opens cleaning completion as a three-step page at ${width}px`, async t => {
    const kind = width === 320 ? "REWORK" : "CLEANING";
    const hash = `#cleaning?kind=${kind}&id=71`;
    const work = {
      workId: 71, kind, title: "Dọn phòng 101", branchId: 1, roomId: 1,
      status: "IN_PROGRESS", rowVersion: "v1", actualStartAt: "2026-12-19T02:50:00Z",
    };
    const assignment = { assignmentId: 15, assigneeUserId: 9, assignmentStatus: "ACTIVE", acceptedAt: work.actualStartAt };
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
      respond: path => {
        if (path === "workday/command-access") return { canOperate: true };
        if (path === "workday") return {
          today: "2026-12-19", currentMinute: 600,
          shifts: [{ shiftId: 1, roleCode: "HK_STAFF", startMinute: 360, endMinute: 840 }],
          active: { shiftId: 1, assignmentId: 12, name: "Ca sáng", status: "WORKING", workDate: "2026-12-19", canEnd: false },
        };
        if (path === "work") return list([work]);
        if (path === "work/71") return {
          work: resource(work), assignments: [resource(assignment)],
          context: { branch: "Chi nhánh A", floor: "Tầng 1", room: "101" },
        };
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
    const open = button("Gửi hoàn thành");
    await expect(open).toBeVisible();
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
      for (const line of lines) {
        await page.getByLabel(`Đã kiểm tra ${line.name}`, { exact: true }).check();
      }
    };
    await expectStep("Vật tư tiêu hao", consumables);
    for (const name of ["Tăng Dầu gội", "Giảm Dầu gội"]) {
      const bounds = await button(name).boundingBox();
      assert.ok(bounds.width >= 44 && bounds.height >= 44, name);
    }
    await button("Tiếp tục").click();
    await expectStep("Đồ vải", linen);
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

test("11 · choosing the keeper unlocks one submission and replaces the form with linked receipts",async t=>{
  let count=0;
  const page=await render(t,"personal-material-request",{role:"HK_STAFF",grants:["IR_CREATE","MR_CREATE"],props:{initial:true},
    setup:page=>page.evaluate(()=>{window.props.saved=()=>{};window.props.close=()=>{};}),
    respond:path=>{
      if(path==="requests/refill-options")return {branchId:1,assignmentId:12,warehouseId:2,workDate:"2026-12-18",shiftName:"Ca sáng",
        kit:{lines:[{section:"LINEN",itemId:1,name:"Ga",quantity:1},{section:"TOOLS",itemId:2,name:"Cây lau",quantity:1}]},
        coordination:{linenRecipients:[{userId:8,fullName:"Thủ kho An"}]}};
      if(path==="requests/materials"){
        count++;
        return {groups:[{purpose:"PERSONAL",resource:"document",id:7},{purpose:"LINEN",resource:"work",id:6,documentId:9}],
          receipts:[7,9].map(documentId=>({documentId,documentNo:"MR-"+documentId,status:"PENDING_APPROVAL"}))};
      }
    }});
  const submit=page.getByText("Gửi yêu cầu",{exact:true});
  await expect(submit).toBeDisabled();
  await expect(page.getByText(/tại ô Người nhận/)).toBeVisible();
  await page.locator("select").selectOption("8");
  await submit.evaluate(button=>{button.click();button.click();});
  await expect(page.getByText("MR-7")).toBeVisible();
  await expect(page.getByText("Chờ duyệt")).toHaveCount(2);
  await expect(page.getByRole("link",{name:"Xem phiếu"}).last()).toHaveAttribute("href",/#requests.*&id=9$/);
  await expect(submit).toHaveCount(0);
  assert.equal(count,1);
});

test("12 · work history translates supervisor events and names the actor", async t=>{
  const page=await render(t,"work",{props:workProps,hash:"#work?kind=CLEANING&id=9",
    respond:path=>path==="work/9"?{work:resource({workId:9,kind:"CLEANING",status:"ASSIGNED",roomId:1}),
      events:[resource({eventType:"SUPERVISOR_HANDOVER_REQUESTED",actor:"Thảo",actorUserId:427})]}:cleaningApi(path)});
  await expect(page.locator(".history").last()).toContainText(/Đã đề nghị giám sát tiếp nhận bàn giao.*Thảo/);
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

test("17 · header shows branch on desktop, collapsed navigation and mobile without adding selection",async t=>{
  const page=await render(t,"app",{role:"STOREKEEPER",grants:["MR_VIEW","INVENTORY_VIEW"],hash:"#requests?tab=materials",
    setup:page=>page.evaluate(()=>{window.session.profile.branches[0].code="CN01";}),
    respond:path=>path==="documents"?list():undefined});
  const current=page.locator("header.topbar .topbar-branch");
  await expect(current).toHaveText("Chi nhánh A · CN01");
  await page.getByRole("button",{name:"Thu gọn điều hướng"}).click({timeout:3000});
  await expect(current).toBeVisible();
  await page.setViewportSize({width:375,height:760});
  await expect(current).toBeInViewport();
  await expect(page.getByRole("button",{name:"Đổi khách sạn"})).toHaveCount(0);
  assert.ok(await current.evaluate(el=>el.getBoundingClientRect().right<=innerWidth));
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
