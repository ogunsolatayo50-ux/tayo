# End-to-end smoke test for the Babble API.
# Run with:  pwsh -File apps/api/test/smoke.ps1
$ErrorActionPreference = 'Stop'
$base = 'http://localhost:3001/api/v1'

function Invoke-Json($method, $path, $body, $token) {
    $headers = @{ 'Content-Type' = 'application/json' }
    if ($token) { $headers['Authorization'] = "Bearer $token" }
    $params = @{
        Uri             = "$base$path"
        Method          = $method
        Headers         = $headers
        UseBasicParsing = $true
        TimeoutSec      = 10
    }
    if ($body) { $params['Body'] = ($body | ConvertTo-Json -Compress -Depth 6) }
    $r = Invoke-WebRequest @params
    if ($r.Content) { return ($r.Content | ConvertFrom-Json) }
    return $null
}

Write-Host '== Register Bob =='
$bob = Invoke-Json POST '/auth/register' @{
    username = "bob$(Get-Random -Maximum 9999)"
    phone_number = "+1555$(Get-Random -Minimum 1000000 -Maximum 9999999)"
    password = 'hunter22ABC'
}
Write-Host "  bob.id = $($bob.user.id)"

Write-Host '== Register Carol =='
$carol = Invoke-Json POST '/auth/register' @{
    username = "carol$(Get-Random -Maximum 9999)"
    phone_number = "+1555$(Get-Random -Minimum 1000000 -Maximum 9999999)"
    password = 'hunter22ABC'
}
Write-Host "  carol.id = $($carol.user.id)"

Write-Host '== Bob creates DIRECT chat with Carol =='
$chat = Invoke-Json POST '/chats' @{
    chat_type  = 'direct'
    member_ids = @($carol.user.id)
} $bob.access_token
Write-Host "  chat.id = $($chat.id), chat.type = $($chat.chat_type)"

Write-Host '== Bob sends "Hello Carol!" =='
$msg1 = Invoke-Json POST "/chats/$($chat.id)/messages" @{
    content = 'Hello Carol!'
} $bob.access_token
Write-Host "  msg1.id = $($msg1.id), preview = $($msg1.content)"

Write-Host '== Carol sends a reply =='
$msg2 = Invoke-Json POST "/chats/$($chat.id)/messages" @{
    content = 'Hi Bob, good to hear from you!'
} $carol.access_token
Write-Host "  msg2.id = $($msg2.id)"

Write-Host '== Carol reacts to Bob''s message =='
$reaction = Invoke-Json POST "/messages/$($msg1.id)/reactions" @{
    emoji = '👋'
} $carol.access_token
Write-Host "  reaction.id = $($reaction.id), emoji = $($reaction.emoji)"

Write-Host '== Bob lists messages =='
$messages = Invoke-Json GET "/chats/$($chat.id)/messages" $null $bob.access_token
Write-Host "  messages.count = $($messages.Count)"
foreach ($m in $messages) { Write-Host "    - [$($m.created_at)] $($m.content)" }

Write-Host '== Bob lists his chats =='
$chats = Invoke-Json GET '/chats' $null $bob.access_token
Write-Host "  chats.count = $($chats.Count)"
Write-Host "  last_message_preview = $($chats[0].last_message_preview)"

Write-Host '== ALL CHECKS PASSED ==' -ForegroundColor Green
