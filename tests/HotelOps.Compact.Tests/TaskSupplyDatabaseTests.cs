using System.Data.Common;
using Microsoft.EntityFrameworkCore.Diagnostics;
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

public sealed class TaskSupplyDatabaseFactAttribute : FactAttribute
{
    public TaskSupplyDatabaseFactAttribute()
    {
        if (string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("HOTELOPS_TASK_SUPPLY_TEST")))
            Skip = "Requires an isolated TaskSupplies clone with the owner-approved receipt fixture.";
    }
}

[Collection("Note2511 SQL")]
public sealed class TaskSupplyDatabaseTests
{
    private sealed class AcceptanceFailure : DbCommandInterceptor
    {
        public bool Armed { get; set; }
        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(DbCommand command,CommandEventData eventData,
            InterceptionResult<DbDataReader> result,CancellationToken ct=default)
        {
            if(Armed&&command.CommandText.Contains("INSERT INTO [audit_logs]")
                &&command.Parameters.Cast<DbParameter>().Any(p=>Equals(p.Value,"SUPPLIES_CONSUMED_AT_ACCEPTANCE"))){
                Armed=false;
                throw new InvalidOperationException("Injected acceptance audit failure after consumption writes");
            }
            return base.ReaderExecutingAsync(command,eventData,result,ct);
        }
    }

    private sealed class FixtureClock : TimeProvider
    {
        public DateTimeOffset Now = new(2026, 11, 27, 8, 25, 0, TimeSpan.Zero);
        public override DateTimeOffset GetUtcNow() => Now;
    }

    [TaskSupplyDatabaseFact]
    public async Task AcceptanceConsumesFullNormOnceAndCompletionAfterShiftDoesNotChargeAgain()
    {
        // Historical test identity retained. Owner-approved 14/12 lifecycle supersedes
        // automatic kits/norm consumption; the exact NormSql guard remains in the fixture.
        await V3IntegrationTests.NormAcceptedRecovery(true);
    }
}
