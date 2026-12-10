using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Api.Compact.Services;

// Shared by catalog/manual, legacy bulk and quantity-based registration. Caller owns a transaction.
internal static class AssetIdentity
{
    public static Task Lock(HotelOpsCompactDbContext db, CancellationToken ct) => db.Database.ExecuteSqlRawAsync(
        "DECLARE @r int; EXEC @r=sys.sp_getapplock @Resource=N'HotelOps.AssetRegistration',@LockMode='Exclusive',@LockOwner='Transaction',@LockTimeout=10000; IF @r<0 THROW 51500,'Asset registration lock unavailable.',1;", ct);

    public static string Segment(string code)
    {
        var value = Regex.Replace(code.Normalize(NormalizationForm.FormD).ToUpperInvariant().Replace('Đ','D'), "[^A-Z0-9]+", "-").Trim('-');
        if (value.Length == 0) value = "X";
        // Hash retains distinct long/non-ASCII catalog identities without assuming a four-type mapping.
        return value.Length <= 12 && value == code.ToUpperInvariant() ? value :
            value[..Math.Min(5,value.Length)] + "-" + Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(code)))[..6];
    }
    public static async Task<string[]> Generate(HotelOpsCompactDbContext db, string branch, string? room,
        string type, int count, CancellationToken ct)
    {
        var prefix = $"TS-{Segment(branch)}-{(room == null ? "LOC" : "P" + Segment(room))}-{Segment(type)}-";
        // All retained identities, including transferred/retired assets; global UX_assets_asset_code scope.
        var codes = await db.Assets.AsNoTracking().Where(a => a.AssetCode.StartsWith(prefix)).Select(a => a.AssetCode).ToArrayAsync(ct);
        long sequence = codes.Select(c => long.TryParse(c.AsSpan(prefix.Length), NumberStyles.None, CultureInfo.InvariantCulture, out var n) ? n : 0).DefaultIfEmpty().Max();
        Output.Require(sequence <= 9999999999L - count, "ASSET_CODE_EXHAUSTED", 409);
        return Enumerable.Range(1,count).Select(i => prefix + (sequence+i).ToString("D2",CultureInfo.InvariantCulture)).ToArray();
    }
}
