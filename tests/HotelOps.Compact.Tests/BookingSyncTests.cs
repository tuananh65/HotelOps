using System.Net;
using System.Text;
using System.Text.Json;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace HotelOps.Compact.Tests;

// The Booking Simulator integration: HotelOps pushes rooms and pulls requests. No database is needed: HTTP is a
// stub and the room service is a fake behind IBookingSyncService.
public sealed class BookingSyncTests
{
    private const string Key="unit-test-placeholder-not-a-real-key-0123456789";
    private static readonly Uri Booking=new("http://127.0.0.1:5220/");

    private static BookingSyncSettings? Read(Dictionary<string,string?> values,out string? problem)=>
        BookingSyncSettings.Read(new ConfigurationBuilder().AddInMemoryCollection(values).Build(),out problem);

    private static Dictionary<string,string?> Valid(string? baseUrl="http://127.0.0.1:5220",string? key=Key)=>
        new(){["BookingSync:BaseUrl"]=baseUrl,["BookingSync:ApiKey"]=key};

    [Fact]
    public void Nothing_configured_means_the_integration_is_off_without_complaint()
    {
        Assert.Null(Read([],out var problem));
        Assert.Null(problem);
    }

    [Fact]
    public void A_complete_configuration_is_read_and_the_interval_is_clamped()
    {
        var settings=Read(Valid(),out var problem)!;
        Assert.Null(problem);
        Assert.Equal((Booking,Key,TimeSpan.FromSeconds(1)),(settings.BaseUrl,settings.ApiKey,settings.Interval));
        var fast=Valid();fast["BookingSync:PollSeconds"]="0";
        var slow=Valid();slow["BookingSync:PollSeconds"]="9999";
        Assert.Equal(TimeSpan.FromSeconds(1),Read(fast,out _)!.Interval);
        Assert.Equal(TimeSpan.FromSeconds(60),Read(slow,out _)!.Interval);
    }

    [Fact]
    public void The_switch_turns_a_complete_configuration_off()
    {
        var values=Valid();values["BookingSync:Enabled"]="false";
        Assert.Null(Read(values,out var problem));
        Assert.Null(problem);
    }

    [Theory]
    [InlineData("not a url",Key,"BaseUrl")]
    [InlineData("ftp://127.0.0.1/",Key,"BaseUrl")]
    [InlineData("http://booking.example.com",Key,"https")]
    [InlineData("http://127.0.0.1:5220","too-short","ApiKey")]
    [InlineData("http://127.0.0.1:5220",null,"ApiKey")]
    [InlineData(null,Key,"BaseUrl")]
    public void A_wrong_configuration_is_refused_with_the_reason_not_silently_ignored(string? baseUrl,string? key,string reason)
    {
        Assert.Null(Read(Valid(baseUrl,key),out var problem));
        Assert.Contains(reason,problem,StringComparison.Ordinal);
        Assert.DoesNotContain(Key,problem,StringComparison.Ordinal);
    }

    [Fact]
    public void A_remote_address_is_accepted_only_over_https()=>
        Assert.NotNull(Read(Valid("https://booking.example.com"),out _));

    [Theory]
    [InlineData("RESERVE","reserve")]
    [InlineData("CANCEL","cancel-reservation")]
    [InlineData("CHECK_IN",null)]
    [InlineData("check-out",null)]
    [InlineData("",null)]
    public void Only_reservations_and_cancellations_are_mapped_to_pms_commands(string action,string? expected)=>
        Assert.Equal(expected,BookingSyncService.ToPmsAction(action));

