# Usage : .\pack-basemap.ps1   (après fetch-basemap.ps1 ; produit webapp\basemap pour la web app)
param([string]$TilesDir = (Join-Path $PSScriptRoot '..\CarteTopo\Resources\BaseMap\plan'), [string]$OutDir = (Join-Path $PSScriptRoot '..\..\..\docs\ATAK2026\webapp\basemap'))
# Regroupe les tuiles z/x/y.jpg en 2 fichiers binaires + un index JSON (clé "z/x/y" -> [début, longueur]).
New-Item -ItemType Directory -Force $OutDir | Out-Null
$packs = @(@{ name = 'france-z5-9.bin'; zooms = 5..9 }, @{ name = 'france-z10.bin'; zooms = @(10) })
$index = [ordered]@{ version = 1; packs = @() }
foreach ($p in $packs) {
  $path = Join-Path $OutDir $p.name
  $fs = [System.IO.File]::Create($path)
  $tiles = [ordered]@{}
  foreach ($z in $p.zooms) {
    $zd = Join-Path $TilesDir $z
    if (-not (Test-Path $zd)) { continue }
    foreach ($f in Get-ChildItem -Recurse $zd -Filter *.jpg | Sort-Object FullName) {
      $x = $f.Directory.Name; $y = $f.BaseName
      $bytes = [System.IO.File]::ReadAllBytes($f.FullName)
      $tiles["$z/$x/$y"] = @($fs.Position, $bytes.Length)
      $fs.Write($bytes, 0, $bytes.Length)
    }
  }
  $size = $fs.Length; $fs.Close()
  $index.packs += [ordered]@{ file = $p.name; size = $size; tiles = $tiles }
  "{0} : {1} tuiles, {2:N1} Mo" -f $p.name, $tiles.Count, ($size / 1MB)
}
$json = $index | ConvertTo-Json -Depth 5 -Compress
[System.IO.File]::WriteAllText((Join-Path $OutDir 'france.json'), $json, (New-Object System.Text.UTF8Encoding $false))
"index : {0:N0} Ko" -f ((Get-Item (Join-Path $OutDir 'france.json')).Length / 1KB)
