// Explicit CLASS C harness, launched by RoundABRealBrowser... after SQL target verification.
// Not discovered by npm test; never uses mocks or a default URL/credential.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";

const config=JSON.parse(readFileSync(process.argv[2],"utf8"));
const base=new URL(config.url);
assert.equal(base.hostname,"127.0.0.1");assert.equal(base.protocol,"http:");assert.ok(base.port);
const edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser=await chromium.launch({headless:true,...(existsSync(edge)?{executablePath:edge}:{})});
const checks=[],errors=[],pages={};let activePage;
const key=()=>crypto.randomUUID();
async function send(page,path,body,expected=200){
  const result=await page.evaluate(async({path,body})=>{
    const token=sessionStorage.getItem("hotelops.compact.session");
    const response=await fetch(`/api/v2/${path}`,{method:body===undefined?"GET":"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
    return {status:response.status,text:await response.text()};
  },{path,body});
  checks.push({path,method:body===undefined?"GET":"POST",expected,actual:result.status});
  assert.equal(result.status,expected,`${path}: ${result.text}`);
  return result.text?JSON.parse(result.text):null;
}
async function screenshot(page,name){await page.screenshot({path:join(config.root,name+".png"),fullPage:true});}
async function login(role){
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  // All traffic stays on this isolated host. There is no mocked API response.
  await context.route("**/*",route=>{const u=new URL(route.request().url());return u.origin===base.origin||["data:","blob:"].includes(u.protocol)?route.continue():route.abort();});
  const page=await context.newPage();activePage=page;page.on("pageerror",error=>errors.push(error.message));
  await page.goto(base.href);await page.locator('input[name="username"]').fill(config.people[role].username);
  await page.locator('input[name="password"]').fill(config.people[role].password);
  await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>!!sessionStorage.getItem("hotelops.compact.session"))).toBe(true);
  await expect(page.locator('input[name="username"]')).toHaveCount(0);pages[role]=page;return page;
}
async function workAction(page,id,action,extra={}){
  const detail=await send(page,`work/${id}`);
  return send(page,`work/${id}/actions/${action}`,{rowVersion:detail.work.fields.rowVersion,operationKey:key(),...extra});
}
async function inspect(page,id,result){
  const detail=await send(page,`work/${id}`);
  return send(page,`work/${id}/inspection-result`,{rowVersion:detail.work.fields.rowVersion,operationKey:key(),result,note:"Synthetic browser independent inspection",resolveFindings:true});
}
async function complete(page,id,mode){
  activePage=page;
  const preview=await send(page,`work/${id}/material-checklist`);
  await page.goto(`${base.href}#work?kind=${mode==="REWORK"?"REWORK":"CLEANING"}&id=${id}`);
  await page.getByRole("button", { name: "Gửi hoàn thành", exact: true }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  const form = page.locator("form.action-form");
  const next = form.getByRole("button", { name: "Tiếp tục", exact: true });
  await expect(form.getByRole("heading", { name: "Vật tư tiêu hao" })).toBeVisible();
  await expect(page.getByRole("dialog").locator("form.action-form")).toHaveCount(0);
  for (const row of preview.lines.filter(row => row.purpose === "CONSUMABLE")) {
    const actual = mode === "FIRST" && row.code === "DEMO-ITEM-2" ? 2 : 0;
    await form.getByLabel(`Thực tế ${row.name}`, { exact: true }).fill(String(actual));
    await form.getByLabel(`Đã kiểm tra ${row.name}`, { exact: true }).check();
  }
  await form.getByRole("heading", { name: "Vật tư tiêu hao" }).scrollIntoViewIfNeeded();
  await screenshot(page, `checklist-${mode}-mobile-top`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await next.click();

  await expect(form.getByRole("heading", { name: "Đồ vải" })).toBeVisible();
  const linen = form.getByRole("table", { name: "Đồ vải", exact: true });
  const linenRows = preview.lines.filter(row => row.purpose === "LINEN");
  if (mode === "FIRST") await form.getByRole("button", { name: "Thay đủ 1 combo", exact: true }).click();
  const expectedLinen = [];
  for (const row of linenRows) {
    const actual = row.code === "LIN-SHEET" ? 1 : mode === "FIRST" ? 2 : 0;
    const replaced = linen.getByRole("spinbutton", { name: `Thay ${row.name}`, exact: true });
    if (mode === "REWORK") await replaced.fill(String(actual));
    await expect(replaced).toHaveValue(String(actual));
    await expect(linen.getByRole("spinbutton", { name: `Thu hỏng ${row.name}`, exact: true })).toHaveValue("0");
    await expect(linen.getByLabel(`Đã kiểm tra ${row.name}`, { exact: true })).not.toBeChecked();
    expectedLinen.push({
      itemId: row.itemId, actual, checked: true, reason: null, recoveredDamaged: 0,
      recoveredDirty: mode === "REWORK" ? actual : 0,
      linenAction: mode === "FIRST" ? "FIRST" : actual ? "REPLACE" : null,
    });
  }
  await linen.locator("thead").getByRole("checkbox", { name: "Tích tất cả", exact: true }).check();
  await expect(linen.getByRole("checkbox", { name: /^Đã kiểm tra /, checked: true })).toHaveCount(linenRows.length);
  await linen.scrollIntoViewIfNeeded();
  await screenshot(page, `checklist-${mode}-mobile-recovery`);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await screenshot(page, `checklist-${mode}-desktop`);
  await page.setViewportSize({ width: 390, height: 844 });
  await next.click();

  await expect(form.getByRole("heading", { name: "Ảnh và gửi" })).toBeVisible();
  const submit = form.getByRole("button", { name: "Xác nhận hoàn thành", exact: true });
  await expect(submit).toBeDisabled();
  await form.locator('input[type="file"][multiple]').setInputFiles({name:"synthetic-room.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAQSURBVChTY/jPwPCfYRQAAAobAf8DJmCxAAAAAElFTkSuQmCC","base64")});
  await expect(submit).toBeEnabled();
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  const response=page.waitForResponse(r=>r.url().endsWith(`/work/${id}/actions/complete`)&&r.request().method()==="POST");
  await submit.click();
  const result=await response;checks.push({path:`work/${id}/actions/complete`,method:"UI_POST",expected:200,actual:result.status()});
  assert.equal(result.status(), 200, await result.text());
  const report = result.request().postDataJSON().materialReport;
  assert.deepEqual(report.lines.filter(line => linenRows.some(row => row.itemId === line.itemId)), expectedLinen);
  await page.setViewportSize({ width: 1440, height: 1000 });
}
try{
  const hk=await login("HK_STAFF"),keeper=await login("STOREKEEPER"),supervisor=await login("HOUSEKEEPING_SUPERVISOR"),om=await login("OPERATION_MANAGER");
  activePage=hk;await hk.goto(`${base.href}#my-materials`);
  await hk.getByRole("button",{name:"Yêu cầu vật tư đầu ca",exact:true}).click();
  const options=await send(hk,`requests/refill-options?branchId=${config.branch}&initial=true`);assert.equal(options.kit.lines.length,12);
  await expect(hk.getByRole("table",{name:"Vật tư cần cấp đầu ca"}).locator("tbody tr")).toHaveCount(12);
  await screenshot(hk,"initial-kit-desktop");
  const submitted=hk.waitForResponse(r=>r.url().endsWith("/requests/materials")&&r.request().method()==="POST");
  await hk.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();const initial=await submitted;assert.equal(initial.status(),200,await initial.text());
  const grouped=await initial.json();
  assert.equal(grouped.groups.length,1);
  assert.equal(grouped.receipts.length,1);
  const id=grouped.documentId;
  assert.equal(grouped.receipts[0].documentId,id);
  for(const action of ["approve","confirm-issue"]){
    const d=await send(keeper,`documents/${id}`);
    await send(keeper,`documents/${id}/actions/${action}`,{rowVersion:d.document.fields.rowVersion,operationKey:key()});
  }
  const handovers=await send(hk,`supplies/handovers?branchId=${config.branch}`);
  const issues=handovers.filter(row=>row.sourceDocumentId===id);
  assert.equal(issues.length,1);
  const issue=issues[0];
  assert.equal(issue.lines.length,12);
  await send(hk,`supplies/handovers/${issue.documentId}/receive`,{
    operationKey:key(),lines:issue.lines.map(line=>({lineId:line.lineId,quantity:line.outstanding}))
  });
  await hk.reload();await expect(hk.getByRole("heading",{name:"Vật tư của tôi",exact:true,level:1})).toBeVisible();await screenshot(hk,"holdings-desktop");
  await send(keeper,`work/${config.workId}/material-checklist`,undefined,403);
  const beforeStart=await hk.evaluate(async id=>{const r=await fetch(`/api/v2/work/${id}/material-checklist`,{headers:{Authorization:`Bearer ${sessionStorage.getItem("hotelops.compact.session")}`}});return r.status;},config.workId);assert.ok([400,409].includes(beforeStart));
  await workAction(hk,config.workId,"accept");await workAction(hk,config.workId,"start");await complete(hk,config.workId,"FIRST");
  await send(supervisor,`rooms/${config.roomId}/operational-detail`,undefined,403);
  await supervisor.goto(`${base.href}#work?kind=CLEANING&id=${config.workId}`);await expect(supervisor.getByText("Synthetic browser cleaning",{exact:true}).first()).toBeVisible();await screenshot(supervisor,"inspection-report-desktop");
  await inspect(supervisor,config.workId,"FAIL");
  // Dispatch validates the real parent/floor/duty on create. No SQL writes occur from this script.
  const created=await send(supervisor,"work",{branchId:config.branch,kind:"REWORK",title:"Synthetic browser rework",description:"Correct inspection findings",parentWorkId:config.workId,
    roomId:config.roomId,assigneeUserId:config.people.HK_STAFF.userId,durationMinutes:20});
  const rework=created.fields.workId;await workAction(hk,rework,"accept");await workAction(hk,rework,"start");await complete(hk,rework,"REWORK");await inspect(supervisor,config.workId,"PASS");
  activePage=om;await om.goto(`${base.href}#rooms?room=${config.roomId}`);
  for(const name of ["Tổng quan","Tài sản cố định","Đồ dùng bền","Đồ vải","Vật tư tiêu hao","Lịch sử"])await expect(om.getByRole("region",{name,exact:true})).toBeVisible();
  const detail=await send(om,`rooms/${config.roomId}/operational-detail`);assert.ok(detail.positions.some(p=>p.quantity>0&&p.categoryCode==="LINEN"));assert.equal(detail.roomConsumableInventoryAvailable,false);
  assert.ok(detail.reports.some(r=>r.workId===config.workId));assert.ok(detail.reports.some(r=>r.workId===rework));
  await screenshot(om,"om-room-desktop");await om.setViewportSize({width:390,height:844});
  if(await om.getByRole("button",{name:"Đóng điều hướng",exact:true}).isVisible())await om.getByRole("button",{name:"Đóng điều hướng",exact:true}).click();
  await om.waitForTimeout(350);await screenshot(om,"om-room-mobile");
  await om.screenshot({path:join(config.root,"om-room-mobile-top.png")});
  const linenSection=om.getByRole("region",{name:"Đồ vải",exact:true});await linenSection.scrollIntoViewIfNeeded();
  await linenSection.locator(".table-scroll").evaluateAll(rows=>rows.forEach(row=>row.scrollLeft=row.scrollWidth));
  await om.screenshot({path:join(config.root,"om-room-mobile-actual.png")});
  assert.ok(await om.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await om.getByRole("button",{name:"← Danh sách phòng",exact:true}).click();await om.getByPlaceholder("Số phòng…").fill(config.roomCode);
  await expect(om.getByText(config.roomCode,{exact:true}).first()).toBeVisible();
  activePage=hk;await hk.goto(`${base.href}#my-materials`);await hk.getByRole("button",{name:"Kết thúc ca",exact:true}).click();
  const ending=hk.waitForResponse(r=>r.url().endsWith(`/workday/assignments/${config.dutyId}/end`)&&r.request().method()==="POST");
  await hk.getByRole("dialog",{name:"Kết thúc ca",exact:true}).getByRole("button",{name:/Xác nhận/}).click();
  await hk.getByRole("dialog",{name:"Xác nhận kết thúc ca",exact:true}).getByRole("button",{name:/Xác nhận/}).click();
  const ended=await ending;assert.equal(ended.status(),200,await ended.text());await screenshot(hk,"manual-end-desktop");
  assert.deepEqual(errors,[]);console.log(`REAL_BROWSER_CHECKS=${checks.length}`);
}catch(error){if(activePage)await screenshot(activePage,"failure").catch(()=>{});throw error;}
finally{writeFileSync(join(config.root,"browser-checks.json"),JSON.stringify({checks,errors},null,2));await browser.close();}
