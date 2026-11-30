# Prépare .env, les volumes locaux et le frontend sous Windows (dot-sourcé par start.ps1).
# Équivalent de prepare-environment.sh.

if (-not (Get-Command Write-Step -ErrorAction SilentlyContinue)) {
    function Write-Step([string]$m) { Write-Host "`n$m" -ForegroundColor Cyan }
    function Stop-WithError([string]$m) { Write-Host "`n✖ $m" -ForegroundColor Red; exit 1 }
}

$ProjectDir = Split-Path -Parent $PSScriptRoot
$EnvFile = Join-Path $ProjectDir '.env'
$Utf8 = New-Object System.Text.UTF8Encoding $false

function New-RealstackSecret {
    $bytes = New-Object byte[] 32
    [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    return (($bytes | ForEach-Object { $_.ToString('x2') }) -join '')
}

function New-DefaultEnvFile {
    $lines = @('NODE_ENV=development', 'API_PORT=3000', 'PORT=8081', 'CORS_ORIGINS=http://localhost:8081',
        'POSTGRES_USER=postgres', 'POSTGRES_PASSWORD=postgres_password', 'POSTGRES_DB=universal_db', 'DB_PORT=5432',
        'DATABASE_URL=postgres://postgres:postgres_password@database:5432/universal_db',
        'REDIS_PORT=6379', 'REDIS_URL=redis://redis:6379', 'HARVESTER_PORT=3001', 'HARVESTER_DB_POOL=5',
        'HARVESTER_ENABLE_EXAMPLE=0', 'HARVESTER_EXAMPLE_URL=', "AUTH_SECRET=$(New-RealstackSecret)",
        'EXPO_PUBLIC_API_URL=http://localhost:3000')
    [IO.File]::WriteAllLines($EnvFile, $lines, $Utf8)
    Write-Step '📄 Fichier .env minimal généré.'
}

# Charge .env dans $env: (KEY=VALUE, commentaires ignorés, ${VAR} développé comme le ferait bash).
function Import-EnvFile {
    foreach ($line in [IO.File]::ReadAllLines($EnvFile)) {
        if ($line -notmatch '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$') { continue }
        $value = $Matches[2].Trim().Trim('"').Trim("'")
        $value = [regex]::Replace($value, '\$\{([A-Za-z_][A-Za-z0-9_]*)\}', {
            param($m) [Environment]::GetEnvironmentVariable($m.Groups[1].Value) })
        Set-Item -Path "Env:$($Matches[1])" -Value $value
    }
}

function Save-AuthSecret {
    $secret = New-RealstackSecret
    $env:AUTH_SECRET = $secret
    $content = [IO.File]::ReadAllLines($EnvFile)
    if ($content -match '^AUTH_SECRET=') { $content = $content -replace '^AUTH_SECRET=.*', "AUTH_SECRET=$secret" }
    else { $content += "AUTH_SECRET=$secret" }
    [IO.File]::WriteAllLines($EnvFile, $content, $Utf8)
    Write-Step '🔐 AUTH_SECRET aléatoire généré et enregistré dans .env.'
}
function Initialize-EnvFile {
    if (-not (Test-Path $EnvFile)) {
        $example = Join-Path $ProjectDir '.env.example'
        if (Test-Path $example) { Copy-Item $example $EnvFile } else { New-DefaultEnvFile }
    }
    # Équivalent de chmod 600 : accès réservé à l'utilisateur courant
    $me = [Security.Principal.WindowsIdentity]::GetCurrent().Name
    & icacls $EnvFile /inheritance:r /grant:r "${me}:(R,W)" *> $null
    Import-EnvFile
    if (-not $env:API_PORT) { $env:API_PORT = '3000' }
    if (-not $env:PORT) { $env:PORT = '8081' }
    if (-not $env:DATABASE_URL) {
        $u = if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { 'postgres' }
        $p = if ($env:POSTGRES_PASSWORD) { $env:POSTGRES_PASSWORD } else { 'postgres_password' }
        $d = if ($env:POSTGRES_DB) { $env:POSTGRES_DB } else { 'universal_db' }
        $env:DATABASE_URL = "postgres://${u}:${p}@database:5432/$d"
    }
    if (-not $env:AUTH_SECRET -or $env:AUTH_SECRET -eq 'super_secret_changeme_for_production') { Save-AuthSecret }
    New-Item -ItemType Directory -Force (Join-Path $ProjectDir 'data\postgres'), (Join-Path $ProjectDir 'data\redis') | Out-Null
}

function Initialize-Frontend {
    $front = Join-Path $ProjectDir 'frontend'
    if (-not (Test-Path $front)) { Stop-WithError 'Dossier frontend introuvable.' }
    # Seules les variables publiques passent au frontend (jamais de secret serveur)
    $public = [IO.File]::ReadAllLines($EnvFile) | Where-Object { $_ -match '^(EXPO_PUBLIC_[A-Za-z0-9_]+|PORT)=' }
    [IO.File]::WriteAllLines((Join-Path $front '.env'), [string[]]@($public), $Utf8)
    $marker = Join-Path $front 'node_modules\.package-lock.json'
    $expo = Join-Path $front 'node_modules\.bin\expo.cmd'
    $stale = -not (Test-Path $marker) -or -not (Test-Path $expo)
    if (-not $stale) {
        $ref = (Get-Item $marker).LastWriteTime
        foreach ($f in 'package.json', 'package-lock.json') {
            $p = Join-Path $front $f
            if ((Test-Path $p) -and (Get-Item $p).LastWriteTime -gt $ref) { $stale = $true }
        }
    }
    if ($stale) {
        Write-Step '📦 Installation des dépendances frontend (npm ci)...'
        Push-Location $front
        try { & npm ci --no-audit --no-fund; if ($LASTEXITCODE -ne 0) { & npm install --no-audit --no-fund } }
        finally { Pop-Location }
    }
}

# Point d'entrée appelé par start.ps1
function Initialize-RealstackEnvironment {
    Initialize-EnvFile
    Initialize-Frontend
    Write-Step "✅ Environnement prêt (API=$($env:API_PORT), Expo=$($env:PORT))."
}
