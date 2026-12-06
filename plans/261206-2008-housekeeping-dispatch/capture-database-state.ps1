param(
    [ValidateSet('HotelOpsCompactWorkdayTestLocalDev_20261126','HotelOpsCompactDispatchTest202612062008','HotelOpsCompactDispatchTest20261206200802')]
    [string]$Database = 'HotelOpsCompactWorkdayTestLocalDev_20261126',
    [string]$BaselineFile,
    [ValidatePattern('^[a-z0-9-]+$')][string]$OutputName = 'before'
)
$ErrorActionPreference = 'Stop'
$root = 'F:/Hotelops2'
$source = 'F:/DO AN FILE/FinalDB.sql'
$expectedHash = '0488C0C74E3E0456607252402DE54F2AB8EF8485B92995E5254C8CCDBED30AFA'
if ((Get-FileHash -LiteralPath $source).Hash -ne $expectedHash) { throw 'FinalDB source changed; review before continuing.' }
$connection = [System.Data.SqlClient.SqlConnection]::new("Server=localhost;Database=$Database;Integrated Security=True;TrustServerCertificate=True")
$connection.Open()
try {
    $command = $connection.CreateCommand()
    $command.CommandTimeout = 120
    if ($BaselineFile) {
        $baseline = Get-Content -LiteralPath $BaselineFile -Raw | ConvertFrom-Json
        $tables = @($baseline.tables)
    } else {
        $command.CommandText = @'
SELECT (SELECT s.name AS schemaName,t.name AS tableName,
 (SELECT STRING_AGG(CONVERT(nvarchar(max),QUOTENAME(c.name)),N',') WITHIN GROUP(ORDER BY c.column_id)
  FROM sys.columns c WHERE c.object_id=t.object_id AND c.system_type_id<>189 AND c.is_hidden=0) AS columns,
 (SELECT STRING_AGG(CONVERT(nvarchar(max),QUOTENAME(c.name)),N',') WITHIN GROUP(ORDER BY ic.key_ordinal)
  FROM sys.indexes i JOIN sys.index_columns ic ON i.object_id=ic.object_id AND i.index_id=ic.index_id
  JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
  WHERE i.object_id=t.object_id AND i.is_primary_key=1 AND ic.key_ordinal>0) AS ordering
 FROM sys.tables t JOIN sys.schemas s ON t.schema_id=s.schema_id
 WHERE t.is_ms_shipped=0 ORDER BY s.name,t.name FOR JSON PATH) AS metadata;
'@
        $tables = @(([string]$command.ExecuteScalar() | ConvertFrom-Json))
    }
    $results = @()
    $hasher = [Security.Cryptography.SHA256]::Create()
    foreach ($table in $tables) {
        if ($table.schemaName -notmatch '^[a-zA-Z_]+$' -or $table.tableName -notmatch '^[a-zA-Z0-9_]+$' -or !$table.ordering) { throw 'Unexpected table metadata.' }
        $qualified = "[$($table.schemaName)].[$($table.tableName)]"
        $command.CommandText = "SELECT COUNT_BIG(*) FROM $qualified"
        $count = [long]$command.ExecuteScalar()
        $command.CommandText = "SELECT (SELECT $($table.columns) FROM $qualified ORDER BY $($table.ordering) FOR JSON PATH,INCLUDE_NULL_VALUES)"
        $json = [string]$command.ExecuteScalar()
        $hash = [BitConverter]::ToString($hasher.ComputeHash([Text.Encoding]::UTF8.GetBytes($json))).Replace('-','')
        $results += [pscustomobject]@{schemaName=$table.schemaName;tableName=$table.tableName;columns=$table.columns;ordering=$table.ordering;rowCount=$count;sha256=$hash}
    }
    $hasher.Dispose()
    $output = Join-Path $root "artifacts/housekeeping-dispatch-20261206/$OutputName.json"
    @{database=$Database;sourceSha256=$expectedHash;capturedAt=[DateTime]::UtcNow.ToString('o');tables=$results} | ConvertTo-Json -Depth 8 | Set-Content -LiteralPath $output -Encoding UTF8
    if ($BaselineFile) {
        $differences = @($results | Where-Object {
            $original = $baseline.tables | Where-Object tableName -eq $_.tableName
            $_.rowCount -ne $original.rowCount -or $_.sha256 -ne $original.sha256
        })
        if ($differences.Count) { $differences | Select-Object tableName,rowCount; throw 'Existing data changed.' }
        "Preserved original columns and values of $($results.Count) tables."
    } else { "Captured hashes only for $($results.Count) tables; no row values exported." }
} finally { $connection.Dispose() }
