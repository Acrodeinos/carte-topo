# Usage : .\fetch-basemap.ps1   (≈ 2 800 tuiles, 23 Mo ; reprend là où il s'est arrêté)
param([string]$OutDir = (Join-Path $PSScriptRoot '..\CarteTopo\Resources\BaseMap\plan'), [int]$MinZ = 5, [int]$MaxZ = 10)
# Télécharge le Plan IGN v2 (Géoplateforme, accès public) sur l'emprise France métropolitaine + Corse
# et l'enregistre en JPEG (qualité 80) sous OutDir/z/x/y.jpg, pour l'intégrer à l'app.
Add-Type -AssemblyName System.Drawing
$jobs = New-Object System.Collections.Generic.List[object]
for ($z = $MinZ; $z -le $MaxZ; $z++) {
  $n = [math]::Pow(2, $z)
  $x0 = [math]::Floor((-5.8 + 180) / 360 * $n); $x1 = [math]::Floor((10.2 + 180) / 360 * $n)
  $fy = { param($lat) $r = $lat * [math]::PI / 180; [math]::Floor((1 - [math]::Log([math]::Tan($r) + 1 / [math]::Cos($r)) / [math]::PI) / 2 * $n) }
  $y0 = & $fy 51.6; $y1 = & $fy 41.0
  for ($x = $x0; $x -le $x1; $x++) { for ($y = $y0; $y -le $y1; $y++) { $jobs.Add(@($z, [int]$x, [int]$y)) } }
}
"Tuiles a telecharger : $($jobs.Count)"

$work = {
  param($z, $x, $y, $OutDir)
  Add-Type -AssemblyName System.Drawing
  $path = Join-Path $OutDir "$z\$x\$y.jpg"
  if (Test-Path $path) { return 'skip' }
  $url = "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX=$z&TILEROW=$y&TILECOL=$x"
  for ($try = 0; $try -lt 3; $try++) {
    try {
      $wc = New-Object System.Net.WebClient
      $wc.Headers.Add('User-Agent', 'CarteTopo-build/1.0')
      $bytes = $wc.DownloadData($url)
      $ms = New-Object System.IO.MemoryStream(, $bytes)
      $img = [System.Drawing.Image]::FromStream($ms)
      # fond papier sous la transparence avant JPEG
      $bmp = New-Object System.Drawing.Bitmap 256, 256
      $g = [System.Drawing.Graphics]::FromImage($bmp)
      $g.Clear([System.Drawing.Color]::FromArgb(0xF1, 0xEA, 0xD6)); $g.DrawImage($img, 0, 0, 256, 256); $g.Dispose()
      New-Item -ItemType Directory -Force (Split-Path $path) | Out-Null
      $enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
      $ep = New-Object System.Drawing.Imaging.EncoderParameters 1
      $ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 80L
      $bmp.Save($path, $enc, $ep)
      $bmp.Dispose(); $img.Dispose(); $ms.Dispose()
      return 'ok'
    } catch { Start-Sleep -Milliseconds (400 * ($try + 1)) }
  }
  return "fail $z/$x/$y"
}

$pool = [runspacefactory]::CreateRunspacePool(1, 8); $pool.Open()
$handles = foreach ($j in $jobs) {
  $ps = [powershell]::Create().AddScript($work).AddArgument($j[0]).AddArgument($j[1]).AddArgument($j[2]).AddArgument($OutDir)
  $ps.RunspacePool = $pool
  [pscustomobject]@{ PS = $ps; H = $ps.BeginInvoke() }
}
$ok = 0; $fail = @()
foreach ($h in $handles) { $r = $h.PS.EndInvoke($h.H); $h.PS.Dispose(); if ("$r" -like 'fail*') { $fail += "$r" } else { $ok++ } }
$pool.Close()
$size = (Get-ChildItem -Recurse $OutDir -File | Measure-Object Length -Sum).Sum
"Termine : $ok ok, $($fail.Count) echecs, {0:N1} Mo" -f ($size / 1MB)
$fail | Select-Object -First 20
