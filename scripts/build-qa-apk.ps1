# Build standalone QA APK (demo ads, separate applicationId).
# Does NOT install on device. Owner must approve device install separately.
#
# Usage (PowerShell):
#   .\scripts\build-qa-apk.ps1

$ErrorActionPreference = 'Stop'
$env:APP_VARIANT = 'qa'
$env:APP_STORE = 'rustore'

Write-Host "Building Morse Trainer QA APK (APP_VARIANT=qa, APP_STORE=rustore)"
npx expo prebuild --platform android --no-install
Push-Location android
try {
	.\gradlew.bat assembleRelease
} finally {
	Pop-Location
}
Write-Host "QA APK output under android/app/build/outputs/apk/release/"
