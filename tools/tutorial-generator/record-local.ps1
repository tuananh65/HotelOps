param(
    [Parameter(Mandatory=$true)][ValidatePattern('^[A-J](,[A-J])*$')][string]$Videos,
    [switch]$SkipBuild
)
$ErrorActionPreference = 'Stop'
$demo = Join-Path $PSScriptRoot 'demo'
$owner = Join-Path $demo '.runtime/owner.json'
if (Test-Path -LiteralPath $owner) { throw 'An existing demo is in use. Stop it before running another capture.' }
if (!$SkipBuild) {
    npm.cmd --prefix (Join-Path $PSScriptRoot '../../frontend') run build
    if ($LASTEXITCODE) { throw 'Frontend build failed' }
}
$failed = @()
foreach ($video in $Videos.Split(',')) {
    try {
        & (Join-Path $demo 'start.ps1') -SkipBuild:$SkipBuild -Video $video
        $sessionRun = (Get-Content -LiteralPath $owner -Raw -Encoding UTF8 | ConvertFrom-Json).run
        try {
            node (Join-Path $PSScriptRoot 'main.mjs') record $video
            if ($LASTEXITCODE) { throw 'Recording failed' }
        } finally {
            & (Join-Path $demo 'stop.ps1') -ExpectedRun $sessionRun
        }
        $SkipBuild = $true
    } catch {
        if (Test-Path -LiteralPath $owner) { throw }
        $failed += $video
        Write-Warning "Video $video - $_"
    }
}
if ($failed.Count) { throw "Failed recordings: $($failed -join ', ')" }
