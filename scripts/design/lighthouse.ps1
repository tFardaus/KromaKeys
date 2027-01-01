# Lighthouse mobile runs on Home, a Category and a Product against a running build
# (tasks.md 30). Uses the installed Edge. Reports simulated and observed LCP and first-load JS.
#   powershell -File scripts/design/lighthouse.ps1 [-Base http://localhost:3100]
param([string]$Base = "http://localhost:3100")

$edge = @(
  "C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
  "C:\Program Files\Microsoft\Edge\Application\msedge.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
$out = ".preview\lh"
New-Item -ItemType Directory -Force $out | Out-Null
$pages = [ordered]@{
  home     = "/"
  category = "/category/switches"
  product  = "/product/kromakeys-midnight-chroma-pbt-cherry"
  shop     = "/shop"
}
foreach ($k in $pages.Keys) {
  $json = Join-Path $out "$k.json"
  Remove-Item $json -ErrorAction SilentlyContinue
  cmd /c "npx --yes lighthouse@12 $Base$($pages[$k]) --chrome-path=""$edge"" --chrome-flags=""--headless=new"" --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=$json --quiet 2>nul"
  if (-not (Test-Path $json)) { "$k : lighthouse failed"; continue }
  $j = Get-Content $json -Raw | ConvertFrom-Json
  $m = $j.audits.metrics.details.items[0]
  $js = $j.audits.'network-requests'.details.items | Where-Object { $_.resourceType -eq "Script" }
  $jsKb = [int](($js | Measure-Object transferSize -Sum).Sum / 1024)
  "{0,-9} perf {1,3} a11y {2,3} bp {3,3} seo {4,3} | LCP sim {5,5} ms obs {6,5} ms | CLS {7} | TBT {8} ms | JS {9} KB" -f `
    $k, [int]($j.categories.performance.score * 100), [int]($j.categories.accessibility.score * 100),
    [int]($j.categories.'best-practices'.score * 100), [int]($j.categories.seo.score * 100),
    [int]$m.largestContentfulPaint, [int]$m.observedLargestContentfulPaint,
    [math]::Round($m.cumulativeLayoutShift, 3), [int]$m.totalBlockingTime, $jsKb
}