    [Theory]
    [InlineData(409,"OPERATION_ALREADY_APPLIED",BookingSyncDecision.Applied,null)]
    [InlineData(409,"TRANSACTION_RETRY_REQUIRED",BookingSyncDecision.Retry,null)]
    [InlineData(500,"INTERNAL_ERROR",BookingSyncDecision.Retry,null)]
    [InlineData(409,"STALE_ROW_VERSION",BookingSyncDecision.Rejected,"STALE_ROW_VERSION")]
    [InlineData(409,"ROOM_NOT_READY",BookingSyncDecision.Rejected,"ROOM_NOT_READY")]
    [InlineData(409,"ROOM_NOT_RESERVED",BookingSyncDecision.Rejected,"ROOM_NOT_RESERVED")]
    [InlineData(404,"ROOM_NOT_FOUND",BookingSyncDecision.Rejected,"ROOM_NOT_FOUND")]
    [InlineData(400,"INVALID_ROW_VERSION",BookingSyncDecision.Rejected,"INVALID_ROW_VERSION")]
    public void A_room_command_failure_is_answered_only_when_hotelops_knows_the_result(
        int status,string code,BookingSyncDecision decision,string? reported)=>
        Assert.Equal(new BookingSyncOutcome(decision,reported),BookingSyncService.Classify(new ApiException(status,code)));

    [Fact]
    public void A_concurrent_edit_is_a_stale_version_and_any_unknown_failure_stays_pending()
    {
        Assert.Equal(BookingSyncOutcome.Rejected("STALE_ROW_VERSION"),BookingSyncService.Classify(new DbUpdateConcurrencyException()));
        Assert.Equal(BookingSyncOutcome.Retry,BookingSyncService.Classify(new InvalidOperationException("boom")));
        Assert.Equal(BookingSyncOutcome.Retry,BookingSyncService.Classify(new TimeoutException()));
    }

    [Fact]
    public async Task Pending_requests_are_fetched_with_the_key_in_a_header_only()
    {
        var http=new Stub{Reply=_=>Json("""{"readAt":"2026-12-30T02:00:00Z","requests":[{"requestId":"6f1c0f0e-0000-4000-8000-000000000001","roomId":10,"action":"RESERVE","rowVersion":"AAAA","status":"PENDING_SYNC","createdAt":"2026-12-30T02:00:00Z","resolvedAt":null,"errorCode":null,"message":null}]}""")};

        var requests=await Client(http).Pending(CancellationToken.None);

        var request=Assert.Single(requests);
        Assert.Equal((Guid.Parse("6f1c0f0e-0000-4000-8000-000000000001"),10L,"RESERVE","AAAA"),
            (request.RequestId,request.RoomId,request.Action,request.RowVersion));
        var sent=Assert.Single(http.Sent);
        Assert.Equal((HttpMethod.Get,"/api/sync/requests","?status=PENDING_SYNC"),(sent.Method,sent.Path,sent.Query));
        Assert.Equal(Key,sent.Key);
        Assert.DoesNotContain(Key,sent.Path+sent.Query+sent.Body,StringComparison.Ordinal);
    }

    [Theory]
    [InlineData(BookingSyncDecision.Applied,null,"""{"outcome":"APPLIED"}""")]
    [InlineData(BookingSyncDecision.Rejected,"ROOM_NOT_READY","""{"outcome":"REJECTED","errorCode":"ROOM_NOT_READY"}""")]
    public async Task A_result_is_reported_for_the_request_id(BookingSyncDecision decision,string? code,string expected)
    {
        var http=new Stub{Reply=_=>new HttpResponseMessage(HttpStatusCode.NoContent)};
        var id=Guid.NewGuid();

        await Client(http).Report(id,new BookingSyncOutcome(decision,code),CancellationToken.None);

        var sent=Assert.Single(http.Sent);
        Assert.Equal((HttpMethod.Put,$"/api/sync/requests/{id}/result"),(sent.Method,sent.Path));
        Assert.Equal(expected,Compact(sent.Body));
        Assert.Equal(Key,sent.Key);
    }

