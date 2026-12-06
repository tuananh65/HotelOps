$ErrorActionPreference = 'Stop'
$root = 'F:/Hotelops2'
$evidence = Join-Path $root 'artifacts/housekeeping-dispatch-20261206'
$database = 'HotelOpsCompactDispatchTest20261206200803'
foreach ($port in @(5081,5173)) {
    if (Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue) { throw "Port $port occupied; existing process preserved." }
}
$connection = [System.Data.SqlClient.SqlConnection]::new("Server=localhost;Database=$database;Integrated Security=True;TrustServerCertificate=True")
$connection.Open()
$sessions = @()
$processes = @()
try {
    $command = $connection.CreateCommand()
    $command.CommandText = 'SELECT MIN(branch_id) FROM dbo.branches WHERE is_active=1'
    $branch = [long]$command.ExecuteScalar()
    $command.CommandText = "SELECT timezone FROM dbo.branches WHERE branch_id=$branch"
    $fixture = @{database=$database;branchId=$branch;timeZone=[string]$command.ExecuteScalar();roles=@{}}
    foreach ($role in @('OPERATION_MANAGER','HOUSEKEEPING_SUPERVISOR','HK_STAFF','RECEPTION')) {
        $command.Parameters.Clear()
        $command.CommandText = @'
SELECT TOP(1) u.user_id FROM dbo.users u JOIN dbo.user_roles ur ON ur.user_id=u.user_id JOIN dbo.roles r ON r.role_id=ur.role_id
WHERE r.code=@role AND ur.branch_id=@branch AND ur.revoked_at IS NULL AND ur.assigned_at<=SYSUTCDATETIME()
AND (ur.expires_at IS NULL OR ur.expires_at>SYSUTCDATETIME()) AND u.account_status='ACTIVE' AND u.employment_status='ACTIVE'
AND u.deleted_at IS NULL AND u.temporary_password_expires_at IS NULL
AND NOT EXISTS(SELECT 1 FROM dbo.workday_assignments a WHERE a.user_id=u.user_id AND a.status='WORKING')
ORDER BY u.user_id DESC;
'@
        [void]$command.Parameters.AddWithValue('@role',$role)
        [void]$command.Parameters.AddWithValue('@branch',$branch)
        $user = $command.ExecuteScalar()
        if (!$user -or $user -is [DBNull]) { throw "No eligible fixture user for $role" }
        $bytes = New-Object byte[] 32
        $random = [Security.Cryptography.RandomNumberGenerator]::Create()
        $random.GetBytes($bytes); $random.Dispose()
        $token = [BitConverter]::ToString($bytes).Replace('-','')
        $sha = [Security.Cryptography.SHA256]::Create()
        $hash = $sha.ComputeHash($bytes); $sha.Dispose()
        $command.Parameters.Clear()
        $command.CommandText = 'INSERT dbo.user_sessions(user_id,token_hash,security_stamp,created_at,expires_at) OUTPUT inserted.session_id SELECT user_id,@hash,security_stamp,SYSUTCDATETIME(),DATEADD(hour,2,SYSUTCDATETIME()) FROM dbo.users WHERE user_id=@user'
        [void]$command.Parameters.AddWithValue('@user',[long]$user)
        [void]$command.Parameters.Add('@hash',[System.Data.SqlDbType]::Binary,32)
        $command.Parameters['@hash'].Value = $hash
        $sessions += [long]$command.ExecuteScalar()
        $fixture.roles[$role] = @{userId=[long]$user;token=$token}
    }
    $fixture | ConvertTo-Json -Depth 8 | Set-Content -Encoding utf8 (Join-Path $evidence 'http-fixture-private.json')
    $env:ConnectionStrings__HotelOpsDb = $connection.ConnectionString
    $env:ASPNETCORE_ENVIRONMENT = 'Development'; $env:DOTNET_ENVIRONMENT = 'Development'
    $env:Compact__WorkerEnabled = 'false'; $env:Compact__CleaningOverdueEnabled = 'false'; $env:Compact__AutoEndShiftsEnabled = 'false'
    $env:Email__Enabled = 'false'; $env:Email__AllowLiveDelivery = 'false'; $env:AI__Enabled = 'false'
    $env:Email__DataProtectionKeysPath = Join-Path $evidence 'http-keys'
    $api = Start-Process dotnet -ArgumentList @('src/HotelOps.Api/bin/Debug/net10.0/HotelOps.Api.dll','--urls','http://127.0.0.1:5081') -WorkingDirectory $root -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $evidence 'http-api.log') -RedirectStandardError (Join-Path $evidence 'http-api-error.log')
    $processes += $api
    $env:API_PROXY_TARGET='http://127.0.0.1:5081'
    $vite = Start-Process node -ArgumentList @('node_modules/vite/bin/vite.js','--host','127.0.0.1','--port','5173','--strictPort') -WorkingDirectory (Join-Path $root 'frontend') -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $evidence 'http-vite.log') -RedirectStandardError (Join-Path $evidence 'http-vite-error.log')
    $processes += $vite
    @(@{pid=$api.Id;port=5081;command='dotnet HotelOps.Api.dll';root=$root},@{pid=$vite.Id;port=5173;command='node vite.js';root="$root/frontend"}) | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $evidence 'http-processes.json')
    foreach ($url in @('http://127.0.0.1:5081/health','http://127.0.0.1:5173')) {
        $ready = $false
        for ($i=0;$i -lt 60;$i++) {
            if ($api.HasExited -or $vite.HasExited) { throw 'Owned test process exited; inspect logs.' }
            try { [void](Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 1); $ready=$true; break } catch { Start-Sleep -Milliseconds 500 }
        }
        if (!$ready) { throw "Test listener unavailable: $url" }
    }
    node plans/261206-2008-housekeeping-dispatch/verify-http-browser.mjs
    if ($LASTEXITCODE -ne 0) { throw 'HTTP/browser acceptance failed; inspect evidence.' }
} finally {
    foreach ($process in $processes) { if (!$process.HasExited) { Stop-Process -Id $process.Id; $process.WaitForExit() }; "Stopped owned test PID $($process.Id)" }
    foreach ($id in $sessions) {
        $command.Parameters.Clear()
        $command.CommandText='UPDATE dbo.user_sessions SET revoked_at=SYSUTCDATETIME() WHERE session_id=@id AND revoked_at IS NULL'
        [void]$command.Parameters.AddWithValue('@id',$id); [void]$command.ExecuteNonQuery()
    }
    $connection.Dispose()
    $privateFile = Join-Path $evidence 'http-fixture-private.json'
    if (Test-Path -LiteralPath $privateFile) { Remove-Item -LiteralPath $privateFile }
}
