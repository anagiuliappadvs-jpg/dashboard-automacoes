// Render do dashboard publico: le todos data/*.json e gera index.html consolidado
// Roda no GitHub Actions (no Node 20+) ou local pra debug

import { readFileSync, readdirSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const repoRoot = join(__dirname, '..');
const dataDir = join(repoRoot, 'data');
const outFile = join(repoRoot, 'index.html');

function htmlEscape(s) {
  if (s == null) return '';
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function fmtDt(iso) {
  if (!iso) return '-';
  const d = new Date(iso);
  if (isNaN(d.getTime()) || d.getFullYear() < 2000) return '-';
  const pad = n => String(n).padStart(2, '0');
  return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fmtDtFull(iso) {
  if (!iso) return { data: '-', hora: '-' };
  const d = new Date(iso);
  if (isNaN(d.getTime())) return { data: '-', hora: '-' };
  const pad = n => String(n).padStart(2, '0');
  return {
    data: `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()}`,
    hora: `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`,
    date: d,
  };
}

function fmtDur(s) {
  if (s == null) return '';
  if (s < 60) return `${s}s`;
  return `${Math.round(s/60*10)/10} min`;
}

function statusInfo(auto) {
  const ultimo = auto.historico && auto.historico[0];
  if (auto.tipo === 'Manual') return { cls: 'man', label: 'Manual' };
  if (auto.tipo === 'Agendada') {
    const code = auto.ultimoResultadoCodigo;
    let deveriaTerRodado = false, ultimaJanela = null, rodouNaUltimaJanela = false;
    if (auto.proximaExecucao) {
      const prox = new Date(auto.proximaExecucao);
      if (prox.getFullYear() > 2000) {
        ultimaJanela = new Date(prox.getTime() - (auto.diasIntervalo || 1) * 86400000);
        if (new Date() > new Date(ultimaJanela.getTime() + 15*60000)) deveriaTerRodado = true;
      }
    }
    if (auto.ultimaExecucaoWindows && ultimaJanela) {
      const ult = new Date(auto.ultimaExecucaoWindows);
      if (ult.getFullYear() > 2000 && ult > new Date(ultimaJanela.getTime() - 2*3600000)) rodouNaUltimaJanela = true;
    }
    if (code === 0 && (!deveriaTerRodado || rodouNaUltimaJanela)) return { cls: 'ok', label: 'OK' };
    if (code === 0 && deveriaTerRodado && !rodouNaUltimaJanela) return { cls: 'warn', label: 'Atrasada' };
    if (code === 267011) {
      // 267011 = "a tarefa ainda nao rodou". Se nunca teve execucao, e uma tarefa NOVA
      // esperando a 1a rodada — nao e falha, nao pintar de vermelho.
      const uw = auto.ultimaExecucaoWindows ? new Date(auto.ultimaExecucaoWindows) : null;
      if (!uw || uw.getFullYear() < 2000) return { cls: 'mut', label: 'Ainda não rodou' };
      return { cls: 'err', label: 'Não executou' };
    }
    if (code === 267009 || code === 0x41301) return { cls: 'warn', label: 'Rodando agora' };
    if (code != null && code !== 0) {
      // Falhou no agendamento, mas o log mostra uma execucao OK mais recente que a falha
      // (rodada manualmente depois) -> ja foi recuperada, nao gritar Falha.
      const uw = auto.ultimaExecucaoWindows ? new Date(auto.ultimaExecucaoWindows) : null;
      if (ultimo && ultimo.status === 'OK' && uw && new Date(ultimo.start) > uw) {
        return { cls: 'ok', label: 'OK (refeita manual)', title: 'Falhou no horário agendado, mas foi refeita manualmente com sucesso' };
      }
      return { cls: 'err', label: 'Falha' };
    }
    if (ultimo) {
      const cls = ultimo.status === 'OK' ? 'ok' : (ultimo.status === 'ERRO' ? 'err' : 'warn');
      return { cls, label: ultimo.status };
    }
    return { cls: 'mut', label: 'Sem dados' };
  }
  if (ultimo) {
    const cls = ultimo.status === 'OK' ? 'ok' : (ultimo.status === 'ERRO' ? 'err' : 'warn');
    return { cls, label: ultimo.status };
  }
  return { cls: 'mut', label: 'Nunca rodou' };
}

// ---------- HTML (visual: Kit visual 360, em render/kit/) ----------
const CHIP_POR_CLS = { ok: 'pos', err: 'neg', warn: 'warn', man: 'vi', mut: '' };
const RELOGIO_POR_CLS = { ok: 'ok', err: 'vencido', warn: 'perto', man: '', mut: '' };
const ROTULO_LINK = { doc: 'Doc', sheet: 'Planilha', drive: 'Drive', trello: 'Trello' };

function chip(cls, label, title) {
  return `<span class="chip ${CHIP_POR_CLS[cls] ?? ''}"${title ? ` title="${htmlEscape(title)}"` : ''}>${htmlEscape(label)}</span>`;
}
function statusBadge(auto) {
  const s = statusInfo(auto);
  return chip(s.cls, s.label, s.title);
}
function statusExec(status) {
  const cls = status === 'OK' ? 'ok' : (status === 'ERRO' ? 'err' : 'warn');
  return chip(cls, status);
}
// so links http(s): um "javascript:" num log nao vira link clicavel
function urlSegura(u) {
  return /^https?:\/\//i.test(String(u || '')) ? htmlEscape(u) : '#';
}

function linksOfExec(exec) {
  if (!exec || !exec.urls || exec.urls.length === 0) return '<span class="faint">&mdash;</span>';
  return exec.urls.map(u => {
    const label = { doc: 'Doc', sheet: 'Sheet', drive: 'Drive', trello: 'Trello' }[u.tipo] || 'Link';
    return `<a class="chip cy" href="${urlSegura(u.url)}" target="_blank" rel="noopener">${label}</a>`;
  }).join(' ');
}

function bigLinksOfExec(exec) {
  if (!exec || !exec.urls || exec.urls.length === 0) return '';
  const tags = exec.urls.map(u => {
    const label = ROTULO_LINK[u.tipo] || 'Link';
    return `<a class="btn sm" href="${urlSegura(u.url)}" target="_blank" rel="noopener"><i data-ico="doc"></i>${label} &middot; Abrir</a>`;
  }).join('');
  return `<div class="links"><span class="lt">Arquivos da &uacute;ltima execu&ccedil;&atilde;o</span>${tags}</div>`;
}

function linksFixosOf(auto) {
  const lf = auto.linksFixos || [];
  if (lf.length === 0) return '';
  const tags = lf.map(l => {
    const icone = ROTULO_LINK[l.tipo] || 'Link';
    return `<a class="btn sm primary" href="${urlSegura(l.url)}" target="_blank" rel="noopener"><i data-ico="doc"></i>${icone} &middot; ${htmlEscape(l.label)}</a>`;
  }).join('');
  return `<div class="links"><span class="lt">Planilhas relacionadas</span>${tags}</div>`;
}

function cell(l, v, cls = '') {
  return `<div class="cell"><div class="l">${l}</div><div class="v${cls ? ' ' + cls : ''}">${v}</div></div>`;
}

// idx = posicao da automacao no JSON do cliente (minigrafico de execucoes)
function renderAutomacao(a, idx) {
  const hist = a.historico || [];
  const ultimo = hist[0];
  const st = statusInfo(a);
  const cellsCore = [
    cell('Agendamento', htmlEscape(a.agendamento)),
    cell('Pr&oacute;xima execu&ccedil;&atilde;o', fmtDt(a.proximaExecucao)),
    cell('&Uacute;ltima execu&ccedil;&atilde;o', ultimo ? fmtDt(ultimo.start) : '-'),
  ];
  if (a.tipo === 'Agendada') {
    cellsCore.push(cell('Resultado', htmlEscape(a.ultimoResultadoTexto || '-')));
    if (a.runsPerdidos > 0) {
      cellsCore.push(cell('Execu&ccedil;&otilde;es perdidas', a.runsPerdidos, 'warn-t num'));
    }
  }

  let histHtml = '';
  if (hist.length > 0) {
    const rows = hist.map(h => {
      const f = fmtDtFull(h.start);
      return `<tr><td>${f.data}</td><td class="num">${f.hora}</td><td>${fmtDur(h.duracaoSeg)}</td><td>${statusExec(h.status)}</td><td>${linksOfExec(h)}</td></tr>`;
    }).join('');
    histHtml = `<details class="hist"><summary>Hist&oacute;rico completo (${hist.length} execu&ccedil;&atilde;o(&otilde;es))</summary>
<div class="table-wrap"><table class="tb"><thead><tr><th>Data</th><th>Hora</th><th>Dura&ccedil;&atilde;o</th><th>Status</th><th>Arquivos</th></tr></thead><tbody>${rows}</tbody></table></div></details>`;
  } else {
    histHtml = '<div class="empty">Sem hist&oacute;rico de execu&ccedil;&otilde;es ainda.</div>';
  }

  return `<article class="card c6 auto" data-st="${st.cls}">
<div class="card-h"><span class="k-clock ${RELOGIO_POR_CLS[st.cls]}" aria-hidden="true"></span><div class="grow"><h3>${htmlEscape(a.nome)}</h3></div>${statusBadge(a)}</div>
${a.descricao ? `<p class="desc">${htmlEscape(a.descricao)}</p>` : ''}
<div class="cells">${cellsCore.join('')}</div>
${linksFixosOf(a)}
${bigLinksOfExec(ultimo)}
${hist.length > 0 ? `<div class="mini"><span class="faint">Execu&ccedil;&otilde;es &middot; 30 dias</span><div class="spark-auto" data-i="${idx}"></div></div>` : ''}
${histHtml}
</article>`;
}

// Organizacao em abas/setores. Cada automacao e mapeada por nome.
// Automacao nova (sem mapeamento) cai no SETOR_PADRAO e avisa no log.
const ORDEM_SETORES = ['Comercial', 'Operacional', 'Financeiro', 'Marketing', 'RH'];
const SETOR_POR_NOME = {
  'CRM 2026': 'Comercial',
  'Planilha de KPI - automação': 'Comercial',
  'ABA KPI POR MÊS': 'Comercial',
  'KPI VIGIA': 'Comercial',
  'Relatório de campanha semanal': 'Comercial',
  'Relatorio Comercial Semanal': 'Comercial',
  'Relatorio Tempo Fechamento Pagamento': 'Comercial',
  'Relatório Diário de Leads (SDR)': 'Comercial',
  'Guardião Relatório SDR': 'Comercial',
  'KPI VIGIA': 'Comercial',
  'ABA KPI POR MÊS': 'Comercial',
  'Lembrete Relatório TLDV closers': 'Comercial',
  'Planilha Financeira - automatização Asaas': 'Financeiro',
  'Relatorio Financeiro Semanal': 'Financeiro',
  'Relatório Mensal - Produtividade (Astrea)': 'Operacional',
  'Dashboard Instagram - Coletor': 'Marketing',
  'Dashboard Instagram - Renovar Token': 'Marketing',
  'Dashboard RH - Atualização Semanal': 'RH',
};
// Rede de seguranca: se o nome da tarefa nao estiver no mapa exato, tenta por padrao.
const SETOR_POR_REGEX = [
  { re: /\bRH\b|Recursos Humanos|Dashboard RH/i, setor: 'RH' },
];
const SETOR_PADRAO = 'Operacional';
function resolveSetor(nome) {
  if (SETOR_POR_NOME[nome]) return SETOR_POR_NOME[nome];
  for (const r of SETOR_POR_REGEX) if (r.re.test(nome)) return r.setor;
  return null; // null = caiu no padrao (loga aviso)
}
const IGNORAR_SNAPSHOTS = new Set(['emilia-pelegrini.json']);
// Abas que embutem outro painel (iframe). RH tambem e setor (mostra cards + painel);
// Instagram e so painel.
const EMBED_POR_ABA = {
  RH: {
    url: 'https://anagiuliappadvs-jpg.github.io/dashboard-rh/',
    subtitle: 'Painel de RH &middot; &eacute; o mesmo dashboard de sempre &mdash; digite o c&oacute;digo de acesso na caixinha abaixo',
    linkLabel: 'Abrir o painel de RH em nova aba',
    titulo: 'Dashboard de RH',
    // tela de login centraliza no meio do iframe: altura menor deixa a caixinha visivel sem rolar
    altura: 820,
  },
  Instagram: {
    url: 'https://anagiuliappadvs-jpg.github.io/paccolaepelegrini/',
    subtitle: 'M&eacute;tricas do perfil @paccolaepelegrini &middot; atualizadas automaticamente todo dia',
    linkLabel: 'Abrir o painel do Instagram em nova aba',
    titulo: 'Dashboard de Instagram',
    altura: 1500,
  },
};

function statsHoje(automacoes) {
  const hoje = new Date(); hoje.setHours(0,0,0,0);
  let okHoje = 0, falhasHoje = 0;
  for (const a of automacoes) {
    const rodHoje = (a.historico || []).filter(h => {
      const d = new Date(h.start); d.setHours(0,0,0,0);
      return d.getTime() === hoje.getTime();
    });
    // Conta pela execucao MAIS RECENTE do dia: falha recuperada depois nao fica gritando
    if (rodHoje.length > 0) {
      if (rodHoje[0].status === 'ERRO') falhasHoje++;
      else if (rodHoje.some(h => h.status === 'OK')) okHoje++;
    }
  }
  return { okHoje, falhasHoje };
}

// ---------- Main ----------
if (!existsSync(dataDir)) {
  console.log('Sem pasta data/. Criando exemplo vazio.');
  mkdirSync(dataDir, { recursive: true });
}

const files = readdirSync(dataDir).filter(f => f.endsWith('.json') && !IGNORAR_SNAPSHOTS.has(f)).sort();
console.log(`Snapshots encontrados: ${files.length} (${files.join(', ')})`);

const snapshots = [];
for (const f of files) {
  try {
    const raw = readFileSync(join(dataDir, f), 'utf8').replace(/^﻿/, '');
    const j = JSON.parse(raw);
    snapshots.push(j);
  } catch (e) {
    console.error(`Erro lendo ${f}:`, e.message);
  }
}
snapshots.sort((a,b) => (a.pessoa || '').localeCompare(b.pessoa || ''));

// Agrupa todas as automacoes (de todos os PCs) por setor
const porSetor = {};
for (const s of ORDEM_SETORES) porSetor[s] = [];
for (const snap of snapshots) {
  for (const a of (snap.automacoes || [])) {
    const setor = resolveSetor(a.nome) || SETOR_PADRAO;
    if (!resolveSetor(a.nome)) console.warn(`Sem setor definido para "${a.nome}" -> ${SETOR_PADRAO}`);
    porSetor[setor].push(a);
  }
}
for (const s of ORDEM_SETORES) porSetor[s].sort((a,b) => a.nome.localeCompare(b.nome));

const totalGlobal = ORDEM_SETORES.reduce((acc, s) => acc + porSetor[s].length, 0);
const agora = new Date();
const agoraStr = `${String(agora.getDate()).padStart(2,'0')}/${String(agora.getMonth()+1).padStart(2,'0')}/${agora.getFullYear()} ${String(agora.getHours()).padStart(2,'0')}:${String(agora.getMinutes()).padStart(2,'0')}`;

// ---------- Kit visual (render/kit/) embutido: o index.html continua um arquivo so ----------
// As bibliotecas (GSAP, Flip, Motion, Three.js) vem da CDN com SRI (render/kit/cdn-*.html).
const kitDir = join(__dirname, 'kit');
const lerKit = f => readFileSync(join(kitDir, f), 'utf8').replace(/^\uFEFF/, '');
const scriptInline = (codigo, modulo) => `<script${modulo ? ' type="module"' : ''}>\n${codigo.replace(/<\/script/gi, '<\\/script')}\n</script>`;
const kitCss = (lerKit('kit.css') + '\n' + lerKit('painel.css')).replace(/<\/style/gi, '<\\/style');
const kitHead = lerKit('cdn-head.html');
const kitBody = [lerKit('cdn-body.html'), scriptInline(lerKit('kit-charts.js')), scriptInline(lerKit('kit-ui.js')), scriptInline(lerKit('kit-3d.js'), true), scriptInline(lerKit('painel.js'))].join('\n');

const pad2 = n => String(n).padStart(2, '0');
const refDia = `${agora.getFullYear()}-${pad2(agora.getMonth() + 1)}-${pad2(agora.getDate())}`;

// Dados pros graficos (no navegador). So o que JA aparece na pagina: nome, setor, status e
// data/hora + status de cada execucao. Nada de pessoa/pcId/codigos/fim de execucao.
const autosCliente = [];
const idxDe = new Map();
for (const s of ORDEM_SETORES) for (const a of porSetor[s]) {
  idxDe.set(a, autosCliente.length);
  autosCliente.push({ n: a.nome, s, st: statusInfo(a).cls, h: (a.historico || []).map(h => [h.start, h.status]) });
}
const dadosCliente = JSON.stringify({ ref: refDia, automacoes: autosCliente }).replace(/</g, '\\u003c');

const ICONE_ABA = { Geral: 'dash', Comercial: 'funnel', Operacional: 'cube', Financeiro: 'coin', Marketing: 'chat', RH: 'users', Instagram: 'spark' };

const todas = ORDEM_SETORES.flatMap(s => porSetor[s]);
const geral = statsHoje(todas);
const nManuais = todas.filter(a => a.tipo === 'Manual').length;

function kpi({ id, ico, label, valor, fmt = 'n', foot, classe = '' }) {
  const val = valor == null ? '<div class="val num">&mdash;</div>' : `<div class="val num" data-count="${valor}" data-fmt="${fmt}">${Number(valor).toLocaleString('pt-BR')}</div>`;
  return `<div class="card c3 kpi ${classe}" data-kpi="${id}"><div class="lbl"><i data-ico="${ico}"></i>${label}</div>${val}<div class="foot">${foot || ''}</div><div class="spark" data-kpi-spark="${id}"></div></div>`;
}

const RANK = { err: 0, warn: 1, ok: 2, mut: 3, man: 4 };
const saudeHtml = ORDEM_SETORES.flatMap(s => porSetor[s].map(a => ({ a, s, st: statusInfo(a) })))
  .sort((x, y) => (RANK[x.st.cls] - RANK[y.st.cls]) || x.a.nome.localeCompare(y.a.nome))
  .map(({ a, s, st }) => {
    const ultimo = (a.historico || [])[0];
    return `<div class="li" data-st="${st.cls}"><span class="k-clock ${RELOGIO_POR_CLS[st.cls]}" aria-hidden="true"></span><div class="grow"><div class="t">${htmlEscape(a.nome)}</div><div class="s">${htmlEscape(s)} &middot; &uacute;ltima: ${ultimo ? fmtDt(ultimo.start) : '-'} &middot; pr&oacute;xima: ${fmtDt(a.proximaExecucao)}</div></div>${chip(st.cls, st.label, st.title)}</div>`;
  }).join('\n');

const visaoGeral = `<section class="panel" data-panel="Geral" aria-label="Vis&atilde;o geral">
<div class="grid">
${kpi({ id: 'total', ico: 'list', label: 'Automa&ccedil;&otilde;es monitoradas', valor: totalGlobal, foot: `<span>${totalGlobal - nManuais} agendada(s) &middot; ${nManuais} manual(is)</span>` })}
${kpi({ id: 'okHoje', ico: 'check', label: 'Rodaram OK hoje', valor: geral.okHoje, foot: `<span>de ${totalGlobal} automa&ccedil;&otilde;es</span>` })}
${kpi({ id: 'falhasHoje', ico: 'alert', label: 'Falhas hoje', valor: geral.falhasHoje, foot: geral.falhasHoje > 0 ? '<span class="chip neg">verificar</span>' : '<span class="chip pos">tudo certo</span>' })}
${kpi({ id: 'taxa30', ico: 'target', label: 'Taxa de sucesso &middot; 30 dias', valor: null, foot: '<span>execu&ccedil;&otilde;es OK</span>' })}
<div class="card c8"><div class="card-h"><h3>Sucessos &times; falhas por m&ecirc;s</h3><span class="sub">execu&ccedil;&otilde;es registradas nos logs</span><div class="grow"></div><div class="seg" id="segMes"><button type="button" data-v="3d" disabled>Torres 3D</button><button type="button" class="on" data-v="2d">Colunas</button></div></div><div id="gMes" class="chart"></div></div>
<div class="card c4"><div class="card-h"><h3>Situa&ccedil;&atilde;o atual</h3><span class="sub">status de cada automa&ccedil;&atilde;o</span></div><div id="gStatus" class="chart"></div><div class="legend" id="lgStatus" style="margin-top:12px;justify-content:center"></div></div>
<div class="card c8"><div class="card-h"><h3>Execu&ccedil;&otilde;es por dia</h3><span class="sub">cada quadrado &eacute; um dia</span></div><div id="gDias" class="chart"></div><div class="calor-leg"><span>menos</span><i style="background:var(--cyan);opacity:.25"></i><i style="background:var(--cyan);opacity:.55"></i><i style="background:var(--cyan)"></i><span>mais</span><span style="margin-left:12px"><i style="background:var(--neg);vertical-align:-2px"></i> dia com falha</span></div></div>
<div class="card c4"><div class="card-h"><h3>Taxa de sucesso</h3><span class="sub">&uacute;ltimos 30 dias</span></div><div id="gTaxa"></div><div class="card-h" style="margin:18px 0 0"><h3>Mais executadas</h3><span class="sub">30 dias</span></div><div id="gTop"></div></div>
<div class="card saude"><div class="card-h"><h3>Sa&uacute;de das automa&ccedil;&otilde;es</h3><span class="sub">problemas primeiro</span><div class="grow"></div><div class="seg" id="segSaude"><button type="button" class="on" data-v="todas">Todas</button><button type="button" data-v="alerta">Com alerta</button></div></div><div class="list" id="listaSaude">
${saudeHtml}
</div><div class="empty" id="saudeVazio" hidden>Nenhuma automa&ccedil;&atilde;o com alerta.</div></div>
</div>
</section>`;

// Abas: visao geral + um setor por aba (Comercial..RH) + a aba do Instagram (so painel).
// RH e setor E painel: mostra os cards de automacao de RH e, abaixo, o painel embutido.
const tabsMeta = [...ORDEM_SETORES.map(s => ({ id: s, label: s })), { id: 'Instagram', label: 'Instagram' }];

const navLink = (t, extra = '') => `<a href="#${t.id}" data-tab="${t.id}"><i data-ico="${ICONE_ABA[t.id] || 'dash'}"></i><span>${htmlEscape(t.label)}</span>${extra}</a>`;
const navHtml = `<i class="nav-glow"></i><h6>Painel</h6>${navLink({ id: 'Geral', label: 'Vis\u00e3o geral' })}<h6>Setores</h6>` +
  tabsMeta.map(t => {
    let extra = '';
    if (ORDEM_SETORES.includes(t.id)) {
      const list = porSetor[t.id] || [];
      const { falhasHoje } = statsHoje(list);
      extra = `<span class="cnt">${list.length}</span>${falhasHoje > 0 ? '<span class="alerta" title="Falha hoje"></span>' : ''}`;
    }
    return (t.id === 'Instagram' ? '<h6>Pain&eacute;is</h6>' : '') + navLink(t, extra);
  }).join('');

function embedHtmlDe(emb) {
  return `<div class="card embed" style="margin-top:16px"><div class="card-h"><h3>${emb.titulo}</h3><span class="sub">${emb.subtitle}</span></div>
<iframe src="${emb.url}" title="${emb.titulo}" loading="lazy" style="height:${emb.altura || 1500}px"></iframe>
<div class="nota faint">N&atilde;o carregou? <a href="${emb.url}" target="_blank" rel="noopener">${emb.linkLabel}</a></div></div>`;
}

const farol = (cls, small, b, span) => `<div class="k-farol ${cls}"><i class="luz"></i><small>${small}</small><b class="num">${b}</b><span>${span}</span></div>`;

const panelsHtml = tabsMeta.map(t => {
  const emb = EMBED_POR_ABA[t.id];
  const isSetor = ORDEM_SETORES.includes(t.id);
  let cardsHtml = '';
  if (isSetor) {
    const list = porSetor[t.id] || [];
    if (list.length > 0) {
      const { okHoje, falhasHoje } = statsHoje(list);
      const sts = list.map(a => statusInfo(a).cls);
      const nAlerta = sts.filter(c => c === 'err' || c === 'warn').length;
      cardsHtml = `<div class="sec-h"><h2>${htmlEscape(t.label)}</h2><span class="sub">${list.length} automa&ccedil;&atilde;o(&otilde;es) &middot; ${okHoje} OK hoje &middot; ${falhasHoje} falha(s) hoje</span></div>
<div class="farois">${farol(sts.includes('err') ? 'r' : nAlerta ? 'y' : '', 'Automa&ccedil;&otilde;es', list.length, nAlerta ? `${nAlerta} com alerta` : 'nenhuma com alerta')}${farol('', 'OK hoje', okHoje, 'execu&ccedil;&atilde;o mais recente do dia')}${farol(falhasHoje > 0 ? 'r' : '', 'Falhas hoje', falhasHoje, falhasHoje > 0 ? 'verificar o hist&oacute;rico' : 'tudo certo')}</div>
<div class="grid">\n${list.map(a => renderAutomacao(a, idxDe.get(a))).join('\n')}\n</div>`;
    } else if (!emb) {
      cardsHtml = `<div class="sec-h"><h2>${htmlEscape(t.label)}</h2></div><div class="card"><div class="empty">Nenhuma automa&ccedil;&atilde;o neste setor.</div></div>`;
    }
  }
  const embHtml = emb ? (isSetor ? '' : `<div class="sec-h"><h2>${htmlEscape(t.label)}</h2></div>`) + embedHtmlDe(emb) : '';
  return `<section class="panel" data-panel="${t.id}" aria-label="${htmlEscape(t.label)}">
${cardsHtml}
${embHtml}
</section>`;
}).join('\n');

const html = `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Paccola &amp; Pelegrini &middot; Dashboard de Automa&ccedil;&otilde;es</title>
<link rel="icon" href="favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="16x16" href="assets/favicon-16.png">
<link rel="icon" type="image/png" sizes="32x32" href="assets/favicon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="assets/favicon-192.png">
<link rel="apple-touch-icon" sizes="180x180" href="assets/favicon-180.png">
<script>try{var t=localStorage.getItem('kit-tema');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}</script>
${kitHead}
<style>${kitCss}</style></head><body>
<canvas id="bg3d" aria-hidden="true"></canvas>
<div class="shell" id="app">
<aside class="side">
<a class="logo-plate" href="#Geral" data-tab-logo><img src="assets/logo-paccola.png" alt="Paccola &amp; Pelegrini Advogados Associados"></a>
<nav class="nav" aria-label="Se&ccedil;&otilde;es do painel">${navHtml}</nav>
<div class="side-foot"><button class="btn icon ghost" id="temaBtn" type="button" title="Alternar tema claro/escuro" aria-label="Alternar tema claro/escuro"><i data-ico="sun"></i></button><div class="who"><b>Automa&ccedil;&otilde;es</b><span>${agoraStr}</span></div></div>
</aside>
<main class="main">
<header class="top"><div><div class="crumb">Paccola &amp; Pelegrini</div><h1>Dashboard de Automa&ccedil;&otilde;es</h1><div class="subt">Atualizado em ${agoraStr} &middot; ${totalGlobal} automa&ccedil;&atilde;o(&otilde;es) ativa(s)</div></div></header>
<div class="insight aviso"><div class="ii"><i data-ico="shield"></i></div><p>Esta &eacute; a vers&atilde;o p&uacute;blica do dashboard. Detalhes sens&iacute;veis (nomes de clientes etc.) ficam apenas na vers&atilde;o local de cada PC.</p></div>
${visaoGeral}
${panelsHtml}
<div class="rodape">Cada PC publica seu pr&oacute;prio snapshot automaticamente &middot; Re-renderizado pelo GitHub Actions a cada push</div>
</main>
</div>
<script type="application/json" id="painel-dados">${dadosCliente}</script>
${kitBody}
</body></html>`;

writeFileSync(outFile, html, 'utf8');
console.log(`Renderizado em: ${outFile}`);
console.log(`Tamanho: ${html.length} bytes`);
