# Dashboard de Automacoes - template da copia local (local-debug.html)
# So monta o HTML a partir dos dados ja coletados pelo generate.ps1 (nao coleta nem publica nada).
# Visual: Kit visual 360 (render/kit/), embutido no arquivo para continuar sendo um HTML so.
# Este arquivo fica em ASCII puro (o PowerShell 5.1 le .ps1 sem BOM como ANSI): acentos vao como entidades HTML.

function ConvertTo-JsonString($s) {
    if ($null -eq $s) { return 'null' }
    $t = ([string]$s) | ConvertTo-Json -Compress
    return $t.Replace('<', '\u003c').Replace('>', '\u003e')
}

function Get-StatusLocal($d) {
    # Mesma regra de status que o generate.ps1 sempre usou. Devolve @{ Cls; Label }
    $hist = @($d.Historico)
    $ultimo = if ($hist.Count -gt 0) { $hist[0] } else { $null }
    if ($d.Tipo -eq 'Manual') {
        return @{ Cls = 'man'; Label = 'Manual' }
    } elseif ($d.Tipo -eq 'Agendada') {
        $code = $d.UltimoResultadoCodigo
        $deveriaTerRodado = $false
        $ultimaJanela = $null
        if ($d.ProximaExecucao -and $d.ProximaExecucao.Year -gt 2000) {
            $ultimaJanela = $d.ProximaExecucao.AddDays(-$d.DiasIntervalo)
            if ((Get-Date) -gt $ultimaJanela.AddMinutes(15)) { $deveriaTerRodado = $true }
        }
        $rodouNaUltimaJanela = $false
        if ($d.UltimaExecucaoWindows -and $d.UltimaExecucaoWindows.Year -gt 2000) {
            if ($deveriaTerRodado -and $d.UltimaExecucaoWindows -gt $ultimaJanela.AddHours(-2)) { $rodouNaUltimaJanela = $true }
        }

        if ($code -eq 0 -and (-not $deveriaTerRodado -or $rodouNaUltimaJanela)) {
            return @{ Cls = 'ok'; Label = 'OK' }
        } elseif ($code -eq 0 -and $deveriaTerRodado -and -not $rodouNaUltimaJanela) {
            return @{ Cls = 'warn'; Label = 'Atrasada' }
        } elseif ($code -eq 267011) {
            return @{ Cls = 'err'; Label = 'N&atilde;o executou' }
        } elseif ($code -eq 267009 -or $code -eq 0x41301) {
            return @{ Cls = 'warn'; Label = 'Rodando agora' }
        } elseif ($null -ne $code -and $code -ne 0) {
            return @{ Cls = 'err'; Label = 'Falha' }
        } elseif ($ultimo) {
            $cls = switch ($ultimo.Status) { 'OK' { 'ok' } 'ERRO' { 'err' } default { 'warn' } }
            return @{ Cls = $cls; Label = (Encode-Html $ultimo.Status) }
        } else {
            return @{ Cls = 'mut'; Label = 'Sem dados' }
        }
    } elseif ($ultimo) {
        $cls = switch ($ultimo.Status) { 'OK' { 'ok' } 'ERRO' { 'err' } default { 'warn' } }
        return @{ Cls = $cls; Label = (Encode-Html $ultimo.Status) }
    }
    return @{ Cls = 'mut'; Label = 'Nunca rodou' }
}

$script:ChipPorCls = @{ ok = 'pos'; err = 'neg'; warn = 'warn'; man = 'vi'; mut = '' }
$script:RelogioPorCls = @{ ok = 'ok'; err = 'vencido'; warn = 'perto'; man = ''; mut = '' }

