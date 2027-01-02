using System.Reflection;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class AwaitingReceiptQueryTests
{
    [Fact]
    public void AwaitingReceiptTranslatesToOneQuery()
    {
        using var db = new HotelOpsCompactDbContext(new DbContextOptionsBuilder<HotelOpsCompactDbContext>()
            .UseSqlServer("Server=localhost;Database=TranslationOnly;Integrated Security=true").Options);
        var method = typeof(DocumentService).GetMethod("AwaitingReceipt", BindingFlags.Static | BindingFlags.NonPublic)!;
        var sql = ((IQueryable)method.Invoke(null, [db, new long[] { 1, 2 }])!).ToQueryString();
        Assert.Contains("'ISSUE'", sql);
        Assert.Contains("'ADDITIONAL'", sql);
        Assert.Contains("'RECEIPT'", sql);
    }
}