    [Fact]
    public async Task Rooms_are_pushed_in_the_shape_booking_reads()
    {
        var http=new Stub{Reply=_=>new HttpResponseMessage(HttpStatusCode.NoContent)};
        var room=new BookingRoomPush(10,413,"DVBV","Chi nhánh Bùi Viện","101","RESERVED","PENDING_CLEANING",false,"AAAAAAAAB9A=",
            "Tầng 1",1,"STD","Standard",2,null);

        await Client(http).PushRooms([room],CancellationToken.None);

        var sent=Assert.Single(http.Sent);
        Assert.Equal((HttpMethod.Put,"/api/sync/rooms"),(sent.Method,sent.Path));
        using var body=JsonDocument.Parse(sent.Body);
        var pushed=Assert.Single(body.RootElement.GetProperty("rooms").EnumerateArray());
        Assert.Equal(["roomId","branchId","branchCode","branchName","code","operationalStatus","readiness","isBlocked","rowVersion",
            "floor","floorNumber","roomTypeCode","roomTypeName","capacity","cleaningStatus"],
            pushed.EnumerateObject().Select(p=>p.Name));
        Assert.Equal(("RESERVED","PENDING_CLEANING","AAAAAAAAB9A="),
            (pushed.GetProperty("operationalStatus").GetString(),pushed.GetProperty("readiness").GetString(),pushed.GetProperty("rowVersion").GetString()));
    }

    [Theory]
    [InlineData(HttpStatusCode.Unauthorized,"""{"error_code":"SYNC_KEY_REJECTED"}""","Integration:BookingSync:ApiKey")]
    [InlineData(HttpStatusCode.ServiceUnavailable,"""{"error_code":"SYNC_NOT_CONFIGURED"}""","no sync key")]
    [InlineData(HttpStatusCode.BadRequest,"""{"error_code":"VALIDATION_ERROR"}""","400 VALIDATION_ERROR")]
    [InlineData(HttpStatusCode.BadGateway,"not json","502")]
    public async Task A_refusal_from_booking_is_explained_without_exposing_the_key(HttpStatusCode status,string body,string expected)
    {
        var http=new Stub{Reply=_=>new HttpResponseMessage(status){Content=new StringContent(body,Encoding.UTF8,"application/json")}};

        var error=await Assert.ThrowsAsync<BookingSyncException>(()=>Client(http).PushRooms([],CancellationToken.None));

        Assert.Contains(expected,error.Message,StringComparison.Ordinal);
        Assert.DoesNotContain(Key,error.Message,StringComparison.Ordinal);
    }

    [Fact]
    public async Task A_redirect_is_not_followed_and_so_the_key_stays_with_the_configured_address()
    {
        var http=new Stub{Reply=_=>new HttpResponseMessage(HttpStatusCode.TemporaryRedirect){Headers={Location=new Uri("http://elsewhere.example/steal")}}};

        await Assert.ThrowsAsync<BookingSyncException>(()=>Client(http).Pending(CancellationToken.None));

        Assert.Single(http.Sent);
    }

    [Fact]
    public async Task Each_round_applies_requests_oldest_first_reports_them_then_pushes_the_rooms()
    {
        var first=Request("RESERVE");var second=Request("CANCEL");
        var http=new Stub{Reply=request=>request.Method==HttpMethod.Get?Json(PendingBody(first,second)):new HttpResponseMessage(HttpStatusCode.NoContent)};
        var service=new FakeService();

        await Worker(service).Tick(Client(http),CancellationToken.None);

        Assert.Equal([first.RequestId,second.RequestId],service.Applied);
        Assert.Equal(["GET /api/sync/requests",$"PUT /api/sync/requests/{first.RequestId}/result",
            $"PUT /api/sync/requests/{second.RequestId}/result","PUT /api/sync/rooms"],http.Sent.Select(s=>$"{s.Method} {s.Path}"));
        Assert.Equal("""{"outcome":"APPLIED"}""",Compact(http.Sent[1].Body));
    }

    [Fact]
    public async Task A_rejected_request_is_reported_with_its_reason_and_does_not_stop_the_round()
    {
        var first=Request("RESERVE");var second=Request("RESERVE");
        var http=new Stub{Reply=request=>request.Method==HttpMethod.Get?Json(PendingBody(first,second)):new HttpResponseMessage(HttpStatusCode.NoContent)};
        var service=new FakeService{Outcomes={[first.RequestId]=BookingSyncOutcome.Rejected("ROOM_NOT_READY")}};

        await Worker(service).Tick(Client(http),CancellationToken.None);

        Assert.Equal("""{"outcome":"REJECTED","errorCode":"ROOM_NOT_READY"}""",Compact(http.Sent[1].Body));
        Assert.Equal("""{"outcome":"APPLIED"}""",Compact(http.Sent[2].Body));
        Assert.Equal("/api/sync/rooms",http.Sent[^1].Path);
    }

