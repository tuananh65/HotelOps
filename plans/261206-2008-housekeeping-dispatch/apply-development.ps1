$ErrorActionPreference = 'Stop'
$root = 'F:\Hotelops2'
$evidence = Join-Path $root 'artifacts\housekeeping-dispatch-20261206'
$database = 'HotelOpsCompactWorkdayTestLocalDev_20261126'
$backup = 'C:/Program Files/Microsoft SQL Server/MSSQL16.MSSQLSERVER/MSSQL/Backup/HotelOps_FinalDB_before_dispatch_apply_20261206_2046.bak'
$secretPath = Join-Path $env:APPDATA 'Microsoft/UserSecrets/hotelops-compact-v2-b4e6ee02-9edb-417c-a06e-358ae6367c5c/secrets.json'
$settings = Get-Content -LiteralPath $secretPath -Raw | ConvertFrom-Json
$target = [System.Data.SqlClient.SqlConnectionStringBuilder]::new($settings.'ConnectionStrings:HotelOpsDb')
if ($target.DataSource -ne 'localhost' -or $target.InitialCatalog -ne $database -or !$target.IntegratedSecurity) { throw 'Development connection target changed.' }
& "$root/plans/261206-2008-housekeeping-dispatch/capture-database-state.ps1" -BaselineFile "$evidence/app-before.json" -OutputName app-final-before
[System.Data.SqlClient.SqlConnection]::ClearAllPools()
$connection = [System.Data.SqlClient.SqlConnection]::new($target.ConnectionString)
$connection.Open()
try {
    $command = $connection.CreateCommand()
    $command.CommandTimeout = 120
    $command.CommandText = 'SELECT COUNT(*) FROM sys.dm_exec_sessions WHERE database_id=DB_ID() AND is_user_process=1 AND session_id<>@@SPID'
    if ([int]$command.ExecuteScalar() -ne 0) { throw 'Other sessions are using Development; preserve them and inspect before applying.' }
    $command.CommandText = "RESTORE VERIFYONLY FROM DISK=N'$backup' WITH CHECKSUM"
    [void]$command.ExecuteNonQuery()
    'Development backup VERIFYONLY/CHECKSUM passed.'
} finally { $connection.Dispose() }
sqlcmd -S localhost -E -C -d $database -v "DatabaseName=$database" -b -i "$root\database\patches\20261206_housekeeping_dispatch.sql" -o "$evidence\apply-development.log"
if ($LASTEXITCODE -ne 0) { throw 'Development patch failed; inspect log.' }
sqlcmd -S localhost -E -C -d $database -v "DatabaseName=$database" -b -i "$root\database\patches\20261206_housekeeping_dispatch.sql" -o "$evidence\development-idempotency.log"
if ($LASTEXITCODE -ne 0) { throw 'Development repeat patch failed; inspect log.' }
sqlcmd -S localhost -E -C -d $database -b -Q "DBCC CHECKDB WITH NO_INFOMSGS; DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS; SELECT (SELECT COUNT(*) FROM sys.tables WHERE is_ms_shipped=0) AS tables,(SELECT COUNT(*) FROM sys.foreign_keys) AS foreign_keys,(SELECT COUNT(*) FROM sys.check_constraints) AS checks,(SELECT COUNT(*) FROM sys.triggers WHERE parent_class=1) AS triggers; SELECT name,CONVERT(nvarchar(50),value) AS version FROM sys.extended_properties WHERE class=0 AND name IN ('HotelOpsCompactSchema','HotelOpsHousekeepingDispatch');" -o "$evidence\development-integrity.log"
if ($LASTEXITCODE -ne 0) { throw 'Development integrity check failed; inspect log.' }
& "$root/plans/261206-2008-housekeeping-dispatch/capture-database-state.ps1" -BaselineFile "$evidence/app-before.json" -OutputName app-after
Get-Content "$evidence\apply-development.log", "$evidence\development-idempotency.log", "$evidence\development-integrity.log"
