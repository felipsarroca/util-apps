# SPDX-License-Identifier: AGPL-3.0-or-later
# Avisa per Telegram quan Mozilla canvia l'estat de les extensions del Firefox i, quan
# n'aprova una, activa el botó del Firefox a la seva web i ho puja a GitHub.
# La tasca de Windows «Vigila extensions Firefox» l'executa cada 30 minuts i
# s'elimina sola quan totes són publicades i tenen el botó activat. -Prova envia l'estat actual.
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
# Git sense preguntes: si falta la credencial, falla en lloc d'esperar
$env:GIT_TERMINAL_PROMPT = '0'
$env:GCM_INTERACTIVE = 'never'
$env:GIT_OPTIONAL_LOCKS = '0'
$arrel = Split-Path $PSScriptRoot -Parent
$carpetes = @{ 'pas-a-pas' = 'Pas-a-pas'; 'captura' = 'Captura'; 'traces' = 'Traces' }
function Invoke-Git {
    $ErrorActionPreference = 'Continue'
    $tot = @(& git -C $arrel @args 2>&1)
    if ($LASTEXITCODE) {
        $detall = $tot | ForEach-Object { "$_" } | Where-Object { $_ -match '^(fatal|error|remote|!)' } | Select-Object -First 1
        throw "ha fallat «git $($args[0])»$(if ($detall) { " ($detall)" })"
    }
    $tot | Where-Object { $_ -isnot [Management.Automation.ErrorRecord] }
}
# Posa l'adreça de Mozilla a FIREFOX_URL, fa el commit i el push. Es pot repetir sense risc:
# si el push va fallar, el torna a provar. No toca ni puja cap altra feina en curs.
function Enable-Boto([string]$Clau, [string]$Nom, [string]$Enllac) {
    try { $r = Invoke-WebRequest -Uri $Enllac -UseBasicParsing -TimeoutSec 30 } catch { throw 'la fitxa pública de Mozilla encara no respon' }
    if ($r.StatusCode -ne 200) { throw 'la fitxa pública de Mozilla encara no respon' }
    if ((Invoke-Git branch --show-current) -ne 'main') { throw 'el repositori no és a la branca main' }
    Invoke-Git fetch --quiet origin main
    # Commits locals sense pujar: només poden ser els d'aquest script
    foreach ($a in @(Invoke-Git log --format=%s origin/main..HEAD)) {
        if ($a -and !$a.StartsWith('Firefox: activa el bot')) { throw 'hi ha commits locals pendents de pujar' }
    }
    $web = "$($carpetes[$Clau])/index.html"
    $notes = "$($carpetes[$Clau])/AGENTS.md"
    if (Invoke-Git status --porcelain -- $web) { throw "$web té canvis sense desar al repositori" }
    if ([int](Invoke-Git rev-list --count HEAD..origin/main)) { Invoke-Git merge --quiet --ff-only origin/main }

    $utf8 = New-Object Text.UTF8Encoding($false)
    $original = @{}
    $buit = "const FIREFOX_URL = '';"
    $ruta = Join-Path $arrel $web
    $text = [IO.File]::ReadAllText($ruta)
    if ($text.Contains($buit)) {
        try {
            $original[$ruta] = [IO.File]::ReadAllBytes($ruta)
            [IO.File]::WriteAllText($ruta, $text.Replace($buit, "const FIREFOX_URL = '$Enllac';"), $utf8)
            $fitxers = @($web)
            if (!(Invoke-Git status --porcelain -- $notes)) {
                $rutaNotes = Join-Path $arrel $notes
                $original[$rutaNotes] = [IO.File]::ReadAllBytes($rutaNotes)
                $t = [IO.File]::ReadAllText($rutaNotes)
                $t = $t.Replace("@felipsarroca.github.io``), pendent de revisió.", "@felipsarroca.github.io``), aprovada i publicada: <$Enllac>.")
                $t = [regex]::Replace($t, '(?m)^- Quan Mozilla l''aprovi, `scripts/vigila-firefox\.ps1`[^\r\n]*', '- El botó del Firefox d''`index.html` ja està activat (`FIREFOX_URL`).')
                [IO.File]::WriteAllText($rutaNotes, $t, $utf8)
                $fitxers += $notes
            }
            # --only: deixa fora del commit qualsevol altre canvi preparat
            # El commit es prepara amb un índex temporal al disc local: «git commit --only» falla
            # sovint dins de Drive. Així tampoc no hi entra cap altre canvi preparat.
            Invoke-Git add -- $fitxers
            $pare = Invoke-Git rev-parse HEAD
            $temporal = Join-Path $dir 'index-temporal'
            Remove-Item "$temporal*" -Force -ErrorAction Ignore
            $env:GIT_INDEX_FILE = $temporal
            try {
                Invoke-Git read-tree $pare
                Invoke-Git add -- $fitxers
                $arbre = Invoke-Git write-tree
            } finally {
                Remove-Item Env:GIT_INDEX_FILE
                Remove-Item "$temporal*" -Force -ErrorAction Ignore
            }
            $nou = Invoke-Git commit-tree $arbre -p $pare -m "Firefox: activa el botó de $Nom"
            Invoke-Git update-ref -m 'commit: vigila-firefox' HEAD $nou $pare
        } catch {
            foreach ($p in $original.Keys) { [IO.File]::WriteAllBytes($p, $original[$p]) }
            try { Invoke-Git reset --quiet -- $fitxers } catch { Write-Registre "${Nom}: $($_.Exception.Message)" }
            throw
        }
    } elseif (!$text.Contains("const FIREFOX_URL = 'https://addons.mozilla.org/")) { throw "no trobo FIREFOX_URL a $web" }
    if ([int](Invoke-Git rev-list --count origin/main..HEAD)) { Invoke-Git push --quiet origin HEAD:main }
}
$estat = @{}
if (Test-Path -LiteralPath $fitxer) {
    (Get-Content -LiteralPath $fitxer -Raw -Encoding UTF8 | ConvertFrom-Json).PSObject.Properties | ForEach-Object { $estat[$_.Name] = $_.Value }
}
function Save-Estat { $estat | ConvertTo-Json | Set-Content -LiteralPath $fitxer -Encoding UTF8 }

