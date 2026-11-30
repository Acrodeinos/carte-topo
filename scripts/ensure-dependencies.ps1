# Bootstrap automatique des dépendances système sous Windows (dot-sourcé par start.ps1).
# Équivalent de ensure-dependencies.sh : Node 20+, npm/npx, moteur Compose (Podman ou Docker).
# Installation via winget (Windows 10 1809+ / 11) ; winget demande lui-même l'élévation (UAC).

if (-not (Get-Command Write-Step -ErrorAction SilentlyContinue)) {
    function Write-Step([string]$m) { Write-Host "`n$m" -ForegroundColor Cyan }
    function Stop-WithError([string]$m) { Write-Host "`n✖ $m" -ForegroundColor Red; exit 1 }
}

function Update-SessionPath {
    $machine = [Environment]::GetEnvironmentVariable('Path', 'Machine')
    $user = [Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = "$machine;$user"
}

function Test-Command([string]$name) { [bool](Get-Command $name -ErrorAction SilentlyContinue) }

function Test-NodeOk {
    if (-not ((Test-Command node) -and (Test-Command npm) -and (Test-Command npx))) { return $false }
    $major = & node -p "process.versions.node.split('.')[0]" 2>$null
    return ([int]("0$major") -ge 20)
}

# Ordre : COMPOSE_CMD -> podman-compose -> podman compose -> docker compose -> docker-compose
function Get-ComposeCommand {
    if ($env:COMPOSE_CMD) { return ,@($env:COMPOSE_CMD -split '\s+' | Where-Object { $_ }) }
    if (Test-Command podman-compose) { return ,@('podman-compose') }
    if (Test-Command podman) { & podman compose version *> $null; if ($LASTEXITCODE -eq 0) { return ,@('podman', 'compose') } }
    if (Test-Command docker) { & docker compose version *> $null; if ($LASTEXITCODE -eq 0) { return ,@('docker', 'compose') } }
    if (Test-Command docker-compose) { return ,@('docker-compose') }
    return $null
}

function Install-WingetPackage([string]$id) {
    if (-not (Test-Command winget)) {
        Stop-WithError "winget introuvable. Installez « App Installer » depuis le Microsoft Store, ou installez manuellement : $id"
    }
    Write-Step "📦 Installation de $id (une fenêtre d'autorisation Windows peut s'ouvrir)..."
    & winget install --id $id -e --silent --accept-source-agreements --accept-package-agreements
    # -1978335189 = déjà installé : ce n'est pas une erreur
    if ($LASTEXITCODE -ne 0 -and $LASTEXITCODE -ne -1978335189) { Stop-WithError "Échec de l'installation de $id." }
    Update-SessionPath
}

# Podman sous Windows fonctionne dans une machine virtuelle (WSL2) qu'il faut créer puis démarrer.
function Start-PodmanMachine {
    if (-not (Test-Command podman)) { return }
    $names = @(& podman machine list --format '{{.Name}}' 2>$null | Where-Object { $_ })
    if ($names.Count -eq 0) {
        Write-Step '🖥️ Création de la machine Podman (première fois, quelques minutes)...'
        & podman machine init
        if ($LASTEXITCODE -ne 0) { Stop-WithError "Échec de 'podman machine init' (WSL2 doit être activé : 'wsl --install')." }
    }
    $running = @(& podman machine list --format '{{.Running}}' 2>$null) -contains 'true'
    if (-not $running) {
        Write-Step '▶️ Démarrage de la machine Podman...'
        & podman machine start
        if ($LASTEXITCODE -ne 0) { Stop-WithError "Échec de 'podman machine start'." }
    }
}

function Install-RealstackDependencies {
    $changed = $false
    if (-not (Test-NodeOk)) { Install-WingetPackage 'OpenJS.NodeJS.LTS'; $changed = $true }
    if (-not (Get-ComposeCommand)) {
        if (-not ((Test-Command podman) -or (Test-Command docker))) { Install-WingetPackage 'RedHat.Podman'; $changed = $true }
        # Fournisseur Compose utilisé par « podman compose » (et autonome en docker-compose)
        if (-not (Get-ComposeCommand)) { Install-WingetPackage 'Docker.DockerCompose'; $changed = $true }
    }
    if ((Get-ComposeCommand) -and (Get-ComposeCommand)[0] -like 'podman*') { Start-PodmanMachine }

    if (-not (Get-ComposeCommand)) { Stop-WithError 'Aucun moteur de conteneurs Compose (Podman ou Docker) opérationnel après installation.' }
    if (-not (Test-NodeOk)) { Stop-WithError 'Node.js 20+ (avec npm/npx) requis. Rouvrez le terminal puis relancez .\start.ps1.' }
    if ($changed) { Write-Step '✅ Dépendances système installées et vérifiées.' }
    else { Write-Step '✅ Dépendances système présentes (moteur Compose, Node 20+, npm).' }
}
