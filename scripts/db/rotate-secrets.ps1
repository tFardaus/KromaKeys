# Rotates the kromakeys_app database password, AUTH_SECRET and the seed admin password
# in .env.local, and applies the new database password in Supabase. Secrets are never printed.
#   powershell -File scripts/db/rotate-secrets.ps1 -ProjectRef <ref>
param([Parameter(Mandatory = $true)][string]$ProjectRef)
$ErrorActionPreference = 'Continue'
$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$envFile = Join-Path $root '.env.local'
if (-not (Test-Path $envFile)) { throw '.env.local not found.' }

# Reuse New-Secret from provision.ps1 without running the rest of that script.
$provision = Get-Content (Join-Path $PSScriptRoot 'provision.ps1') -Raw
$fn = [regex]::Match($provision, '(?s)function New-Secret.*?\n}\r?\n').Value
Invoke-Expression $fn

$dbPassword = New-Secret 40
$authSecret = New-Secret 48
$adminPassword = New-Secret 20

$tmp = Join-Path $env:TEMP ("kk-rotate-" + [guid]::NewGuid() + '.sql')
try {
  [IO.File]::WriteAllText($tmp, "ALTER ROLE kromakeys_app WITH PASSWORD '$dbPassword';")
  cmd /c "npx --yes supabase db query --remote=$ProjectRef --yes -f `"$tmp`""
  if ($LASTEXITCODE -ne 0) { throw "ALTER ROLE failed (exit $LASTEXITCODE)." }
} finally {
  Remove-Item $tmp -Force -ErrorAction SilentlyContinue
}

$c = [IO.File]::ReadAllText($envFile)
$c = [regex]::Replace($c, '(kromakeys_app\.[a-z0-9]+:)[^@]*(@)', { param($m) $m.Groups[1].Value + $dbPassword + $m.Groups[2].Value })
$c = [regex]::Replace($c, '(?m)^AUTH_SECRET=.*$', "AUTH_SECRET=`"$authSecret`"")
$c = [regex]::Replace($c, '(?m)^SEED_ADMIN_PASSWORD=.*$', "SEED_ADMIN_PASSWORD=`"$adminPassword`"")
[IO.File]::WriteAllText($envFile, $c)
Write-Host 'Rotated. .env.local updated (secrets not shown).'
