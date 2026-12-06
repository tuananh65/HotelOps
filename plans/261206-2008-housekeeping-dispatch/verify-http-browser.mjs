import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../frontend/package.json',import.meta.url));
const {chromium,expect:baseExpect}=require('@playwright/test');
const expect=baseExpect.configure({timeout:30000});
const dir='artifacts/housekeeping-dispatch-20261206';
const fixture=JSON.parse((await readFile(`${dir}/http-fixture-private.json`,'utf8')).replace(/^\uFEFF/,''));
assert.equal(fixture.database,'HotelOpsCompactDispatchTest20261206200803');
const report={database:fixture.database,at:new Date().toISOString(),checks:[],limits:'Real API and browser with isolated SQL-issued sessions. Password login not exercised.'};
const root='http://127.0.0.1:5081/api/v2';
const om='OPERATION_MANAGER',supervisor='HOUSEKEEPING_SUPERVISOR',staff='HK_STAFF',reception='RECEPTION';
const branch=fixture.branchId;
async function api(role,path,body,expected=200,method=body===undefined?'GET':'POST'){
  const response=await fetch(`${root}/${path}`,{signal:AbortSignal.timeout(60000),method,headers:{...(role?{Authorization:`Bearer ${fixture.roles[role].token}`}:{}) ,...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
  const data=await response.json().catch(()=>null);
  assert.equal(response.status,expected,`${path}: ${response.status} ${data?.title??JSON.stringify(data)}`);
  return data;
}
const key=()=>crypto.randomUUID();
let browser;
try{
  await api(null,`work/cleaning-dispatch-board?branchId=${branch}`,undefined,401);
  await api(staff,`work/cleaning-dispatch-board?branchId=${branch}`,undefined,403);
  await api(staff,`workday/floor-pairs?branchId=${branch}`,undefined,403);
  const pairs=(await api(om,`workday/floor-pairs?branchId=${branch}`)).floorPairs;
  assert.ok(pairs.length>=2);const pair=pairs[0];
  const now=new Date();
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:fixture.timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
  const date=`${parts.year}-${parts.month}-${parts.day}`,minute=Number(parts.hour)*60+Number(parts.minute);
  let configuration=await api(om,`workday/configuration?branchId=${branch}`);
  const predecessor=configuration.shifts.filter(s=>s.roleCode===staff&&s.isActive&&s.endMinute<1440&&s.endMinute-60<=minute).sort((a,b)=>b.endMinute-a.endMinute)[0];
  assert.ok(predecessor,'Current time must permit a successive same-day test shift');
  let hkShift=configuration.shifts.find(s=>s.roleCode===staff&&s.startMinute===predecessor.endMinute-60&&s.endMinute===1440&&s.isActive);
  if(!hkShift){
    const created=await api(om,'workday/shifts',{branchId:branch,departmentId:predecessor.departmentId,roleId:predecessor.roleId,name:`HTTP dispatch ${Date.now()}`,startMinute:predecessor.endMinute-60,endMinute:1440,capacity:50,isActive:true,operationKey:key(),previousShiftId:predecessor.shiftId});
    hkShift=created.fields;
  }
  configuration=await api(om,`workday/configuration?branchId=${branch}`);
  for(const role of [supervisor,staff,reception]){
    let shift=role===staff?configuration.shifts.find(s=>s.shiftId===hkShift.shiftId):configuration.shifts.find(s=>s.roleCode===role&&s.isActive&&s.startMinute<=minute&&s.endMinute>minute);
    assert.ok(shift,`Current shift for ${role}`);
    let candidates=await api(om,`workday/candidates/batch?shiftId=${shift.shiftId}&dates=${date}`);
    if(candidates.slots.some(slot=>slot.remaining<1)){
      // Repeated acceptance runs share only this isolated clone. Preserve shift hours/history.
      await api(om,`workday/shifts/${shift.shiftId}`,{...shift,branchId:branch,capacity:50,operationKey:key()},200,'PUT');
      configuration=await api(om,`workday/configuration?branchId=${branch}`);
      shift=configuration.shifts.find(s=>s.shiftId===shift.shiftId);
      candidates=await api(om,`workday/candidates/batch?shiftId=${shift.shiftId}&dates=${date}`);
    }
    const person=candidates.users.find(u=>u.userId===fixture.roles[role].userId);
    assert.ok(person,`Fixture ${role} eligible for scheduling`);
    await api(om,'workday/assignments/batch',{shiftId:shift.shiftId,userIds:[person.userId],workDates:[date],rowVersion:shift.rowVersion,operationKey:key(),holidaysAcknowledged:true,hoursAcknowledgements:{[person.userId]:person.hoursToken},floorAssignments:role===staff?[{userId:person.userId,workDate:date,firstFloorLocationId:pair.firstFloorLocationId,secondFloorLocationId:pair.secondFloorLocationId}]:[]});
  }
  await api(om,`workday?branchId=${branch}&date=${date}`);
  report.checks.push('Real HTTP: create successive HK shift, assign canonical floor pair, synchronize current attendance');
  const rooms=await api(reception,`rooms?branchId=${branch}`);
  let room=rooms.find(r=>pair.floors.some(f=>f.locationId===r.locationId)&&r.operationalStatus==='READY'&&r.readiness==='READY');
  assert.ok(room,'A ready room in selected floor pair');
  for(const command of ['reserve','check-in','check-out']){
    room=(await api(reception,`rooms/${room.roomId}/actions/${command}`,{rowVersion:room.rowVersion,operationKey:key(),reason:'Isolated FinalDB HTTP acceptance'})).room.fields;
  }
  const candidates=await api(supervisor,`work/cleaning-dispatch?branchId=${branch}&roomId=${room.roomId}&durationMinutes=30`);
  assert.ok(candidates.candidates.some(c=>c.userId===fixture.roles[staff].userId));
  const candidate=candidates.candidates.find(c=>c.userId===fixture.roles[staff].userId);
  assert.equal(new Date(candidate.expectedEndAt)-new Date(candidate.expectedStartAt),30*60000);
  const personal=await api(staff,`work/cleaning-dispatch-board?branchId=${branch}&personal=true`);
  assert.equal(personal.groups.length,1);assert.ok(personal.groups[0].staff.every(s=>s.userId===fixture.roles[staff].userId));
  assert.ok(personal.groups[0].waitingRooms.some(r=>r.roomId===room.roomId));
  report.checks.push('Real HTTP: checkout enters floor queue; eligible candidates and personal branch/staff isolation');
  browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true});
  const errors=[];
  const context=await browser.newContext({viewport:{width:1366,height:900}});
  await context.addInitScript(token=>sessionStorage.setItem('hotelops.compact.session',token),fixture.roles[supervisor].token);
  const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5173/#work');
  const board=page.getByRole('region',{name:'Điều phối theo cặp tầng'});
  await expect(board).toBeVisible();
  const item=board.locator('li').filter({has:page.getByText(`Phòng ${room.code}`,{exact:true})});
  await item.getByRole('button',{name:'Giao phòng',exact:true}).click();
  const fields=page.getByRole('region',{name:'Chọn nhân viên theo thời lượng'});
  await expect(fields).toBeVisible();
  const select=fields.getByRole('combobox');
  await expect(select.locator(`option[value="${fixture.roles[staff].userId}"]`)).toBeAttached();
  await select.selectOption(String(fixture.roles[staff].userId));
  const request=page.waitForResponse(r=>r.url().includes('/work/cleaning-dispatch?')&&r.url().includes('durationMinutes=20'));
  await fields.getByRole('radio',{name:'20 phút'}).check();
  assert.equal((await request).status(),200);
  await expect(select).toHaveValue('');
  await expect(select.locator(`option[value="${fixture.roles[staff].userId}"]`)).toBeAttached();
  await select.selectOption(String(fixture.roles[staff].userId));
  await expect(fields.getByRole('status')).toContainText('Bắt đầu dự kiến');
  await page.screenshot({path:`${dir}/supervisor-dispatch.png`,fullPage:true});
  await page.setViewportSize({width:390,height:844});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1),false,'Mobile page horizontal overflow');
  await page.screenshot({path:`${dir}/supervisor-dispatch-mobile.png`,fullPage:true});
  report.checks.push('Real browser: floor queue opens dispatch form; duration refetches API and clears previous selection; expected times visible; mobile no page overflow');
  const saving=page.waitForResponse(r=>r.request().method()==='POST'&&r.url().endsWith('/api/v2/work'));
  await page.getByRole('button',{name:'Tạo công việc',exact:true}).click();
  const saved=await saving;
  const savedBody=await saved.json();
  assert.equal(saved.status(),200,JSON.stringify(savedBody));
  const work=savedBody.fields;
  assert.equal(new Date(work.dueAt)-new Date(work.plannedStartAt),20*60000);
  const after=await api(staff,`work/cleaning-dispatch-board?branchId=${branch}&personal=true`);
  assert.equal(after.nextWorkId,work.workId);
  assert.ok(after.groups.every(g=>g.waitingRooms.every(r=>r.roomId!==room.roomId)));
  report.checks.push('Real browser submit: saved 20-minute dispatch; assigned room leaves common queue and appears as staff next work');
  await context.close();
  const staffContext=await browser.newContext({viewport:{width:1366,height:900}});
  await staffContext.addInitScript(token=>sessionStorage.setItem('hotelops.compact.session',token),fixture.roles[staff].token);
  const staffPage=await staffContext.newPage();staffPage.on('pageerror',e=>errors.push(e.message));
  await staffPage.goto('http://127.0.0.1:5173/#cleaning');
  const ownBoard=staffPage.getByRole('region',{name:'Phòng chờ của tầng phụ trách'});
  await expect(ownBoard).toBeVisible();
  await expect(ownBoard.getByRole('heading',{name:'Đang thực hiện',exact:true})).toBeVisible();
  await expect(ownBoard.getByRole('heading',{name:'Công việc tiếp theo',exact:true})).toBeVisible();
  await expect(ownBoard.getByRole('button',{name:'Giao phòng',exact:true})).toHaveCount(0);
  await staffPage.screenshot({path:`${dir}/staff-personal.png`,fullPage:true});
  assert.deepEqual(errors,[]);await staffContext.close();
  report.checks.push('Real browser: staff current/next panels and read-only own-floor waiting queue; no JS exceptions');
  report.status='PASS';console.log(JSON.stringify(report,null,2));
}catch(error){report.status='FAIL';report.error=error.message;throw error;}
finally{await browser?.close();await writeFile(`${dir}/http-browser-results.json`,JSON.stringify(report,null,2));}
