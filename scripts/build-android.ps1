param([switch]$InitializeSigning, [int]$VersionCode, [string]$VersionName)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
Set-Location -LiteralPath $root
$mobile = Join-Path $root 'apps/mobile'
$profileDir = Join-Path $env:LOCALAPPDATA 'QuizNest/signing'
$key = Join-Path $profileDir 'quiznest.p12'
$secret = Join-Path $profileDir 'pass.dpapi'
if (!$env:ANDROID_HOME) {
    $env:ANDROID_HOME = @($env:ANDROID_SDK_ROOT, "$env:LOCALAPPDATA/Android/Sdk", 'G:/develop/android-sdk') |
        Where-Object { $_ -and (Test-Path "$_/platforms/android-36/android.jar") } | Select-Object -First 1
}
if (!$env:ANDROID_HOME) { throw 'Set ANDROID_HOME to your Android SDK.' }
$env:JAVA_HOME = @($env:JAVA_HOME, "$env:ProgramFiles/Android/Android Studio/jbr", "$env:ANDROID_HOME/jdk21") |
    Where-Object { $_ -and (Test-Path "$_/bin/jlink.exe") -and
        (Select-String -Path "$_/release" -Pattern 'JAVA_VERSION="(21|2[2-9])\.' -Quiet) } | Select-Object -First 1
if (!$env:JAVA_HOME) { throw 'Set JAVA_HOME to JDK 21.' }
if (!$env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME = Join-Path $env:ANDROID_HOME '.gradle-cache' }
if ($InitializeSigning) {
    if ((Test-Path $key) -or (Test-Path $secret)) { throw 'Signing identity already exists.' }
    New-Item -ItemType Directory -Force -Path $profileDir | Out-Null
    $bytes = New-Object byte[] 32
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $env:QUIZNEST_SIGN_PASSWORD = [Convert]::ToBase64String($bytes)
    & "$env:JAVA_HOME/bin/keytool.exe" -genkeypair -storetype PKCS12 -keystore $key -alias quiznest -keyalg RSA -keysize 3072 -validity 30000 -dname 'CN=QuizNest' -storepass:env QUIZNEST_SIGN_PASSWORD
    if ($LASTEXITCODE) { throw 'Signing key creation failed.' }
    ConvertTo-SecureString $env:QUIZNEST_SIGN_PASSWORD -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -Encoding ASCII $secret
}
if (!(Test-Path $key) -or !(Test-Path $secret)) { throw 'Missing signing identity. Restore it, or use -InitializeSigning only for a first release.' }
$env:QUIZNEST_KEYSTORE = $key
$env:QUIZNEST_SIGN_PASSWORD = [Net.NetworkCredential]::new('',(Get-Content -Raw $secret | ForEach-Object { ConvertTo-SecureString $_.Trim() })).Password
if (!$VersionCode) { $VersionCode = [int]([DateTimeOffset]::UtcNow.ToUnixTimeSeconds()) }
if ($VersionCode -le 0) { throw 'Invalid version code.' }
if (!$VersionName) { $VersionName = (Get-Content -Raw "$mobile/package.json" | ConvertFrom-Json).version }
if ($VersionName -notmatch '^[0-9]+(\.[0-9]+){1,3}([-+][A-Za-z0-9.-]+)?$') { throw 'Invalid version name.' }
try {
    & pnpm.cmd --filter web build
    if ($LASTEXITCODE) { throw 'Web build failed.' }
    Push-Location $mobile
    try {
        & './node_modules/.bin/cap.cmd' sync android
        if ($LASTEXITCODE) { throw 'Capacitor sync failed.' }
    } finally { Pop-Location }
    Push-Location "$mobile/android"
    try {
        & './gradlew.bat' :app:assembleRelease "-PquizVersionCode=$VersionCode" "-PquizVersionName=$VersionName" --console=plain
        if ($LASTEXITCODE) { throw 'Android build failed.' }
    } finally { Pop-Location }
    $out = Join-Path $root 'output/android'
    New-Item -ItemType Directory -Force $out | Out-Null
    $apk = Join-Path $out "QuizNest-$VersionName-$VersionCode.apk"
    Copy-Item -LiteralPath "$mobile/android/app/build/outputs/apk/release/app-release.apk" -Destination $apk
    Write-Output $apk
} finally {
    Remove-Item Env:QUIZNEST_SIGN_PASSWORD -ErrorAction SilentlyContinue
}
