using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
namespace HotelOps.Api.Compact.Controllers;

[ApiController,Authorize,Route("api/v2/supplies")]
public sealed class SuppliesController(SupplyConfigurationService configuration,StaffSupplyService supplies):ControllerBase
{
    [HttpGet("linen-custody")] public Task<object> LinenCustody(long branchId,long assignmentId,CancellationToken ct)=>supplies.LinenCustody(branchId,assignmentId,ct);
    [HttpGet("configuration")] public Task<IReadOnlyList<SupplyConfigurationDto>> Configuration(long branchId,CancellationToken ct)=>configuration.List(branchId,ct);
    [HttpPut("configuration")] public Task<SupplyConfigurationDto> Save(SaveSupplyConfigurationRequest request,CancellationToken ct)=>configuration.Save(request,ct);
    [HttpGet("allocations")] public Task<IReadOnlyList<StaffSupplyAllocationDto>> Allocations(long branchId,long? userId,long? assignmentId,CancellationToken ct)=>supplies.List(branchId,userId,ct,assignmentId);
    [HttpGet("allocations/{id:long}/history")] public Task<IReadOnlyList<SupplyLedgerDto>> History(long id,CancellationToken ct)=>supplies.History(id,ct);
    [HttpGet("documents/{id:long}")] public Task<object> Document(long id,CancellationToken ct)=>supplies.Document(id,ct);
    [HttpGet("handovers")] public Task<object> Handovers(long branchId,CancellationToken ct)=>supplies.Handovers(branchId,ct);
    [HttpPost("handovers/{id:long}/receive")] public Task<object> Receive(long id,ConfirmMaterialReceiptRequest request,CancellationToken ct)=>supplies.Receive(id,request,ct);
    [HttpPost("returns")] public Task<object> RequestReturn(RequestMaterialReturnRequest request,CancellationToken ct)=>supplies.RequestReturn(request,ct);
    [HttpGet("returns")] public Task<object> Returns(long branchId,CancellationToken ct)=>supplies.Returns(branchId,ct);
    [HttpPost("returns/{id:long}/confirm")] public Task<object> ConfirmReturn(long id,ConfirmMaterialReturnRequest request,CancellationToken ct)=>supplies.ConfirmReturn(id,request,ct);
    [HttpGet("room-assessments/{id:long}")] public Task<RoomSupplyAssessmentDto> RoomAssessment(long id,CancellationToken ct)=>supplies.RoomAssessment(id,ct);
    [HttpGet("work/{id:long}/materials")] public Task<object> WorkMaterials(long id,CancellationToken ct)=>supplies.WorkMaterials(id,ct);
    [HttpPost("work/{id:long}/requests")] public Task<object> RequestMaterials(long id,WorkMaterialRequest request,CancellationToken ct)=>supplies.RequestWorkMaterials(id,request,ct);
    [HttpPut("work/{id:long}/requests/{documentId:long}")] public Task<object> UpdateRequest(long id,long documentId,UpdateWorkMaterialRequest request,CancellationToken ct)=>supplies.UpdateWorkMaterials(id,documentId,request,ct);
    [HttpPost("work/{id:long}/use")] public Task<object> Use(long id,RecordMaterialUseRequest request,CancellationToken ct)=>supplies.RecordUse(id,request,ct);
    [HttpPost("balances/{id:long}/use")] public Task<object> UsePersonal(long id,PersonalMaterialUseRequest request,CancellationToken ct)=>supplies.RecordPersonalUse(id,request,ct);
    [HttpGet("minimum")] public Task<object> Minimum(long branchId,long warehouseId,long itemId,CancellationToken ct)=>configuration.Minimum(branchId,warehouseId,itemId,ct);
    [HttpPut("minimum")] public Task<object> SaveMinimum(SaveStockMinimumRequest request,CancellationToken ct)=>configuration.SaveMinimum(request,ct);
    // They are called atomically by workday/work/request transitions.
}
