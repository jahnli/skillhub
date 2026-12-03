<#
.SYNOPSIS
Start only AI Asset Scanner in WSL and verify access from Windows.
#>
[CmdletBinding()]
param(
    [string]$Distribution = 'Debian',
    [string]$ProjectName = 'skillhub',
    [string]$Image,
    [switch]$Build
)

$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$stateDirectory = Join-Path $projectRoot '.dev'
$keeperStatePath = Join-Path $stateDirectory 'wsl-keeper.json'
Get-Command wsl.exe -CommandType Application -ErrorAction Stop | Out-Null
if ($projectRoot -notmatch '^([A-Za-z]):[\\/](.*)$') {
    throw 'This launcher requires a project checkout on a Windows drive.'
}
$wslProjectRoot = '/mnt/' + $Matches[1].ToLowerInvariant() + '/' + $Matches[2].Replace('\', '/')
$scannerPort = 8002
$envPath = Join-Path $projectRoot '.env'
if (Test-Path -LiteralPath $envPath) {
    $portSetting = Select-String -LiteralPath $envPath -Pattern '^\s*SKILLHUB_SCANNER_PORT\s*=\s*(.*?)\s*$' | Select-Object -Last 1
    if ($portSetting) {
        $portValue = $portSetting.Matches[0].Groups[1].Value.Trim().Trim('"').Trim("'")
        if (-not [int]::TryParse($portValue, [ref]$scannerPort) -or $scannerPort -lt 1 -or $scannerPort -gt 65535) {
            throw 'SKILLHUB_SCANNER_PORT in .env must be an integer from 1 to 65535.'
        }
    }
}
if ($env:SKILLHUB_SCANNER_PORT) {
    if (-not [int]::TryParse($env:SKILLHUB_SCANNER_PORT, [ref]$scannerPort) -or $scannerPort -lt 1 -or $scannerPort -gt 65535) {
        throw 'SKILLHUB_SCANNER_PORT must be an integer from 1 to 65535.'
    }
}

New-Item -ItemType Directory -Path $stateDirectory -Force | Out-Null
$keeperIsLive = $false
if (Test-Path -LiteralPath $keeperStatePath) {
    try {
        $keeperState = Get-Content -LiteralPath $keeperStatePath -Raw | ConvertFrom-Json
        $existingKeeper = Get-Process -Id $keeperState.Id -ErrorAction Stop
        $keeperIsLive = $existingKeeper.ProcessName -eq 'wsl' -and
            $existingKeeper.StartTime.ToUniversalTime().ToString('o') -eq $keeperState.StartTimeUtc -and
            $keeperState.Distribution -eq $Distribution
    } catch {
        $keeperIsLive = $false
    }
}
if (-not $keeperIsLive) {
    # An active WSL client keeps the distro alive when no terminal is open.
    $keeper = Start-Process -FilePath 'wsl.exe' -ArgumentList @('-d', $Distribution, '--exec', 'sleep', 'infinity') `
        -WindowStyle Hidden -RedirectStandardOutput (Join-Path $stateDirectory 'wsl-keeper.log') `
        -RedirectStandardError (Join-Path $stateDirectory 'wsl-keeper.err.log') -PassThru
    [pscustomobject]@{
        Id = $keeper.Id
        StartTimeUtc = $keeper.StartTime.ToUniversalTime().ToString('o')
        Distribution = $Distribution
    } | ConvertTo-Json | Set-Content -LiteralPath $keeperStatePath -Encoding utf8
}

# Pass only nonsecret options explicitly so Compose and the health probe agree.
if (-not $Image -and -not $Build) {
    $inspectOutput = & wsl.exe -d $Distribution -u root -- docker inspect "$ProjectName-skill-scanner-1" 2>$null
    if ($LASTEXITCODE -eq 0) {
        $existingScanner = ($inspectOutput | ConvertFrom-Json)[0]
        if ($existingScanner.Config.Labels.'com.docker.compose.project' -eq $ProjectName -and
            $existingScanner.Config.Labels.'com.docker.compose.service' -eq 'skill-scanner') {
            $Image = $existingScanner.Image
        }
    }
}
$wslArguments = @('-d', $Distribution, '-u', 'root', '--cd', $wslProjectRoot, '--',
    'env', "SKILLHUB_SCANNER_PORT=$scannerPort")
if ($Image) { $wslArguments += "SKILLHUB_SCANNER_IMAGE=$Image" }
$wslArguments += @('docker', 'compose', '-p', $ProjectName, '-f', 'docker-compose.yml',
    '-f', 'compose.scanner.windows.yml', 'up', '-d', '--no-deps')
if ($Build) { $wslArguments += '--build' }
else { $wslArguments += @('--no-build', '--pull', 'never') }
$wslArguments += 'skill-scanner'
& wsl.exe @wslArguments
if ($LASTEXITCODE -ne 0) { throw "Scanner startup failed with code $LASTEXITCODE. Use -Build for a new checkout." }

for ($attempt = 0; $attempt -lt 15; $attempt++) {
    try {
        $health = Invoke-RestMethod -Uri "http://127.0.0.1:$scannerPort/health" -TimeoutSec 3
        if ($health.status -eq 'healthy' -and $health.version) {
            Write-Host "Scanner healthy on http://127.0.0.1:$scannerPort (version $($health.version))"
            Write-Host "Backend setting: skillhub.security.scanner.base-url=http://127.0.0.1:$scannerPort"
            return
        }
    } catch {
        # Allow the Python engine to initialize; a 200 HTML page is not healthy.
    }
    Start-Sleep -Seconds 2
}
throw "Scanner did not become healthy on Windows port $scannerPort. Check docker compose logs for skill-scanner."
