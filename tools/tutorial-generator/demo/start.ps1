param([switch]$SkipBuild, [ValidatePattern('^[A-J]$')][string]$Video='F')
$ErrorActionPreference = 'Stop'
$repo = (Resolve-Path (Join-Path $PSScriptRoot '../../..')).Path
$frontend = Join-Path $repo 'frontend/dist'
$runtime = Join-Path $PSScriptRoot '.runtime'
$ownerFile = Join-Path $runtime 'owner.json'
$work = Join-Path (Split-Path $PSScriptRoot -Parent) '.work'
$sessionFile = Join-Path $work 'session.json'
$hostUrl = 'http://127.0.0.1:5278'
if ((Test-Path -LiteralPath $ownerFile) -or (Test-Path -LiteralPath $sessionFile)) {
    throw 'A tutorial session exists. Run demo/stop.ps1 first.'
}
if ([Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners().Port -contains 5278) {
    throw 'Port 5278 is in use'
}
if (!(Test-Path (Join-Path $frontend 'index.html'))) { throw 'Build frontend/dist first' }
$apiDir = Join-Path $runtime 'api'
if (!$SkipBuild) {
    dotnet build (Join-Path $repo 'src/HotelOps.Api/HotelOps.Api.csproj') -o $apiDir --verbosity quiet
    if ($LASTEXITCODE) { throw 'API build failed' }
}
$apiDll = Join-Path $apiDir 'HotelOps.Api.dll'
if (!(Test-Path -LiteralPath $apiDll)) { throw 'Build the tutorial API first' }

$run = [guid]::NewGuid().ToString('N')
$db = "HotelOpsCompactTutorial_$run"
$root = Join-Path $runtime $run
[void][IO.Directory]::CreateDirectory($root)
$owner = @{ run=$run }
$utf8 = New-Object System.Text.UTF8Encoding($false)
$schemaFile = Join-Path $root 'schema.sql'
node (Join-Path $PSScriptRoot 'schema.mjs') $run $schemaFile
if ($LASTEXITCODE) { throw 'Schema rendering failed' }

$connection = 'Server=.;Database=master;Integrated Security=true;TrustServerCertificate=true;Encrypt=true;Pooling=false'
$sql = New-Object System.Data.SqlClient.SqlConnection $connection
$people = @{}
# Only one process can reserve this directory, even before port 5278 is bound.
$lock = [IO.File]::Open($ownerFile, [IO.FileMode]::CreateNew, [IO.FileAccess]::Write, [IO.FileShare]::None)
try {
    $bytes = $utf8.GetBytes(($owner | ConvertTo-Json))
    $lock.Write($bytes,0,$bytes.Length)
} finally { $lock.Dispose() }
try {
    $sql.Open()
    $cmd = $sql.CreateCommand()
    $cmd.CommandTimeout = 90
    $cmd.CommandText = @"
IF CONVERT(nvarchar(128),SERVERPROPERTY('MachineName'))<>HOST_NAME()
 OR CONVERT(int,SERVERPROPERTY('ProductMajorVersion'))<16
 OR DB_ID(N'$db') IS NOT NULL
 THROW 51993,'Require a fresh local SQL Server 2022+ database.',1;
"@
    [void]$cmd.ExecuteNonQuery()
    $cmd.CommandText = "CREATE DATABASE [$db]"
    [void]$cmd.ExecuteNonQuery()
    $sql.ChangeDatabase($db)
    $cmd.CommandText = "EXEC sys.sp_addextendedproperty @name=N'HotelOpsTutorial', @value=N'$run'"
    [void]$cmd.ExecuteNonQuery()
    $cmd.CommandText = "BACKUP DATABASE [$db] TO DISK=N'$db.bak' WITH COPY_ONLY, CHECKSUM, COMPRESSION, NAME=N'Empty tutorial database'"
    [void]$cmd.ExecuteNonQuery()
    $schema = [IO.File]::ReadAllText($schemaFile)
    foreach ($batch in [regex]::Split($schema,'(?im)^\s*GO\s*\r?$')) {
        if ([string]::IsNullOrWhiteSpace($batch)) { continue }
        $cmd.CommandText = $batch
        [void]$cmd.ExecuteNonQuery()
    }
    $fixtureSql = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'fixture.sql'))
    $extras = @{D='operations'; E='reception'; G='supervisor'; H='warehouse'; I='maintenance'; J='maintenance'}
    if ($extras.ContainsKey($Video)) {
        $extra = Join-Path $PSScriptRoot ($extras[$Video] + '.sql')
        if (Test-Path -LiteralPath $extra) {
            $fixtureSql = $fixtureSql.Replace('-- Additional data for the selected recording',[IO.File]::ReadAllText($extra))
        }
    }
    $cmd.CommandText = $fixtureSql
    [void]$cmd.Parameters.AddWithValue('@video',$Video)
    [void]$cmd.Parameters.AddWithValue('@run',$run)
    $roles = @{
        HK_STAFF='staff'; HOUSEKEEPING_SUPERVISOR='supervisor'; STOREKEEPER='keeper'; OPERATION_MANAGER='manager'
        SYS_ADMIN='admin'; OWNER='owner'; RECEPTION='reception'; MAINTENANCE_SUPERVISOR='leader'; MAINTENANCE_STAFF='technician'
    }
    foreach ($role in $roles.Keys) {
        $password = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
        # Identity V3 format: HMAC-SHA512, 210000 rounds, 16-byte salt, 32-byte subkey.
        $key = [Security.Cryptography.Rfc2898DeriveBytes]::new($password,16,210000,[Security.Cryptography.HashAlgorithmName]::SHA512)
        $header = [byte[]](1,0,0,0,2,0,3,52,80,0,0,0,16)
        $hash = [Convert]::ToBase64String($header + $key.Salt + $key.GetBytes(32))
        $key.Dispose()
        [void]$cmd.Parameters.AddWithValue('@'+$roles[$role]+'Hash',$hash)
        $people[$role] = @{password=$password}
    }
    $fixture = $cmd.ExecuteScalar() | ConvertFrom-Json
    $cmd.Parameters.Clear()
    $cmd.CommandText = "BACKUP DATABASE [$db] TO DISK=N'$db.bak' WITH COPY_ONLY, CHECKSUM, COMPRESSION, NAME=N'Tutorial before API preparation'"
    [void]$cmd.ExecuteNonQuery()
    foreach ($user in $fixture.users) {
        $people[$user.role].userId = $user.userId
        $people[$user.role].username = $user.username
        $people[$user.role].fullName = $user.fullName
    }
} catch {
    $sql.Dispose()
    & (Join-Path $PSScriptRoot 'stop.ps1') -ExpectedRun $run
    throw
} finally { $sql.Dispose() }

