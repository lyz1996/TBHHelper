param(
    [string]$SdkDir = "",
    [string]$OutputDir = ""
)
$ErrorActionPreference = "Stop"
$root = (Resolve-Path (Join-Path $PSScriptRoot "..\..\..")).Path
if (-not $SdkDir) {
    $SdkDir = Join-Path $root ".workbuddy\tools\webview2_sdk\extracted"
}
if (-not $OutputDir) {
    $OutputDir = Join-Path $root "webui\shell"
}
if (-not (Test-Path (Join-Path $SdkDir "lib\net462\Microsoft.Web.WebView2.WinForms.dll"))) {
    throw "WebView2 SDK not found at $SdkDir. Download Microsoft.Web.WebView2 from NuGet and extract it there."
}
$csc = Join-Path $env:WINDIR "Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $csc)) {
    throw "The .NET Framework csc.exe was not found."
}
New-Item -ItemType Directory -Force -Path $OutputDir | Out-Null
$exe = Join-Path $OutputDir "TBHWebShell.exe"
$arguments = @(
    "/nologo",
    "/target:winexe",
    "/platform:x64",
    "/optimize+",
    "/out:$exe",
    "/win32icon:$root\resources\imgs\tbh-helper-pixel.ico",
    "/win32manifest:$PSScriptRoot\app.manifest",
    "/r:$SdkDir\lib\net462\Microsoft.Web.WebView2.Core.dll",
    "/r:$SdkDir\lib\net462\Microsoft.Web.WebView2.WinForms.dll",
    "/r:System.Windows.Forms.dll",
    "/r:System.Drawing.dll",
    "/r:System.Core.dll",
    "$PSScriptRoot\Program.cs"
)
& $csc @arguments
if ($LASTEXITCODE -ne 0) {
    throw "WebView2 shell compilation failed."
}
Copy-Item -LiteralPath (Join-Path $SdkDir "lib\net462\Microsoft.Web.WebView2.Core.dll") -Destination $OutputDir -Force
Copy-Item -LiteralPath (Join-Path $SdkDir "lib\net462\Microsoft.Web.WebView2.WinForms.dll") -Destination $OutputDir -Force
Copy-Item -LiteralPath (Join-Path $SdkDir "runtimes\win-x64\native\WebView2Loader.dll") -Destination $OutputDir -Force
Copy-Item -LiteralPath (Join-Path $SdkDir "LICENSE.txt") -Destination (Join-Path $OutputDir "WebView2-LICENSE.txt") -Force
Write-Output "Built $exe"
