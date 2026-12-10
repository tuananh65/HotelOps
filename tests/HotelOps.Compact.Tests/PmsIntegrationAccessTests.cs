using System.Security.Claims;
using System.Text.Encodings.Web;
using HotelOps.Api.Compact.Controllers;
using HotelOps.Api.Compact.Security;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class PmsIntegrationAccessTests
{
    private const string Key="unit-test-placeholder-not-a-real-key";

    private sealed class Options:IOptionsMonitor<AuthenticationSchemeOptions>
    {
        public AuthenticationSchemeOptions CurrentValue{get;}=new();
        public AuthenticationSchemeOptions Get(string? name)=>CurrentValue;
        public IDisposable? OnChange(Action<AuthenticationSchemeOptions,string?> listener)=>null;
    }

    private static async Task<AuthenticateResult> Authenticate(string? configured,string? supplied)
    {
        var configuration=new ConfigurationBuilder().AddInMemoryCollection(
            new Dictionary<string,string?>{[PmsApiKeyAuthentication.ConfigurationKey]=configured}).Build();
        var handler=new PmsApiKeyAuthentication(new Options(),NullLoggerFactory.Instance,UrlEncoder.Default,configuration);
        var context=new DefaultHttpContext();
        if(supplied!=null)context.Request.Headers[PmsApiKeyAuthentication.HeaderName]=supplied;
        await handler.InitializeAsync(new(PmsApiKeyAuthentication.SchemeName,null,typeof(PmsApiKeyAuthentication)),context);
        return await handler.AuthenticateAsync();
    }

    [Fact]
    public async Task Configured_key_authenticates_a_system_that_is_not_a_staff_account()
    {
        var result=await Authenticate(Key,Key);
        Assert.True(result.Succeeded);
        Assert.Null(result.Principal!.FindFirst(ClaimTypes.NameIdentifier));
        Assert.Null(result.Principal.FindFirst("session_id"));
        Assert.NotNull(result.Principal.FindFirst(PmsApiKeyAuthentication.ClientClaim));
    }

    [Theory]
    [InlineData(Key,null)]
    [InlineData(Key,"unit-test-placeholder-another-wrong-key")]
    [InlineData(null,Key)]
    [InlineData("",Key)]
    [InlineData("too-short","too-short")]
    public async Task Missing_wrong_or_unconfigured_key_is_not_authenticated(string? configured,string? supplied)=>
        Assert.False((await Authenticate(configured,supplied)).Succeeded);

    [Fact]
    public void Only_the_pms_controller_accepts_the_key()
    {
        var accepting=typeof(PmsController).Assembly.GetTypes().Where(t=>typeof(ControllerBase).IsAssignableFrom(t))
            .Where(t=>t.GetCustomAttributes(typeof(AuthorizeAttribute),true).Cast<AuthorizeAttribute>()
                .Concat(t.GetMethods().SelectMany(m=>m.GetCustomAttributes(typeof(AuthorizeAttribute),true).Cast<AuthorizeAttribute>()))
                .Any(a=>a.AuthenticationSchemes?.Contains(PmsApiKeyAuthentication.SchemeName)==true));
        Assert.Equal([typeof(PmsController)],accepting);
    }

    [Fact]
    public void Pms_commands_are_not_subject_to_a_personal_shift()=>
        Assert.False(ShiftCommandAccess.IsBusinessCommand("POST","/api/v2/pms/rooms/1/actions/check-in"));

    // "action" is a reserved MVC route value: a parameter with that name never matches.
    [Fact]
    public void Command_route_does_not_use_a_reserved_route_value()=>Assert.Equal("rooms/{id:long}/actions/{command}",
        typeof(PmsController).GetMethod(nameof(PmsController.Act))!.GetCustomAttributes(typeof(HttpPostAttribute),false)
            .Cast<HttpPostAttribute>().Single().Template);
}
