# Requires JDK 21. Compile the shared rules without packaging or starting the application.
[CmdletBinding()]
param(
    [Parameter(Mandatory)][string]$Config,
    [Parameter(Mandatory)][string]$Report,
    [string]$ExpectedPreview,
    [switch]$Apply
)
$ErrorActionPreference = 'Stop'
$configPath = (Resolve-Path -LiteralPath $Config).Path
$reportPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Report)
if (Test-Path -LiteralPath $reportPath) { throw 'Choose a new report file.' }
$previewArgs = @()
if ($ExpectedPreview) {
    if (-not $Apply) { throw 'ExpectedPreview requires Apply.' }
    $previewArgs = @((Resolve-Path -LiteralPath $ExpectedPreview).Path)
}
$server = (Resolve-Path -LiteralPath "$PSScriptRoot/../server").Path
$mode = if ($Apply) { '--apply' } else { '--preview' }
Push-Location -LiteralPath $server
try {
    $maven = if ($env:OS -eq 'Windows_NT') { '.\mvnw.cmd' } else { './mvnw' }
    & $maven -q -pl skillhub-app -am compile dependency:build-classpath '-Dmdep.outputFile=target/department-classpath.txt' '-DincludeScope=runtime'
    if ($LASTEXITCODE -ne 0) { throw 'Could not compile the import dependencies.' }
    $target = Join-Path $server 'skillhub-app/target'
    $libraries = (Get-Content -LiteralPath "$target/department-classpath.txt" -Raw).Trim()
    # Use an argument file to avoid the Windows command line length limit.
    $classpath = "$target/classes" + [IO.Path]::PathSeparator + $libraries
    $argsPath = Join-Path $target ('department-' + [Guid]::NewGuid().ToString('N') + '.args')
    try {
        [IO.File]::WriteAllText($argsPath, ('-cp "' + $classpath.Replace('\', '/') + '"'))
        & java "@$argsPath" "$PSScriptRoot/ImportDepartmentMembers.java" $configPath $reportPath $mode @previewArgs
        if ($LASTEXITCODE -ne 0) { throw 'Department import failed. Check the database and report before retrying.' }
    } finally {
        Remove-Item -LiteralPath $argsPath -ErrorAction SilentlyContinue
    }
} finally {
    Pop-Location
}
