# ==============================================================================
# Lancement automatique de The Universal Stack — version Windows (PowerShell 5.1+).
# Aucune option : dépendances, environnement, conteneurs et Expo sont gérés.
# Ctrl-C arrête Expo et l'infrastructure (compose down).
# Double-clic possible via start.cmd.
# ==============================================================================
# 'Continue' : sous PowerShell 5.1, rediriger le stderr d'un exécutable natif avec 'Stop'
# lève une erreur fatale. Les échecs sont testés explicitement via $LASTEXITCODE.
$ErrorActionPreference = 'Continue'
Set-StrictMode -Version 3.0
$ScriptDir = $PSScriptRoot
$ComposeFile = Join-Path $ScriptDir 'compose.yaml'
Set-Location $ScriptDir

function Write-Step([string]$m) { Write-Host "`n$m" -ForegroundColor Cyan }
function Stop-WithError([string]$m) { Write-Host "`n✖ $m" -ForegroundColor Red; exit 1 }

if ($args.Count -ne 0) { Stop-WithError "Aucune option n'est nécessaire : lancez simplement .\start.ps1" }

. (Join-Path $ScriptDir 'scripts\ensure-dependencies.ps1')
Install-RealstackDependencies
. (Join-Path $ScriptDir 'scripts\prepare-environment.ps1')
Initialize-RealstackEnvironment

# Détection : COMPOSE_CMD -> podman-compose -> podman compose -> docker compose -> docker-compose
$Compose = Get-ComposeCommand
if (-not $Compose) { Stop-WithError 'Aucun moteur Compose disponible.' }
Write-Step "🐳 Moteur de conteneurs : $($Compose -join ' ')"

function Invoke-Compose { & $Compose[0] @($Compose | Select-Object -Skip 1) -f $ComposeFile @args }

if ($Compose[0] -like 'podman*') {
    & podman info *> $null
    if ($LASTEXITCODE -ne 0) { Stop-WithError "Podman ne répond pas. Vérifiez 'podman machine list' puis 'podman machine start'." }
} elseif ($Compose[0] -like 'docker*') {
    & docker info *> $null
    if ($LASTEXITCODE -ne 0) { Stop-WithError 'Docker ne répond pas : démarrez Docker Desktop puis relancez .\start.ps1.' }
}

function Test-ApiHealth {
    try { $r = Invoke-RestMethod -Uri "http://127.0.0.1:$($env:API_PORT)/health" -TimeoutSec 2 -ErrorAction Stop; return $r.status -eq 'ok' }
    catch { return $false }
}

function Show-FailureAndExit {
    Write-Host "`n⚠️ Service défaillant.`n`nÉtat des services :`n" -ForegroundColor Yellow
    Invoke-Compose ps
    Write-Host "`nJournaux récents (tous les services) :`n"
    Invoke-Compose logs --tail 40
    Stop-WithError 'Corrigez l''erreur ci-dessus puis relancez .\start.ps1.'
}

$Started = $false
try {
    Write-Step '🚀 Démarrage de PostgreSQL/PostGIS, Redis, API et Harvester...'
    $Started = $true
    Invoke-Compose up --build -d
    if ($LASTEXITCODE -ne 0) { Show-FailureAndExit }

    $timeout = if ($env:API_HEALTH_TIMEOUT) { [int]$env:API_HEALTH_TIMEOUT } else { 300 }
    Write-Host -NoNewline "⏳ Attente de l'API sur http://127.0.0.1:$($env:API_PORT)/health (max $timeout s)"
    $deadline = (Get-Date).AddSeconds($timeout)
    $healthy = $false
    while ((Get-Date) -lt $deadline) {
        if (Test-ApiHealth) { $healthy = $true; Write-Host ' ✔'; break }
        Write-Host -NoNewline '.'; Start-Sleep -Seconds 2
    }
    if (-not $healthy) { Show-FailureAndExit }
    $harvester = (Invoke-Compose ps 2>$null) | Select-String -Pattern 'harvester'
    if ($harvester -and ($harvester -match 'exited|dead|created')) { Show-FailureAndExit }

    Write-Step '📱 Interface universelle : w = Web (SPA), a = Android (i = iOS uniquement sur macOS)'
    Write-Step '🛑 Ctrl-C pour arrêter Expo et l''infrastructure.'
    Push-Location (Join-Path $ScriptDir 'frontend')
    try { & npx expo start -c --port $env:PORT } finally { Pop-Location }
}
finally {
    # Exécuté aussi sur Ctrl-C : libère 3000/5432/6379/3001/8081.
    if ($Started) {
        Write-Step "🧹 Arrêt de l'infrastructure..."
        $job = Start-Job -ScriptBlock {
            param($cmd, $file, $dir) Set-Location $dir
            & $cmd[0] @($cmd | Select-Object -Skip 1) -f $file down *> $null
        } -ArgumentList (,$Compose), $ComposeFile, $ScriptDir
        if (-not (Wait-Job $job -Timeout 30)) { Stop-Job $job }
        Remove-Job $job -Force
    }
}
