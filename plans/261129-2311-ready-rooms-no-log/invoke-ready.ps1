param([switch]$Apply)
$ErrorActionPreference='Stop'
$database='HotelOpsCompactWorkdayTestLocalDev_20261126'
$backup=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'backup.json') -Raw|ConvertFrom-Json
if (!$backup.verified -or $backup.database -ne $database -or [DateTime]::Parse($backup.at).ToUniversalTime() -lt [DateTime]::UtcNow.AddMinutes(-30)) { throw 'A fresh verified backup is required.' }
$settings=Get-Content -LiteralPath (Join-Path $env:APPDATA 'Microsoft/UserSecrets/hotelops-compact-v2-b4e6ee02-9edb-417c-a06e-358ae6367c5c/secrets.json') -Raw|ConvertFrom-Json
$builder=[System.Data.SqlClient.SqlConnectionStringBuilder]::new($settings.'ConnectionStrings:HotelOpsDb')
$builder['Initial Catalog']=$database
$connection=[System.Data.SqlClient.SqlConnection]::new($builder.ConnectionString)
try {
 $connection.OpenAsync([Threading.CancellationToken]::None).GetAwaiter().GetResult()
 $command=$connection.CreateCommand();$command.CommandTimeout=120
 if (!$Apply) {
  $command.CommandText="SELECT OBJECT_DEFINITION(OBJECT_ID('dbo.v_room_readiness'))"
  $original=[string]$command.ExecuteScalarAsync().GetAwaiter().GetResult()
  $original|Set-Content -LiteralPath (Join-Path $PSScriptRoot 'original-readiness-view.sql') -Encoding UTF8
 }
 $command.CommandText=Get-Content -LiteralPath (Join-Path $PSScriptRoot 'ready-rooms.sql') -Raw
 [void]$command.Parameters.Add('@Apply',[Data.SqlDbType]::Bit);$command.Parameters['@Apply'].Value=[bool]$Apply
 $reader=$command.ExecuteReaderAsync([Threading.CancellationToken]::None).GetAwaiter().GetResult()
 if (!$reader.Read()) { throw 'Missing verification result.' }
 $result=[ordered]@{database=$database;backup=$backup.backup;completedAt=[DateTime]::UtcNow.ToString('o')}
 for($i=0;$i -lt $reader.FieldCount;$i++) {$result[$reader.GetName($i)]=$reader.GetValue($i)}
 $reader.Close()
 $mode=if($Apply){'applied'}else{'rollback-trial'}
 $result|ConvertTo-Json|Tee-Object -FilePath (Join-Path $PSScriptRoot ($mode+'.json'))
} finally { $connection.Dispose() }
