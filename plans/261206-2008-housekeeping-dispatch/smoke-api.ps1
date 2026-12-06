$ErrorActionPreference = 'Stop'
$root = 'F:\Hotelops2'
$evidence = Join-Path $root 'artifacts/housekeeping-dispatch-20261206'
$port = 5081
if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw 'Port occupied; existing process preserved.' }
$secretPath = Join-Path $env:APPDATA 'Microsoft/UserSecrets/hotelops-compact-v2-b4e6ee02-9edb-417c-a06e-358ae6367c5c/secrets.json'
$settings = Get-Content -LiteralPath $secretPath -Raw | ConvertFrom-Json
$connection = [System.Data.SqlClient.SqlConnectionStringBuilder]::new($settings.'ConnectionStrings:HotelOpsDb')
if ($connection.DataSource -ne 'localhost' -or $connection.InitialCatalog -ne 'HotelOpsCompactWorkdayTestLocalDev_20261126') { throw 'Connection target changed.' }
$env:ConnectionStrings__HotelOpsDb = $connection.ConnectionString
$env:ASPNETCORE_ENVIRONMENT = 'Development'
$env:DOTNET_ENVIRONMENT = 'Development'
$env:Compact__WorkerEnabled = 'false'
$env:Compact__CleaningOverdueEnabled = 'false'
$env:Compact__AutoEndShiftsEnabled = 'false'
$env:Email__Enabled = 'false'
$env:Email__AllowLiveDelivery = 'false'
$env:AI__Enabled = 'false'
$env:Email__DataProtectionKeysPath = Join-Path $evidence 'smoke-keys'
$process = $null
try {
 $process = Start-Process -FilePath 'dotnet' -ArgumentList @('src/HotelOps.Api/bin/Debug/net10.0/HotelOps.Api.dll', '--urls', "http://127.0.0.1:$port") -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $evidence 'api.log') -RedirectStandardError (Join-Path $evidence 'api-error.log')
 @{ pid=$process.Id; port=$port; root=$root; command='dotnet HotelOps.Api.dll'; startedAt=$process.StartTime.ToUniversalTime().ToString('o') } | ConvertTo-Json | Set-Content (Join-Path $evidence 'smoke-process.json') -Encoding UTF8
 $health = $null
 for ($i=0; $i -lt 60; $i++) {
  if ($process.HasExited) { throw 'API exited; inspect logs.' }
  try { $health=Invoke-RestMethod "http://127.0.0.1:$port/health" -TimeoutSec 1; break } catch { Start-Sleep -Milliseconds 500 }
 }
 if ($health.status -ne 'ok' -or $health.tables -ne 57) { throw 'Health/schema verification failed.' }
 $status=$null
 try { $status=(Invoke-WebRequest "http://127.0.0.1:$port/api/v2/auth/me" -UseBasicParsing).StatusCode }
 catch { if ($_.Exception.Response) { $status=[int]$_.Exception.Response.StatusCode } else { throw } }
 if ($status -ne 401) { throw 'Anonymous authorization check failed.' }
 @{health=$health; anonymousAuthMe=$status; database=$connection.InitialCatalog; workersEnabled=$false; passwordLogin='NOT_RUN'} | ConvertTo-Json -Depth 8 | Tee-Object -FilePath (Join-Path $evidence 'api-smoke.json')
} finally {
 if ($process -and !$process.HasExited) { Stop-Process -Id $process.Id; $process.WaitForExit() }
 if ($process) { "Stopped owned smoke API PID $($process.Id)" }
}