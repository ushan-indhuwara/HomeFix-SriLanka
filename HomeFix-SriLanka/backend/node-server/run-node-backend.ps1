param([int]$Port = 8081)
$ErrorActionPreference = 'Stop'
$previous = @{}
foreach ($name in @('MONGODB_URI','HOMEFIX_JWT_SECRET','MONGODB_DB_NAME','HOMEFIX_FRONTEND_ORIGIN','HOMEFIX_JWT_TTL_SECONDS','PORT')) { $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
$env:MONGODB_DB_NAME = 'homefix'
$env:HOMEFIX_FRONTEND_ORIGIN = 'http://localhost:5173'
$env:HOMEFIX_JWT_TTL_SECONDS = '7200'
$env:PORT = [string]$Port
Set-Location $PSScriptRoot
try { npm.cmd start } finally {
  foreach ($name in $previous.Keys) {
    if ($null -eq $previous[$name]) { Remove-Item "Env:$name" -ErrorAction SilentlyContinue }
    else { [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process') }
  }
}
