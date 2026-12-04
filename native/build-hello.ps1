# Builds the Windows Hello helper with the Visual Studio C++ tools and the Windows SDK.
$ErrorActionPreference = 'Stop'
$vswhere = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$vs = & $vswhere -latest -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath
if (-not $vs) { throw 'Visual Studio with the C++ tools is not installed' }
Import-Module "$vs\Common7\Tools\Microsoft.VisualStudio.DevShell.dll"
Enter-VsDevShell -VsInstallPath $vs -SkipAutomaticLocation -DevCmdArguments '-arch=x64 -host_arch=x64' | Out-Null
Set-Location $PSScriptRoot
New-Item -ItemType Directory -Force build | Out-Null
# /MT: the static C runtime, so the helper does not need the VC++ redistributable on the user's PC
cl /nologo /std:c++17 /permissive- /EHsc /O2 /MT /W4 hello.cpp /Fobuild\ /Febuild\zarubka-hello.exe /link WindowsApp.lib
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
