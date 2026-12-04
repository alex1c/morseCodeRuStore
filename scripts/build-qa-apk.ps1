# Build standalone QA APK (demo ads, separate applicationId).
# Does NOT install on device. Owner must approve device install separately.
#
# Compatible with Windows PowerShell 5.1.
# Fail-fast: every external command checks $LASTEXITCODE and aborts.
#
# Usage (PowerShell):
#   .\scripts\build-qa-apk.ps1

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

# Preserve and restore caller environment (finally).
$previousVariant = $env:APP_VARIANT
$previousStore = $env:APP_STORE
$previousCooldown = $env:EXPO_PUBLIC_QA_INTERSTITIAL_COOLDOWN_MS

try {
	$env:APP_VARIANT = 'qa'
	$env:APP_STORE = 'rustore'

	Write-Host "Building Morse Trainer QA APK (APP_VARIANT=qa, APP_STORE=rustore)"

	# Validate QA identity before spending prebuild/Gradle time.
	node .\scripts\validate-release-config.cjs --qa
	Assert-LastExitCode -Step 'validate-release-config --qa'

	# Fresh android tree — do not trust a pre-existing android/ directory.
	if (Test-Path -LiteralPath '.\android') {
		Write-Host 'Removing existing android/ directory for clean QA prebuild'
		Remove-Item -LiteralPath '.\android' -Recurse -Force
	}

	npx expo prebuild --platform android --no-install
	Assert-LastExitCode -Step 'expo prebuild'

	if (-not (Test-Path -LiteralPath '.\android\app\build.gradle')) {
		Write-Error 'QA build failed: android project missing after prebuild'
		exit 1
	}

	# Spot-check embedded QA identity in generated gradle files.
	$gradleApp = Get-Content -LiteralPath '.\android\app\build.gradle' -Raw
	if ($gradleApp -notmatch 'com\.calculatorplatform\.morsecodetrainer\.qa') {
		Write-Error 'QA build failed: applicationId .qa not present in android/app/build.gradle'
		exit 1
	}
	if ($gradleApp -match 'com\.calculatorplatform\.morsecodetrainer"' -and
		$gradleApp -notmatch 'morsecodetrainer\.qa') {
		Write-Error 'QA build failed: production applicationId leaked into QA gradle'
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

	# Reject using a stale APK as success proof — file must be newer than this script start.
	$scriptStart = (Get-Date).AddMinutes(-30)
	if ($apk.LastWriteTime -lt $scriptStart) {
		Write-Error "QA build failed: APK looks stale ($($apk.FullName))"
		exit 1
	}

	Write-Host "QA APK OK: $($apk.FullName)"
} finally {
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
}
