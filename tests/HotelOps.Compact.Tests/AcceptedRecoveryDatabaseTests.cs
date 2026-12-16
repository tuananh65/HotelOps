using System.Reflection;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class AcceptedRecoveryDatabaseTests
{
    private sealed class Clock : TimeProvider
    {
        public DateTime Now = new(2026,11,27,8,5,0,DateTimeKind.Utc);
        public override DateTimeOffset GetUtcNow() => new(Now);
    }

    [AutomaticShiftDatabaseFact]
    public async Task RecoveryIsAtomicPreservesHistoryAndReturnsOnlyUnusedCurrentCustody()
    {
        // Historical test identity retained. Owner-approved 14/12 lifecycle supersedes
        // automatic kits/norm consumption; the exact NormSql guard remains in the fixture.
        await V3IntegrationTests.NormAcceptedRecovery(false);
    }
}
