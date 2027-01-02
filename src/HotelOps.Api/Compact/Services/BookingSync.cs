using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
namespace HotelOps.Api.Compact.Services;

// The Booking Simulator never calls HotelOps. HotelOps pushes its room board to the simulator and pulls the
// reservation requests created there, so every call of this integration starts here and is authenticated by the
// simulator's own key (BookingSync:ApiKey), never by a staff account.
public sealed record BookingSyncSettings(Uri BaseUrl,string ApiKey,TimeSpan Interval)
{
    public const string Section="BookingSync";
    public const string HeaderName="X-Booking-Sync-Key";
    private const int MinimumKeyLength=32;

    // Null with no problem means the integration is simply not configured (switched off, never open).
    // Null with a problem means it is configured wrongly and must say why instead of failing silently.
    public static BookingSyncSettings? Read(IConfiguration configuration,out string? problem)
    {
        problem=null;
        var section=configuration.GetSection(Section);
        if(!section.GetValue("Enabled",true))return null;
        var baseUrl=section["BaseUrl"];var key=section["ApiKey"];
        if(string.IsNullOrWhiteSpace(baseUrl)&&string.IsNullOrWhiteSpace(key))return null;
        if(!Uri.TryCreate(baseUrl,UriKind.Absolute,out var uri)||uri.Scheme is not ("http" or "https")){
            problem="BookingSync:BaseUrl must be an absolute http(s) address.";return null;}
        if(uri.Scheme=="http"&&!uri.IsLoopback){
            problem="BookingSync:BaseUrl must use https unless it is a loopback address; the key would travel in clear text.";return null;}
        if(key is not {Length:>=MinimumKeyLength}){
            problem=$"BookingSync:ApiKey must be at least {MinimumKeyLength} characters.";return null;}
        var seconds=section.GetValue("PollSeconds",1);
        return new(uri,key,TimeSpan.FromSeconds(Math.Clamp(seconds,1,60)));
    }
}

// One room as the simulator expects it. Status values are HotelOps' own; the simulator maps them for display.
public sealed record BookingRoomPush(long RoomId,long BranchId,string BranchCode,string BranchName,string Code,
    string OperationalStatus,string Readiness,bool IsBlocked,string RowVersion,string? Floor,int? FloorNumber,
    string? RoomTypeCode,string? RoomTypeName,int Capacity,string? CleaningStatus);

public sealed record BookingRequest(Guid RequestId,long RoomId,string Action,string RowVersion);

public sealed class BookingSyncException(string message):Exception(message);

public enum BookingSyncDecision{Applied,Rejected,Retry}
public sealed record BookingSyncOutcome(BookingSyncDecision Decision,string? ErrorCode=null)
{
    public static readonly BookingSyncOutcome Applied=new(BookingSyncDecision.Applied);
    public static readonly BookingSyncOutcome Retry=new(BookingSyncDecision.Retry);
    public static BookingSyncOutcome Rejected(string code)=>new(BookingSyncDecision.Rejected,code);
}

// Outbound calls to the simulator. The key is only ever placed in a request header and never in a message.
public sealed class BookingSyncClient(HttpClient http,BookingSyncSettings settings)
{
    private static readonly JsonSerializerOptions Json=new(JsonSerializerDefaults.Web);

    public async Task<IReadOnlyList<BookingRequest>> Pending(CancellationToken ct)
    {
        using var response=await Send(HttpMethod.Get,"api/sync/requests?status=PENDING_SYNC",null,ct);
        var list=await response.Content.ReadFromJsonAsync<PendingList>(Json,ct)??throw new BookingSyncException("Booking returned an empty answer.");
        return list.Requests??[];
    }

    public async Task Report(Guid requestId,BookingSyncOutcome outcome,CancellationToken ct)
    {
        var applied=outcome.Decision==BookingSyncDecision.Applied;
        object body=applied?new{outcome="APPLIED"}:new{outcome="REJECTED",errorCode=outcome.ErrorCode};
        using var _=await Send(HttpMethod.Put,$"api/sync/requests/{requestId}/result",body,ct);
    }

    public async Task PushRooms(IReadOnlyList<BookingRoomPush> rooms,CancellationToken ct)
    {
        using var _=await Send(HttpMethod.Put,"api/sync/rooms",new{rooms},ct);
    }

    private async Task<HttpResponseMessage> Send(HttpMethod method,string path,object? body,CancellationToken ct)
    {
        using var request=new HttpRequestMessage(method,new Uri(settings.BaseUrl,path));
        request.Headers.TryAddWithoutValidation(BookingSyncSettings.HeaderName,settings.ApiKey);
        if(body!=null)request.Content=JsonContent.Create(body,options:Json);
        var response=await http.SendAsync(request,ct);
        if(response.IsSuccessStatusCode)return response;
        var status=response.StatusCode;var code=await ErrorCode(response,ct);response.Dispose();
        throw new BookingSyncException(status switch{
            HttpStatusCode.Unauthorized=>"Booking rejected BookingSync:ApiKey; set the same key in Booking (Integration:BookingSync:ApiKey).",
            HttpStatusCode.ServiceUnavailable when code=="SYNC_NOT_CONFIGURED"=>"Booking has no sync key configured (Integration:BookingSync:ApiKey).",
            _=>$"Booking answered {(int)status} {code}".TrimEnd()+"."});
    }

