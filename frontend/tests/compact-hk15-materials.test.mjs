import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium, expect } from "@playwright/test";

for (const initial of [true,false]) for (const count of [0,1,2]) test(`configured LINEN ${initial?"initial":"additional"}: ${count} eligible types`,async()=>{
  const writes=[];
  const types=Array.from({length:count},(_,i)=>({referenceId:40+i,name:`Loại đồ vải ${i+1}`,recipientIds:[20+i]}));
  const f=await fixture("personal-material-request",{initial},(route,path)=>{
    if(path.endsWith("/refill-options"))return route.fulfill({json:{branchId:7,warehouseId:1,assignmentId:15,shiftName:"Ca sáng",workDate:"2026-12-15",
      categories:[{id:1,code:"LINEN",name:"Đồ vải"}],coordination:{linenConfigured:true,linenTypes:types,linenRecipients:[{userId:20,fullName:"Kho A"},{userId:21,fullName:"Kho B"}]},
      items:[{itemId:2,code:"LIN-SHEET",name:"Ga giường",unit:"Cái",purpose:"LINEN",categoryId:1,categoryCode:"LINEN",classification:"REUSABLE",selectable:true}],
      kit:{lines:[{itemId:2,name:"Ga giường",unit:"Cái",section:"LINEN",quantity:5}],warnings:[],version:"kit-v1"}}});
    writes.push(route.request().postDataJSON());
    return route.fulfill({json:{groups:[{id:31,purpose:"LINEN",resource:"work",documentId:32}]}});
  });
  try{
    if(!initial){await f.page.getByRole("checkbox",{name:"Chọn Ga giường",exact:true}).check();await f.page.getByLabel("Lý do yêu cầu").fill("Cấp ga thực tế");}
    const type=f.page.getByLabel("Loại yêu cầu đồ vải",{exact:true});
    if(count===0){await expect(f.page.getByRole("alert")).toContainText("Chưa có loại cấp đồ vải");await expect(f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true})).toBeDisabled();assert.equal(writes.length,0);return;}
    if(count===1)await expect(type).toHaveValue("40");
    else {await expect(type).toHaveValue("");await type.selectOption("41");}
    const chosen=count===1?20:21;
    await expect(f.page.getByLabel("Người nhận yêu cầu đồ vải").locator("option")).toHaveCount(2);
    await f.page.getByLabel("Người nhận yêu cầu đồ vải").selectOption(String(chosen));
    await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await expect(f.page.getByRole("heading",{name:"Đã gửi các nhóm yêu cầu"})).toBeVisible();
    assert.equal(writes[0].linenRequestTypeId,chosen+20);assert.equal(writes[0].linenRecipientId,chosen);
    assert.equal(writes[0].initial,initial);assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("linen replacement submits explicit dirty and damaged counts independently from clean placement",async()=>{
  const writes=[];
  const f=await fixture("cleaning-completion-report",{work:{workId:71,branchId:7,rowVersion:"v1",kind:"CLEANING"}},(route,path)=>{
    if(path.endsWith("/material-checklist"))return route.fulfill({json:{userId:10,workId:71,roomId:8,assignmentId:15,executionStartedAt:"2026-12-15T08:00:00Z",version:"preview-v1",lines:[{itemId:2,code:"LIN-SHEET",name:"Ga giường",unit:"Cái",purpose:"LINEN",available:5,roomQuantity:4,recoverable:3,recorded:0,reference:null}]}});
    if(path.endsWith("/evidence"))return route.fulfill({json:{fields:{attachmentId:91}}});
    writes.push(route.request().postDataJSON());return route.fulfill({json:{}});
  });
  try{
    await f.page.getByRole("spinbutton",{name:"Thực tế Ga giường",exact:true}).fill("2");
    await expect(f.page.getByLabel("Thu hồi bẩn Ga giường",{exact:true})).toHaveValue("0");
    await f.page.getByLabel("Thao tác Ga giường",{exact:true}).selectOption("REPLACE");
    await f.page.getByLabel("Thu hồi bẩn Ga giường",{exact:true}).fill("1");
    await f.page.getByLabel("Thu hồi hỏng Ga giường",{exact:true}).fill("1");
    await f.page.getByRole("checkbox",{name:"Đã kiểm tra Ga giường",exact:true}).check();assert.equal(writes.length,0);
    await f.page.locator('input[type="file"][multiple]').setInputFiles({name:"room.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl2MAAAAASUVORK5CYII=","base64")});
    await f.page.getByRole("button",{name:"Xác nhận",exact:true}).click();await expect.poll(()=>writes.length).toBe(1);
    assert.deepEqual(writes[0].materialReport.lines,[{itemId:2,actual:2,checked:true,reason:null,recoveredDirty:1,recoveredDamaged:1,linenAction:"REPLACE"}]);
    assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

async function fixture(component, props, respond, role = "HK_STAFF", granted = null) {
  const bundle = await build({
    stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {Auth} from './src/compact/auth';import {useVietnameseValidation} from './src/compact/form-validation';import Component from './src/compact/${component}';function Fixture(){useVietnameseValidation();return <Auth><Component {...${JSON.stringify(props)}} close={()=>{}} cancel={()=>{}} busy={()=>{}} pending={false} saved={id=>window.saved=id}/></Auth>;}createRoot(document.getElementById('root')).render(<Fixture/>);` },
    bundle: true, write: false, outfile: "test.js", format: "iife", jsx: "automatic",
    define: { "process.env.NODE_ENV": '"test"', "import.meta.env": "{}" },
  });
  const edge = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
  const browser = await chromium.launch({ headless: true, ...(existsSync(edge) ? { executablePath: edge } : {}) });
  const page = await browser.newPage(), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => sessionStorage.setItem("hotelops.compact.session", "mock-session"));
  await page.route("**/*", route => {
    const request = route.request(), path = new URL(request.url()).pathname;
    if (request.resourceType() === "document") return route.fulfill({ contentType: "text/html", body: '<html lang="vi"><meta charset="utf-8"><div id="root"></div></html>' });
    if (!path.startsWith("/api/")) return route.fulfill({ status:204, body:"" });
    if (path.endsWith("/auth/me")) return route.fulfill({ json: {
      user: { fields: { userId: 10, fullName: "Nhân viên kiểm thử" } }, branches: [{ branchId: 7, name: "Chi nhánh", isActive: true }],
      roles: [{ code: role, branchId: 7 }], memberships: [{ kind: "EMPLOYMENT", branchId: 7, departmentId: 4 }],
      grants: (granted || ["IR_CREATE", "MR_CREATE", "MR_VIEW", "STAFF_SUPPLY_VIEW", "INVENTORY_VIEW"]).map(code => ({ code, branchId: 7, dataScope: granted ? "BRANCH" : "OWN" })),
    } });
    return respond(route, path);
  });
  await page.goto(component === "rooms" ? "http://localhost:4173/#rooms?room=71" : "http://localhost:4173");
  await page.addScriptTag({ content: bundle.outputFiles.find(f => f.path.endsWith(".js")).text });
  await page.addStyleTag({ content: readFileSync("src/compact/compact.css", "utf8") + "\n" + bundle.outputFiles.filter(f=>f.path.endsWith(".css")).map(f=>f.text).join("\n") });
  return { page, browser, errors };
}

test("checklist keeps zero usage independent from checked and combo stays a draft",async()=>{
  let writes=0;
  const rows=[{itemId:1,code:"DEMO-ITEM-2",name:"Dầu gội",unit:"Chai",purpose:"CONSUMABLE",available:10,recorded:0,reference:null},
    {itemId:2,code:"LIN-SHEET",name:"Ga giường",unit:"Cái",purpose:"LINEN",available:5,recorded:0,reference:null},
    {itemId:3,code:"LIN-PILLOWCASE",name:"Vỏ gối",unit:"Cái",purpose:"LINEN",available:10,recorded:0,reference:null},
    {itemId:4,code:"DEMO-ITEM-3",name:"Khăn tắm",unit:"Cái",purpose:"LINEN",available:10,recorded:0,reference:null}];
  const f=await fixture("cleaning-material-checklist",{workId:71},route=>{
    if(route.request().method()!=="GET")writes++;
    return route.fulfill({json:{workId:71,roomId:8,assignmentId:15,executionStartedAt:"2026-12-15T08:00:00Z",version:"v1",lines:rows}});
  });
  try{
    await expect(f.page.getByRole("spinbutton",{name:"Thực tế Dầu gội",exact:true})).toHaveValue("0");
    await f.page.getByRole("checkbox",{name:"Đã kiểm tra Dầu gội",exact:true}).check();
    await expect(f.page.getByRole("spinbutton",{name:"Thực tế Dầu gội",exact:true})).toHaveValue("0");
    await f.page.getByRole("button",{name:"Thay đủ 1 combo",exact:true}).click();
    for(const [name,quantity] of [["Ga giường","1"],["Vỏ gối","2"],["Khăn tắm","2"]]){
      await expect(f.page.getByRole("spinbutton",{name:`Thực tế ${name}`,exact:true})).toHaveValue(quantity);
      await expect(f.page.getByRole("checkbox",{name:`Đã kiểm tra ${name}`,exact:true})).not.toBeChecked();
    }
    await f.page.getByRole("spinbutton",{name:"Thực tế Ga giường",exact:true}).fill("6");
    await expect(f.page.getByRole("alert")).toContainText("Không đủ vật tư");
    await f.page.setViewportSize({width:390,height:844});
    assert.ok(await f.page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await f.page.getByRole("spinbutton",{name:"Thực tế Ga giường",exact:true}).fill("1");
    await expect(f.page.getByRole("spinbutton",{name:"Thực tế Ga giường",exact:true})).toHaveValue("1");
    assert.equal(writes,0);assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("additional linen combo preserves other selections and allows individual quantity edits",async()=>{
  const writes=[];
  const f=await fixture("personal-material-request",{branch:7,initial:false},(route,path)=>{
    if(route.request().method()!=="GET")writes.push(route.request().postDataJSON());
    if(path.endsWith("/refill-options"))return route.fulfill({json:{branchId:7,warehouseId:1,assignmentId:15,shiftName:"Ca sáng",workDate:"2026-12-15",
      categories:[{id:1,code:"LINEN",name:"Đồ vải"}],coordination:{linenRecipients:[{userId:20,fullName:"Thủ kho"}]},
      items:[{itemId:2,code:"LIN-SHEET",name:"Ga giường",unit:"Cái",purpose:"LINEN",categoryId:1,categoryCode:"LINEN",classification:"REUSABLE",selectable:true},
        {itemId:3,code:"LIN-PILLOWCASE",name:"Vỏ gối",unit:"Cái",purpose:"LINEN",categoryId:1,categoryCode:"LINEN",classification:"REUSABLE",selectable:true},
        {itemId:4,code:"DEMO-ITEM-3",name:"Khăn tắm",unit:"Cái",purpose:"LINEN",categoryId:1,categoryCode:"LINEN",classification:"REUSABLE",selectable:true}]}});
    return route.fulfill({json:{documentId:30,groups:[{id:31,purpose:"LINEN",resource:"work",documentId:30}]}});
  });
  try{
    await f.page.getByRole("button",{name:"Chọn 1 combo đồ vải (1 ga / 2 vỏ gối / 2 khăn tắm)",exact:true}).click();
    await expect(f.page.getByRole("spinbutton",{name:"Số lượng Ga giường",exact:true})).toHaveValue("1");
    await expect(f.page.getByRole("spinbutton",{name:"Số lượng Vỏ gối",exact:true})).toHaveValue("2");
    await f.page.getByRole("spinbutton",{name:"Số lượng Khăn tắm",exact:true}).fill("3");
    assert.equal(writes.length,0);
    await f.page.getByLabel("Người nhận yêu cầu đồ vải").selectOption("20");
    await f.page.getByLabel("Lý do yêu cầu").fill("Bổ sung đồ vải cho phòng");
    await f.page.getByRole("button",{name:"Gửi yêu cầu",exact:true}).click();
    await expect(f.page.getByRole("heading",{name:"Đã gửi các nhóm yêu cầu"})).toBeVisible();
    assert.deepEqual(writes[0].items,[{itemId:2,quantity:1},{itemId:3,quantity:2},{itemId:4,quantity:3}]);
    assert.equal(writes[0].linenRecipientId,20);
    assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("room detail displays six read-only sections without general asset or maintenance requests",async()=>{
  const paths=[];
  const f=await fixture("room-operational-detail",{roomId:71},(route,path)=>{
    paths.push(path);
    return route.fulfill({json:{overview:{roomId:71,code:"101",branch:"Chi nhánh",floor:"Tầng 1",roomType:"Đôi",capacity:2,operationalStatus:"DIRTY",readiness:"PENDING_CLEANING"},
      assets:[{assetId:3,assetCode:"AS-03",name:"Điều hòa",typeName:"Điều hòa",conditionCode:"FAULTY",isActive:true}],
      canViewSupplies:true,positions:[],blocks:[],openIncidents:[],workHistory:[],workTotal:0,reports:[],reportTotal:0,movements:[],assetEvents:[],events:[],page:1,pageSize:20}});
  },"OPERATION_MANAGER",["ROOM_VIEW","INVENTORY_VIEW","INCIDENT_VIEW"]);
  try{
    for(const name of ["Tổng quan","Tài sản cố định","Đồ dùng bền","Đồ vải","Vật tư tiêu hao","Lịch sử"])
      await expect(f.page.getByRole("heading",{name,exact:true})).toBeVisible();
    await expect(f.page.getByText("AS-03",{exact:true})).toBeVisible();
    await expect(f.page.getByText("Chưa có kết quả",{exact:false})).toBeVisible();
    assert.deepEqual(paths,["/api/v2/rooms/71/operational-detail"]);
    assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("completion submits checked zero quantities with photos and freezes uncertain retries",async()=>{
  const writes=[];
  const f=await fixture("cleaning-completion-report",{work:{workId:71,branchId:7,rowVersion:"v1",kind:"CLEANING"}},(route,path)=>{
    if(path.endsWith("/material-checklist"))return route.fulfill({json:{userId:10,workId:71,roomId:8,assignmentId:15,executionStartedAt:"2026-12-15T08:00:00Z",version:"preview-v1",lines:[{itemId:1,code:"DEMO-ITEM-2",name:"Dầu gội",unit:"Chai",purpose:"CONSUMABLE",available:10,recorded:0,reference:null}]}});
    if(path.endsWith("/evidence"))return route.fulfill({json:{fields:{attachmentId:91}}});
    writes.push(route.request().postDataJSON());
    return writes.length===1?route.fulfill({status:500,json:{title:"INTERNAL_ERROR"}}):route.fulfill({json:{}});
  });
  try{
    await f.page.getByRole("checkbox",{name:"Đã kiểm tra Dầu gội",exact:true}).check();
    await f.page.locator('input[type="file"][multiple]').setInputFiles({name:"room.png",mimeType:"image/png",buffer:Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Zl2MAAAAASUVORK5CYII=","base64")});
    await f.page.getByRole("button",{name:"Xác nhận",exact:true}).click();
    await expect(f.page.getByText(/Chưa rõ kết quả/)).toBeVisible();
    await expect(f.page.getByRole("spinbutton",{name:"Thực tế Dầu gội",exact:true})).toBeDisabled();
    await f.page.getByRole("button",{name:"Xác nhận",exact:true}).click();
    await expect.poll(()=>writes.length).toBe(2);
    assert.deepEqual(writes[0],writes[1]);
    assert.deepEqual(writes[0].materialReport,{version:"preview-v1",lines:[{itemId:1,actual:0,checked:true,reason:null}]});
    assert.deepEqual(writes[0].attachmentIds,[91]);assert.deepEqual(f.errors,[]);
  }finally{await f.browser.close();}
});

test("OM room detail loading, forbidden, retry and empty history never show stale records",async()=>{
  let reads=0,release;const pending=new Promise(resolve=>{release=resolve;});
  const f=await fixture("room-operational-detail",{roomId:71},async route=>{
    reads++;
    if(reads===1){await pending;return route.fulfill({status:403,json:{title:"ROOM_DETAIL_MANAGER_REQUIRED"}});}
    return route.fulfill({json:{overview:{roomId:71,code:"101",branch:"Chi nhánh",floor:"Tầng 1",roomType:"Đôi",capacity:2,operationalStatus:"DIRTY",readiness:"PENDING_CLEANING"},
      assets:[],canViewSupplies:false,positions:[],blocks:[],openIncidents:[],workHistory:[],workTotal:0,reports:[],reportTotal:0,movements:[],assetEvents:[],events:[],page:1,pageSize:20}});
  },"OPERATION_MANAGER",["ROOM_VIEW"]);
  try{
    await expect(f.page.getByText(/Đang tải/).first()).toBeVisible();release();
    await expect(f.page.getByRole("alert")).toBeVisible();await expect(f.page.getByRole("heading",{name:"Phòng 101",exact:true})).toHaveCount(0);
    assert.equal(reads,1);await f.page.getByRole("button",{name:/Thử lại/}).click();
    await expect(f.page.getByText("Chưa có báo cáo bổ sung trên trang này.",{exact:true})).toBeVisible();
    await expect(f.page.getByText("Bạn chưa có quyền xem số liệu kho.",{exact:true})).toHaveCount(2);
    assert.equal(reads,2);assert.deepEqual(f.errors,[]);
  }finally{release();await f.browser.close();}
});

