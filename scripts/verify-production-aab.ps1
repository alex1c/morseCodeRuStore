# Verify a production AAB against the published 1.0.0 certificate and identity.
# Passwords and keystore contents are never printed.
param(
	[Parameter(Mandatory = $true)][string]$AabPath,
	[ValidateSet('rustore', 'googleplay')]
	[string]$Store = 'rustore'
)

$ErrorActionPreference = 'Stop'

$ExpectedCertSha256 = 'C9:F9:F9:8E:8B:FC:0A:AE:4B:8B:EA:1F:A4:B5:1C:CC:D0:89:34:C1:75:49:DF:15:E4:FB:B1:F2:97:26:98:26'
$DebugCertSha256 = 'FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C'
$ExpectedPackage = 'com.calculatorplatform.morsecodetrainer'
$ExpectedVersionName = '1.1.0'
$ExpectedVersionCode = '3'

if (-not (Test-Path -LiteralPath $AabPath)) {
	throw "Production AAB not found: $AabPath"
}

$keytool = Get-Command keytool -ErrorAction SilentlyContinue
if (-not $keytool) {
	$candidates = @(
		(Join-Path $env:JAVA_HOME 'bin\keytool.exe'),
		'C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe'
	)
	$keytoolPath = $candidates | Where-Object { $_ -and (Test-Path -LiteralPath $_) } | Select-Object -First 1
	if (-not $keytoolPath) {
		throw 'keytool not found; cannot verify production certificate'
	}
} else {
	$keytoolPath = $keytool.Source
}

$certText = & $keytoolPath -printcert -jarfile $AabPath 2>&1 | Out-String
if ($LASTEXITCODE -ne 0) {
	throw 'keytool failed to read the AAB certificate'
}
if ($certText -match 'Owner:\s*CN=Android Debug') {
	throw 'AAB is signed with the Android Debug certificate'
}

$shaMatch = [regex]::Match($certText, 'SHA256:\s*([0-9A-F:]+)')
if (-not $shaMatch.Success) {
	throw 'AAB certificate SHA-256 was not found'
}
$actualCert = $shaMatch.Groups[1].Value.ToUpperInvariant()
if ($actualCert -eq $DebugCertSha256) {
	throw 'AAB certificate matches the Android Debug signer'
}
if ($actualCert -ne $ExpectedCertSha256) {
	throw "AAB certificate SHA-256 does not match published 1.0.0"
}

$jarsigner = Join-Path (Split-Path -Parent $keytoolPath) 'jarsigner.exe'
if (-not (Test-Path -LiteralPath $jarsigner)) {
	throw 'jarsigner not found; cannot verify AAB integrity'
}
$jarText = & $jarsigner -verify $AabPath 2>&1 | Out-String
if ($jarText -notmatch 'jar verified') {
	throw 'AAB JAR integrity verification failed'
}

$manifest = ''
$java = Join-Path (Split-Path -Parent $keytoolPath) 'java.exe'
$bundletoolJar = $env:BUNDLETOOL_JAR
if (-not $bundletoolJar -or -not (Test-Path -LiteralPath $bundletoolJar)) {
	$bundletoolCandidates = @(
		(Join-Path $PSScriptRoot '..\tools\bundletool.jar'),
		(Join-Path $env:LOCALAPPDATA 'Android\Sdk\bundletool.jar'),
		'D:\petProject\bloodPressureDiaryRuStore\.runtime-smoke\bundletool.jar'
	)
	$bundletoolJar = $bundletoolCandidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
}
if ($bundletoolJar) {
	$manifest = & $java -jar $bundletoolJar dump manifest --bundle $AabPath 2>&1 | Out-String
}
if (-not $manifest -or $manifest -notmatch 'package=') {
	throw 'Unable to dump AAB manifest for package/version checks'
}
if ($manifest -notmatch [regex]::Escape("package=`"$ExpectedPackage`"")) {
	throw "AAB package is not $ExpectedPackage"
}
if ($manifest -notmatch "android:versionName=`"$ExpectedVersionName`"") {
	throw "AAB versionName is not $ExpectedVersionName"
}
if ($manifest -notmatch "android:versionCode=`"$ExpectedVersionCode`"") {
	throw "AAB versionCode is not $ExpectedVersionCode"
}
if ($manifest -notmatch 'android:targetSdkVersion="36"') {
	throw 'AAB targetSdkVersion is not 36'
}
if ($manifest -match 'android:debuggable="true"') {
	throw 'AAB manifest is debuggable'
}
if ($manifest -match 'com\.calculatorplatform\.morsecodetrainer\.qa') {
	throw 'AAB manifest still contains the QA application id'
}

# Production identity lives in the embedded Expo config, not only in the manifest.
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $AabPath))
try {
	if ($zip.Entries | Where-Object { $_.FullName -match '(^|/)adi-registration\.properties$' }) {
		throw 'Verification registration asset must not ship in production'
	}
	$entry = $zip.GetEntry('base/assets/app.config')
	if (-not $entry) {
		throw 'Embedded app.config is missing from the AAB'
	}
	$reader = New-Object IO.StreamReader($entry.Open())
	try {
		$configText = $reader.ReadToEnd()
	} finally {
		$reader.Dispose()
	}
} finally {
	$zip.Dispose()
}
if ($configText -notmatch '"appVariant"\s*:\s*"production"') {
	throw 'Embedded app.config is not production'
}
if ($configText -notmatch ('"storeId"\s*:\s*"' + $Store + '"')) {
	throw "Embedded app.config store is not $Store"
}
if ($configText -match '"qaApplicationId"\s*:\s*"') {
	throw 'Embedded app.config still contains a QA application id'
}
if ($configText -match 'Морзе-тренер QA') {
	throw 'Embedded app.config still uses the QA display name'
}

Write-Host "PRODUCTION AAB SIGNER OK $actualCert"
Write-Host "PRODUCTION AAB IDENTITY OK $ExpectedPackage $ExpectedVersionName ($ExpectedVersionCode)"