$acabades = 0
$errors = 0
$resum = @()
foreach ($clau in $noms.Keys) {
    $nom = $noms[$clau]
    try {
        $f = & $amo fitxa -Id "$clau@felipsarroca.github.io"
        if (!$f.status) { throw "Resposta sense estat." }
        $ara = "$($f.status)/$($f.current_version.file.status)"
        $esPublica = $ara -eq 'public/public'
        $descripcio = if ($esPublica) { 'publicada' } elseif ($ara -eq 'nominated/unreviewed') { 'pendent de revisió' } else { "estat «$ara»" }
        $resum += "• ${nom}: $descripcio"
        $abans = $estat[$clau]
        if ($Prova) { continue }
        $enllac = "https://addons.mozilla.org/firefox/addon/$([uri]::EscapeDataString($f.slug))/"
        $botoNou = $false
        $motiu = ''
        if ($esPublica -and !$estat["boto-$clau"]) {
            try { Enable-Boto $clau $nom $enllac; $botoNou = $true; Write-Registre "${nom}: botó activat i pujat a GitHub" }
            catch { $motiu = $_.Exception.Message; Write-Registre "${nom}: botó pendent, $motiu" }
        }
        if ($ara -ne $abans) {
            if ($esPublica) { Send-Avis "✅ $nom ja és publicada al Firefox (versió $($f.current_version.version)).`n$enllac`n`n$(if ($motiu) { "Encara no he pogut activar el botó a la web: $motiu. Ho tornaré a provar cada 30 minuts." } else { 'He activat el botó del Firefox a la web i ho he pujat a GitHub; es veurà en uns minuts.' })" }
            elseif ($abans -or $ara -ne 'nominated/unreviewed') { Send-Avis "⚠️ $nom ha canviat d'estat a Mozilla: $ara (abans: $abans). Pot ser que el revisor demani canvis: mira el correu o`nhttps://addons.mozilla.org/developers/addons" }
            # Només es desa si l'avís ha arribat; si no, es torna a provar
            $estat[$clau] = $ara
            if ($botoNou) { $estat["boto-$clau"] = 'activat' }
            Save-Estat
            Write-Registre "${nom}: $abans -> $ara"
        } elseif ($botoNou) {
            Send-Avis "✅ El botó del Firefox de $nom ja està activat i pujat a GitHub."
            $estat["boto-$clau"] = 'activat'
            Save-Estat
        }
        if ($esPublica -and $estat["boto-$clau"]) { $acabades++ }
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
if ($acabades -eq $noms.Count) {
    Write-Registre 'Totes publicades i amb el botó activat: tasca eliminada'
    Unregister-ScheduledTask -TaskName 'Vigila extensions Firefox' -Confirm:$false
}