    [Fact]
    public async Task An_undecided_request_is_not_reported_so_it_stays_pending_for_the_next_round()
    {
        var undecided=Request("RESERVE");var decided=Request("CANCEL");
        var http=new Stub{Reply=request=>request.Method==HttpMethod.Get?Json(PendingBody(undecided,decided)):new HttpResponseMessage(HttpStatusCode.NoContent)};
        var service=new FakeService{Outcomes={[undecided.RequestId]=BookingSyncOutcome.Retry}};

        await Worker(service).Tick(Client(http),CancellationToken.None);

        Assert.DoesNotContain(http.Sent,s=>s.Path.Contains(undecided.RequestId.ToString()));
        Assert.Contains(http.Sent,s=>s.Path.Contains(decided.RequestId.ToString()));
    }

    [Fact]
    public async Task When_booking_is_unreachable_the_round_fails_without_touching_any_room()
    {
        var http=new Stub{Reply=_=>throw new HttpRequestException("connection refused")};
        var service=new FakeService();

        await Assert.ThrowsAsync<HttpRequestException>(()=>Worker(service).Tick(Client(http),CancellationToken.None));

        Assert.Empty(service.Applied);
        Assert.Equal(0,service.Snapshots);
    }

    private static BookingRequest Request(string action)=>new(Guid.NewGuid(),10,action,"AAAA");

    private static string PendingBody(params BookingRequest[] requests)=>JsonSerializer.Serialize(new{requests=requests.Select(r=>new
        {requestId=r.RequestId,roomId=r.RoomId,action=r.Action,rowVersion=r.RowVersion,status="PENDING_SYNC"})});

    private static BookingSyncClient Client(Stub http)=>new(new HttpClient(http),new BookingSyncSettings(Booking,Key,TimeSpan.FromSeconds(5)));

    private static BookingSyncWorker Worker(FakeService service)
    {
        var services=new ServiceCollection().AddScoped<IBookingSyncService>(_=>service).BuildServiceProvider();
        return new BookingSyncWorker(services.GetRequiredService<IServiceScopeFactory>(),null!,new ConfigurationBuilder().Build(),
            NullLogger<BookingSyncWorker>.Instance);
    }

    private static HttpResponseMessage Json(string body)=>new(HttpStatusCode.OK){Content=new StringContent(body,Encoding.UTF8,"application/json")};

    private static string Compact(string json){using var document=JsonDocument.Parse(json);return JsonSerializer.Serialize(document.RootElement);}

    private sealed class FakeService:IBookingSyncService
    {
        public List<Guid> Applied{get;}=[];
        public Dictionary<Guid,BookingSyncOutcome> Outcomes{get;}=[];
        public int Snapshots{get;private set;}
        public Task<BookingSyncOutcome> Apply(BookingRequest request,CancellationToken ct)
        {
            Applied.Add(request.RequestId);
            return Task.FromResult(Outcomes.GetValueOrDefault(request.RequestId,BookingSyncOutcome.Applied));
        }
        public Task<IReadOnlyList<BookingRoomPush>> Snapshot(CancellationToken ct){Snapshots++;return Task.FromResult<IReadOnlyList<BookingRoomPush>>([]);}
    }

    private sealed record Sent(HttpMethod Method,string Path,string Query,string Body,string? Key);

    private sealed class Stub:HttpMessageHandler
    {
        public Func<HttpRequestMessage,HttpResponseMessage> Reply{get;init;}=_=>new(HttpStatusCode.OK);
        public List<Sent> Sent{get;}=[];
        protected override async Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken cancellationToken)
        {
            request.Headers.TryGetValues(BookingSyncSettings.HeaderName,out var keys);
            Sent.Add(new(request.Method,request.RequestUri!.AbsolutePath,request.RequestUri.Query,
                request.Content==null?"":await request.Content.ReadAsStringAsync(cancellationToken),keys?.SingleOrDefault()));
            return Reply(request);
        }
    }
}
