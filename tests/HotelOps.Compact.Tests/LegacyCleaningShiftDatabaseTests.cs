using System.Reflection;
using System.Security.Claims;
using System.Security.Cryptography;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class LegacyCleaningShiftDatabaseTests
{
    private sealed class Clock : TimeProvider
    {
        public DateTime Now = new(2026,11,27,8,5,0,DateTimeKind.Utc);
        public override DateTimeOffset GetUtcNow() => new(Now);
    }

    [AutomaticShiftDatabaseFact]
    public async Task CurrentShiftConsumesFullNormForPreviouslyStartedCleaningAndPreservesHistory()
    {
        // Historical test identity retained. Owner-approved 14/12 lifecycle supersedes
        // automatic kits/norm consumption; the exact NormSql guard remains in the fixture.
        await V3IntegrationTests.NormHistorical(true);
    }
}

public sealed partial class V3IntegrationTests
{
    [V3DatabaseFact]
    public async Task V3PreviouslyStartedCleaningUsesActualCurrentHoldingsAndPreservesOtherWorkHistory()
    {
        await using var f=await Open();var user=await ManualShift(f);var balance=await ReceiveFive(f);
        var previous=await ManualCleaning(f,user);
        await f.Supplies.RecordUse(previous.WorkId,new(Guid.NewGuid(),[new(balance.BalanceId,1)]),Ct);
        var history=await f.Db.StaffSupplyLedgers.AsNoTracking().Where(l=>l.WorkId==previous.WorkId).OrderBy(l=>l.LedgerId)
            .Select(l=>new{l.LedgerId,l.Quantity,l.BalanceId,l.ReservationId,l.OperationKey}).ToArrayAsync();
        Assert.NotEmpty(history);
        var work=await ManualCleaning(f,user);work.ActualStartAt=f.Clock.GetUtcNow().UtcDateTime.AddDays(-1);
        await f.Db.SaveChangesAsync();
        var movements=await f.Db.StockMovements.CountAsync();var allocations=await f.Db.StaffSupplyAllocations.CountAsync();
        var guard=typeof(WorkService).GetMethod("RequireExistingCleaningExecution",BindingFlags.Instance|BindingFlags.NonPublic)!;
        await (Task)guard.Invoke(f.Work,[work.WorkId,f.Branch,Ct])!;
        var acceptance=typeof(StaffSupplyService).GetMethod("ConsumeForAcceptance",BindingFlags.Instance|BindingFlags.NonPublic)!;
        Assert.Equal("MANUAL_RECEIVED_HOLDINGS",await (Task<string>)acceptance.Invoke(f.Supplies,[work.WorkId,Guid.NewGuid(),Ct])!);
        Assert.False(await f.Db.StaffSupplyLedgers.AnyAsync(l=>l.WorkId==work.WorkId&&l.Kind=="USE"));
        var use=new RecordMaterialUseRequest(Guid.NewGuid(),[new(balance.BalanceId,2)],"Actual current-shift usage on carried work");
        await f.Supplies.RecordUse(work.WorkId,use,Ct);await f.Supplies.RecordUse(work.WorkId,use,Ct);
        Assert.Equal(2,await f.Db.StaffSupplyLedgers.Where(l=>l.WorkId==work.WorkId&&l.Kind=="USE").SumAsync(l=>l.Quantity));
        Assert.Equal(history,await f.Db.StaffSupplyLedgers.AsNoTracking().Where(l=>l.WorkId==previous.WorkId).OrderBy(l=>l.LedgerId)
            .Select(l=>new{l.LedgerId,l.Quantity,l.BalanceId,l.ReservationId,l.OperationKey}).ToArrayAsync());
        Assert.Equal(allocations,await f.Db.StaffSupplyAllocations.CountAsync());Assert.Equal(movements,await f.Db.StockMovements.CountAsync());
    }
}
