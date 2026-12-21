/* Dashboard de Automações · comportamento da página: abas, tema, indicadores, gráficos e 3D.
   Lê os dados de <script type="application/json" id="painel-dados">:
     { ref: 'aaaa-mm-dd', automacoes: [{ n: nome, s: setor|null, st: 'ok'|'warn'|'err'|'man'|'mut', h: [[inicioISO, 'OK'|'ERRO'|...], ...] }] }
   Os números e tabelas já vêm prontos no HTML. Sem as bibliotecas da internet (GSAP, Motion, Three.js)
   a página continua mostrando tudo: as abas funcionam e os gráficos viram tabelas simples. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const temGsap = typeof window.gsap !== 'undefined';
  const KC = temGsap ? window.KitCharts : null; // os gráficos do kit animam com GSAP
  const KU = window.KitUI || null;
  const seguro = (nome, fn) => { try { return fn(); } catch (e) { console.warn(`painel: ${nome} não carregou`, e); return undefined; } };
  if (temGsap && window.Flip) seguro('Flip', () => gsap.registerPlugin(window.Flip));

  let D = { ref: null, automacoes: [] };
  seguro('dados', () => { D = JSON.parse($('#painel-dados').textContent); });
  const autos = D.automacoes || [];

  // ---------- ícones ----------
  if (KU) $$('[data-ico]').forEach(i => { i.outerHTML = KU.icon(i.dataset.ico); });

  // ---------- datas ----------
  const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const pad = n => String(n).padStart(2, '0');
  const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const addDias = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const ref = /^\d{4}-\d{2}-\d{2}$/.test(D.ref || '') ? new Date(D.ref + 'T12:00:00') : new Date();
  const refKey = ymd(ref);
  const br = k => `${k.slice(8, 10)}/${k.slice(5, 7)}/${k.slice(0, 4)}`;

  // ---------- agregados (a data vem do texto ISO: não depende do fuso do navegador) ----------
  const porDia = new Map(), porMes = new Map();
  const vazio = () => ({ ok: 0, err: 0, ind: 0 });
  const soma = (m, k, st) => { if (!m.has(k)) m.set(k, vazio()); m.get(k)[st]++; };
  const ini30 = ymd(addDias(ref, -29)), ini60 = ymd(addDias(ref, -59));
  const j30 = vazio(), jAnt = vazio();
  const n30 = autos.map(() => 0);
  const diasAuto = autos.map(() => new Map());
  autos.forEach((a, i) => (a.h || []).forEach(([iso, status]) => {
    const dia = String(iso || '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || dia > refKey) return;
    const st = status === 'OK' ? 'ok' : status === 'ERRO' ? 'err' : 'ind';
    soma(porDia, dia, st); soma(porMes, dia.slice(0, 7), st);
    if (dia >= ini30) { j30[st]++; n30[i]++; diasAuto[i].set(dia, (diasAuto[i].get(dia) || 0) + 1); }
    else if (dia >= ini60) jAnt[st]++;
  }));
  const tot = o => o.ok + o.err + o.ind;
  const taxa = o => tot(o) ? o.ok / tot(o) * 100 : null;
  const serieDias = (n, f) => Array.from({ length: n }, (_, k) => f(porDia.get(ymd(addDias(ref, k - n + 1))) || vazio()));
  const serieSemanas = (n, f) => Array.from({ length: n }, (_, w) => {
    const acc = vazio();
    for (let d = 0; d < 7; d++) { const v = porDia.get(ymd(addDias(ref, -(n - 1 - w) * 7 - 6 + d))); if (v) { acc.ok += v.ok; acc.err += v.err; acc.ind += v.ind; } }
    return f(acc);
  });
  const meses = Array.from({ length: 8 }, (_, k) => { const d = new Date(ref.getFullYear(), ref.getMonth() - 7 + k, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; });
  const rotMes = k => `${MES[+k.slice(5, 7) - 1]}/${k.slice(2, 4)}`;
  const doMes = (k, st) => (porMes.get(k) || vazio())[st];

  // ---------- fallback: tabela simples quando o GSAP não carregou ----------
  const tabela = (host, cab, linhas) => {
    host.innerHTML = `<table class="tb fallback"><thead><tr>${cab.map((c, i) => `<th${i ? ' class="r"' : ''}>${esc(c)}</th>`).join('')}</tr></thead><tbody>${linhas.map(l => `<tr>${l.map((c, i) => `<td${i ? ' class="r"' : ''}>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  };

  // ---------- indicadores ----------
  const kpiTaxa = $('[data-kpi="taxa30"]');
  const tx30 = taxa(j30), txAnt = taxa(jAnt);
  if (kpiTaxa) {
    const val = $('.val', kpiTaxa), foot = $('.foot', kpiTaxa);
    if (tx30 == null) val.textContent = '—';
    else {
      val.dataset.count = tx30.toFixed(1); val.dataset.fmt = 'pct'; val.textContent = tx30.toFixed(1).replace('.', ',') + '%';
      const delta = txAnt == null ? null : tx30 - txAnt;
      foot.innerHTML = (delta == null ? '' : `<span class="chip ${delta >= 0 ? 'pos' : 'neg'}" title="comparado aos 30 dias anteriores">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta).toFixed(1).replace('.', ',')} p.p.</span>`) +
        `<span>${tot(j30).toLocaleString('pt-BR')} execuções em 30 dias</span>`;
    }
  }
  const sparkKpi = { total: [serieSemanas(12, tot), 'var(--cyan)'], okHoje: [serieDias(14, v => v.ok), 'var(--pos)'], falhasHoje: [serieDias(14, v => v.err), 'var(--neg)'], taxa30: [(() => { let ult = 100; return serieSemanas(12, v => (ult = taxa(v) ?? ult)); })(), 'var(--royal)'] };
  $$('[data-kpi-spark]').forEach(el => { const s = sparkKpi[el.dataset.kpiSpark]; if (s) { el.dataset.spark = JSON.stringify(s[0]); el.dataset.color = s[1]; } });

  // ---------- gráficos da visão geral ----------
  const PAL = { ok: ['Em dia', 'var(--pos)'], warn: ['Atenção', 'var(--warn)'], err: ['Falha', 'var(--neg)'], man: ['Manual', 'var(--violet)'], mut: ['Sem execução', 'var(--faint)'] };

  function desenharStatus() {
    const host = $('#gStatus'), leg = $('#lgStatus'); if (!host) return;
    const cont = {}; autos.forEach(a => { cont[a.st] = (cont[a.st] || 0) + 1; });
    const partes = Object.keys(PAL).filter(k => cont[k]).map(k => ({ label: PAL[k][0], value: cont[k], color: PAL[k][1] }));
    if (leg) leg.innerHTML = partes.map(p => `<span><i style="background:${p.color}"></i>${esc(p.label)} <b class="num">${p.value}</b></span>`).join('');
    if (!partes.length) { host.innerHTML = '<div class="empty">Sem automações.</div>'; return; }
    if (KC) seguro('rosca', () => KC.donut(host, partes, { title: 'Automações', format: n => Math.round(n) }));
    else host.innerHTML = '';
  }

  function desenharTaxa() {
    const host = $('#gTaxa'); if (!host) return;
    if (!tot(j30)) { host.innerHTML = '<div class="empty">Sem execuções nos últimos 30 dias.</div>'; return; }
    if (KC) seguro('anel', () => KC.anel(host, { valor: j30.ok, total: tot(j30), cor: 'var(--pos)', rotulo: `${j30.ok.toLocaleString('pt-BR')} de ${tot(j30).toLocaleString('pt-BR')} execuções OK` }));
    else tabela(host, ['Últimos 30 dias', 'Execuções'], [['OK', j30.ok], ['Falha', j30.err], ['Indeterminado', j30.ind]]);
  }

  function desenharTop() {
    const host = $('#gTop'); if (!host) return;
    const linhas = autos.map((a, i) => ({ label: a.n, value: n30[i] })).filter(r => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 6);
    if (!linhas.length) { host.innerHTML = '<div class="empty">Nada executado nos últimos 30 dias.</div>'; return; }
    if (KC) seguro('barras', () => KC.hbars(host, linhas, { format: n => n.toLocaleString('pt-BR') }));
    else tabela(host, ['Automação', 'Execuções'], linhas.map(r => [r.label, r.value]));
  }

  // mapa de calor diário (uma coluna por semana, uma linha por dia), no estilo do KitCharts.calor
  function calorDias(host) {
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, at, pai) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); pai && pai.appendChild(e); return e; };
    return KC.responsive(host, (W, first) => {
      const semanas = W < 560 ? 17 : 26, lw = 30, topo = 18, gap = 3;
      const cs = Math.max(8, Math.min(20, Math.floor((W - lw) / semanas) - gap));
      const H = topo + 7 * (cs + gap);
      const ini = addDias(ref, -(semanas - 1) * 7 - ref.getDay());
      const s = mk('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H });
      let max = 1;
      for (let k = 0; k < semanas * 7; k++) { const v = porDia.get(ymd(addDias(ini, k))); if (v) max = Math.max(max, tot(v)); }
      ['', 'seg', '', 'qua', '', 'sex', ''].forEach((t, d) => { if (t) mk('text', { x: 0, y: topo + d * (cs + gap) + cs * .75, style: 'font-size:10.5px' }, s).textContent = t; });
      const rects = [];
      for (let w = 0; w < semanas; w++) for (let d = 0; d < 7; d++) {
        const dt = addDias(ini, w * 7 + d), k = ymd(dt);
        if (k > refKey) continue;
        const v = porDia.get(k) || vazio(), n = tot(v);
        const x = lw + w * (cs + gap), y = topo + d * (cs + gap);
        if (d === 0 && dt.getDate() <= 7) mk('text', { x, y: 11, style: 'font-size:10.5px' }, s).textContent = MES[dt.getMonth()];
        const cor = v.err ? 'var(--neg)' : 'var(--cyan)';
        const r = mk('rect', { x, y, width: cs, height: cs, rx: Math.min(4, cs / 3), style: `fill:${n ? cor : 'var(--text)'};fill-opacity:${n ? .22 + .78 * Math.sqrt(n / max) : .05}${k === refKey ? ';stroke:var(--text);stroke-width:1.2' : ''}` }, s);
        r.addEventListener('pointermove', e => KC.showTip(`<b>${br(k)}</b><div class="row"><span>Execuções</span><b>${n}</b></div><div class="row"><span>OK</span><b class="pos-t">${v.ok}</b></div><div class="row"><span>Falhas</span><b class="neg-t">${v.err}</b></div>${v.ind ? `<div class="row"><span>Indeterminado</span><b class="warn-t">${v.ind}</b></div>` : ''}`, e.clientX, e.clientY));
        r.addEventListener('pointerleave', KC.hideTip);
        rects.push(r);
      }
      host.appendChild(s);
      if (first && !reduce) gsap.from(rects, { opacity: 0, duration: .35, stagger: { each: .0025, from: 'start' } });
    });
  }
  function desenharDias() {
    const host = $('#gDias'); if (!host) return;
    if (KC) { seguro('mapa de calor', () => calorDias(host)); return; }
    const linhas = serieDias(14, v => v).map((v, k) => [br(ymd(addDias(ref, k - 13))), v.ok, v.err, v.ind]).reverse();
    tabela(host, ['Dia', 'OK', 'Falhas', 'Indet.'], linhas);
  }

  // sucessos × falhas por mês: torres 3D (Kit3D) ou colunas (KitCharts)
  let modoMes = null, desmontarMes = null;
  const serieOk = meses.map(k => doMes(k, 'ok')), serieErr = meses.map(k => doMes(k, 'err')), serieInd = meses.map(k => doMes(k, 'ind'));
  function desenharMes(modo) {
    const host = $('#gMes'); if (!host) return;
    if (!KC) { tabela(host, ['Mês', 'OK', 'Falhas', 'Indet.'], meses.map((k, i) => [rotMes(k), serieOk[i], serieErr[i], serieInd[i]])); return; }
    if (modo === '3d' && !(window.Kit3D && Math.max(...serieOk, ...serieErr) > 0)) modo = '2d';
    seguro('desmontar', () => desmontarMes && desmontarMes()); desmontarMes = null;
    KC.hideTip(); host.innerHTML = ''; modoMes = modo;
    $$('#segMes button').forEach(b => b.classList.toggle('on', b.dataset.v === modo));
    if (temGsap && KU) seguro('seg', () => KU.posPilula($('#segMes'), true));
    if (modo === '3d') {
      host.className = 'three-host';
      host.insertAdjacentHTML('beforeend', '<span class="hint">Arraste para girar · a linha azul mostra OK − falhas</span>');
      desmontarMes = seguro('torres 3D', () => window.Kit3D.mountBars(host, { labels: meses.map(rotMes), series: [{ name: 'OK', values: serieOk, color: 'var(--pos)' }, { name: 'Falhas', values: serieErr, color: 'var(--neg)' }], linha: { color: 'var(--cyan)' } }, hv => {
        if (!hv) return KC.hideTip();
        KC.showTip(`<div class="muted">${esc(hv.label)}</div><div class="row"><span>OK</span><b class="pos-t">${hv.a}</b></div><div class="row"><span>Falhas</span><b class="neg-t">${hv.b}</b></div>`, hv.x, hv.y);
      }));
      if (!desmontarMes) return desenharMes('2d');
    } else {
      host.className = 'chart';
      desmontarMes = seguro('colunas', () => KC.colunas(host, { labels: meses.map(rotMes), series: [{ name: 'OK', values: serieOk, color: 'var(--pos)' }, { name: 'Falhas', values: serieErr, color: 'var(--neg)' }, { name: 'Indeterminado', values: serieInd, color: 'var(--warn)' }], formato: v => Math.round(v).toLocaleString('pt-BR') }));
    }
  }
  const segMes = $('#segMes');
  if (segMes) segMes.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !b.disabled && b.dataset.v !== modoMes) desenharMes(b.dataset.v); });
  const pronto3d = () => {
    const b = $('#segMes button[data-v="3d"]'); if (b) b.disabled = false;
    if (KC && modoMes === '2d' && !reduce) desenharMes('3d');
  };

  // ---------- saúde: filtro "com alerta" ----------
  function filtroSaude(v) {
    const lista = $('#listaSaude'); if (!lista) return;
    const mudar = () => $$('.li', lista).forEach(li => { li.style.display = v === 'alerta' && !/^(warn|err)$/.test(li.dataset.st) ? 'none' : ''; });
    if (temGsap && window.Flip && KU && !reduce) seguro('flip', () => KU.flip(lista, mudar)); else mudar();
    const vazioEl = $('#saudeVazio'); if (vazioEl) vazioEl.hidden = !(v === 'alerta' && !$$('.li', lista).some(li => /^(warn|err)$/.test(li.dataset.st)));
  }
  const segSaude = $('#segSaude');
  if (segSaude) {
    if (temGsap && KU) KU.seg(segSaude, filtroSaude);
    else segSaude.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; $$('button', segSaude).forEach(x => x.classList.toggle('on', x === b)); filtroSaude(b.dataset.v); });
  }

  // ---------- minigráfico de cada automação (execuções por dia, 30 dias) ----------
  function sparksAutos(raiz) {
    $$('.spark-auto[data-i]', raiz).forEach(el => {
      if (el.childElementCount) return;
      const i = +el.dataset.i, mapa = diasAuto[i]; if (!mapa) return;
      const vals = Array.from({ length: 30 }, (_, k) => mapa.get(ymd(addDias(ref, k - 29))) || 0);
      const total = vals.reduce((a, b) => a + b, 0);
      if (!total) { el.outerHTML = '<span class="faint">sem execuções nos últimos 30 dias</span>'; return; }
      if (KC) seguro('minigráfico', () => KC.spark(el, vals, autos[i].st === 'err' ? 'var(--neg)' : 'var(--cyan)'));
      else el.outerHTML = `<b class="num">${total}</b>`;
    });
  }

  // ---------- abas ----------
  const nav = $('.nav'), links = $$('.nav a[data-tab]'), paineis = $$('.panel[data-panel]');
  if (nav && !(temGsap && KU)) nav.classList.add('sem-glow'); // sem GSAP o indicador não desliza: marca a aba ativa direto
  const prontos = new Set();
  function prepararPainel(p) {
    if (!p || prontos.has(p.dataset.panel)) return false;
    prontos.add(p.dataset.panel);
    if (p.dataset.panel === 'Geral') {
      desenharMes(window.Kit3D && !reduce ? '3d' : '2d'); desenharStatus(); desenharDias(); desenharTaxa(); desenharTop();
      if (segMes && window.Kit3D) { const b = $('button[data-v="3d"]', segMes); if (b) b.disabled = false; }
    }
    sparksAutos(p);
    if (temGsap && KU) seguro('hidratar', () => KU.hidratar(p));
    return true;
  }
  function ativar(id, anim = true) {
    const p = paineis.find(x => x.dataset.panel === id) || paineis[0]; if (!p) return;
    id = p.dataset.panel;
    links.forEach(a => { const on = a.dataset.tab === id; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    paineis.forEach(x => x.classList.toggle('on', x === p));
    if (temGsap && KU && nav) seguro('navGlow', () => KU.navGlow(nav, anim));
    const ativo = links.find(a => a.dataset.tab === id);
    if (ativo && innerWidth <= 900) seguro('rolar menu', () => ativo.scrollIntoView({ block: 'nearest', inline: 'center', behavior: anim && !reduce ? 'smooth' : 'auto' }));
    prepararPainel(p);
    if (temGsap && KU) seguro('entrar', () => KU.entrar($$(':scope > .grid > *, :scope > .farois > *, :scope > .sec-h', p).slice(0, 24)));
  }
  links.forEach(a => a.addEventListener('click', e => {
    e.preventDefault(); ativar(a.dataset.tab);
    if (history.replaceState) history.replaceState(null, '', '#' + a.dataset.tab);
    if (innerWidth <= 900) window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }));
  const doHash = () => { const h = (location.hash || '').replace(/[^A-Za-z]/g, ''); return links.some(a => a.dataset.tab === h) ? h : null; };
  ativar(doHash() || (links[0] && links[0].dataset.tab), false);
  addEventListener('hashchange', () => { const h = doHash(); if (h) ativar(h); });

  // ---------- tema claro/escuro ----------
  const temaBtn = $('#temaBtn');
  const claro = () => KU ? KU.tema.claro() : document.documentElement.dataset.theme === 'light';
  const iconeTema = () => { if (temaBtn && KU) temaBtn.innerHTML = KU.icon(claro() ? 'moon' : 'sun'); };
  iconeTema();
  if (temaBtn) temaBtn.addEventListener('click', () => {
    if (KU) KU.tema.alternar();
    else { const nx = claro() ? 'dark' : 'light'; document.documentElement.dataset.theme = nx; try { localStorage.setItem('kit-tema', nx); } catch (e) { /* ignora */ } }
    iconeTema();
    if (modoMes === '3d') desenharMes('3d'); // as torres leem as cores na montagem
  });

  // ---------- globo 3D ao fundo (modo "hub", discreto) ----------
  function ligarGlobo() {
    const c = $('#bg3d'); if (!c || reduce || !window.Kit3D) return;
    seguro('globo', () => {
      window.Kit3D.Globe.init(c, { cores: ['var(--cyan)', 'var(--royal)'] });
      window.Kit3D.Globe.mode('hub');
      c.style.opacity = innerWidth > 900 ? .38 : .2;
    });
  }
  const ao3d = () => { ligarGlobo(); pronto3d(); };
  if (window.Kit3D) ao3d(); else document.addEventListener('kit3d-ready', ao3d, { once: true });

  // ---------- micro-interações do kit ----------
  if (temGsap && KU) { seguro('luz', () => KU.luzCursor()); seguro('prensar', () => KU.prensar()); }
})();