    private static async Task<string?> ErrorCode(HttpResponseMessage response,CancellationToken ct)
    {
        try{
            using var document=JsonDocument.Parse(await response.Content.ReadAsStringAsync(ct));
            return document.RootElement.TryGetProperty("error_code",out var code)?code.GetString():null;
        }catch(JsonException){return null;}
    }

    private sealed record PendingList(IReadOnlyList<BookingRequest>? Requests);
}

public interface IBookingSyncService
{
    Task<BookingSyncOutcome> Apply(BookingRequest request,CancellationToken ct);
    Task<IReadOnlyList<BookingRoomPush>> Snapshot(CancellationToken ct);
}

public sealed class BookingSyncService(RoomService rooms,HotelOpsCompactDbContext db):IBookingSyncService
{
    // Booking only creates reservations and cancellations; anything else is refused, not guessed.
    public static string? ToPmsAction(string action)=>action switch{
        "RESERVE"=>"reserve","CANCEL"=>"cancel-reservation",_=>null};

    // A request is answered only when HotelOps knows the result. A failure that may succeed later (deadlock,
    // server fault) answers nothing, so the request stays pending and is tried again on the next round.
    public static BookingSyncOutcome Classify(Exception error)
    {
        for(var cause=error;cause!=null;cause=cause.InnerException)
            if(cause is SqlException{Number:1205})return BookingSyncOutcome.Retry;
        return error switch{
            ApiException{Code:"OPERATION_ALREADY_APPLIED"}=>BookingSyncOutcome.Applied,
            ApiException{Code:"TRANSACTION_RETRY_REQUIRED"}=>BookingSyncOutcome.Retry,
            ApiException{Status:>=500}=>BookingSyncOutcome.Retry,
            ApiException a=>BookingSyncOutcome.Rejected(a.Code),
            DbUpdateConcurrencyException=>BookingSyncOutcome.Rejected("STALE_ROW_VERSION"),
            _=>BookingSyncOutcome.Retry};
    }

    // Same room-state rules as a receptionist command. The request id is the operation key, so a request that was
    // applied before its report reached Booking is recognised and answered APPLIED instead of being repeated.
    public async Task<BookingSyncOutcome> Apply(BookingRequest request,CancellationToken ct)
    {
        var action=ToPmsAction(request.Action);
        if(action==null)return BookingSyncOutcome.Rejected("UNKNOWN_ACTION");
        if(request.RequestId==Guid.Empty)return BookingSyncOutcome.Rejected("OPERATION_KEY_REQUIRED");
        var entityKey=request.RoomId.ToString();
        if(await db.AuditLogs.AsNoTracking().AnyAsync(a=>a.ActorUserId==null&&a.EntityType==PmsRoomChange.EntityType
            &&a.EntityKey==entityKey&&a.OperationKey==request.RequestId,ct))return BookingSyncOutcome.Applied;
        try{
            await rooms.ActFromPms(request.RoomId,action,new RoomActionRequest(request.RowVersion,request.RequestId,null),ct);
            return BookingSyncOutcome.Applied;
        }catch(Exception error) when(error is not OperationCanceledException){return Classify(error);}
    }

    // Every room of an active branch, as the PMS room board lists them, plus the branch name the simulator shows.
    public async Task<IReadOnlyList<BookingRoomPush>> Snapshot(CancellationToken ct)
    {
        var rows=await(
            from r in db.Rooms.AsNoTracking()
            join b in db.Branches.AsNoTracking() on r.BranchId equals b.BranchId
            join v in RoomReadinessService.Effective(db) on r.RoomId equals v.RoomId
            where b.IsActive orderby b.Code,r.Code
            select new{r.RoomId,r.BranchId,BranchCode=b.Code,BranchName=b.Name,r.Code,r.OperationalStatus,v.Readiness,r.RowVersion,
                Floor=db.Locations.Where(l=>l.LocationId==r.LocationId).Select(l=>l.Name).FirstOrDefault(),
                FloorNumber=db.Locations.Where(l=>l.LocationId==r.LocationId).Select(l=>l.FloorNumber).FirstOrDefault(),
                RoomTypeCode=db.RoomTypes.Where(t=>t.RoomTypeId==r.RoomTypeId).Select(t=>t.Code).FirstOrDefault(),
                RoomTypeName=db.RoomTypes.Where(t=>t.RoomTypeId==r.RoomTypeId).Select(t=>t.Name).FirstOrDefault(),
                Capacity=db.RoomTypes.Where(t=>t.RoomTypeId==r.RoomTypeId).Select(t=>t.Capacity).FirstOrDefault(),
                CleaningStatus=db.WorkItems.Where(w=>w.WorkId==r.CurrentCleaningWorkId&&w.TurnoverNo==r.TurnoverNo).Select(w=>w.Status).FirstOrDefault()
            }).ToArrayAsync(ct);
        return [..rows.Select(x=>new BookingRoomPush(x.RoomId,x.BranchId,x.BranchCode,x.BranchName,x.Code,x.OperationalStatus,x.Readiness,
            x.Readiness=="BLOCKED",Convert.ToBase64String(x.RowVersion),x.Floor,x.FloorNumber,x.RoomTypeCode,x.RoomTypeName,x.Capacity,x.CleaningStatus))];
    }
}
