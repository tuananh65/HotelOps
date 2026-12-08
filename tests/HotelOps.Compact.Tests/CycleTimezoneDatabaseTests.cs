using HotelOps.Api.Compact.Entities;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Xunit;
using static HotelOps.Compact.Tests.HousekeepingDispatchFixture;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class CycleTimezoneDatabaseTests
{
    [CycleDatabaseTheory]
    [InlineData("Asia/Tokyo", false)]
    [InlineData("Asia/Tokyo", true)]
    [InlineData("America/New_York", false)]
    [InlineData("US/Eastern", true)]
    [InlineData("Tokyo Standard Time", false)]
    [InlineData("Etc/UTC", true)]
    public async Task SqlGuardResolvesSupportedNamesAndStillDetectsOvernightConflicts(string timezone, bool overlap)
    {
        Assert.Equal("HotelOpsCompactCycleTest20261207", new SqlConnectionStringBuilder(
            Environment.GetEnvironmentVariable("HOTELOPS_DISPATCH_TEST")).InitialCatalog);
        await using var fixture = await Open();
        var branch = await fixture.Db.Branches.SingleAsync(b => b.BranchId == fixture.Branch, Ct);
        branch.Timezone = timezone;
        await fixture.Db.SaveChangesAsync(Ct);
        var user = await fixture.NewUser("HK_STAFF");
        var night = await fixture.NewShift("HK_STAFF", 960, 1500);
        var day = new DateOnly(2026, 12, 7);
        await fixture.AddDuty(user, night, fixture.Pairs[0], working: false, date: day);
        if (overlap)
        {
            var failure = await Assert.ThrowsAsync<DbUpdateException>(() => fixture.AddDuty(user, fixture.Shift,
                fixture.Pairs[0], working: false, date: day.AddDays(1)));
            Assert.Equal(51962, Assert.IsType<SqlException>(failure.InnerException).Number);
            Assert.Contains("overlapping shifts", failure.InnerException!.Message);
        }
        else
        {
            await fixture.AddDuty(user, fixture.Shift, fixture.Pairs[0], working: false, date: day.AddDays(2));
            Assert.Equal(2, await fixture.Db.WorkdayAssignments.CountAsync(a => a.UserId == user, Ct));
        }
    }
}
