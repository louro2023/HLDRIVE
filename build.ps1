# Build inside an existing WSL distribution with the PS5 SDK installed.
param([string]$Distribution = $env:HLDRIVE_WSL_DISTRO)
$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
if (-not $Distribution) {
    $installed = @(& wsl.exe --list --quiet) | ForEach-Object { ($_ -replace "`0", '').Trim() }
    if ($LASTEXITCODE -ne 0) { throw 'Cannot list WSL distributions.' }
    $Distribution = @('Ubuntu', 'HLDRIVE-Build') | Where-Object { $installed -contains $_ } | Select-Object -First 1
    if (-not $Distribution) { throw 'Use -Distribution <name> or HLDRIVE_WSL_DISTRO to select a WSL distribution with the PS5 SDK.' }
}
$linuxRoot = & wsl.exe -d $Distribution --exec wslpath -a ($PSScriptRoot.Replace('\', '/'))
if ($LASTEXITCODE -ne 0) { throw "WSL distribution '$Distribution' or wslpath is unavailable." }
$linuxRoot = $linuxRoot.Trim()
& wsl.exe -d $Distribution --cd $linuxRoot --exec bash -lc 'bash build.sh'
if ($LASTEXITCODE -ne 0) { throw "HLDRIVE build failed in WSL distribution '$Distribution'." }
$hash = (Get-FileHash -LiteralPath 'build/HLDRIVE.elf' -Algorithm SHA256).Hash.ToLowerInvariant()
[System.IO.File]::WriteAllText((Join-Path $PSScriptRoot 'build/HLDRIVE.elf.sha256'), "$hash  HLDRIVE.elf`n")
Write-Output 'Payload generated: build/HLDRIVE.elf'
