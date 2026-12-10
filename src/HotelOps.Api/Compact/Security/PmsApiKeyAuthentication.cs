using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Encodings.Web;
using Microsoft.AspNetCore.Authentication;
using Microsoft.Extensions.Options;

namespace HotelOps.Api.Compact.Security;

// System-to-system authentication for the external PMS. The principal deliberately carries no
// user id: it is not a staff account, has no role, branch membership or shift, and is accepted
// only by the endpoints that name this scheme.
public sealed class PmsApiKeyAuthentication(IOptionsMonitor<AuthenticationSchemeOptions> options,
    ILoggerFactory logger,UrlEncoder encoder,IConfiguration configuration)
    :AuthenticationHandler<AuthenticationSchemeOptions>(options,logger,encoder)
{
    public const string SchemeName="PmsApiKey";
    public const string HeaderName="X-Pms-Api-Key";
    public const string ConfigurationKey="PmsIntegration:ApiKey";
    public const string ClientClaim="pms_client";
    private const int MinimumKeyLength=32;

    protected override Task<AuthenticateResult> HandleAuthenticateAsync()
    {
        if(!Request.Headers.TryGetValue(HeaderName,out var supplied)||supplied.Count!=1)
            return Task.FromResult(AuthenticateResult.NoResult());
        // No configured key means the integration is switched off, never open.
        var expected=configuration[ConfigurationKey];
        if(expected is not {Length:>=MinimumKeyLength}||!Matches(expected,supplied.ToString()))
            return Task.FromResult(AuthenticateResult.Fail("Invalid PMS API key."));
        var identity=new ClaimsIdentity([new Claim(ClientClaim,"booking-simulator")],SchemeName);
        return Task.FromResult(AuthenticateResult.Success(new(new ClaimsPrincipal(identity),SchemeName)));
    }

    private static bool Matches(string expected,string supplied)=>CryptographicOperations.FixedTimeEquals(
        SHA256.HashData(Encoding.UTF8.GetBytes(expected)),SHA256.HashData(Encoding.UTF8.GetBytes(supplied)));
}