try {
    $env:ConnectionStrings__HotelOpsDb = $connection.Replace('Database=master',"Database=$db")
    $env:ASPNETCORE_ENVIRONMENT = 'Development'
    $env:DOTNET_ENVIRONMENT = 'Development'
    $env:ASPNETCORE_URLS = $hostUrl
    $env:Compact__WorkerEnabled = 'false'
    $env:Compact__CleaningOverdueEnabled = 'false'
    $env:Compact__AutoEndShiftsEnabled = 'false'
    $env:Compact__EvidenceDirectory = Join-Path $root 'evidence'
    $env:Email__Enabled = 'false'
    $env:Email__AllowLiveDelivery = 'false'
    $env:Email__DataProtectionKeysPath = Join-Path $root 'keys'
    $env:PasswordResetEmail__Host = '127.0.0.1'
    $env:PasswordResetEmail__Port = '1'
    $env:PmsIntegration__ApiKey = [guid]::NewGuid().ToString('N')
    $env:Logging__LogLevel__Default = 'Warning'
    $arguments = '"{0}" --contentRoot "{1}" --webroot "{2}" --urls "{3}"' -f $apiDll,$root,$frontend,$hostUrl
    $api = Start-Process dotnet -ArgumentList $arguments -WorkingDirectory $root -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $root 'api.log') -RedirectStandardError (Join-Path $root 'errors.log')
    $owner.apiPid = $api.Id
    $owner.started = $api.StartTime.ToUniversalTime().Ticks.ToString()
    [IO.File]::WriteAllText($ownerFile, ($owner | ConvertTo-Json), $utf8)
    $session = @{
        url=$hostUrl; root=$root; people=$people; video=$Video
        branch=$fixture.branch; warehouse=$fixture.warehouse; items=$fixture.items
        roomId=$fixture.roomId; roomCode=$fixture.roomCode; dutyId=$fixture.dutyId
        pmsKey=$env:PmsIntegration__ApiKey
    }
    [void][IO.Directory]::CreateDirectory($work)
    [IO.File]::WriteAllText($sessionFile, ($session | ConvertTo-Json -Depth 6), $utf8)
    node (Join-Path $PSScriptRoot 'prepare.mjs')
    if ($LASTEXITCODE -or $api.HasExited) { throw "Could not prepare tutorial API. Check logs at $root" }
    Write-Host "Tutorial API $hostUrl (PID $($api.Id)), session $sessionFile"
} catch {
    & (Join-Path $PSScriptRoot 'stop.ps1') -ExpectedRun $run
    throw
}
