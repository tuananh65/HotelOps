using System.Security.Claims;
using System.Security.Cryptography;
using System.Text.Json;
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

public sealed class AutomaticShiftDatabaseFactAttribute : FactAttribute
{
    public AutomaticShiftDatabaseFactAttribute()
    {
        if (string.IsNullOrEmpty(Environment.GetEnvironmentVariable("HOTELOPS_AUTO_SHIFT_TEST")))
            Skip = "Requires a backed-up, isolated HotelOpsCompactWorkdayTestAuto clone.";
    }
}

[Collection("Note2511 SQL")]
public sealed class AutomaticShiftDatabaseTests
{
    private sealed class ShiftClock(DateTime now) : TimeProvider
    {
        public DateTime Now { get; set; } = now;
        public override DateTimeOffset GetUtcNow() => new(Now, TimeSpan.Zero);
    }

    [AutomaticShiftDatabaseFact]
    public async Task InitialKitShortageIssuesNothingAndKeepsSnapshotForRefill()
    {
        // Historical test identity retained. Owner-approved 14/12 lifecycle supersedes
        // automatic kits/norm consumption; the exact NormSql guard remains in the fixture.
        await V3IntegrationTests.NormInitialShortage();
    }

    [AutomaticShiftDatabaseFact]
    public async Task StaleInitialKitUnitDoesNotAbortShiftSynchronizationOrIssuePartialStock()
    {
        // Historical test identity retained. Owner-approved 14/12 lifecycle supersedes
        // automatic kits/norm consumption; the exact NormSql guard remains in the fixture.
        await V3IntegrationTests.NormStaleUnit();
    }

    [AutomaticShiftDatabaseFact]
    public async Task ScheduledStaffWaitForOldCustodyBeforeNewShiftAndOperateWithoutCheckIn()
    {
        // Historical test identity retained. Owner-approved 14/12 lifecycle supersedes
        // automatic kits/norm consumption; the exact NormSql guard remains in the fixture.
        await V3IntegrationTests.NormScheduledStaff();
    }
}
