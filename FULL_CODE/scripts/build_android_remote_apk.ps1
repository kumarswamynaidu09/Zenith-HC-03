param(
    [Parameter(Mandatory = $true)]
    [string]$CloudUrl,
    [ValidateSet("debug", "release")]
    [string]$BuildType = "debug"
)

$ErrorActionPreference = "Stop"

$trimmed = $CloudUrl.Trim().TrimEnd("/")
if ($trimmed -notmatch "^https://") {
    throw "CloudUrl must start with https:// (received: '$CloudUrl')."
}

$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$PatientAppDir = Join-Path $RepoRoot "FULL_CODE\patient_app"

Write-Host "==> Building Lumera Patient APK ($BuildType) pointed at $trimmed..." -ForegroundColor Cyan
Push-Location $PatientAppDir
try {
    $task = if ($BuildType -eq "release") { "assembleRelease" } else { "assembleDebug" }
    & .\gradlew.bat $task "-Phc03CloudUrl=$trimmed"
    if ($LASTEXITCODE -ne 0) { throw "Gradle $task failed." }
} finally {
    Pop-Location
}

$apkSubpath = if ($BuildType -eq "release") {
    "app\build\outputs\apk\release\app-release-unsigned.apk"
} else {
    "app\build\outputs\apk\debug\app-debug.apk"
}
$apkFullPath = Join-Path $PatientAppDir $apkSubpath
if (Test-Path $apkFullPath) {
    Write-Host "APK built successfully: $apkFullPath" -ForegroundColor Green
} else {
    Write-Host "Gradle succeeded. Check FULL_CODE\patient_app\app\build\outputs\apk\$BuildType for generated APK." -ForegroundColor Yellow
}
