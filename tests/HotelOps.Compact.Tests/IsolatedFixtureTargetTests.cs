using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class IsolatedFixtureTargetTests
{
    [Theory]
    [InlineData("HotelOpsCompact", "B")]
    [InlineData("HotelOpsCompactSimulationTest", "B")]
    [InlineData("HotelOpsCompactDispatchTest202612062008", "C")]
    [InlineData("HotelOpsCompactDispatchTest20261206200802", "B")]
    [InlineData("HotelOpsCompactCycleTest20261207", "C")]
    [InlineData("HotelOpsCompactV3Test9999", "C")]
    public void RejectsPrimaryUnrelatedAndWrongExecutionClass(string database, string executionClass) =>
        Assert.Throws<InvalidOperationException>(() => IsolatedFixtureTarget.ValidateConfiguration(
            $"Server=KienPC\\SQL2022;Database={database};Integrated Security=True", executionClass));

    [Theory]
    [InlineData("localhost", "True")]
    [InlineData("KIENPC", "True")]
    [InlineData("KienPC\\OTHER", "True")]
    [InlineData("remote\\SQL2022", "True")]
    [InlineData("KienPC\\SQL2022", "False")]
    public void RejectsUnapprovedServerAndAuthentication(string server, string integrated) =>
        Assert.Throws<InvalidOperationException>(() => IsolatedFixtureTarget.ValidateConfiguration(
            $"Server={server};Database=HotelOpsCompactDispatchTest202612062008;Integrated Security={integrated}", "B"));

    [Theory]
    [InlineData("KIENPC", "", "HotelOpsCompactDispatchTest202612062008")]
    [InlineData("KIENPC\\SQL2022", "OTHER", "HotelOpsCompactDispatchTest202612062008")]
    [InlineData("KIENPC\\SQL2022", "SQL2022", "HotelOpsCompact")]
    [InlineData("KIENPC\\SQL2022", "SQL2022", "HotelOpsCompactCycleTest20261207")]
    public void RejectsResolvedIdentityMismatch(string server, string instance, string database) =>
        Assert.Throws<InvalidOperationException>(() => IsolatedFixtureTarget.ValidateIdentity(server, instance, database,
            "HotelOpsCompactDispatchTest202612062008"));

    [Fact]
    public void RequiresExplicitConnectionWithoutFallback() =>
        Assert.Throws<InvalidOperationException>(() => IsolatedFixtureTarget.ValidateConfiguration(null, "B"));

    [Theory]
    [InlineData("HotelOpsCompactDispatchTest202612062008", "B")]
    [InlineData("HotelOpsCompactCycleTest20261207", "B")]
    [InlineData("HotelOpsCompactDispatchTest20261206200802", "C")]
    public void AdmitsOnlyExplicitNamedInstanceAndClass(string database, string executionClass)
    {
        var parsed = IsolatedFixtureTarget.ValidateConfiguration(
            $"Server=KienPC\\SQL2022;Database={database};Integrated Security=True", executionClass);
        IsolatedFixtureTarget.ValidateIdentity("KIENPC\\SQL2022", "SQL2022", database, parsed.InitialCatalog);
    }
}
