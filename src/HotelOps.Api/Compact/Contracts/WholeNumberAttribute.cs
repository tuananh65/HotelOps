using System.ComponentModel.DataAnnotations;

namespace HotelOps.Api.Compact.Contracts;

/// <summary>Quantities are counted in whole units. Zero stays valid where "none" is an answer.</summary>
[AttributeUsage(AttributeTargets.Property | AttributeTargets.Parameter)]
public sealed class WholeNumberAttribute() : ValidationAttribute("Chỉ nhập số nguyên, không âm.")
{
    public override bool IsValid(object? value) =>
        value is null || value is decimal number && number >= 0 && decimal.Truncate(number) == number;
}
