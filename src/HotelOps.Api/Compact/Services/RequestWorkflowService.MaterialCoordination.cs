using System.Text.Json;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

public sealed partial class RequestWorkflowService
{
    // Purpose is an API projection, not a new persisted kind or inventory lifecycle.
    private static string? MaterialPurpose(PersonalMaterialOption item)=>PersonalEligible(item)?"PERSONAL":
        item.Classification=="REUSABLE"&&item.CategoryCode=="LINEN"?"LINEN":
        item.Classification=="REUSABLE"&&item.CategoryCode=="ROOM_SPARE"?"ROOM":null;

    private sealed record CoordinationGroup(string Purpose,long Recipient,long? RoomId,SupplyIssueQuantity[] Lines,long? RequestTypeId);
    private async Task<(long WarehouseId,PersonalMaterialOption[] Items)> ResolveRequestCatalog(long branch,bool initial,CancellationToken ct)
    {
        try{return await PersonalCatalog(branch,ct,initial);}
        catch(ApiException e) when(!initial&&e.Code is "PERSONAL_WAREHOUSE_UNAVAILABLE" or "PERSONAL_WAREHOUSE_AMBIGUOUS"){
            // Coordination intent has no warehouse destination. Personal rows remain unavailable.
            return (0,[]);
        }
    }
    private async Task<object> MaterialResult(MaterialRequestGroup[] groups, bool applied, long branch, CancellationToken ct)
    {
        var ids = groups.Select(g => g.Resource == "document" ? g.Id : g.DocumentId).ToArray();
        var receipts = await db.InventoryDocuments.AsNoTracking()
            .Where(d => d.BranchId == branch && ids.Contains(d.DocumentId))
            .Select(d => new { d.DocumentId, d.DocumentNo, d.Status }).ToArrayAsync(ct);
        return new { documentId = groups.FirstOrDefault(g => g.Resource == "document")?.Id,
            groups, receipts, alreadyApplied = applied, atomic = true };
    }

    private async Task<object[]> AdditionalMaterialOptions(long branch,(long WarehouseId,PersonalMaterialOption[] Items) catalog,CancellationToken ct)
    {
        var all=await PersonalMaterialItems(branch).ToArrayAsync(ct);
        return all.Where(i=>MaterialPurpose(i)!=null).GroupBy(i=>i.ItemId).Select(g=>{
            var item=g.First();var purpose=MaterialPurpose(item)!;
            var available=purpose=="PERSONAL"?catalog.Items.Any(i=>i.ItemId==item.ItemId):true;
            return (object)new{item.ItemId,item.Name,item.Code,item.UnitId,item.Unit,item.UnitCode,item.Classification,
                WarehouseId=purpose=="PERSONAL"?(long?)catalog.WarehouseId:null,item.CategoryId,item.CategoryCode,item.CategoryName,purpose,selectable=available,
                blockedReason=available?null:purpose=="PERSONAL"?"Vật tư không thuộc kho cấp cá nhân hiện tại.":
                    "Loại yêu cầu nội bộ đã được cấu hình: gửi qua Yêu cầu thông thường để chọn đúng loại và người nhận."};
        }).ToArray();
    }

    private Task<bool> HasCoordinationConfiguration(long branch,CancellationToken ct)=>db.ReferenceValues.AsNoTracking()
        .AnyAsync(r=>r.Kind=="WORK_CATEGORY"&&r.Code.StartsWith($"IR_TYPE_{branch}_"),ct);

    public async Task<object> AssignedMaterialRooms(long branch,CancellationToken ct)=>await documents.AssignedSupplyRooms(branch,ct);

    private async Task<object> MaterialCoordinationOptions(long branch,long department,WorkService? work,CancellationToken ct)
    {
        var linen=new List<long>();
        foreach(var user in await ActiveQueueHandlers(branch,await Role("STOREKEEPER",ct),ct)){
            try{await access.EligibleFor(user,branch,"IR_PROCESS",ct);if(user!=actor.Id)linen.Add(user);}
            catch(ApiException e) when(e.Status is 403 or 409){}
        }
        var configured=await HasCoordinationConfiguration(branch,ct);
        var types=configured&&work!=null?await work.LinenRequestRoutes(branch,department,linen.ToArray(),ct):[];
        return new{linenConfigured=configured,linenTypes=types,linenRecipients=await db.Users.AsNoTracking().Where(u=>linen.Contains(u.UserId)).Select(u=>new{u.UserId,u.FullName}).ToArrayAsync(ct)};
    }

