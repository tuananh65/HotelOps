namespace HotelOps.Api.Compact.Services;

// Runs the Booking Simulator integration. It has its own switch (BookingSync:*) on purpose: the scheduled-operations
// flags (Compact:WorkerEnabled and the others) stay off for local runs and must not silence this integration.
public sealed class BookingSyncWorker(IServiceScopeFactory scopes,IHttpClientFactory clients,IConfiguration configuration,
    ILogger<BookingSyncWorker> logger):BackgroundService
{
    public const string ClientName="booking-sync";

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var settings=BookingSyncSettings.Read(configuration,out var problem);
        if(settings==null)
        {
            if(problem!=null)logger.LogError("Booking sync is off: {Problem}",problem);
            else logger.LogInformation("Booking sync is off: BookingSync:BaseUrl and BookingSync:ApiKey are not configured.");
            return;
        }
        var client=new BookingSyncClient(clients.CreateClient(ClientName),settings);
        logger.LogInformation("Booking sync pushes rooms to {Address} every {Seconds}s.",settings.BaseUrl.GetLeftPart(UriPartial.Authority),(int)settings.Interval.TotalSeconds);
        var failing=false;
        using var timer=new PeriodicTimer(settings.Interval);
        do{
            try{await Tick(client,stoppingToken);if(failing)logger.LogInformation("Booking sync is working again.");failing=false;}
            catch(OperationCanceledException) when(stoppingToken.IsCancellationRequested){break;}
            catch(Exception e){
                // Booking being down is routine; say so once per outage instead of every few seconds.
                if(!failing)logger.LogWarning("Booking sync failed and will keep retrying: {Reason}",e is BookingSyncException or HttpRequestException or TaskCanceledException?e.Message:e.ToString());
                failing=true;
            }
        }while(await timer.WaitForNextTickAsync(stoppingToken));
    }

    // Requests first, so the board pushed right after already shows their effect.
    public async Task Tick(BookingSyncClient client,CancellationToken ct)
    {
        foreach(var request in await client.Pending(ct))
        {
            // A fresh scope per request: a failed command must not leave tracked changes behind for the next one.
            BookingSyncOutcome outcome;
            await using(var scope=scopes.CreateAsyncScope())
                outcome=await scope.ServiceProvider.GetRequiredService<IBookingSyncService>().Apply(request,ct);
            if(outcome.Decision==BookingSyncDecision.Retry)
            {
                logger.LogWarning("Booking request {RequestId} could not be decided yet; it stays pending.",request.RequestId);
                continue;
            }
            await client.Report(request.RequestId,outcome,ct);
            logger.LogInformation("Booking request {RequestId} ({Action}, room {RoomId}) {Decision} {Code}",
                request.RequestId,request.Action,request.RoomId,outcome.Decision,outcome.ErrorCode);
        }
        await using var snapshotScope=scopes.CreateAsyncScope();
        var rooms=await snapshotScope.ServiceProvider.GetRequiredService<IBookingSyncService>().Snapshot(ct);
        await client.PushRooms(rooms,ct);
    }
}