function Format-Chip($cls, $labelHtml) {
    return "<span class=`"chip $($script:ChipPorCls[$cls])`">$labelHtml</span>"
}

function Get-UrlSegura($u) {
    if ([string]$u -match '^https?://') { return (Encode-Html $u) }
    return '#'
}

function Build-LocalDebugHtml {
    param($Dados, $Alertas, $TotalAutomacoes, $OkHoje, $FalhasHoje, $ProximaGlobal, $KitDir)

    function Read-Kit($nome) {
        $p = Join-Path $KitDir $nome
        if (Test-Path $p) { return [System.IO.File]::ReadAllText($p, [System.Text.Encoding]::UTF8) }
        Write-Host "AVISO: arquivo do kit visual nao encontrado: $p"
        return ''
    }
    function Get-ScriptInline($codigo, $modulo) {
        $attr = if ($modulo) { ' type="module"' } else { '' }
        return "<script$attr>`n" + ($codigo -replace '(?i)</script', '<\/script') + "`n</script>"
    }

    $ordenados = @($Dados | Sort-Object Nome)
    $agora = (Get-Date).ToString('dd/MM/yyyy HH:mm')
    $ref = (Get-Date).ToString('yyyy-MM-dd')

    # ---------- dados pros graficos (no navegador) ----------
    $jsAutos = New-Object System.Collections.ArrayList
    $infos = @{}
    $i = 0
    foreach ($d in $ordenados) {
        $st = Get-StatusLocal $d
        $infos[$i] = $st
        $hs = @(@($d.Historico) | Where-Object { $_ } | ForEach-Object {
            '[' + (ConvertTo-JsonString $_.Start.ToString('yyyy-MM-ddTHH:mm:ss')) + ',' + (ConvertTo-JsonString ([string]$_.Status)) + ']'
        })
        [void]$jsAutos.Add('{"n":' + (ConvertTo-JsonString $d.Nome) + ',"s":null,"st":"' + $st.Cls + '","h":[' + ($hs -join ',') + ']}')
        $i++
    }
    $dadosCliente = '{"ref":"' + $ref + '","automacoes":[' + ($jsAutos -join ',') + ']}'

    $sb = New-Object System.Text.StringBuilder
    [void]$sb.AppendLine('<!doctype html>')
    [void]$sb.AppendLine('<html lang="pt-BR"><head><meta charset="utf-8">')
    [void]$sb.AppendLine('<meta name="viewport" content="width=device-width,initial-scale=1">')
    [void]$sb.AppendLine('<title>Dashboard de Automacoes</title>')
    [void]$sb.AppendLine('<link rel="icon" href="favicon.ico" sizes="any">')
    [void]$sb.AppendLine('<script>try{var t=localStorage.getItem(''kit-tema'');if(t===''light''||t===''dark'')document.documentElement.dataset.theme=t}catch(e){}</script>')
    [void]$sb.AppendLine((Read-Kit 'cdn-head.html'))
    $css = (Read-Kit 'kit.css') + "`n" + (Read-Kit 'painel.css')
    [void]$sb.AppendLine('<style>' + ($css -replace '(?i)</style', '<\/style') + '</style>')
    [void]$sb.AppendLine('</head><body>')
    [void]$sb.AppendLine('<canvas id="bg3d" aria-hidden="true"></canvas>')
    [void]$sb.AppendLine('<div class="shell" id="app">')

    # ---------- barra lateral ----------
    $dotFalha = if ($FalhasHoje -gt 0) { '<span class="alerta" title="Falha hoje"></span>' } else { '' }
    [void]$sb.AppendLine('<aside class="side">')
    [void]$sb.AppendLine('<a class="logo-plate" href="#Geral"><img src="assets/logo-paccola.png" alt="Paccola &amp; Pelegrini Advogados Associados"></a>')
    [void]$sb.AppendLine("<nav class=`"nav`" aria-label=`"Se&ccedil;&otilde;es do painel`"><i class=`"nav-glow`"></i><h6>Painel</h6><a href=`"#Geral`" data-tab=`"Geral`"><i data-ico=`"dash`"></i><span>Vis&atilde;o geral</span></a><a href=`"#Automacoes`" data-tab=`"Automacoes`"><i data-ico=`"list`"></i><span>Automa&ccedil;&otilde;es</span><span class=`"cnt`">$TotalAutomacoes</span>$dotFalha</a></nav>")
    [void]$sb.AppendLine("<div class=`"side-foot`"><button class=`"btn icon ghost`" id=`"temaBtn`" type=`"button`" title=`"Alternar tema claro/escuro`" aria-label=`"Alternar tema claro/escuro`"><i data-ico=`"sun`"></i></button><div class=`"who`"><b>C&oacute;pia local</b><span>$agora</span></div></div>")
    [void]$sb.AppendLine('</aside>')

    [void]$sb.AppendLine('<main class="main">')
    [void]$sb.AppendLine("<header class=`"top`"><div><div class=`"crumb`">Vers&atilde;o local &middot; com detalhes</div><h1>Dashboard de Automa&ccedil;&otilde;es</h1><div class=`"subt`">&Uacute;ltima atualiza&ccedil;&atilde;o: $agora</div></div></header>")

    # Banner de alertas
    if ($Alertas.Count -gt 0) {
        [void]$sb.AppendLine("<div class=`"card alertas`"><h3><i data-ico=`"alert`"></i>Aten&ccedil;&atilde;o &middot; $($Alertas.Count) problema(s) detectado(s)</h3><ul>")
        foreach ($a in $Alertas) {
            [void]$sb.AppendLine("<li><strong>$(Encode-Html $a.Nome)</strong> - $(Encode-Html $a.Tipo): $(Encode-Html $a.Detalhe)</li>")
        }
        [void]$sb.AppendLine('</ul></div>')
    }

    # ---------- visao geral ----------
    $proxTxt = if ($ProximaGlobal) { Format-Datetime $ProximaGlobal } else { '-' }
    $chipFalhas = if ($FalhasHoje -gt 0) { '<span class="chip neg">verificar</span>' } else { '<span class="chip pos">tudo certo</span>' }
    [void]$sb.AppendLine('<section class="panel" data-panel="Geral" aria-label="Vis&atilde;o geral"><div class="grid">')
    [void]$sb.AppendLine("<div class=`"card c3 kpi`" data-kpi=`"total`"><div class=`"lbl`"><i data-ico=`"list`"></i>Automa&ccedil;&otilde;es monitoradas</div><div class=`"val num`" data-count=`"$TotalAutomacoes`" data-fmt=`"n`">$TotalAutomacoes</div><div class=`"foot`"><span>neste PC</span></div><div class=`"spark`" data-kpi-spark=`"total`"></div></div>")
    [void]$sb.AppendLine("<div class=`"card c3 kpi`" data-kpi=`"okHoje`"><div class=`"lbl`"><i data-ico=`"check`"></i>Rodaram OK hoje</div><div class=`"val num`" data-count=`"$OkHoje`" data-fmt=`"n`">$OkHoje</div><div class=`"foot`"><span>de $TotalAutomacoes automa&ccedil;&otilde;es</span></div><div class=`"spark`" data-kpi-spark=`"okHoje`"></div></div>")
    [void]$sb.AppendLine("<div class=`"card c3 kpi`" data-kpi=`"falhasHoje`"><div class=`"lbl`"><i data-ico=`"alert`"></i>Falhas hoje</div><div class=`"val num`" data-count=`"$FalhasHoje`" data-fmt=`"n`">$FalhasHoje</div><div class=`"foot`">$chipFalhas</div><div class=`"spark`" data-kpi-spark=`"falhasHoje`"></div></div>")
    [void]$sb.AppendLine("<div class=`"card c3 kpi`" data-kpi=`"proxima`"><div class=`"lbl`"><i data-ico=`"clock`"></i>Pr&oacute;xima execu&ccedil;&atilde;o</div><div class=`"val num txt`">$proxTxt</div><div class=`"foot`"><span>de todas as tarefas agendadas</span></div></div>")
    [void]$sb.AppendLine(@'
<div class="card c8"><div class="card-h"><h3>Sucessos &times; falhas por m&ecirc;s</h3><span class="sub">execu&ccedil;&otilde;es registradas nos logs</span><div class="grow"></div><div class="seg" id="segMes"><button type="button" data-v="3d" disabled>Torres 3D</button><button type="button" class="on" data-v="2d">Colunas</button></div></div><div id="gMes" class="chart"></div></div>
<div class="card c4"><div class="card-h"><h3>Situa&ccedil;&atilde;o atual</h3><span class="sub">status de cada automa&ccedil;&atilde;o</span></div><div id="gStatus" class="chart"></div><div class="legend" id="lgStatus" style="margin-top:12px;justify-content:center"></div></div>
<div class="card c8"><div class="card-h"><h3>Execu&ccedil;&otilde;es por dia</h3><span class="sub">cada quadrado &eacute; um dia</span></div><div id="gDias" class="chart"></div><div class="calor-leg"><span>menos</span><i style="background:var(--cyan);opacity:.25"></i><i style="background:var(--cyan);opacity:.55"></i><i style="background:var(--cyan)"></i><span>mais</span><span style="margin-left:12px"><i style="background:var(--neg);vertical-align:-2px"></i> dia com falha</span></div></div>
<div class="card c4"><div class="card-h"><h3>Taxa de sucesso</h3><span class="sub">&uacute;ltimos 30 dias</span></div><div id="gTaxa"></div><div class="card-h" style="margin:18px 0 0"><h3>Mais executadas</h3><span class="sub">30 dias</span></div><div id="gTop"></div></div>
<div class="card saude"><div class="card-h"><h3>Sa&uacute;de das automa&ccedil;&otilde;es</h3><span class="sub">problemas primeiro</span><div class="grow"></div><div class="seg" id="segSaude"><button type="button" class="on" data-v="todas">Todas</button><button type="button" data-v="alerta">Com alerta</button></div></div><div class="list" id="listaSaude">
'@)
    $rank = @{ err = 0; warn = 1; ok = 2; mut = 3; man = 4 }
    $idxs = @(0..($ordenados.Count - 1) | Where-Object { $ordenados.Count -gt 0 } | Sort-Object @{ Expression = { $rank[$infos[$_].Cls] } }, @{ Expression = { $ordenados[$_].Nome } })
    foreach ($k in $idxs) {
        $d = $ordenados[$k]; $st = $infos[$k]
        $hist = @($d.Historico)
        $ult = if ($hist.Count -gt 0 -and $hist[0]) { Format-Datetime $hist[0].Start } else { '-' }
        [void]$sb.AppendLine("<div class=`"li`" data-st=`"$($st.Cls)`"><span class=`"k-clock $($script:RelogioPorCls[$st.Cls])`" aria-hidden=`"true`"></span><div class=`"grow`"><div class=`"t`">$(Encode-Html $d.Nome)</div><div class=`"s`">&uacute;ltima: $ult &middot; pr&oacute;xima: $(Format-Datetime $d.ProximaExecucao)</div></div>$(Format-Chip $st.Cls $st.Label)</div>")
    }
    [void]$sb.AppendLine('</div><div class="empty" id="saudeVazio" hidden>Nenhuma automa&ccedil;&atilde;o com alerta.</div></div>')
    [void]$sb.AppendLine('</div></section>')

    # ---------- cada automacao ----------
    [void]$sb.AppendLine("<section class=`"panel`" data-panel=`"Automacoes`" aria-label=`"Automa&ccedil;&otilde;es`"><div class=`"sec-h`"><h2>Automa&ccedil;&otilde;es</h2><span class=`"sub`">$TotalAutomacoes automa&ccedil;&atilde;o(&otilde;es) &middot; $OkHoje OK hoje &middot; $FalhasHoje falha(s) hoje</span></div><div class=`"grid`">")
    $i = 0
    foreach ($d in $ordenados) {
        $hist = @($d.Historico)
        $ultimo = if ($hist.Count -gt 0) { $hist[0] } else { $null }
        $st = $infos[$i]

        [void]$sb.AppendLine("<article class=`"card auto`" data-st=`"$($st.Cls)`">")
        [void]$sb.AppendLine("<div class=`"card-h`"><span class=`"k-clock $($script:RelogioPorCls[$st.Cls])`" aria-hidden=`"true`"></span><div class=`"grow`"><h3>$(Encode-Html $d.Nome)</h3></div>$(Format-Chip $st.Cls $st.Label)</div>")
        if ($d.Descricao) {
            [void]$sb.AppendLine("<p class=`"desc`">$(Encode-Html $d.Descricao)</p>")
        }

        [void]$sb.AppendLine('<div class="cells">')
        [void]$sb.AppendLine("<div class=`"cell`"><div class=`"l`">Agendamento</div><div class=`"v`">$(Encode-Html $d.Agendamento)</div></div>")
        [void]$sb.AppendLine("<div class=`"cell`"><div class=`"l`">Pr&oacute;xima execu&ccedil;&atilde;o</div><div class=`"v`">$(Format-Datetime $d.ProximaExecucao)</div></div>")
        $ultRodada = if ($ultimo) { Format-Datetime $ultimo.Start } else { '-' }
        [void]$sb.AppendLine("<div class=`"cell`"><div class=`"l`">&Uacute;ltima execu&ccedil;&atilde;o</div><div class=`"v`">$ultRodada</div></div>")
        $ultMsg = if ($ultimo) { Encode-Html $ultimo.Mensagem } else { '-' }
        [void]$sb.AppendLine("<div class=`"cell`"><div class=`"l`">Detalhe &uacute;ltima exec.</div><div class=`"v`">$ultMsg</div></div>")
        if ($d.Tipo -eq 'Agendada') {
            $codeTxt = "$(Encode-Html $d.UltimoResultadoTexto) (codigo $($d.UltimoResultadoCodigo))"
            [void]$sb.AppendLine("<div class=`"cell`"><div class=`"l`">Resultado Windows</div><div class=`"v`">$codeTxt</div></div>")
            if ($d.RunsPerdidos -gt 0) {
                [void]$sb.AppendLine("<div class=`"cell`"><div class=`"l`">Execu&ccedil;&otilde;es perdidas</div><div class=`"v warn-t num`">$($d.RunsPerdidos)</div></div>")
            }
        }
        if ($d.Pasta) {
            [void]$sb.AppendLine("<div class=`"cell`"><div class=`"l`">Pasta do projeto</div><div class=`"v mono`">$(Encode-Html $d.Pasta)</div></div>")
        }
        [void]$sb.AppendLine('</div>')

        # Arquivos gerados na ultima execucao (Docs, Trello, Sheets)
        if ($ultimo -and $ultimo.Urls -and @($ultimo.Urls).Count -gt 0) {
            [void]$sb.AppendLine('<div class="links"><span class="lt">Arquivos da &uacute;ltima execu&ccedil;&atilde;o</span>')
            foreach ($u in $ultimo.Urls) {
                $icone = switch ($u.Tipo) { 'doc' { 'Doc' } 'sheet' { 'Planilha' } 'drive' { 'Drive' } 'trello' { 'Trello' } default { 'Link' } }
                [void]$sb.AppendLine("<a class=`"btn sm`" href=`"$(Get-UrlSegura $u.Url)`" target=`"_blank`" rel=`"noopener`"><i data-ico=`"doc`"></i>$icone &middot; Abrir</a>")
            }
            [void]$sb.AppendLine('</div>')
        }

        # Historico
        if ($hist.Count -gt 0) {
            [void]$sb.AppendLine("<div class=`"mini`"><span class=`"faint`">Execu&ccedil;&otilde;es &middot; 30 dias</span><div class=`"spark-auto`" data-i=`"$i`"></div></div>")
            [void]$sb.AppendLine("<details class=`"hist`"><summary>Hist&oacute;rico completo ($($hist.Count) execu&ccedil;&atilde;o(&otilde;es))</summary>")
            [void]$sb.AppendLine('<div class="table-wrap"><table class="tb"><thead><tr><th>Data</th><th>Hora</th><th>Dura&ccedil;&atilde;o</th><th>Status</th><th>Arquivos</th><th>Detalhe</th></tr></thead><tbody>')
            foreach ($h in $hist) {
                $dataTxt = $h.Start.ToString('dd/MM/yyyy')
                $horaTxt = $h.Start.ToString('HH:mm:ss')
                $durTxt = if ($h.DuracaoSeg -lt 60) { "$($h.DuracaoSeg)s" } else { "$([math]::Round($h.DuracaoSeg/60,1)) min" }
                $cls = switch ($h.Status) { 'OK' { 'ok' } 'ERRO' { 'err' } default { 'warn' } }
                $msg = Encode-Html $h.Mensagem
                if ($msg.Length -gt 200) { $msg = $msg.Substring(0,200) + '...' }
                $linksHtml = ''
                if ($h.Urls -and @($h.Urls).Count -gt 0) {
                    foreach ($u in $h.Urls) {
                        $icone = switch ($u.Tipo) { 'doc' { 'Doc' } 'sheet' { 'Sheet' } 'drive' { 'Drive' } 'trello' { 'Trello' } default { 'Link' } }
                        $linksHtml += "<a class=`"chip cy`" href=`"$(Get-UrlSegura $u.Url)`" target=`"_blank`" rel=`"noopener`">$icone</a> "
                    }
                } else {
                    $linksHtml = '<span class="faint">&mdash;</span>'
                }
                [void]$sb.AppendLine("<tr><td>$dataTxt</td><td class=`"num`">$horaTxt</td><td>$durTxt</td><td>$(Format-Chip $cls (Encode-Html $h.Status))</td><td>$linksHtml</td><td class=`"msg`">$msg</td></tr>")
            }
            [void]$sb.AppendLine('</tbody></table></div></details>')
        } else {
            [void]$sb.AppendLine('<div class="empty">Sem hist&oacute;rico de execu&ccedil;&otilde;es ainda.</div>')
        }
        [void]$sb.AppendLine('</article>')
        $i++
    }
    [void]$sb.AppendLine('</div></section>')

    [void]$sb.AppendLine("<div class=`"rodape`">Atualiza sozinho de hora em hora. Para for&ccedil;ar atualiza&ccedil;&atilde;o agora: duplo-clique no atalho `"Atualizar Dashboard`" na &aacute;rea de trabalho.</div>")
    [void]$sb.AppendLine('</main></div>')
    [void]$sb.AppendLine('<script type="application/json" id="painel-dados">' + $dadosCliente + '</script>')
    [void]$sb.AppendLine((Read-Kit 'cdn-body.html'))
    [void]$sb.AppendLine((Get-ScriptInline (Read-Kit 'kit-charts.js') $false))
    [void]$sb.AppendLine((Get-ScriptInline (Read-Kit 'kit-ui.js') $false))
    [void]$sb.AppendLine((Get-ScriptInline (Read-Kit 'kit-3d.js') $true))
    [void]$sb.AppendLine((Get-ScriptInline (Read-Kit 'painel.js') $false))
    [void]$sb.AppendLine('</body></html>')
    return $sb.ToString()
}
