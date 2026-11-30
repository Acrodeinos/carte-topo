# Télécharge les polices de la maquette (licence SIL OFL) depuis le dépôt google/fonts — version Windows.
# Sans elles, l'app se replie sur SF Pro / SF Mono.
$ErrorActionPreference = 'Stop'
$dir = Join-Path (Split-Path -Parent $PSScriptRoot) 'CarteTopo\Resources\Fonts'
New-Item -ItemType Directory -Force $dir | Out-Null
$base = 'https://github.com/google/fonts/raw/main/ofl'
$fonts = 'barlow/Barlow-Regular', 'barlow/Barlow-Medium', 'barlow/Barlow-SemiBold',
         'barlowcondensed/BarlowCondensed-SemiBold', 'barlowcondensed/BarlowCondensed-Bold',
         'ibmplexmono/IBMPlexMono-Regular', 'ibmplexmono/IBMPlexMono-Medium'
foreach ($f in $fonts) {
    $name = ($f -split '/')[-1] + '.ttf'
    Invoke-WebRequest -UseBasicParsing -Uri "$base/$f.ttf" -OutFile (Join-Path $dir $name)
    Write-Host "ok  $name"
}
