$ErrorActionPreference = 'Stop'
$database = 'HotelOpsCompactWorkdayTestLocalDev_20261126'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '../..'))
$backup = Get-Content (Join-Path $root "artifacts/workday/backup-$database.json") -Raw | ConvertFrom-Json
if (!$backup.verified -or $backup.database -ne $database -or [DateTime]::Parse($backup.at).ToUniversalTime() -lt [DateTime]::UtcNow.AddMinutes(-10)) { throw 'Fresh verified backup required.' }
$settings = Get-Content (Join-Path $env:APPDATA 'Microsoft/UserSecrets/hotelops-compact-v2-b4e6ee02-9edb-417c-a06e-358ae6367c5c/secrets.json') -Raw | ConvertFrom-Json
$builder = [System.Data.SqlClient.SqlConnectionStringBuilder]::new($settings.'ConnectionStrings:HotelOpsDb')
$builder['Initial Catalog'] = $database
$connection = [System.Data.SqlClient.SqlConnection]::new($builder.ConnectionString)
try {
  $connection.OpenAsync().GetAwaiter().GetResult()
  $command = $connection.CreateCommand()
  $command.CommandText = @'
SET XACT_ABORT ON;
SET TRANSACTION ISOLATION LEVEL SERIALIZABLE;
BEGIN TRANSACTION;
IF DB_NAME() <> 'HotelOpsCompactWorkdayTestLocalDev_20261126' THROW 51000,'Wrong database',1;
IF (SELECT COUNT(*) FROM dbo.locations WITH(UPDLOCK,HOLDLOCK) WHERE ((branch_id=413 AND location_id=450) OR (branch_id=414 AND location_id=456)) AND location_id IN(450,456) AND name=N'Tầng 9' AND kind='FLOOR' AND floor_number=9) <> 2 THROW 51000,'Target changed',1;
IF EXISTS(SELECT 1 FROM dbo.rooms WHERE location_id IN(450,456))
 OR EXISTS(SELECT 1 FROM dbo.assets WHERE location_id IN(450,456))
 OR EXISTS(SELECT 1 FROM dbo.warehouses WHERE location_id IN(450,456))
 OR EXISTS(SELECT 1 FROM dbo.work_items WHERE location_id IN(450,456))
 OR EXISTS(SELECT 1 FROM dbo.work_templates WHERE location_id IN(450,456))
 OR EXISTS(SELECT 1 FROM dbo.locations WHERE parent_location_id IN(450,456))
 OR EXISTS(SELECT 1 FROM dbo.asset_events WHERE from_location_id IN(450,456) OR to_location_id IN(450,456))
 THROW 51000,'Referenced location cannot be deleted',1;
DECLARE @rooms int=(SELECT COUNT(*) FROM dbo.rooms), @locations int=(SELECT COUNT(*) FROM dbo.locations);
DELETE FROM dbo.locations WHERE ((branch_id=413 AND location_id=450) OR (branch_id=414 AND location_id=456)) AND location_id IN(450,456) AND name=N'Tầng 9' AND kind='FLOOR' AND floor_number=9;
IF @@ROWCOUNT <> 2 THROW 51000,'Unexpected deleted count',1;
IF (SELECT COUNT(*) FROM dbo.rooms) <> @rooms OR (SELECT COUNT(*) FROM dbo.locations) <> @locations-2 THROW 51000,'Unexpected totals',1;
COMMIT;
SELECT (SELECT COUNT(*) FROM dbo.locations WHERE location_id IN(450,456)) AS remaining_demo_locations,(SELECT COUNT(*) FROM dbo.rooms) AS room_count;
'@
  $reader = $command.ExecuteReaderAsync().GetAwaiter().GetResult()
  if (!$reader.Read()) { throw 'Missing verification result' }
  $result = @{database=$database;deleted=2;remaining=[int]$reader['remaining_demo_locations'];rooms=[int]$reader['room_count'];backup=$backup.backup;at=[DateTime]::UtcNow.ToString('o')}
  $reader.Close()
  $result | ConvertTo-Json | Set-Content (Join-Path $PSScriptRoot 'delete-ninth-floors-result.json') -Encoding UTF8
  Write-Output "Deleted=2; remaining=$($result.remaining); rooms=$($result.rooms); backup verified."
} finally { $connection.Dispose() }
