export const planningFetchSource = `
function planningResponse(url) {
  if (url === '/api/shift-plans/options') return [{id:1,name:'Chi nhánh thử nghiệm',timezone:'Asia/Ho_Chi_Minh',departments:[{id:2,name:'Buồng phòng'}]}];
  if (url.includes('/shift-definitions')) return [{id:3,code:'SANG',name:'Ca sáng',start:'08:00:00',end:'16:00:00',crossesMidnight:false,breakMinutes:0,isActive:true,version:'"'+'A'.repeat(64)+'"'}];
  if (url.includes('/shift-roster/employees')) return {branchId:Number(url.split('/')[3]),departmentId:Number(url.split('/')[5]),employees:[{id:7,name:'Nhân viên An'},{id:8,name:'Nhân viên Bình'}],nextCursor:null};
}
`;

export async function addPlanningDraft(page, employeeId = "7") {
  await page.getByLabel("Nhân viên", { exact: true }).selectOption(employeeId);
  await page.getByLabel("Ca làm việc", { exact: true }).selectOption("3");
  await page.getByLabel("Ngày làm việc", { exact: true }).fill("2028-02-29");
  await page
    .getByRole("button", { name: "Thêm vào danh sách", exact: true })
    .click();
}
