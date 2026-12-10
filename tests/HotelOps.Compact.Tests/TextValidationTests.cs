using System.ComponentModel.DataAnnotations;
using System.Reflection;
using HotelOps.Api.Compact.Contracts;
using HotelOps.Api.Compact.Infrastructure;
using Xunit;

namespace HotelOps.Compact.Tests;

public class TextValidationTests
{
    [Theory]
    [InlineData("Hủy", "Hủy")]
    [InlineData("A", "A")]
    [InlineData("  Hủy\r\n", "Hủy")]
    public void RequiredReasonAcceptsShortTextAndTrims(string input, string expected) =>
        Assert.Equal(expected, Output.Reason(input));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" \r\n\t")]
    [InlineData("\u00a0\u2003")]
    public void RequiredReasonStillRejectsBlankText(string? input)
    {
        var error = Assert.Throws<ApiException>(() => Output.Reason(input));
        Assert.Equal(400, error.Status);
        Assert.Equal("REASON_REQUIRES_10_TO_2000_CHARACTERS", error.Code);
    }

    [Fact]
    public void RequiredReasonRetainsMaximumAfterTrimming()
    {
        var maximum = new string('a', 2000);
        Assert.Equal(maximum, Output.Reason(" " + maximum + " "));
        Assert.Equal(400, Assert.Throws<ApiException>(() => Output.Reason(maximum + "a")).Status);
    }

    [Theory]
    [InlineData(typeof(ResetAccountPasswordRequest), "Reason", 2000)]
    [InlineData(typeof(UpdateAccountRequest), "FullName", 200)]
    [InlineData(typeof(UpdatePersonalProfileRequest), "FullName", 200)]
    [InlineData(typeof(CreateWorkRequest), "Title", 250)]
    [InlineData(typeof(InternalRequestTypeRequest), "Name", 120)]
    [InlineData(typeof(RoomIssueTypeRequest), "Name", 120)]
    [InlineData(typeof(RoomIssueImpactOption), "Name", 120)]
    public void TextContractAcceptsOneCharacterButRetainsRequiredAndMaximum(Type type, string field, int maximum)
    {
        var attributes = Attributes(type, field);
        Assert.All(attributes, attribute => Assert.True(attribute.IsValid("A")));
        Assert.All(attributes, attribute => Assert.True(attribute.IsValid("Hủy")));
        Assert.All(attributes, attribute => Assert.True(attribute.IsValid(new string('a', maximum))));
        Assert.Contains(attributes, attribute => !attribute.IsValid(null));
        Assert.Contains(attributes, attribute => !attribute.IsValid(" \t\r\n"));
        Assert.Contains(attributes, attribute => !attribute.IsValid(new string('a', maximum + 1)));
        Assert.All(attributes, attribute => Assert.False(string.IsNullOrWhiteSpace(attribute.ErrorMessage)));
    }

    [Fact]
    public void PasswordAndInvitationTokenLengthRemainEnforced()
    {
        Assert.False(AccountPasswordPolicy.IsValid("Aa1!"));
        Assert.True(AccountPasswordPolicy.IsValid("Abcd123!"));
        Assert.False(AccountPasswordPolicy.IsValid(new string('a', 126) + "A1!"));
        Assert.Contains(Attributes(typeof(ChangeAccountPasswordRequest), "NewPassword"), attribute => !attribute.IsValid("Aa1!"));
        Assert.Contains(Attributes(typeof(SetupAccountPasswordRequest), "Token"), attribute => !attribute.IsValid(new string('a', 63)));
        Assert.All(Attributes(typeof(SetupAccountPasswordRequest), "Token"), attribute => Assert.True(attribute.IsValid(new string('a', 64))));
    }

    private static ValidationAttribute[] Attributes(Type type, string field) => type.GetConstructors()
        .SelectMany(constructor => constructor.GetParameters()).Single(parameter => parameter.Name == field)
        .GetCustomAttributes<ValidationAttribute>().ToArray();
}
