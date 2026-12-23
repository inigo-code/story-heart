# Story Heart Premium: the server's two keys (Premium set-up.md, Part C), for Inigo to run (they handle secrets).
# Run from the Story Heart folder:  powershell -ExecutionPolicy Bypass -File supabase\premium-keys.ps1
# With -SwitchOn it does only the app's own key, which puts Premium on sale: every over-the-air update made after it
# shows Premium in the Play copies (testers' too). So never before Inigo has said to switch it on.
# With -Password it does only the webhook's password, new in both places (RevenueCat's deliveries answer 401).
# Nothing secret is printed, written to a file or committed. Each value goes through the clipboard only,
# and the clipboard is cleared at the end. The SQL, the function and RevenueCat's webhook must be in place first.

param([switch]$SwitchOn, [switch]$Password)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)   # eas works from the app's folder, wherever this is run from
$ref = 'fnklfdbvxwcnfhulvezh'
$fn = "https://$ref.supabase.co/functions/v1/revenuecat-webhook"
$secretsPage = "https://supabase.com/dashboard/project/$ref/functions/secrets"
$webhookPage = 'https://app.revenuecat.com/projects/2214b9e5/integrations/webhooks'
$keysPage = 'https://app.revenuecat.com/projects/2214b9e5/api-keys'

function Wait-Enter($text) { Write-Host ''; Write-Host $text -ForegroundColor Yellow; [void](Read-Host 'Press Enter when done') }

function Send-Test($auth, $userId) {
  $body = @{ event = @{ type = 'TEST'; app_user_id = $userId } } | ConvertTo-Json
  try {
    $r = Invoke-WebRequest -Uri $fn -Method Post -Body $body -ContentType 'application/json' -Headers @{ Authorization = $auth } -UseBasicParsing
    return [int]$r.StatusCode
  } catch { return [int]$_.Exception.Response.StatusCode }
}

if (-not $SwitchOn) {
# 1. The webhook's password: made here, never shown.
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$auth = 'Bearer ' + (($bytes | ForEach-Object { $_.ToString('x2') }) -join '')
Set-Clipboard -Value $auth
Write-Host 'A new webhook password is on the clipboard (not shown). It goes into two places; copy nothing else in between.' -ForegroundColor Cyan
Start-Process $secretsPage
Wait-Enter "In Supabase > Edge Function Secrets: sign in if asked. Name REVENUECAT_WEBHOOK_AUTH, paste into Value, Save (it replaces the old one)."
Start-Process $webhookPage
Wait-Enter "In RevenueCat > the Supabase entitlements webhook: press Edit beside the box, clear it, paste into 'Authorization header value', then Save (bottom right). Check that it says saved."
if ((Get-Clipboard -Raw).Trim() -ne $auth) { Write-Host 'The clipboard changed on the way, so one of the two may hold something else. Run this again.' -ForegroundColor Red; Set-Clipboard -Value ' '; $auth = $null; exit 1 }

# 2. RevenueCat's secret key, straight from RevenueCat into Supabase.
Set-Clipboard -Value ' '
if (-not $Password) {
Write-Host ''
Write-Host '2 of 2. RevenueCat secret key.' -ForegroundColor Cyan
Start-Process $keysPage
Wait-Enter "In RevenueCat > API keys: 'New secret API key' (top right), name it 'Supabase webhook', API version V1, generate, then copy it."
Start-Process $secretsPage
Wait-Enter "In Supabase > Edge Function Secrets: Name REVENUECAT_SECRET_KEY, paste into Value, Save."
Set-Clipboard -Value ' '
}

Write-Host 'Checking the function (secrets can take a few seconds to reach it)...'
Start-Sleep -Seconds 10
$a = Send-Test $auth 'not-an-account'
$b = Send-Test $auth '00000000-0000-4000-8000-000000000000'
$c = Send-Test 'Bearer wrong' 'not-an-account'
if ($a -eq 200) { Write-Host '  Supabase has the new password: OK' -ForegroundColor Green } else { Write-Host "  Password check answered $a (503 = a secret is missing, 401 = the pasted password differs)" -ForegroundColor Red }
if ($b -eq 200) { Write-Host '  RevenueCat key works: OK' -ForegroundColor Green } else { Write-Host "  RevenueCat key check answered $b (500 = RevenueCat refused the key: is it a V1 secret key of the Story Heart project?)" -ForegroundColor Red }
if ($c -eq 401) { Write-Host '  A wrong password is refused: OK' -ForegroundColor Green } else { Write-Host "  A wrong password answered $c (expected 401)" -ForegroundColor Red }
$auth = $null
Write-Host ''
Write-Host 'Done. Tell Claude, who checks RevenueCat''s side by sending a real delivery again.' -ForegroundColor Green
exit 0
}

# Switching on: the app's public key (goog_...), into EAS. It ships inside the app, but it still goes by clipboard, not chat.
Write-Host ''
Write-Host 'Switching Premium on: the app key for EAS.' -ForegroundColor Cyan
Start-Process $keysPage
Wait-Enter "In RevenueCat > API keys > SDK API keys: on the 'Story Heart (Play Store)' row (not Test Store), click the copy icon."
$key = (Get-Clipboard -Raw).Trim()
Set-Clipboard -Value ' '
if ($key -notmatch '^goog_[A-Za-z0-9]+$') { Write-Host "That isn't a goog_ key. Run this again with -SwitchOn, or run the eas command in Premium set-up.md yourself." -ForegroundColor Red; exit 1 }
npx eas-cli@latest env:create --name EXPO_PUBLIC_REVENUECAT_KEY --value $key --environment production --visibility plaintext --force --non-interactive
$ok = $LASTEXITCODE -eq 0
$key = $null
Write-Host ''
if (-not $ok) { Write-Host "Expo didn't save the key, so nothing has changed. Tell Claude what it says above." -ForegroundColor Red; exit 1 }
Write-Host 'Done. Tell Claude: the next update puts Premium on sale.' -ForegroundColor Green
