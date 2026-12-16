using HotelOps.Api.Compact.Data;
using HotelOps.Api.Compact.Infrastructure;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace HotelOps.Compact.Tests;

// Round AB: explicit owner-authorized targets. This is test infrastructure only.
internal static class IsolatedFixtureTarget
{
    internal const string Server = "KienPC\\SQL2022";
    private static readonly IReadOnlyDictionary<string, string> Targets = new Dictionary<string, string>(StringComparer.Ordinal)
    {
        ["HotelOpsCompactDispatchTest202612062008"] = "B",
        ["HotelOpsCompactCycleTest20261207"] = "B",
        ["HotelOpsCompactWorkdayTestNormSql20261127"] = "B",
        ["HotelOpsCompactWorkdayTestAccount20261215"] = "B",
        ["HotelOpsCompactWorkdayTestAudit20261215"] = "B",
        ["HotelOpsCompactV3Test2026121501"] = "C",
        ["HotelOpsCompactDispatchTest20261206200802"] = "C",
        ["HotelOpsCompactApiTest202612150001"] = "C"
    };

    internal static SqlConnectionStringBuilder ValidateConfiguration(string? connection, string executionClass)
    {
        if (string.IsNullOrWhiteSpace(connection)) throw new InvalidOperationException("An explicit fixture connection is required.");
        var parsed = new SqlConnectionStringBuilder(connection);
        if (!string.Equals(parsed.DataSource, Server, StringComparison.OrdinalIgnoreCase)
            || !parsed.IntegratedSecurity || parsed.UserID.Length != 0 || parsed.Password.Length != 0
            || parsed.AttachDBFilename.Length != 0 || parsed.FailoverPartner.Length != 0
            || !Targets.TryGetValue(parsed.InitialCatalog, out var actualClass) || actualClass != executionClass)
            throw new InvalidOperationException("Unauthorized fixture server, database, authentication or execution class.");
        return parsed;
    }

    internal static void ValidateIdentity(string server, string instance, string database, string expectedDatabase)
    {
        if (!string.Equals(server, Server, StringComparison.OrdinalIgnoreCase)
            || !string.Equals(instance, "SQL2022", StringComparison.OrdinalIgnoreCase)
            || database != expectedDatabase || !Targets.ContainsKey(database))
            throw new InvalidOperationException("Resolved SQL identity is not the authorized fixture; no mutation is permitted.");
    }

    internal static async Task Verify(HotelOpsCompactDbContext db, string executionClass, CancellationToken ct)
    {
        var parsed = ValidateConfiguration(db.Database.GetConnectionString(), executionClass);
        await db.Database.OpenConnectionAsync(ct);
        try
        {
            await using var command = db.Database.GetDbConnection().CreateCommand();
            command.CommandText = "SELECT CONVERT(nvarchar(128),SERVERPROPERTY('ServerName')),CONVERT(nvarchar(128),SERVERPROPERTY('InstanceName')),DB_NAME()";
            await using (var reader = await command.ExecuteReaderAsync(ct))
            {
                if (!await reader.ReadAsync(ct)) throw new InvalidOperationException("SQL identity was not returned.");
                ValidateIdentity(reader.GetString(0), reader.IsDBNull(1) ? "" : reader.GetString(1), reader.GetString(2), parsed.InitialCatalog);
            }
            command.CommandText = "SELECT COUNT(*) FROM sys.views WHERE is_ms_shipped=0";
            if (Convert.ToInt32(await command.ExecuteScalarAsync(ct)) != 7)
                throw new InvalidOperationException("The current seven-view fixture contract is required.");
            // Verifies Compact/Dispatch/Cycle markers, trusted guards and every mapped entity/view before mutation.
            await SchemaGate.Validate(db, ct);
        }
        finally { await db.Database.CloseConnectionAsync(); }
    }
}
