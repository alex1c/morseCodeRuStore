<#
.SYNOPSIS
	Binary-safe ADB screencap into release-artifacts/google-play/raw/<locale>/.

.DESCRIPTION
	Write to device storage, then adb pull. Does not navigate the app.
	Use the QA package only.
#>
[CmdletBinding()]
param(
	[Parameter(Mandatory = $true)]
	[ValidateSet('ru', 'en', 'de', 'es', 'fr', 'pt-BR', 'it', 'pl', 'tr', 'id')]
	[string]$Locale,

	[Parameter(Mandatory = $true)]
	[ValidateSet(
		'01-home',
		'02-lesson',
		'03-koch',
		'04-receive',
		'05-transmit',
		'06-translator',
		'07-daily',
		'08-progress'
	)]
	[string]$Slot,

	[string]$Serial,
	[string]$Package = 'com.calculatorplatform.morsecodetrainer.qa',
	[string]$ProjectRoot
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

if (-not $ProjectRoot) {
	$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
}

$adb = @('adb')
if ($Serial) { $adb += @('-s', $Serial) }

$remote = "/sdcard/morse-play-$Locale-$Slot.png"
& $adb[0] $adb[1..($adb.Length-1)] shell screencap -p $remote
if ($LASTEXITCODE -ne 0) { throw "screencap failed" }

$outDir = Join-Path $ProjectRoot "release-artifacts\google-play\raw\$Locale"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$local = Join-Path $outDir "$Slot.png"
& $adb[0] $adb[1..($adb.Length-1)] pull $remote $local
if ($LASTEXITCODE -ne 0) { throw "adb pull failed" }
& $adb[0] $adb[1..($adb.Length-1)] shell rm $remote
Write-Host "Saved $local"
