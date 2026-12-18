using System.Text.Json;
using Microsoft.Data.SqlClient;
using Xunit;
using static HotelOps.Compact.Tests.HousekeepingDispatchFixture;

namespace HotelOps.Compact.Tests;

[Collection("Note2511 SQL")]
public sealed class HousekeepingRosterDatabaseTests
{
    [CycleDatabaseTheory]
    [InlineData(2026, 12, 7)]
    [InlineData(2027, 1, 1)]
    public async Task PersonnelRosterShowsMidnightEndingDutyOnlyOnItsStartDate(int year, int month, int day)
    {
        Assert.Equal("HotelOpsCompactCycleTest20261207", new SqlConnectionStringBuilder(
            Environment.GetEnvironmentVariable("HOTELOPS_DISPATCH_TEST")).InitialCatalog);
        await using var fixture = await Open();
        var employee = await fixture.NewUser("HK_STAFF");
        var night = await fixture.NewShift("HK_STAFF", 960, 1440);
        var today = new DateOnly(year, month, day);
        fixture.Clock.Now = DateTime.SpecifyKind(today.AddDays(-1).ToDateTime(new TimeOnly(16, 0)), DateTimeKind.Utc);
        await fixture.AddDuty(employee, night, fixture.Pairs[0], date: today.AddDays(-1));
        fixture.Clock.Now = DateTime.SpecifyKind(today.ToDateTime(new TimeOnly(0, 30)), DateTimeKind.Utc);
        await fixture.Login(fixture.Supervisor);

        var result = JsonSerializer.SerializeToElement(await fixture.Work.Housekeepers(fixture.Branch, today.AddDays(-1), Ct));
        var person = Assert.Single(result.GetProperty("items").EnumerateArray(), row => row.GetProperty("UserId").GetInt64() == employee);
        var shift = Assert.Single(person.GetProperty("shifts").EnumerateArray());
        Assert.Equal(today.AddDays(-1).ToString("yyyy-MM-dd"), shift.GetProperty("WorkDate").GetString());
        Assert.Equal(960, shift.GetProperty("StartMinute").GetInt32());
        Assert.Equal(1440, shift.GetProperty("EndMinute").GetInt32());
        Assert.Equal("WORKING", shift.GetProperty("Status").GetString());

        var next = JsonSerializer.SerializeToElement(await fixture.Work.Housekeepers(fixture.Branch, today, Ct));
        var nextPerson = Assert.Single(next.GetProperty("items").EnumerateArray(), row => row.GetProperty("UserId").GetInt64() == employee);
        Assert.Empty(nextPerson.GetProperty("shifts").EnumerateArray());
    }
}
