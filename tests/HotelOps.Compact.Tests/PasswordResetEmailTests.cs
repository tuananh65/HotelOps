using System.Net;
using System.Net.Mail;
using System.Text.Json;
using HotelOps.Api.Compact.Infrastructure;
using HotelOps.Api.Compact.Services;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace HotelOps.Compact.Tests;

public sealed class PasswordResetEmailTests
{
    private static IConfiguration Settings(string? key=null,string? value=null)
    {
        var values=new Dictionary<string,string?>{
            ["PasswordResetEmail:Host"]="smtp.example.invalid",
            ["PasswordResetEmail:Port"]="587",
            ["PasswordResetEmail:Username"]="smtp-test-user",
            ["PasswordResetEmail:Password"]="test-only-not-a-real-secret"
        };
        if(key!=null)values["PasswordResetEmail:"+key]=value;
        return new ConfigurationBuilder().AddInMemoryCollection(values).Build();
    }

    [Theory]
    [InlineData(DateTimeKind.Utc)]
    [InlineData(DateTimeKind.Unspecified)]
    public async Task ConfiguredTransportUsesOfficialSenderTlsAndStoredRecipient(DateTimeKind kind)
    {
        var password=TemporaryAccountPassword.Generate();
        var expiry=new DateTime(2026,12,31,18,30,0,kind);
        var mail=new FakeTransport(Settings(),(client,message,ct)=>{
            Assert.Equal("smtp.example.invalid",client.Host);
            Assert.Equal(587,client.Port);
            Assert.True(client.EnableSsl);
            Assert.False(client.UseDefaultCredentials);
            Assert.True(ct.CanBeCanceled);
            Assert.Equal("founder@blackgrid.site",message.From!.Address);
            Assert.Equal("HotelOps",message.From.DisplayName);
            Assert.Equal("employee@example.invalid",Assert.Single(message.To).Address);
            Assert.Empty(message.CC);Assert.Empty(message.Bcc);
            Assert.False(message.IsBodyHtml);
            Assert.True(message.Body.Contains(password,StringComparison.Ordinal),"Temporary credential missing from message.");
            Assert.True(message.Body.Contains("01/01/2027 01:30 (giờ Việt Nam)",StringComparison.Ordinal));
            Assert.True(message.Body.Contains("employee-login",StringComparison.Ordinal));
            Assert.False(message.Body.Contains("test-only-not-a-real-secret",StringComparison.Ordinal),"SMTP credential must not be included in message.");
            return Task.CompletedTask;
        });
        Assert.True(mail.IsConfigured);
        await mail.Send("employee@example.invalid","employee-login",password,expiry,default);
        Assert.Equal(1,mail.Calls);
    }

    [Theory]
    [InlineData("Host",null)]
    [InlineData("Host","https://smtp.example.invalid")]
    [InlineData("Port","465")]
    [InlineData("Port","0")]
    [InlineData("Port","65536")]
    [InlineData("Port","invalid")]
    [InlineData("From","invalid")]
    [InlineData("From","Display Name <sender@example.invalid>")]
    [InlineData("Username","")]
    [InlineData("Password","")]
    public async Task InvalidConfigurationNeverAttemptsDelivery(string key,string? value)
    {
        var mail=new FakeTransport(Settings(key,value),(_,_,_)=>throw new InvalidOperationException("Delivery must not be called."));
        Assert.False(mail.IsConfigured);
        var error=await Assert.ThrowsAsync<ApiException>(()=>mail.Send("employee@example.invalid","user",TemporaryAccountPassword.Generate(),DateTime.UtcNow.AddHours(24),default));
        Assert.Equal("EMAIL_NOT_CONFIGURED",error.Code);
        Assert.Equal(0,mail.Calls);
    }

