# Build standalone QA APK (demo ads, separate applicationId).
# Compatible with Windows PowerShell 5.1. Fail-fast on $LASTEXITCODE.
#
# Uses an isolated workspace copy so the owner's android/ tree is never deleted.
#
# Usage:
#   .\scripts\build-qa-apk.ps1
#   .\scripts\build-qa-apk.ps1 -Store googleplay

param(
	[ValidateSet('rustore', 'googleplay')]
	[string]$Store = 'rustore'
)

$ErrorActionPreference = 'Stop'

function Assert-LastExitCode {
	param(
		[Parameter(Mandatory = $true)][string]$Step
	)
	if ($null -eq $LASTEXITCODE) {
		return
	}
	if ($LASTEXITCODE -ne 0) {
		Write-Error "QA build failed at step '$Step' (exit=$LASTEXITCODE)"
		exit $LASTEXITCODE
	}
}

$ScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Split-Path -Parent $ScriptRoot
$BuildStartedAt = Get-Date

$previousVariant = $env:APP_VARIANT
$previousStore = $env:APP_STORE
$previousCooldown = $env:EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS

$IsolatedRoot = Join-Path $env:TEMP ("morse-qa-build-" + [guid]::NewGuid().ToString('N'))

try {
	$env:APP_VARIANT = 'qa'
	$env:APP_STORE = $Store

	Write-Host "Building Morse Trainer QA APK in isolated workspace:"
	Write-Host "  $IsolatedRoot"

	Set-Location -LiteralPath $RepoRoot
	node .\scripts\validate-release-config.cjs --qa --store=$Store
	Assert-LastExitCode -Step 'validate-release-config --qa'

	New-Item -ItemType Directory -Path $IsolatedRoot | Out-Null

	# Copy project without deleting the owner's android/ tree.
	# Exclude heavy/unneeded dirs; keep source + config for prebuild.
	$robocopyArgs = @(
		$RepoRoot, $IsolatedRoot,
		'/E', '/NFL', '/NDL', '/NJH', '/NJS', '/nc', '/ns', '/np',
		'/XD', 'node_modules', '.git', 'release-artifacts', 'android', 'ios', 'coverage', '.expo', '.qa-tmp'
	)
	& robocopy @robocopyArgs
	# robocopy exit codes 0-7 are success
	if ($LASTEXITCODE -ge 8) {
		Write-Error "QA build failed: robocopy exit=$LASTEXITCODE"
		exit $LASTEXITCODE
	}
	$global:LASTEXITCODE = 0

	# Link node_modules to avoid full reinstall (read-only use).
	$nmSource = Join-Path $RepoRoot 'node_modules'
	$nmTarget = Join-Path $IsolatedRoot 'node_modules'
	if (Test-Path -LiteralPath $nmSource) {
		cmd /c mklink /J "$nmTarget" "$nmSource"
		Assert-LastExitCode -Step 'mklink node_modules'
	}

	Push-Location -LiteralPath $IsolatedRoot
	try {
		npx expo prebuild --platform android --no-install
		Assert-LastExitCode -Step 'expo prebuild'

		if (-not (Test-Path -LiteralPath '.\android\app\build.gradle')) {
			Write-Error 'QA build failed: android project missing after prebuild'
			exit 1
		}

		$gradleApp = Get-Content -LiteralPath '.\android\app\build.gradle' -Raw
		if ($gradleApp -notmatch 'com\.calculatorplatform\.morsecodetrainer\.qa') {
			Write-Error 'QA build failed: applicationId .qa not present'
			exit 1
		}

		Push-Location android
		try {
			.\gradlew.bat assembleRelease
			Assert-LastExitCode -Step 'gradlew assembleRelease'
		} finally {
			Pop-Location
		}

		$apkDir = '.\android\app\build\outputs\apk\release'
		$apk = Get-ChildItem -Path $apkDir -Filter '*.apk' -ErrorAction SilentlyContinue |
			Sort-Object LastWriteTime -Descending |
			Select-Object -First 1

		if (-not $apk) {
			Write-Error "QA build failed: no APK under $apkDir"
			exit 1
		}
		if ($apk.LastWriteTime -lt $BuildStartedAt) {
			Write-Error "QA build failed: APK looks stale ($($apk.FullName))"
			exit 1
		}

		$OutDir = Join-Path $RepoRoot 'release-artifacts\qa'
		New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
		Copy-Item -LiteralPath $apk.FullName -Destination (Join-Path $OutDir $apk.Name) -Force
		Write-Host "QA APK OK: $(Join-Path $OutDir $apk.Name)"
	} finally {
		Pop-Location
	}
} finally {
	if (Test-Path -LiteralPath $IsolatedRoot) {
		Remove-Item -LiteralPath $IsolatedRoot -Recurse -Force -ErrorAction SilentlyContinue
	}
	if ($null -eq $previousVariant) {
		Remove-Item Env:APP_VARIANT -ErrorAction SilentlyContinue
	} else {
		$env:APP_VARIANT = $previousVariant
	}
	if ($null -eq $previousStore) {
		Remove-Item Env:APP_STORE -ErrorAction SilentlyContinue
	} else {
		$env:APP_STORE = $previousStore
	}
	if ($null -eq $previousCooldown) {
		Remove-Item Env:EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS -ErrorAction SilentlyContinue
	} else {
		$env:EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS = $previousCooldown
	}
	Set-Location -LiteralPath $RepoRoot
}
