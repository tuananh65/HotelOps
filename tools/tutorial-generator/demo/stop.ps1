param([string]$ExpectedRun)
$ErrorActionPreference = 'Stop'
$runtime = Join-Path $PSScriptRoot '.runtime'
$ownerFile = Join-Path $runtime 'owner.json'
if (!(Test-Path -LiteralPath $ownerFile)) { return }
$owner = Get-Content -LiteralPath $ownerFile -Raw -Encoding UTF8 | ConvertFrom-Json
if ($owner.run -cnotmatch '^[0-9a-f]{32}$') { throw 'Invalid tutorial id' }
if ($ExpectedRun -and $ExpectedRun -cne $owner.run) { throw 'A different session owns this demo' }
$root = Join-Path $runtime $owner.run
$session = Join-Path (Split-Path $PSScriptRoot -Parent) '.work/session.json'
if (Test-Path -LiteralPath $session) {
    $settings = Get-Content -LiteralPath $session -Raw -Encoding UTF8 | ConvertFrom-Json
    if ($settings.root -ne $root) { throw 'A different session owns the settings file' }
}
$db = 'HotelOpsCompactTutorial_' + $owner.run
if ($owner.apiPid) {
    $api = Get-Process -Id $owner.apiPid -ErrorAction SilentlyContinue
    if ($api) {
        if ($api.ProcessName -ne 'dotnet' -or $api.StartTime.ToUniversalTime().Ticks.ToString() -ne $owner.started) {
            throw 'API process identity has changed'
        }
        Stop-Process -InputObject $api
        if (!$api.WaitForExit(10000)) { throw 'API did not stop' }
    }
}
if (Test-Path -LiteralPath $session) { Remove-Item -LiteralPath $session }
$sql = New-Object System.Data.SqlClient.SqlConnection 'Server=.;Database=master;Integrated Security=true;TrustServerCertificate=true;Encrypt=true;Pooling=false'
try {
    $sql.Open()
    $cmd = $sql.CreateCommand()
    $cmd.CommandText = @"
IF DB_ID(N'$db') IS NOT NULL
BEGIN
 IF CONVERT(nvarchar(128),SERVERPROPERTY('MachineName'))<>HOST_NAME()
    OR NOT EXISTS(SELECT 1 FROM [$db].sys.extended_properties WHERE class=0 AND name=N'HotelOpsTutorial'
        AND CONVERT(nvarchar(32),value)=N'$($owner.run)')
 THROW 51993,'Refusing cleanup of an unmarked or nonlocal database.',1;
 BACKUP DATABASE [$db] TO DISK=N'$db.bak' WITH COPY_ONLY, CHECKSUM, COMPRESSION, NAME=N'Tutorial before cleanup';
 DROP DATABASE [$db];
END
"@
    [void]$cmd.ExecuteNonQuery()
} finally { $sql.Dispose() }
# Keep diagnostic logs, remove only this demo's generated schema and local protection keys.
$schemaFile = Join-Path $root 'schema.sql'
if (Test-Path -LiteralPath $schemaFile) { Remove-Item -LiteralPath $schemaFile }
$keys = Join-Path $root 'keys'
if (Test-Path -LiteralPath $keys) {
    Get-ChildItem -LiteralPath $keys -Filter 'key-*.xml' -File | Remove-Item
}
Remove-Item -LiteralPath $ownerFile
Write-Host 'Tutorial API stopped and disposable database removed.'
