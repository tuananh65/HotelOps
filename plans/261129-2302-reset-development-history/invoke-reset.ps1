param([switch]$Apply)
$ErrorActionPreference = 'Stop'
$database = 'HotelOpsCompactWorkdayTestLocalDev_20261126'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$backupScript = Join-Path $root 'scripts/database/compact-v2/Backup-Workday.ps1'
# Every trial and apply gets its own verified backup. Never restore automatically.
& $backupScript -Database $database
$backup = Get-Content -LiteralPath (Join-Path $root "artifacts/workday/backup-$database.json") -Raw | ConvertFrom-Json
if (!$backup.verified -or $backup.database -ne $database -or
    [DateTime]::Parse($backup.at).ToUniversalTime() -lt [DateTime]::UtcNow.AddMinutes(-5)) {
    throw 'Verified local backup is required.'
}
$settings = Get-Content -LiteralPath (Join-Path $env:APPDATA 'Microsoft/UserSecrets/hotelops-compact-v2-b4e6ee02-9edb-417c-a06e-358ae6367c5c/secrets.json') -Raw | ConvertFrom-Json
$builder = [System.Data.SqlClient.SqlConnectionStringBuilder]::new($settings.'ConnectionStrings:HotelOpsDb')
$builder['Initial Catalog'] = $database
$connection = [System.Data.SqlClient.SqlConnection]::new($builder.ConnectionString)
$token = [Threading.CancellationToken]::None
try {
    $connection.OpenAsync($token).GetAwaiter().GetResult()
    $command = $connection.CreateCommand()
    $command.CommandTimeout = 120
    $command.CommandText = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'reset-history.sql') -Raw
    [void]$command.Parameters.Add('@Apply',[Data.SqlDbType]::Bit)
    $command.Parameters['@Apply'].Value = [bool]$Apply
    $reader = $command.ExecuteReaderAsync($token).GetAwaiter().GetResult()
    if (!$reader.Read()) { throw 'Reset did not return a verification result.' }
    $result = [ordered]@{
        database = $database
        applied = [bool]$reader['applied']
        preservedTables = [int]$reader['preserved_tables']
        resetRooms = [int]$reader['reset_rooms']
        tables = ([string]$reader['deleted_rows'] | ConvertFrom-Json)
        backup = $backup.backup
        backupVerified = $true
        completedAt = [DateTime]::UtcNow.ToString('o')
    }
    $reader.Close()
    $mode = if ($Apply) { 'applied' } else { 'rollback-trial' }
    $result | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath (Join-Path $PSScriptRoot "$mode.json") -Encoding UTF8
    Write-Output "$mode PASS: preserved=$($result.preservedTables); rooms=$($result.resetRooms); deleted=$((($result.tables | Measure-Object deleted_count -Sum).Sum))"
    $result.tables | Format-Table table_name,before_count,deleted_count,after_count
} finally {
    $connection.Dispose()
}
