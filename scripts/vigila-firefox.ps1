# SPDX-License-Identifier: AGPL-3.0-or-later
# Avisa per Telegram quan Mozilla canvia l'estat de les extensions del Firefox.
# La tasca de Windows «Vigila extensions Firefox» l'executa cada 30 minuts i
# s'elimina sola quan totes són publicades. -Prova envia l'estat actual.
param([switch]$Prova)
$ErrorActionPreference = 'Stop'
$noms = [ordered]@{ 'pas-a-pas' = 'Pas a pas'; 'captura' = 'Captura'; 'traces' = 'Traces' }
$amo = "$HOME\.claude\skills\gestiona-firefox\scripts\amo.ps1"
if (-not (Test-Path -LiteralPath $amo)) { $amo = "$HOME\.agents\skills\gestiona-firefox\scripts\amo.ps1" }
$dir = Join-Path $env:LOCALAPPDATA 'Felip\Vigila-Firefox'
$fitxer = Join-Path $dir 'estat.json'
$registre = Join-Path $dir 'registre.log'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
function Write-Registre([string]$Text) {
    Add-Content -LiteralPath $registre -Encoding UTF8 -Value "$(Get-Date -Format 'yyyy-MM-dd HH:mm') · $Text"
}
function Send-Avis([string]$Text) {
    $token = [Environment]::GetEnvironmentVariable('TELEGRAM_BOT_TOKEN', 'User')
    $xat = [Environment]::GetEnvironmentVariable('TELEGRAM_CHAT_ID', 'User')
    if (!$token -or !$xat) { throw 'Falten les variables de Telegram.' }
    $cos = [Text.Encoding]::UTF8.GetBytes((@{ chat_id = $xat; text = $Text } | ConvertTo-Json -Compress))
    # L'error original pot contenir l'adreça amb el token: no es registra
    try { $r = Invoke-RestMethod -Uri "https://api.telegram.org/bot$token/sendMessage" -Method Post -Body $cos -ContentType 'application/json; charset=utf-8' -TimeoutSec 30 }
    catch { throw "Telegram no ha acceptat l'avís." }
    if (!$r.ok) { throw "Telegram no ha acceptat l'avís." }
}
$estat = @{}
if (Test-Path -LiteralPath $fitxer) {
    (Get-Content -LiteralPath $fitxer -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $estat[$_.Name] = $_.Value }
}
function Save-Estat { $estat | ConvertTo-Json | Set-Content -LiteralPath $fitxer -Encoding UTF8 }

$publicades = 0
$errors = 0
$resum = @()
foreach ($clau in $noms.Keys) {
    $nom = $noms[$clau]
    try {
        $f = & $amo fitxa -Id "$clau@felipsarroca.github.io"
        if (!$f.status) { throw "Resposta sense estat." }
        $ara = "$($f.status)/$($f.current_version.file.status)"
        $esPublica = $ara -eq 'public/public'
        if ($esPublica) { $publicades++ }
        $descripcio = if ($esPublica) { 'publicada' } elseif ($ara -eq 'nominated/unreviewed') { 'pendent de revisió' } else { "estat «$ara»" }
        $resum += "• ${nom}: $descripcio"
        $abans = $estat[$clau]
        if ($Prova) { continue }
        if ($ara -ne $abans) {
            $enllac = "https://addons.mozilla.org/firefox/addon/$([uri]::EscapeDataString($f.slug))/"
            if ($esPublica) { Send-Avis "✅ $nom ja és publicada al Firefox (versió $($f.current_version.version)).`n$enllac`n`nDigues a Claude que activi el botó del Firefox a la web." }
            elseif ($abans -or $ara -ne 'nominated/unreviewed') { Send-Avis "⚠️ $nom ha canviat d'estat a Mozilla: $ara (abans: $abans). Pot ser que el revisor demani canvis: mira el correu o`nhttps://addons.mozilla.org/developers/addons" }
            # Només es desa si l'avís ha arribat; si no, es torna a provar
            $estat[$clau] = $ara
            Save-Estat
            Write-Registre "${nom}: $abans -> $ara"
        }
    } catch {
        $errors++
        Write-Registre "${nom}: $($_.Exception.Message)"
        $resum += "• ${nom}: no s'ha pogut comprovar"
    }
}
if ($Prova) {
    Send-Avis ("🦊 Vigilància de les extensions del Firefox activada.`n" + ($resum -join "`n") + "`n`nT'avisaré quan canviï l'estat.")
    $resum
    return
}
# Un sol avís si fa unes dotze hores que falla
$estat['errors'] = if ($errors) { [int]$estat['errors'] + 1 } else { 0 }
Save-Estat
if ($estat['errors'] -eq 24) {
    try { Send-Avis "⚠️ Fa 24 comprovacions seguides que no puc consultar totes les extensions a Mozilla. Demana a Claude que ho miri." } catch { Write-Registre $_.Exception.Message }
}
if ($publicades -eq $noms.Count) {
    Write-Registre 'Totes publicades: tasca eliminada'
    Unregister-ScheduledTask -TaskName 'Vigila extensions Firefox' -Confirm:$false
}
