# Debug APK build. Sets JAVA_HOME (Capacitor 8 needs Java 21) for this shell only; no global env changes.
# Usage: powershell -File tools/android-build.ps1   → android/app/build/outputs/apk/debug/app-debug.apk
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$env:JAVA_HOME = 'D:\Android\Jdk\temurin-21\jdk-21.0.12.1+1'
$env:ANDROID_HOME = 'D:\Android\Sdk'
Set-Location $root
npm run build
npx cap sync android
Set-Location (Join-Path $root 'android')
.\gradlew.bat assembleDebug
Get-Item (Join-Path $root 'android\app\build\outputs\apk\debug\app-debug.apk') | Select-Object FullName, Length, LastWriteTime
