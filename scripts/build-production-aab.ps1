# Approved RuStore production build entry point. Never invoked by validation/tests.
$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
$previousVariant = $env:APP_VARIANT
$previousStore = $env:APP_STORE
function Assert-NativeSuccess([string]$step) {
    if ($LASTEXITCODE -ne 0) { throw "$step failed (exit=$LASTEXITCODE)" }
}
Push-Location -LiteralPath $repoRoot
try {
    $env:APP_VARIANT = 'production'
    $env:APP_STORE = 'rustore'
    node .\scripts\validate-release-config.cjs --strict-production
    Assert-NativeSuccess 'strict production identity'
    npx expo prebuild --platform android --no-install
    Assert-NativeSuccess 'production prebuild'
    $gradle = Get-Content -LiteralPath '.\android\app\build.gradle' -Raw
    if ($gradle -notmatch 'applicationId ["'']com\.calculatorplatform\.morsecodetrainer["'']') {
        throw 'Generated native applicationId is not production'
    }
    Push-Location android
    try {
        .\gradlew.bat bundleRelease
        Assert-NativeSuccess 'bundleRelease'
    } finally { Pop-Location }
    Write-Host 'AAB built. Artifact identity, manifest, dependencies, signer and checksum gates remain mandatory.'
} finally {
    if ($null -eq $previousVariant) { Remove-Item Env:APP_VARIANT -ErrorAction SilentlyContinue } else { $env:APP_VARIANT = $previousVariant }
    if ($null -eq $previousStore) { Remove-Item Env:APP_STORE -ErrorAction SilentlyContinue } else { $env:APP_STORE = $previousStore }
    Pop-Location
}
