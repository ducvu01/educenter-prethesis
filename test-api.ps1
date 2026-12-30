# Calls every auth endpoint, prints request and response, and checks the status code.
# Run the server first (pnpm dev), then run this script in a second terminal.
$base = "http://localhost:3000/api/v1"
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession   # keeps the refresh cookie
$script:pass = 0; $script:fail = 0

function Call($title, $expect, $method, $path, $body, $token) {
  Write-Host "`n=== $title ===" -ForegroundColor Cyan
  Write-Host "$method $path"
    $session.Headers.Clear()   # drop headers kept from the previous request, cookies stay
  $p = @{ Uri = "$base$path"; Method = $method; WebSession = $session; UseBasicParsing = $true; Headers = @{} }
  if ($body)  { $p.Body = ($body | ConvertTo-Json -Compress); $p.ContentType = "application/json"; Write-Host "Body: $($p.Body)" }
  if ($token) { $p.Headers.Authorization = "Bearer $token" }
  try {
    $r = Invoke-WebRequest @p
    $status = [int]$r.StatusCode; $text = $r.Content
  } catch {
    if (-not $_.Exception.Response) { Write-Host "Cannot reach the server: $_" -ForegroundColor Red; exit 1 }
    $status = [int]$_.Exception.Response.StatusCode; $text = $_.ErrorDetails.Message
  }
  if ($status -eq $expect) { $script:pass++; $color = "Green" } else { $script:fail++; $color = "Red" }
  Write-Host "-> $status (expected $expect)" -ForegroundColor $color
  if ($text) { Write-Host $text; try { return ($text | ConvertFrom-Json) } catch { } }
}

$n = Get-Random -Minimum 10000000 -Maximum 99999999
$user = @{ email = "student$n@test.com"; password = "Passw0rd!"; fullName = "Test Student"; phone = "09$n" }
$login = @{ email = $user.email; password = $user.password }

$null = Call "Register"                 201 POST "/auth/register" $user
$null = Call "Register duplicate"       422 POST "/auth/register" $user
$null = Call "Register invalid input"   422 POST "/auth/register" @{ email = "abc"; password = "1" }
$null = Call "Login wrong password"     401 POST "/auth/login" @{ email = $user.email; password = "wrong-pass" }
$auth = Call "Login"                    200 POST "/auth/login" $login
$null = Call "Me with token"            200 GET  "/auth/me" $null $auth.data.accessToken
$null = Call "Me without token"         401 GET  "/auth/me"
$new  = Call "Refresh"                  200 POST "/auth/refresh"
$null = Call "Me with new token"        200 GET  "/auth/me" $null $new.data.accessToken
$null = Call "Logout"                   204 POST "/auth/logout"
$null = Call "Refresh after logout"     401 POST "/auth/refresh"
$null = Call "Login as seeded admin"    200 POST "/auth/login" @{ email = "admin@educenter.local"; password = "ChangeMe123!" }
$null = Call "Unknown route"            404 GET  "/nothing"

Write-Host "`nPassed: $script:pass  Failed: $script:fail"
