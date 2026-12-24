// Explicit CLASS C entry point launched only after exact SQL fixture verification.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { chromium, expect } from "@playwright/test";
const config=JSON.parse(readFileSync(process.argv[2],"utf8")),base=new URL(config.url);
assert.equal(base.hostname,"127.0.0.1");assert.equal(base.protocol,"http:");assert.ok(base.port);
const edge="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const browser=await chromium.launch({headless:true,...(existsSync(edge)?{executablePath:edge}:{})});
const checks=[],errors=[];let activePage,requestId;
async function send(page,path,body,expected=200){
  const result=await page.evaluate(async({path,body})=>{
    const response=await fetch(`/api/v2/${path}`,{method:body===undefined?"GET":"POST",headers:{Authorization:`Bearer ${sessionStorage.getItem("hotelops.compact.session")}`,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
    return {status:response.status,text:await response.text()};
  },{path,body});
  checks.push({path,method:body===undefined?"GET":"POST",expected,actual:result.status});assert.equal(result.status,expected,`${path}: ${result.text}`);return result.text?JSON.parse(result.text):null;
}
async function login(role){
  const context=await browser.newContext({viewport:{width:1440,height:1000}});
  await context.route("**/*",route=>{const u=new URL(route.request().url());return u.origin===base.origin||["data:","blob:"].includes(u.protocol)?route.continue():route.abort();});
  const page=await context.newPage();activePage=page;page.on("pageerror",e=>errors.push(e.message));
  await page.goto(base.href);await page.locator('input[name="username"]').fill(config.people[role].username);await page.locator('input[name="password"]').fill(config.people[role].password);
  const response=page.waitForResponse(r=>r.url().endsWith("/api/v2/auth/login")&&r.request().method()==="POST");
  await page.getByRole("button",{name:"Đăng nhập",exact:true}).click();const loggedIn=await response;
  assert.equal(loggedIn.status(),200,`Login ${role} returned ${loggedIn.status()}`);
  await expect.poll(()=>page.evaluate(()=>!!sessionStorage.getItem("hotelops.compact.session")),{timeout:30000}).toBe(true);return page;
}
async function submitUi(page,button,url){
  const pending=page.waitForResponse(r=>r.url().endsWith(url)&&r.request().method()==="POST");await button.click();const response=await pending;
  checks.push({path:url,method:"UI_POST",expected:200,actual:response.status()});assert.equal(response.status(),200,await response.text());return response.json();
}
try{
  const keeper=await login("STOREKEEPER"),om=await login("OPERATION_MANAGER"),hk=await login("HK_STAFF");activePage=keeper;
  const unauth=await keeper.evaluate(async()=> (await fetch('/api/v2/requests?branchId=1')).status);assert.equal(unauth,401);checks.push({path:"requests",method:"NO_SESSION",actual:unauth,expected:401});
  const denied={branchId:config.branch,warehouseId:config.warehouse,items:[{itemId:config.itemId,quantity:10}],reason:"Browser authorization",supplierName:"Browser supplier",requirementKey:crypto.randomUUID(),operationKey:crypto.randomUUID()};
  await send(om,"requests/replenishments",denied,403);await send(hk,"requests/replenishments",denied,403);
  await keeper.goto(`${base.href}#requests?tab=inbox`);
  await keeper.getByRole("button",{name:"Tạo đơn",exact:true}).click();
  await keeper.getByRole("button",{name:"Tạo bổ sung hàng cho kho",exact:true}).click();
  const create=keeper.getByRole("dialog",{name:"Yêu cầu bổ sung hàng cho kho",exact:true});
  await create.getByLabel("Kho nhận",{exact:true}).selectOption(String(config.warehouse));
  await create.getByLabel("Nhà cung cấp / nguồn hàng",{exact:true}).fill("Browser supplier");
  await create.getByRole("checkbox",{name:`Chọn ${config.itemName}`,exact:true}).check();await create.getByRole("spinbutton",{name:`Số lượng ${config.itemName}`,exact:true}).fill("10");
  await create.getByLabel("Lý do yêu cầu",{exact:true}).fill("Synthetic browser supplier delivery");
  const candidates=await send(keeper,`requests/replenishments/similar?branchId=${config.branch}&warehouseId=${config.warehouse}&itemIds=${config.itemId}`);
  const choice=create.getByLabel("Cách xử lý nhu cầu",{exact:true});if(candidates.length){await expect(choice).toBeVisible();await choice.selectOption("independent");await create.getByLabel("Lý do đây là nhu cầu độc lập",{exact:true}).fill("Separate browser fixture requirement");}
  await keeper.setViewportSize({width:390,height:844});await keeper.screenshot({path:join(config.root,"bf04-create-mobile.png"),fullPage:true});assert.ok(await keeper.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await keeper.setViewportSize({width:1440,height:1000});
  const created=await submitUi(keeper,create.getByRole("button",{name:"Gửi yêu cầu",exact:true}),"/requests/replenishments");requestId=created.request.workId;
  assert.equal(created.request.status,"PENDING_STOREKEEPER");assert.equal(created.replenishment.version,"BF04/1");assert.equal(created.items[0].approvedQuantity,null);
  await keeper.goto(`${base.href}#requests?tab=inbox&id=${requestId}`);
  await keeper.getByRole("button",{name:"Cập nhật kế hoạch giao hàng",exact:true}).click();
  const plan=keeper.getByRole("dialog",{name:"Cập nhật kế hoạch giao hàng",exact:true});await plan.getByLabel("Ngày dự kiến giao",{exact:true}).fill("2026-12-31");
  const planned=await submitUi(keeper,plan.getByRole("button",{name:"Xác nhận",exact:true}),`/requests/${requestId}/delivery-plan`);assert.equal(planned.request.status,"PENDING_RECEIPT");
  const omRead=await send(om,`requests/${requestId}`);assert.deepEqual(omRead.actions,[]);
  await send(om,`requests/${requestId}/actions/approve`,{rowVersion:planned.request.rowVersion,operationKey:crypto.randomUUID()},403);
  await send(om,`requests/${requestId}/delivery-plan`,{rowVersion:planned.request.rowVersion,operationKey:crypto.randomUUID(),supplierName:"Browser supplier",expectedOn:"2026-12-31",items:denied.items},403);
  const receipts=[];let received=0;
  for(const [quantity,condition] of [[2,"DAMAGED"],[3,"GOOD"],[4,"GOOD"],[3,"GOOD"]]){
    await keeper.getByRole("button",{name:"Ghi nhận hàng thực nhận",exact:true}).click();const form=keeper.getByRole("dialog",{name:"Kiểm hàng và ghi nhận thực nhận",exact:true});
    const reference="AC-"+crypto.randomUUID();await form.getByLabel("Mã chuyến giao của nhà cung cấp",{exact:true}).fill(reference);
    await form.getByLabel(`Lượng giao ${config.itemName}`,{exact:true}).fill(String(quantity));await form.getByLabel(`Tình trạng ${config.itemName}`,{exact:true}).selectOption(condition);
    await form.getByLabel(`Lượng chấp nhận ${config.itemName}`,{exact:true}).fill(condition==="GOOD"?String(quantity):"0");
    if(condition!=="GOOD")await form.getByLabel(`Lý do kiểm hàng ${config.itemName}`,{exact:true}).fill("Damaged supplier goods rejected");
    await keeper.screenshot({path:join(config.root,`bf04-delivery-${receipts.length}-${condition}.png`),fullPage:true});
    const result=await submitUi(keeper,form.getByRole("button",{name:"Xác nhận kiểm hàng",exact:true}),`/requests/${requestId}/receive`);
    if(condition==="GOOD")received+=quantity;assert.equal(result.items[0].receivedQuantity,received);assert.equal(result.items[0].requestedQuantity,10);
    const last=result.replenishment.deliveries.at(-1);if(condition==="GOOD")receipts.push(last.receiptId);else assert.equal(last.receiptId,null);
    assert.equal(result.request.status,received===10?"FULFILLED":"PENDING_RECEIPT");
    await send(keeper,`requests/${requestId}/receive`,{rowVersion:result.request.rowVersion,operationKey:crypto.randomUUID(),items:[],supplierName:"Browser supplier",deliveryReference:reference,note:null,deliveryLines:last.lines});
  }
  assert.equal(new Set(receipts).size,3);await expect(keeper.getByText("Đã nhận đủ",{exact:true}).first()).toBeVisible();
  await keeper.screenshot({path:join(config.root,"bf04-complete-desktop.png"),fullPage:true});
  await keeper.setViewportSize({width:390,height:844});await keeper.screenshot({path:join(config.root,"bf04-history-mobile.png"),fullPage:true});assert.ok(await keeper.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);writeFileSync(join(config.root,"results.json"),JSON.stringify({requestId,checks,pageErrors:errors,receipts},null,2));console.log(`BF04_REAL_BROWSER_CHECKS=${checks.length}; PAGE_ERRORS=0`);
}catch(error){if(activePage)await activePage.screenshot({path:join(config.root,"bf04-failure.png"),fullPage:true}).catch(()=>{});writeFileSync(join(config.root,"failure.json"),JSON.stringify({requestId,checks,pageErrors:errors,error:String(error)},null,2));throw error;}
finally{await browser.close();}