    private sealed record RoomSupplyPlan(long WorkId,long WarehouseId,SupplyIssueQuantity[] Lines);
    private async Task<RoomSupplyPlan?> ValidateRoomSupply(PersonalMaterialRequest input,PersonalMaterialOption[] options,CancellationToken ct)
    {
        var lines=input.Items.Where(l=>MaterialPurpose(options.Single(i=>i.ItemId==l.ItemId))=="ROOM").ToArray();
        if(lines.Length==0)return null;
        Output.Require(input.RoomWorkId!=null,"ROOM_REPORT_REQUIRES_ASSIGNED_WORK",403);
        Output.Require(await db.WorkAssignments.AnyAsync(a=>a.WorkId==input.RoomWorkId&&a.BranchId==input.BranchId&&a.AssigneeUserId==actor.Id&&a.AssignmentStatus=="ACTIVE"&&a.EndedAt==null),"ROOM_REPORT_REQUIRES_ASSIGNED_WORK",403);
        Output.Require((await documents.AssignedSupplyRooms(input.BranchId,ct)).Any(r=>r.WorkId==input.RoomWorkId),"ROOM_REPORT_REQUIRES_ASSIGNED_WORK",403);
        var catalog=await PersonalMaterialItems(input.BranchId).ToArrayAsync(ct);
        var warehouses=catalog.Where(i=>lines.Any(l=>l.ItemId==i.ItemId)).Select(i=>i.WarehouseId).Distinct().ToArray();
        Output.Require(warehouses.Length==1,"ROOM_SUPPLY_WAREHOUSE_UNAVAILABLE",409);
        Output.Require(lines.All(l=>catalog.Any(i=>i.ItemId==l.ItemId&&i.WarehouseId==warehouses[0]&&MaterialPurpose(i)=="ROOM")),"MATERIAL_ITEM_NOT_ELIGIBLE",400);
        return new(input.RoomWorkId!.Value,warehouses[0],lines);
    }

    private async Task<CoordinationGroup[]> ValidateCoordination(PersonalMaterialRequest input,PersonalMaterialOption[] options,long department,WorkService? work,CancellationToken ct)
    {
        var result=new List<CoordinationGroup>();
        foreach(var purpose in new[]{"LINEN"}){
            var lines=input.Items.Where(l=>MaterialPurpose(options.Single(i=>i.ItemId==l.ItemId))==purpose).ToArray();
            if(lines.Length==0)continue;
            var recipient=input.LinenRecipientId;
            var handlers=await ActiveQueueHandlers(input.BranchId,await Role("STOREKEEPER",ct),ct);
            Output.Require(recipient!=null&&recipient!=actor.Id&&handlers.Contains(recipient.Value),"MATERIAL_COORDINATION_RECIPIENT_REQUIRED",403);
            await access.EligibleFor(recipient!.Value,input.BranchId,"IR_PROCESS",ct);
            long? typeId=null;
            if(await HasCoordinationConfiguration(input.BranchId,ct)){
                Output.Require(work!=null,"MATERIAL_COORDINATION_UNAVAILABLE",409);
                var routes=await work!.LinenRequestRoutes(input.BranchId,department,handlers,ct);
                Output.Require(routes.Length>0,"LINEN_REQUEST_TYPE_UNAVAILABLE",409);
                typeId=input.LinenRequestTypeId??(routes.Length==1?routes[0].ReferenceId:null);
                Output.Require(typeId!=null&&routes.Any(r=>r.ReferenceId==typeId&&r.RecipientIds.Contains(recipient.Value)),"LINEN_REQUEST_TYPE_REQUIRED",400);
            }else Output.Require(input.LinenRequestTypeId==null,"LINEN_REQUEST_TYPE_UNAVAILABLE",409);
            result.Add(new(purpose,recipient.Value,null,lines,typeId));
        }
        return result.ToArray();
    }

    private async Task<MaterialRequestGroup> CreateCoordination(WorkService work,PersonalMaterialRequest input,long department,
        PersonalMaterialOption[] options,CoordinationGroup group,CancellationToken ct)
    {
        var title=group.Purpose=="LINEN"?"Yêu cầu đồ vải — phối hợp bàn giao":"Yêu cầu cấp hoặc thay thế đồ dùng phòng";
        var description=title+"\nChỉ ghi nhận nhu cầu phối hợp; chưa xác nhận xuất kho, bàn giao hoặc luân chuyển.\n"+input.Reason+"\n"+
            string.Join("\n",group.Lines.Select(l=>{var i=options.Single(i=>i.ItemId==l.ItemId);return $"{i.Code} · {i.Name}: {l.Quantity} {i.Unit}";}));
        var created=(ResourceDto)await work.Create(new(input.BranchId,"INTERNAL_REQUEST",title,description,null,group.RoomId,
            null,null,null,null,null,null,group.RequestTypeId,null,RequesterDepartmentId:department,AssigneeUserId:group.Recipient),ct);
        var id=Convert.ToInt64(created.Fields["workId"]);
        var row=await db.WorkItems.SingleAsync(w=>w.WorkId==id,ct);
        await work.Act(id,"submit",new(Convert.ToBase64String(row.RowVersion),Guid.NewGuid()),ct);
        // The intent and linked MR share the caller's transaction; neither posts stock here.
        audit.Add("WorkItem",id,"MATERIAL_COORDINATION_REQUESTED",input.BranchId,after:new{
            group.Purpose,group.RoomId,input.RoomWorkId,group.Recipient,group.RequestTypeId,group.Lines},key:input.OperationKey);
        await db.SaveChangesAsync(ct);
        var duty=await PersonalMaterialShift(input.BranchId,ct);
        var documentId=await documents.RequestLinenSupply(input.BranchId,department,id,duty.AssignmentId,input.Initial?InitialKitReason:input.Reason,group.Lines,input.Initial,ct);
        return new(group.Purpose,id,"work",documentId);
    }
}