    [Fact]
    public async Task ExplicitVerifiedSenderCanOverrideDefault()
    {
        var mail=new FakeTransport(Settings("From","verified@example.invalid"),(_,message,_)=>{
            Assert.Equal("verified@example.invalid",message.From!.Address);
            return Task.CompletedTask;
        });
        await mail.Send("employee@example.invalid","user",TemporaryAccountPassword.Generate(),DateTime.UtcNow.AddHours(24),default);
    }

    [Fact]
    public async Task RequestGmailRemainsAvailableWithoutServerSettings()
    {
        var gmail=GmailSender.From("sender@gmail.com","abcd efgh ijkl mnop")!;
        var mail=new FakeTransport(new ConfigurationBuilder().Build(),(client,message,_)=>{
            Assert.Equal("smtp.gmail.com",client.Host);Assert.Equal(587,client.Port);Assert.True(client.EnableSsl);
            Assert.Equal("sender@gmail.com",message.From!.Address);
            var credentials=Assert.IsType<NetworkCredential>(client.Credentials);
            Assert.True(credentials.UserName==gmail.Address&&credentials.Password==gmail.AppPassword,"Request credentials were not used.");
            return Task.CompletedTask;
        });
        Assert.False(mail.IsConfigured);
        await mail.Send("employee@example.invalid","user",TemporaryAccountPassword.Generate(),DateTime.UtcNow.AddHours(24),default,gmail);
        Assert.Equal(1,mail.Calls);
    }

    [Theory]
    [InlineData(false,"PASSWORD_EMAIL_FAILED",502)]
    [InlineData(true,"PASSWORD_EMAIL_TIMEOUT",504)]
    public async Task TransportFailuresAreSanitizedAndNeverRetried(bool timeout,string code,int status)
    {
        var mail=new FakeTransport(Settings(),(_,_,_)=>timeout
            ?Task.FromException(new OperationCanceledException("sensitive transport details"))
            :Task.FromException(new SmtpException("sensitive transport details")));
        var error=await Assert.ThrowsAsync<ApiException>(()=>mail.Send("employee@example.invalid","user",TemporaryAccountPassword.Generate(),DateTime.UtcNow.AddHours(24),default));
        Assert.Equal(code,error.Code);Assert.Equal(status,error.Status);Assert.Equal(1,mail.Calls);
        Assert.False(error.ToString().Contains("sensitive transport details",StringComparison.Ordinal));
    }

    [Fact]
    public async Task CallerCancellationIsNotReportedAsSmtpTimeout()
    {
        using var cancellation=new CancellationTokenSource();cancellation.Cancel();
        var mail=new FakeTransport(Settings(),(_,_,ct)=>Task.FromCanceled(ct));
        await Assert.ThrowsAnyAsync<OperationCanceledException>(()=>mail.Send("employee@example.invalid","user",TemporaryAccountPassword.Generate(),DateTime.UtcNow.AddHours(24),cancellation.Token));
        Assert.Equal(1,mail.Calls);
    }

    [Fact]
    public async Task ForgotPasswordReturnsSameInstructionsWithoutAnyDatabaseOrMailDependencies()
    {
        // Null dependencies ensure that even a lookup/transaction or token creation fails this test.
        var service=new AccountInvitationService(null!,null!,null!,null!,null!,null!,TimeProvider.System,null!);
        var known=JsonSerializer.Serialize(await service.Forgot(new("employee"),default));
        var unknown=JsonSerializer.Serialize(await service.Forgot(new("unknown@example.invalid"),default));
        Assert.Equal(known,unknown);
        Assert.Equal("Nếu bạn cần đặt lại mật khẩu, vui lòng liên hệ quản trị viên.",JsonSerializer.Deserialize<JsonElement>(known).GetProperty("message").GetString());
    }

    private sealed class FakeTransport(IConfiguration settings,Func<SmtpClient,MailMessage,CancellationToken,Task> deliver):PasswordResetEmail(settings)
    {
        public int Calls {get;private set;}
        protected override Task Deliver(SmtpClient client,MailMessage message,CancellationToken ct)
        {
            Calls++;
            return deliver(client,message,ct);
        }
    }
}
