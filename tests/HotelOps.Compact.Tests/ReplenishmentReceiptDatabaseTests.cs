using System.Security.Claims;
using System.Security.Cryptography;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Entities;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Security;
using HotelOps.Api.Compact.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Abstractions;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Routing;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class ReplenishmentReceiptDatabaseTests
{
    private sealed class Context:IHttpContextAccessor { public HttpContext? HttpContext {get;set;} }
    private sealed class Clock:TimeProvider { public override DateTimeOffset GetUtcNow()=>new(2026,11,27,3,0,0,TimeSpan.Zero); }
    [TaskSupplyDatabaseFact]
    public async Task ApprovedMixedReplenishmentReceivesOnceWithoutClassifyingAssetsAsConsumables()
    {
        // Historical test identity retained. Owner-approved 14/12 lifecycle supersedes
        // automatic kits/norm consumption; the exact NormSql guard remains in the fixture.
        await V3IntegrationTests.NormReplenishment();
    }
}
