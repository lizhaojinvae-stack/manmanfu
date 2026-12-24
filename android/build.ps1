#Requires -Version 7.3
[CmdletBinding()]
param(
    [string] $Sdk = $env:ANDROID_HOME,
    [string] $BuildTools,
    [string] $AndroidJar,
    [string] $KeyStore = $env:JOURNAL_KEYSTORE,
    [string] $KeyAlias = 'journal'
)
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

$Root = Split-Path -Parent $PSScriptRoot
if (!$Sdk) { $Sdk = $env:ANDROID_SDK_ROOT }
if (!$BuildTools -or !$AndroidJar) {
    if (!$Sdk) { throw 'Set ANDROID_HOME or provide both -BuildTools and -AndroidJar.' }
    if (!$BuildTools) { $BuildTools = Join-Path $Sdk 'build-tools/35.0.0' }
    if (!$AndroidJar) { $AndroidJar = Join-Path $Sdk 'platforms/android-35/android.jar' }
}
$BuildTools = (Resolve-Path -LiteralPath $BuildTools).Path
$AndroidJar = (Resolve-Path -LiteralPath $AndroidJar).Path
$Aapt = Join-Path $BuildTools 'aapt2.exe'
$Align = Join-Path $BuildTools 'zipalign.exe'
$Signer = Join-Path $BuildTools 'lib/apksigner.jar'
$D8 = Join-Path $BuildTools 'lib/d8.jar'
if ($KeyStore) {
    $KeyStore = (Resolve-Path -LiteralPath $KeyStore).Path
    if (!$env:JOURNAL_SIGN_KEY) { throw 'Missing JOURNAL_SIGN_KEY for signing.' }
}

node "$Root/scripts/build.mjs"
$Version = (Get-Content -LiteralPath "$Root/package.json" -Encoding utf8 -Raw | ConvertFrom-Json).version
$Out = Join-Path $Root "build/android/$([Guid]::NewGuid().ToString('N'))"
$Base = Join-Path $Root "dist/manmanfu-v$Version"
New-Item -ItemType Directory -Path "$Out/assets","$Out/classes","$Out/dex" -Force | Out-Null

# The standalone HTML uses browser-specific wording for the same offline storage.
$Page = (Get-Content "$Root/dist/index.html" -Raw -Encoding utf8).Replace('当前浏览器','本机').Replace('此浏览器','此应用').Replace('浏览器存储','本机存储')
[IO.File]::WriteAllText("$Out/assets/index.html", $Page, [Text.UTF8Encoding]::new($false))
& $Aapt compile --dir "$PSScriptRoot/res" -o "$Out/res.zip"
& $Aapt link -o "$Out/raw.apk" -I $AndroidJar --manifest "$PSScriptRoot/AndroidManifest.xml" -A "$Out/assets" "$Out/res.zip"
$Sources = (Get-ChildItem -LiteralPath $PSScriptRoot -File -Filter '*.java').FullName
javac --release 8 -encoding UTF-8 -g:none -classpath $AndroidJar -d "$Out/classes" @Sources
jar cf "$Out/journal.jar" -C "$Out/classes" .
java -cp $D8 com.android.tools.r8.D8 --release --min-api 26 --lib $AndroidJar --output "$Out/dex" "$Out/journal.jar"
jar uf "$Out/raw.apk" -C "$Out/dex" classes.dex
& $Align -f -p 4 "$Out/raw.apk" "$Out/aligned.apk"

if ($KeyStore) {
    java -jar $Signer sign --ks $KeyStore --ks-key-alias $KeyAlias --ks-pass env:JOURNAL_SIGN_KEY --v4-signing-enabled false --out "$Out/signed.apk" "$Out/aligned.apk"
    java -jar $Signer verify --verbose "$Out/signed.apk"
    $Final = "$Base.apk"
    $Artifact = "$Out/signed.apk"
} else {
    $Final = "$Base-unsigned.apk"
    $Artifact = "$Out/aligned.apk"
}
& $Align -c 4 $Artifact
Copy-Item -LiteralPath $Artifact -Destination $Final -Force
Get-Item -LiteralPath $Final | Select-Object FullName,Length
