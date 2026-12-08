using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace HotelOps.Api.Compact.Controllers;

// The whole surface an external PMS can reach with its API key.
[ApiController,Authorize(AuthenticationSchemes=PmsApiKeyAuthentication.SchemeName),Route("api/v2/pms")]
public sealed class PmsController(RoomService rooms):ControllerBase
{
    [HttpGet("branches")] public Task<object> Branches(CancellationToken ct)=>rooms.PmsBranches(ct);
    [HttpGet("rooms")] public Task<object> Rooms(CancellationToken ct)=>rooms.PmsRooms(ct);
    [HttpPost("rooms/{id:long}/actions/{command}")] public Task<object> Act(long id,string command,RoomActionRequest request,CancellationToken ct)=>rooms.ActFromPms(id,command,request,ct);
}
