/* Kit visual · gráficos em SVG animados com GSAP.
   Cada gráfico recebe um elemento (host) e os dados, desenha no tamanho do host,
   redesenha ao redimensionar e devolve uma função que desmonta tudo (pare de usar = chame ela).
   As cores vêm das variáveis CSS do kit.css (var(--cyan), var(--neg)...). */
window.KitCharts = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const D = reduce ? 0.001 : 1;
  // formato dos valores: troque com KitCharts.formato({ locale, moeda, prefixo })
  let FMT = { locale: 'pt-BR', moeda: 'BRL', prefixo: 'R$ ' };
  let NF = new Intl.NumberFormat(FMT.locale, { style: 'currency', currency: FMT.moeda, maximumFractionDigits: 0 });
  const fmt = v => NF.format(v);
  const fmtK = v => {
    const a = Math.abs(v), p = FMT.prefixo;
    if (a >= 1e6) return p + (v / 1e6).toLocaleString(FMT.locale, { maximumFractionDigits: 2 }) + ' mi';
    if (a >= 1e3) return p + (v / 1e3).toLocaleString(FMT.locale, { maximumFractionDigits: 1 }) + ' mil';
    return fmt(v);
  };
  function formato(o) { FMT = { ...FMT, ...o }; NF = new Intl.NumberFormat(FMT.locale, { style: 'currency', currency: FMT.moeda, maximumFractionDigits: 0 }); }
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- tooltip ----------
  const tip = document.createElement('div');
  tip.className = 'tip';
  function showTip(html, x, y) {
    if (!tip.isConnected) document.body.appendChild(tip);
    tip.innerHTML = html; tip.classList.add('on');
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let left = x + 16, top = y - h - 12;
    if (left + w > innerWidth - 8) left = x - w - 16;
    if (top < 8) top = y + 16;
    tip.style.left = left + 'px'; tip.style.top = top + 'px';
  }
  const hideTip = () => tip.classList.remove('on');

  // ---------- helpers ----------
  function svg(w, h, cls = '') {
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('width', w); s.setAttribute('height', h);
    if (cls) s.setAttribute('class', cls);
    return s;
  }
  function el(tag, attrs = {}, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function smooth(pts) {
    if (pts.length < 2) return '';
    let d = `M${pts[0][0]},${pts[0][1]}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
      d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
    }
    return d;
  }
  function drawIn(paths, opt = {}) {
    paths.forEach(p => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
    return gsap.to(paths, { strokeDashoffset: 0, duration: 1.6 * D, ease: 'power2.inOut', stagger: .15, ...opt, onComplete() { paths.forEach(p => { p.style.strokeDasharray = ''; }); } });
  }
  function grad(defs, id, stops, x2 = 0, y2 = 1) {
    const g = el('linearGradient', { id, x1: 0, y1: 0, x2, y2 }, defs);
    stops.forEach(([o, c, a = 1]) => el('stop', { offset: o, style: `stop-color:${c};stop-opacity:${a}` }, g));
    return `url(#${id})`;
  }
  let uid = 0;
  const nid = p => `${p}${++uid}`;
  const css = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  // Re-renderiza no resize; a animação roda só na primeira vez.
  function responsive(host, render) {
    let first = true, lastW = 0, t, limpar = null;
    const run = () => {
      const w = Math.floor(host.clientWidth);
      if (!w || w === lastW) return;
      lastW = w; limpar?.(); host.innerHTML = '';
      limpar = render(w, first); first = false;
    };
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(run, first ? 0 : 120); });
    ro.observe(host);
    run();
    // render pode devolver uma função que encerra animações infinitas (partículas)
    return () => { ro.disconnect(); clearTimeout(t); limpar?.(); limpar = null; };
  }

  // ---------- sparkline ----------
  function spark(host, values, color = 'var(--cyan)') {
    const w = 200, h = 56, max = Math.max(...values), min = Math.min(...values);
    const s = svg(w, h); s.setAttribute('preserveAspectRatio', 'none'); s.style.width = '100%'; s.style.height = '100%';
    const defs = el('defs', {}, s);
    const pts = values.map((v, i) => [i / (values.length - 1) * w, h - 6 - (v - min) / (max - min || 1) * (h - 16)]);
    const g = grad(defs, nid('sp'), [[0, color, .35], [1, color, 0]]);
    const area = el('path', { d: smooth(pts) + ` L${w},${h} L0,${h} Z`, style: `fill:${g}` }, s);
    const line = el('path', { d: smooth(pts), style: `fill:none;stroke:${color};stroke-width:2;vector-effect:non-scaling-stroke` }, s);
    host.appendChild(s);
    drawIn([line]); gsap.from(area, { opacity: 0, duration: 1.2 * D, delay: .5 * D });
  }

  // ---------- fluxo de caixa (curvas) ----------
  function flow(host, { labels, series, saldo }) {
    return responsive(host, (W, first) => {
      const H = 280, P = { l: 56, r: saldo ? 56 : 16, t: 16, b: 30 };
      const s = svg(W, H); const defs = el('defs', {}, s);
      const all = series.flatMap(x => x.values);
      const lo = Math.min(...all), hi = Math.max(...all);
      const max = hi + (hi - lo) * .25, min = Math.max(0, lo - (hi - lo) * .6);
      const sMin = saldo ? Math.min(...saldo.values) : 0, sMax = saldo ? Math.max(...saldo.values) : 1;
      const Y2 = v => P.t + (1 - (v - sMin) / ((sMax - sMin) || 1) * .85 - .075) * (H - P.t - P.b);
      const X = i => P.l + i / (labels.length - 1) * (W - P.l - P.r);
      const Y = v => P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b);
      for (let k = 0; k <= 4; k++) {
        const v = min + (max - min) * k / 4, y = Y(v);
        el('line', { x1: P.l, x2: W - P.r, y1: y, y2: y, class: 'gridl', 'stroke-dasharray': '2 4' }, s);
        el('text', { x: P.l - 10, y: y + 4, 'text-anchor': 'end' }, s).textContent = fmtK(v).replace('R$ ', '');
        if (saldo) { const sv = sMin + (sMax - sMin) * ((H - P.b - y) / (H - P.t - P.b) - .075) / .85; el('text', { x: W - P.r + 10, y: y + 4, style: 'fill:var(--warn);opacity:.8' }, s).textContent = fmtK(sv).replace('R$ ', ''); }
      }
      const step = W < 560 ? 2 : 1;
      labels.forEach((l, i) => { if (i % step === 0) el('text', { x: X(i), y: H - 8, 'text-anchor': 'middle' }, s).textContent = l; });
      const lines = [];
      series.forEach(se => {
        const pts = se.values.map((v, i) => [X(i), Y(v)]);
        const g = grad(defs, nid('fl'), [[0, se.color, .28], [1, se.color, 0]]);
        const area = el('path', { d: smooth(pts) + ` L${X(labels.length - 1)},${Y(min)} L${X(0)},${Y(min)} Z`, style: `fill:${g}` }, s);
        const ln = el('path', { d: smooth(pts), style: `fill:none;stroke:${se.color};stroke-width:2.5;stroke-linecap:round` }, s);
        lines.push(ln);
        if (first) gsap.from(area, { opacity: 0, duration: 1.4 * D, delay: .6 * D });
      });
      if (saldo) {
        const ln = el('path', { d: smooth(saldo.values.map((v, i) => [X(i), Y2(v)])), style: `fill:none;stroke:${saldo.color};stroke-width:2;stroke-dasharray:5 6` }, s);
        if (first) gsap.from(ln, { opacity: 0, duration: 1 * D, delay: 1.2 * D });
      }
      // scrubber
      const cross = el('line', { y1: P.t, y2: H - P.b, style: 'stroke:var(--line2);stroke-width:1', opacity: 0 }, s);
      const dots = series.map(se => el('circle', { r: 5, style: `fill:var(--panel-solid);stroke:${se.color};stroke-width:2.5`, opacity: 0 }, s));
      const hit = el('rect', { x: P.l, y: 0, width: W - P.l - P.r, height: H, fill: 'transparent' }, s);
      hit.addEventListener('pointermove', e => {
        const r = s.getBoundingClientRect();
        const i = Math.max(0, Math.min(labels.length - 1, Math.round((e.clientX - r.left - P.l) / (W - P.l - P.r) * (labels.length - 1))));
        cross.setAttribute('x1', X(i)); cross.setAttribute('x2', X(i)); cross.setAttribute('opacity', 1);
        dots.forEach((d, k) => { d.setAttribute('cx', X(i)); d.setAttribute('cy', Y(series[k].values[i])); d.setAttribute('opacity', 1); });
        const rows = series.map(se => `<div class="row"><span><i class="dot" style="background:${se.color}"></i> ${se.name}</span><b>${fmt(se.values[i])}</b></div>`).join('');
        const res = series[0].values[i] - series[1].values[i];
        showTip(`<div class="muted" style="margin-bottom:6px">${esc(labels[i])}</div>${rows}<div class="row" style="margin-top:6px;border-top:1px solid var(--line);padding-top:6px"><span>Resultado</span><b class="${res >= 0 ? 'pos-t' : 'neg-t'}">${fmt(res)}</b></div>${saldo ? `<div class="row"><span>Saldo acumulado</span><b>${fmt(saldo.values[i])}</b></div>` : ''}`, e.clientX, e.clientY);
      });
      hit.addEventListener('pointerleave', () => { hideTip(); cross.setAttribute('opacity', 0); dots.forEach(d => d.setAttribute('opacity', 0)); });
      host.appendChild(s);
      if (first) drawIn(lines);
    });
  }

  // ---------- rio do caixa (sankey) ----------
  function sankey(host, { entradas, saidas }) {
    return responsive(host, (W, first) => {
      const totalIn = entradas.reduce((a, b) => a + b.value, 0);
      const totalOut = saidas.reduce((a, b) => a + b.value, 0);
      const res = totalIn - totalOut;
      const left = [...entradas]; const right = [...saidas];
      if (res >= 0) right.push({ name: 'Resultado', value: res, color: 'var(--pos)', result: true });
      else left.push({ name: 'Déficit', value: -res, color: 'var(--neg)' });
      const total = Math.max(totalIn, totalOut);
      const H = Math.max(320, Math.max(left.length, right.length) * 46 + 20);
      const nw = 10, gap = 12, pad = 10;
      const lx = W < 600 ? 4 : Math.min(190, W * .26), rx = W - (W < 600 ? 14 : Math.min(170, W * .24)), mx = (lx + rx) / 2 - 9;
      const scaleL = (H - pad * 2 - gap * (left.length - 1)) / total;
      const scaleR = (H - pad * 2 - gap * (right.length - 1)) / total;
      const scale = Math.min(scaleL, scaleR);
      const s = svg(W, H); const defs = el('defs', {}, s);
      const midH = total * scale, midY = (H - midH) / 2;
      const layout = (arr, x) => {
        const hTot = arr.reduce((a, b) => a + b.value * scale, 0) + gap * (arr.length - 1);
        let y = (H - hTot) / 2;
        return arr.map(n => { const o = { ...n, x, y, h: Math.max(2, n.value * scale) }; y += o.h + gap; return o; });
      };
      const L = layout(left, lx), R = layout(right, rx);
      const band = (x0, y0, h0, x1, y1, h1) => {
        const c = (x0 + x1) / 2;
        return `M${x0},${y0} C${c},${y0} ${c},${y1} ${x1},${y1} L${x1},${y1 + h1} C${c},${y1 + h1} ${c},${y0 + h0} ${x0},${y0 + h0} Z`;
      };
      const links = [], flows = [];
      let my = midY;
      L.forEach(n => {
        const g = grad(defs, nid('sk'), [[0, n.color || 'var(--cyan)', .55], [1, 'var(--sky)', .28]], 1, 0);
        const p = el('path', { d: band(n.x + nw, n.y, n.h, mx, my, n.h), style: `fill:${g}`, class: 'sk-link' }, s);
        links.push({ p, n, dir: 'in' });
        const f = el('path', { d: `M${n.x + nw},${n.y + n.h / 2} C${(n.x + nw + mx) / 2},${n.y + n.h / 2} ${(n.x + nw + mx) / 2},${my + n.h / 2} ${mx},${my + n.h / 2}`, style: `fill:none;stroke:#fff;stroke-opacity:.55;stroke-width:${Math.min(3, Math.max(1, n.h / 8))};stroke-dasharray:2 18;stroke-linecap:round;pointer-events:none` }, s);
        flows.push(f); my += n.h;
      });
      my = midY;
      R.forEach(n => {
        const col = n.color || 'var(--neg)';
        const g = grad(defs, nid('sk'), [[0, 'var(--sky)', .28], [1, col, .6]], 1, 0);
        const p = el('path', { d: band(mx + 18, my, n.h, n.x, n.y, n.h), style: `fill:${g}`, class: 'sk-link' }, s);
        links.push({ p, n, dir: 'out' });
        const f = el('path', { d: `M${mx + 18},${my + n.h / 2} C${(mx + 18 + n.x) / 2},${my + n.h / 2} ${(mx + 18 + n.x) / 2},${n.y + n.h / 2} ${n.x},${n.y + n.h / 2}`, style: `fill:none;stroke:#fff;stroke-opacity:.5;stroke-width:${Math.min(3, Math.max(1, n.h / 8))};stroke-dasharray:2 18;stroke-linecap:round;pointer-events:none` }, s);
        flows.push(f); my += n.h;
      });
      // nós
      el('rect', { x: mx, y: midY, width: 18, height: midH, rx: 5, style: 'fill:url(#' + (() => { const id = nid('mid'); grad(defs, id, [[0, 'var(--cyan)'], [1, 'var(--royal)']]); return id; })() + ')' }, s);
      const tCx = el('text', { x: mx + 9, y: midY - 8, 'text-anchor': 'middle', style: 'font-weight:700;fill:var(--text)' }, s); tCx.textContent = 'Caixa';
      // posição dos rótulos sem sobreposição (mín. 30px entre centros)
      const relax = arr => { const ys = arr.map(n => n.y + n.h / 2); for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + 34); const over = ys[ys.length - 1] - (H - 14); if (over > 0) for (let i = ys.length - 1; i >= 0; i--) { ys[i] -= over; if (i && ys[i] - ys[i - 1] >= 34) break; } arr.forEach((n, i) => { n.ly = ys[i]; }); };
      relax(L); relax(R);
      const label = (n, side) => {
        el('rect', { x: n.x, y: n.y, width: nw, height: n.h, rx: 3, style: `fill:${n.color || (side === 'l' ? 'var(--cyan)' : 'var(--neg)')}` }, s);
        if (W < 600) return;
        const tx = side === 'l' ? n.x - 8 : n.x + nw + 8, anchor = side === 'l' ? 'end' : 'start';
        const t = el('text', { x: tx, y: n.ly - 2, 'text-anchor': anchor, style: `fill:var(--text);font-weight:600;${n.result ? 'fill:var(--pos)' : ''}` }, s);
        t.textContent = n.name.length > 24 ? n.name.slice(0, 23) + '…' : n.name;
        el('text', { x: tx, y: n.ly + 12, 'text-anchor': anchor }, s).textContent = fmtK(n.value);
      };
      L.forEach(n => label(n, 'l')); R.forEach(n => label(n, 'r'));
      links.forEach(({ p, n, dir }) => {
        p.style.cursor = 'pointer'; p.style.transition = 'opacity .2s';
        p.addEventListener('pointerenter', () => links.forEach(o => { o.p.style.opacity = o.p === p ? 1 : .25; }));
        p.addEventListener('pointermove', e => showTip(`<div class="muted">${dir === 'in' ? 'Entrada' : n.result ? 'Sobra do mês' : 'Saída'}</div><b>${esc(n.name)}</b><div class="row"><span>${fmt(n.value)}</span><span class="muted">${(n.value / (dir === 'in' ? totalIn : totalIn) * 100).toFixed(1)}% da receita</span></div>`, e.clientX, e.clientY));
        p.addEventListener('pointerleave', () => { hideTip(); links.forEach(o => { o.p.style.opacity = 1; }); });
      });
      host.appendChild(s);
      if (first) {
        gsap.from(links.map(l => l.p), { opacity: 0, scaleX: 0, transformOrigin: '50% 50%', duration: .9 * D, stagger: .04, ease: 'power3.out' });
      }
      const loops = reduce ? [] : flows.map((f, i) => gsap.fromTo(f, { strokeDashoffset: 0 }, { strokeDashoffset: -200, duration: 4 + (i % 3), repeat: -1, ease: 'none' }));
      return () => loops.forEach(a => a.kill());
    });
  }

  // ---------- agenda radial do mês ----------
  function arc(cx, cy, r0, r1, a0, a1) {
    const p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const [x0, y0] = p(r1, a0), [x1, y1] = p(r1, a1), [x2, y2] = p(r0, a1), [x3, y3] = p(r0, a0);
    return `M${x0},${y0} A${r1},${r1} 0 ${large} 1 ${x1},${y1} L${x2},${y2} A${r0},${r0} 0 ${large} 0 ${x3},${y3} Z`;
  }
  function radialCalendar(host, { ym, dias, hojeDia, onPick }) {
    return responsive(host, (W, first) => {
      const S = Math.min(W, 380), cx = S / 2, cy = S / 2;
      const s = svg(S, S); s.style.margin = '0 auto';
      const n = dias.length, step = Math.PI * 2 / n, g = .012;
      const maxR = Math.max(1, ...dias.map(d => d.rec)), maxP = Math.max(1, ...dias.map(d => d.desp));
      const R = [S * .27, S * .345, S * .355, S * .43];
      el('circle', { cx, cy, r: S * .25, style: 'fill:var(--panel-hi);stroke:var(--line)' }, s);
      const segs = [];
      dias.forEach((d, i) => {
        const a0 = -Math.PI / 2 + i * step + g, a1 = a0 + step - g * 2;
        const wd = new Date(ym + '-' + String(i + 1).padStart(2, '0') + 'T12:00').getDay();
        const fim = wd === 0 || wd === 6;
        const grp = el('g', { style: 'cursor:pointer' }, s);
        el('path', { d: arc(cx, cy, R[2], R[3], a0, a1), style: `fill:var(--cyan);fill-opacity:${d.rec ? .18 + .82 * Math.sqrt(d.rec / maxR) : fim ? .03 : .07}` }, grp);
        el('path', { d: arc(cx, cy, R[0], R[1], a0, a1), style: `fill:var(--neg);fill-opacity:${d.desp ? .18 + .82 * Math.sqrt(d.desp / maxP) : fim ? .03 : .07}` }, grp);
        if (d.vencidos) el('circle', { cx: cx + (R[3] + 9) * Math.cos((a0 + a1) / 2), cy: cy + (R[3] + 9) * Math.sin((a0 + a1) / 2), r: 3, style: 'fill:var(--warn)' }, grp);
        if (i + 1 === hojeDia) el('path', { d: arc(cx, cy, R[0] - 4, R[3] + 4, a0 - .004, a1 + .004), style: 'fill:none;stroke:var(--text);stroke-width:1.5' }, grp);
        if ([0, 4, 9, 14, 19, 24, n - 1].includes(i)) {
          const am = (a0 + a1) / 2, rr = R[3] + 22;
          el('text', { x: cx + rr * Math.cos(am), y: cy + rr * Math.sin(am) + 4, 'text-anchor': 'middle', style: 'font-size:11px' }, s).textContent = i + 1;
        }
        grp.addEventListener('pointerenter', () => { segs.forEach(o => o.style.opacity = o === grp ? 1 : .45); center(d, i + 1); });
        grp.addEventListener('pointerleave', () => { segs.forEach(o => o.style.opacity = 1); center(null); });
        grp.addEventListener('click', () => onPick && onPick(i + 1));
        segs.push(grp);
      });
      const tTop = el('text', { x: cx, y: cy - 22, 'text-anchor': 'middle', style: 'font-size:11.5px;letter-spacing:.12em;text-transform:uppercase' }, s);
      const tA = el('text', { x: cx, y: cy + 2, 'text-anchor': 'middle', style: 'font-family:Lexend;font-size:19px;font-weight:600;fill:var(--cyan)' }, s);
      const tB = el('text', { x: cx, y: cy + 26, 'text-anchor': 'middle', style: 'font-family:Lexend;font-size:15px;font-weight:600;fill:var(--neg)' }, s);
      const totR = dias.reduce((a, d) => a + d.rec, 0), totP = dias.reduce((a, d) => a + d.desp, 0);
      function center(d, dia) {
        tTop.textContent = d ? `Dia ${dia} · ${d.n} ${d.n === 1 ? 'item' : 'itens'}` : 'No mês';
        tA.textContent = '+ ' + fmtK(d ? d.rec : totR);
        tB.textContent = '− ' + fmtK(d ? d.desp : totP);
      }
      center(null);
      host.appendChild(s);
      if (first) gsap.from(segs, { opacity: 0, scale: .7, transformOrigin: `${cx}px ${cy}px`, duration: .5 * D, stagger: .018, ease: 'back.out(2)' });
    });
  }

  // ---------- cascata (DRE) ----------
  function waterfall(host, steps) {
    return responsive(host, (W, first) => {
      const H = 270, P = { l: 10, r: 10, t: 28, b: 40 };
      const s = svg(W, H);
      let acc = 0; const bars = [];
      steps.forEach(st => {
        if (st.total) { bars.push({ ...st, from: 0, to: st.value }); acc = st.value; }
        else { bars.push({ ...st, from: acc, to: acc + st.value }); acc += st.value; }
      });
      const max = Math.max(...bars.map(b => Math.max(b.from, b.to))) * 1.08, min = Math.min(0, ...bars.map(b => Math.min(b.from, b.to)));
      const Y = v => P.t + (1 - (v - min) / (max - min)) * (H - P.t - P.b);
      const bw = (W - P.l - P.r) / bars.length;
      el('line', { x1: P.l, x2: W - P.r, y1: Y(0), y2: Y(0), style: 'stroke:var(--line2)' }, s);
      const rects = [];
      bars.forEach((b, i) => {
        const x = P.l + i * bw + bw * .18, w = bw * .64;
        const y0 = Y(Math.max(b.from, b.to)), h = Math.max(2, Math.abs(Y(b.from) - Y(b.to)));
        const col = b.total ? (b.value >= 0 ? 'var(--cyan)' : 'var(--neg)') : b.value >= 0 ? 'var(--pos)' : 'var(--neg)';
        const r = el('rect', { x, y: y0, width: w, height: h, rx: 6, style: `fill:${col};fill-opacity:${b.total ? 1 : .8}` }, s);
        r.style.transformOrigin = `${x + w / 2}px ${b.value >= 0 || b.total ? Y(b.from) : Y(b.from)}px`;
        rects.push(r);
        if (i < bars.length - 1) el('line', { x1: x + w, x2: x + bw, y1: Y(b.to), y2: Y(b.to), style: 'stroke:var(--line2)', 'stroke-dasharray': '3 3' }, s);
        el('text', { x: x + w / 2, y: y0 - 8, 'text-anchor': 'middle', style: 'font-family:Lexend;font-weight:600;fill:var(--text);font-size:11.5px' }, s).textContent = fmtK(b.total ? b.value : Math.abs(b.value)).replace('R$ ', '');
        const words = b.label.split(' ');
        const t = el('text', { x: x + w / 2, y: H - 22, 'text-anchor': 'middle', style: 'font-size:11.5px' }, s);
        if (W < 520 || words.length === 1) t.textContent = W < 520 ? b.short || b.label : b.label;
        else { t.textContent = words.slice(0, Math.ceil(words.length / 2)).join(' '); el('text', { x: x + w / 2, y: H - 8, 'text-anchor': 'middle', style: 'font-size:11.5px' }, s).textContent = words.slice(Math.ceil(words.length / 2)).join(' '); }
        r.addEventListener('pointermove', e => showTip(`<b>${esc(b.label)}</b><div>${fmt(b.total ? b.value : b.value)}</div>${b.pct != null ? `<div class="muted">${b.pct}</div>` : ''}`, e.clientX, e.clientY));
        r.addEventListener('pointerleave', hideTip);
      });
      host.appendChild(s);
      if (first) gsap.from(rects, { scaleY: 0, duration: .9 * D, stagger: .12, ease: 'power3.out' });
    });
  }

  // ---------- donut ----------
  function donut(host, parts, { title = 'Total', format = v => v } = {}) {
    return responsive(host, (W, first) => {
      const S = Math.min(W, 240), cx = S / 2, cy = S / 2, r1 = S / 2 - 6, r0 = r1 * .66;
      const s = svg(S, S); s.style.margin = '0 auto';
      const tot = parts.reduce((a, b) => a + b.value, 0);
      let a = -Math.PI / 2; const segs = [];
      const tT = el('text', { x: cx, y: cy - 6, 'text-anchor': 'middle', style: 'font-size:12px' }, s);
      const tV = el('text', { x: cx, y: cy + 20, 'text-anchor': 'middle', style: 'font-family:Lexend;font-size:24px;font-weight:600;fill:var(--text)' }, s);
      const center = p => { tT.textContent = p ? p.label : title; tV.textContent = p ? format(p.value) : format(tot); };
      parts.forEach(p => {
        const a1 = a + p.value / tot * Math.PI * 2;
        const path = el('path', { d: arc(cx, cy, r0, r1, a + .015, a1 - .015), style: `fill:${p.color};cursor:pointer` }, s);
        path.style.transformOrigin = `${cx}px ${cy}px`;
        path.addEventListener('pointerenter', () => { gsap.to(path, { scale: 1.05, duration: .3 }); center(p); });
        path.addEventListener('pointerleave', () => { gsap.to(path, { scale: 1, duration: .3 }); center(null); });
        segs.push(path); a = a1;
      });
      center(null);
      host.appendChild(s);
      if (first) gsap.from(segs, { rotation: -90, opacity: 0, duration: .9 * D, stagger: .1, ease: 'power3.out' });
    });
  }

  // ---------- barras horizontais ----------
  function hbars(host, rows, { format = fmtK, color = 'var(--cyan)' } = {}) {
    const max = Math.max(...rows.map(r => r.value), 1);
    host.innerHTML = rows.map(r => `
      <div style="display:grid;grid-template-columns:minmax(90px,140px) 1fr auto;gap:10px;align-items:center;margin:9px 0;font-size:13.5px">
        <span class="muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.label)}</span>
        <div style="height:10px;border-radius:6px;background:var(--panel-hi);overflow:hidden"><i class="hb" style="display:block;height:100%;width:${r.value / max * 100}%;border-radius:6px;background:${r.color || `linear-gradient(90deg, ${color}, var(--royal))`}"></i></div>
        <b class="num" style="font-size:13px">${format(r.value)}</b>
      </div>`).join('');
    gsap.from(host.querySelectorAll('.hb'), { width: 0, duration: 1 * D, stagger: .07, ease: 'power3.out' });
  }

  // ---------- funil com partículas ----------
  function funnel(host, stages) {
    return responsive(host, (W, first) => {
      const H = 220, cy = H / 2 + 8, maxH = H - 70;
      const s = svg(W, H); const defs = el('defs', {}, s);
      const max = Math.max(...stages.map(x => x.value), 1);
      const n = stages.length, sw = W / n;
      const hs = stages.map(x => Math.max(18, x.value / max * maxH));
      // contorno suave passando pelo centro de cada etapa
      const xs = [0, ...hs.map((_, i) => i * sw + sw / 2), W], hh = [hs[0], ...hs, hs[n - 1]];
      const g = grad(defs, nid('fn'), [[0, 'var(--cyan)', .6], [1, 'var(--royal)', .4]], 1, 0);
      const topP = xs.map((x0, i) => [x0, cy - hh[i] / 2]), botP = xs.map((x0, i) => [x0, cy + hh[i] / 2]).reverse();
      const shape = el('path', { d: smooth(topP) + ' L' + botP[0].join(',') + smooth(botP).slice(smooth(botP).indexOf(' ')) + ' Z', style: `fill:${g}` }, s);
      const hAtX = x0 => { for (let i = 0; i < xs.length - 1; i++) if (x0 <= xs[i + 1]) { const t = (x0 - xs[i]) / (xs[i + 1] - xs[i]), e = t * t * (3 - 2 * t); return hh[i] + (hh[i + 1] - hh[i]) * e; } return hh[hh.length - 1]; };
      stages.forEach((st, i) => {
        const x = i * sw + sw / 2;
        if (i) el('line', { x1: i * sw, x2: i * sw, y1: cy - maxH / 2 - 6, y2: cy + maxH / 2 + 6, style: 'stroke:var(--line);stroke-dasharray:2 4' }, s);
        el('text', { x, y: 16, 'text-anchor': 'middle', style: 'font-weight:600;fill:var(--muted);font-size:12px' }, s).textContent = st.label;
        el('text', { x, y: cy + 7, 'text-anchor': 'middle', style: 'font-family:Lexend;font-size:20px;font-weight:600;fill:#fff' }, s).textContent = st.value;
        if (i && stages[i - 1].value) el('text', { x: i * sw, y: H - 6, 'text-anchor': 'middle', style: 'font-size:11.5px' }, s).textContent = `${Math.round(st.value / stages[i - 1].value * 100)}%`;
      });
      host.appendChild(s);
      if (first) gsap.from(shape, { scaleX: 0, transformOrigin: '0 50%', duration: 1.2 * D, ease: 'power3.inOut' });
      if (reduce) return;
      const parts = [];
      for (let k = 0; k < 34; k++) {
        const c = el('circle', { r: 1.6 + Math.random() * 1.6, style: 'fill:#fff;fill-opacity:.85;pointer-events:none' }, s);
        const o = { x: 0, j: Math.random() - .5 };
        const stop = (() => { let i = 0; while (i < n - 1 && Math.random() < (stages[i + 1].value / (stages[i].value || 1))) i++; return (i + 1) * sw - 6; })();
        parts.push(gsap.to(o, { x: stop, duration: (stop / W) * 7, ease: 'none', repeat: -1, delay: Math.random() * 7,
          onUpdate() { c.setAttribute('cx', o.x); c.setAttribute('cy', cy + o.j * hAtX(o.x) * .8); c.setAttribute('opacity', Math.min(1, (stop - o.x) / 30)); } }));
      }
      return () => parts.forEach(a => a.kill());
    });
  }

  // ---------- radar polar de créditos ----------
  function polar(host, items, { onPick } = {}) {
    return responsive(host, (W, first) => {
      const S = Math.min(W - 120, 360), cx = S / 2, cy = S / 2, R = S / 2 - 30;
      const s = svg(S, S); s.style.margin = '0 auto'; s.style.overflow = 'visible'; const defs = el('defs', {}, s);
      const max = Math.max(...items.map(i => i.value), 1), n = items.length, step = Math.PI * 2 / n;
      [.25, .5, .75, 1].forEach(k => el('circle', { cx, cy, r: R * k, style: 'fill:none;stroke:var(--line);stroke-dasharray:2 4' }, s));
      const colors = ['var(--cyan)', 'var(--royal)', 'var(--violet)', 'var(--pos)', 'var(--sky)', 'var(--warn)'];
      const wedges = [];
      items.forEach((it, i) => {
        const a0 = -Math.PI / 2 + i * step + .03, a1 = a0 + step - .06;
        const r = Math.max(10, Math.sqrt(it.value / max) * R);
        const gid = nid('pl'); const rg = el('radialGradient', { id: gid, cx, cy, r: R, gradientUnits: 'userSpaceOnUse' }, defs);
        el('stop', { offset: 0, style: `stop-color:${colors[i % 6]};stop-opacity:.15` }, rg); el('stop', { offset: 1, style: `stop-color:${colors[i % 6]};stop-opacity:.95` }, rg);
        const p = el('path', { d: arc(cx, cy, 6, r, a0, a1), style: `fill:url(#${gid});cursor:pointer;stroke:${colors[i % 6]};stroke-width:1` }, s);
        p.style.transformOrigin = `${cx}px ${cy}px`;
        const am = (a0 + a1) / 2, lr = R + 20;
        const t = el('text', { x: cx + lr * Math.cos(am), y: cy + lr * Math.sin(am), 'text-anchor': Math.abs(Math.cos(am)) < .3 ? 'middle' : Math.cos(am) > 0 ? 'start' : 'end', style: 'font-size:11.5px;font-weight:600' }, s);
        t.textContent = it.label;
        p.addEventListener('pointerenter', () => gsap.to(p, { scale: 1.06, duration: .25 }));
        p.addEventListener('pointermove', e => showTip(`<b>${esc(it.label)}</b><div class="row"><span>Mapeado</span><b>${fmt(it.value)}</b></div><div class="row"><span>Créditos</span><b>${it.n}</b></div>`, e.clientX, e.clientY));
        p.addEventListener('pointerleave', () => { gsap.to(p, { scale: 1, duration: .25 }); hideTip(); });
        if (onPick) p.addEventListener('click', () => onPick(it));
        wedges.push(p);
      });
      host.appendChild(s);
      if (first) gsap.from(wedges, { scale: 0, duration: 1 * D, stagger: .08, ease: 'elastic.out(1,.7)' });
    });
  }

  // ---------- faixa de prescrição (60 meses) ----------
  function prescricao(host, { cells, limite }) {
    return responsive(host, (W, first) => {
      // uma linha por ano, uma coluna por mês
      const anos = [...new Set(cells.map(c => c.ano))];
      const lw = 40, gap = 4, cw = (W - lw - gap * 11) / 12, ch = Math.min(28, Math.max(16, cw * .6));
      const H = anos.length * (ch + gap) + 20;
      const s = svg(W, H);
      const max = Math.max(...cells.map(c => c.valor), 1);
      const rects = [];
      'JFMAMJJASOND'.split('').forEach((m, i) => el('text', { x: lw + i * (cw + gap) + cw / 2, y: H - 4, 'text-anchor': 'middle', style: 'font-size:10.5px' }, s).textContent = m);
      anos.forEach((a, r) => el('text', { x: 0, y: r * (ch + gap) + ch / 2 + 4, style: 'font-size:11.5px;font-weight:600' }, s).textContent = a);
      cells.forEach(c => {
        const x = lw + (c.mes - 1) * (cw + gap), y = anos.indexOf(c.ano) * (ch + gap);
        const urgent = c.restam <= limite && c.valor > 0;
        const op = c.valor ? .15 + .85 * Math.sqrt(c.valor / max) : .05;
        const rc = el('rect', { x, y, width: cw, height: ch, rx: 5, style: `fill:${urgent ? 'var(--warn)' : 'var(--cyan)'};fill-opacity:${op};${urgent ? 'stroke:var(--warn);stroke-width:1.2' : ''}` }, s);
        rc.addEventListener('pointermove', e => showTip(`<b>Competência ${esc(c.label)}</b><div class="row"><span>Crédito mapeado</span><b>${fmt(c.valor)}</b></div><div class="row"><span>Prescreve em</span><b class="${urgent ? 'warn-t' : ''}">${c.restam} ${c.restam === 1 ? 'mês' : 'meses'}</b></div>`, e.clientX, e.clientY));
        rc.addEventListener('pointerleave', hideTip);
        rects.push(rc);
      });
      host.appendChild(s);
      if (first) gsap.from(rects, { opacity: 0, y: 8, duration: .4 * D, stagger: .01 });
    });
  }

  // ---------- treemap (squarified) ----------
  function treemap(host, items, { onPick } = {}) {
    return responsive(host, (W, first) => {
      const H = 230; const tot = items.reduce((a, b) => a + b.value, 0) || 1;
      const data = items.filter(i => i.value > 0).sort((a, b) => b.value - a.value).map(i => ({ ...i, area: i.value / tot * W * H }));
      const out = [];
      const worst = (row, w) => { const s = row.reduce((a, b) => a + b.area, 0), mx = Math.max(...row.map(r => r.area)), mn = Math.min(...row.map(r => r.area)); return Math.max(w * w * mx / (s * s), s * s / (w * w * mn)); };
      let rect = { x: 0, y: 0, w: W, h: H }, rest = [...data];
      while (rest.length) {
        const side = Math.min(rect.w, rect.h); let row = [rest[0]], k = 1;
        while (k < rest.length && worst([...row, rest[k]], side) <= worst(row, side)) { row.push(rest[k]); k++; }
        rest = rest.slice(k);
        const s = row.reduce((a, b) => a + b.area, 0);
        if (rect.w >= rect.h) { const cw = s / rect.h; let y = rect.y; row.forEach(r => { const h = r.area / cw; out.push({ ...r, x: rect.x, y, w: cw, h }); y += h; }); rect = { x: rect.x + cw, y: rect.y, w: rect.w - cw, h: rect.h }; }
        else { const chh = s / rect.w; let x = rect.x; row.forEach(r => { const w = r.area / chh; out.push({ ...r, x, y: rect.y, w, h: chh }); x += w; }); rect = { x: rect.x, y: rect.y + chh, w: rect.w, h: rect.h - chh }; }
      }
      host.style.position = 'relative'; host.style.height = H + 'px';
      const cols = ['#FF6B7A', '#F4B400', '#8B7CF6', '#249EE2', '#2858E8', '#00AEEF', '#2DD4A4', '#135C7B', '#E879F9', '#94A3B8'];
      const nodes = out.map((r, i) => {
        const d = document.createElement('div');
        d.style.cssText = `position:absolute;left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;padding:2px;cursor:pointer`;
        d.innerHTML = `<div style="height:100%;border-radius:10px;padding:8px 10px;overflow:hidden;background:linear-gradient(140deg, ${cols[i % cols.length]}cc, ${cols[i % cols.length]}55);color:#fff">
          ${r.w > 70 && r.h > 38 ? `<div style="font-weight:700;font-size:13px;line-height:1.2;text-shadow:0 1px 2px #0005">${esc(r.label)}</div><div class="num" style="font-size:12.5px;opacity:.9">${fmtK(r.value)} · ${(r.value / tot * 100).toFixed(0)}%</div>` : ''}</div>`;
        d.addEventListener('pointermove', e => showTip(`<b>${esc(r.label)}</b><div class="row"><span>${fmt(r.value)}</span><span class="muted">${(r.value / tot * 100).toFixed(1)}%</span></div>`, e.clientX, e.clientY));
        d.addEventListener('pointerleave', hideTip);
        if (onPick) d.addEventListener('click', () => onPick(r));
        host.appendChild(d); return d;
      });
      if (first) gsap.from(nodes, { scale: .6, opacity: 0, duration: .6 * D, stagger: .05, ease: 'back.out(1.6)' });
    });
  }


  // ---------- anel de progresso ----------
  // anel(host, { valor, total, cor, rotulo, tamanho })
  function anel(host, { valor, total = 100, cor = 'var(--cyan)', rotulo = '', tamanho = 128 }) {
    const p = total ? Math.max(0, Math.min(1, valor / total)) : 0, S = tamanho, r = S / 2 - 9, C2 = 2 * Math.PI * r;
    const s = svg(S, S); s.style.display = 'block'; s.style.margin = '0 auto';
    const defs = el('defs', {}, s), gid = nid('an');
    const g = el('linearGradient', { id: gid, x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
    el('stop', { offset: 0, style: `stop-color:${cor}` }, g); el('stop', { offset: 1, style: 'stop-color:var(--royal)' }, g);
    el('circle', { cx: S / 2, cy: S / 2, r, style: 'fill:none;stroke:var(--panel-hi);stroke-width:12' }, s);
    const arco = el('circle', { cx: S / 2, cy: S / 2, r, transform: `rotate(-90 ${S / 2} ${S / 2})`, style: `fill:none;stroke:url(#${gid});stroke-width:12;stroke-linecap:round;stroke-dasharray:${C2};stroke-dashoffset:${C2}` }, s);
    const t = el('text', { x: S / 2, y: S / 2 + 7, 'text-anchor': 'middle', style: `font-family:Lexend;font-weight:600;font-size:${S / 5.5}px;fill:var(--text)` }, s);
    host.innerHTML = ''; host.appendChild(s);
    if (rotulo) { const d = document.createElement('div'); d.className = 'faint'; d.style.cssText = 'text-align:center;font-size:12.5px;margin-top:6px'; d.textContent = rotulo; host.appendChild(d); }
    const o = { v: 0 };
    gsap.to(o, { v: p, duration: 1.4 * D, ease: 'power3.out', onUpdate() { arco.style.strokeDashoffset = C2 * (1 - o.v); t.textContent = Math.round(o.v * 100) + '%'; } });
  }

  // ---------- barra empilhada ----------
  // empilhada(host, [{ label, value, color }]) — ex.: recebido / a vencer / vencido
  function empilhada(host, partes, { legenda = true } = {}) {
    const tot = partes.reduce((a, b) => a + b.value, 0) || 1;
    host.innerHTML = `<div class="k-stack">${partes.filter(p => p.value).map((p, i) => `<i data-i="${i}" style="flex:${p.value};background:${p.color}"></i>`).join('')}</div>` +
      (legenda ? `<div class="legend" style="margin-top:10px">${partes.map(p => `<span><i style="background:${p.color}"></i>${esc(p.label)} <b class="num">${(p.value / tot * 100).toFixed(0)}%</b></span>`).join('')}</div>` : '');
    host.querySelectorAll('.k-stack i').forEach(i => {
      const p = partes[+i.dataset.i];
      i.addEventListener('pointermove', e => showTip(`<b>${esc(p.label)}</b><div>${fmt(p.value)} · ${(p.value / tot * 100).toFixed(1)}%</div>`, e.clientX, e.clientY));
      i.addEventListener('pointerleave', hideTip);
    });
    gsap.from(host.querySelectorAll('.k-stack i'), { scaleX: 0, transformOrigin: 'left', duration: .8 * D, stagger: .1, ease: 'power3.out' });
  }

  // ---------- colunas (empilhadas ou lado a lado) ----------
  // colunas(host, { labels, series: [{ name, values, color }], empilhar })
  function colunas(host, { labels, series, empilhar = true, formato = fmtK }) {
    return responsive(host, (W, first) => {
      const H = 240, P = { l: 48, r: 8, t: 12, b: 28 };
      const s = svg(W, H);
      const totais = labels.map((_, i) => empilhar ? series.reduce((a, se) => a + se.values[i], 0) : Math.max(...series.map(se => se.values[i])));
      const max = Math.max(...totais, 1) * 1.1;
      const Y = v => P.t + (1 - v / max) * (H - P.t - P.b), cw = (W - P.l - P.r) / labels.length;
      for (let k = 0; k <= 3; k++) { const v = max * k / 3; el('line', { x1: P.l, x2: W - P.r, y1: Y(v), y2: Y(v), class: 'gridl', 'stroke-dasharray': '2 4' }, s); el('text', { x: P.l - 8, y: Y(v) + 4, 'text-anchor': 'end' }, s).textContent = String(formato(v)).replace(/^R\$ /, ''); }
      const barras = [];
      labels.forEach((l, i) => {
        const x0 = P.l + i * cw, bw = Math.min(34, cw * .62);
        let base = 0;
        const g = el('g', { style: 'cursor:pointer' }, s);
        series.forEach((se, k) => {
          const v = se.values[i], w = empilhar ? bw : bw / series.length;
          const x = empilhar ? x0 + (cw - bw) / 2 : x0 + (cw - bw) / 2 + k * w;
          const y0 = empilhar ? base : 0;
          const r = el('rect', { x, y: Y(y0 + v), width: Math.max(1, w - (empilhar ? 0 : 2)), height: Math.max(0, Y(y0) - Y(y0 + v)), rx: empilhar ? 2 : 4, style: `fill:${se.color}` }, g);
          r.style.transformOrigin = `${x}px ${Y(0)}px`; barras.push(r);
          if (empilhar) base += v;
        });
        if (labels.length <= 14 || i % 2 === 0) el('text', { x: x0 + cw / 2, y: H - 8, 'text-anchor': 'middle' }, s).textContent = l;
        g.addEventListener('pointermove', e => showTip(`<div class="muted" style="margin-bottom:4px">${esc(l)}</div>${series.map(se => `<div class="row"><span><i class="dot" style="background:${se.color}"></i> ${esc(se.name)}</span><b>${formato(se.values[i])}</b></div>`).join('')}`, e.clientX, e.clientY));
        g.addEventListener('pointerleave', hideTip);
      });
      host.appendChild(s);
      if (first) gsap.from(barras, { scaleY: 0, duration: .8 * D, stagger: .02, ease: 'power3.out' });
    });
  }

  // ---------- régua com faixas ----------
  // regua(host, { faixas: [limites], pontos: [{ label, valor, cor }], alerta: 0.12 })
  // cada ponto fica na posição do valor; os que estão a menos de "alerta" do próximo limite ganham um anel amarelo
  function regua(host, { faixas, pontos, alerta = .12, formato = fmtK }) {
    return responsive(host, (W, first) => {
      const H = 120, P = { l: 10, r: 10 }, max = faixas[faixas.length - 1];
      // escala de raiz: as primeiras faixas (estreitas) ficam legíveis
      const X = v => P.l + Math.sqrt(Math.min(1, Math.max(0, v) / max)) * (W - P.l - P.r), cy = 52;
      const s = svg(W, H);
      faixas.forEach((lim, i) => {
        const x0 = X(i ? faixas[i - 1] : 0), x1 = X(lim);
        el('rect', { x: x0 + 1, y: cy - 22, width: Math.max(1, x1 - x0 - 2), height: 44, rx: 8, style: `fill:var(--cyan);fill-opacity:${.04 + i * .025}` }, s);
        if (x1 - x0 > 46) el('text', { x: (x0 + x1) / 2, y: 18, 'text-anchor': 'middle', style: 'font-size:11px;font-weight:600' }, s).textContent = `Faixa ${i + 1}`;
        if (x1 - x0 > 30 || i === faixas.length - 1) el('text', { x: x1, y: H - 10, 'text-anchor': i === faixas.length - 1 ? 'end' : 'middle', style: 'font-size:10.5px' }, s).textContent = String(formato(lim)).replace(/^R\$ /, '');
      });
      const dots = [];
      pontos.forEach((p, k) => {
        const fi = faixas.findIndex(l => p.valor <= l), lim = faixas[fi === -1 ? faixas.length - 1 : fi];
        const perto = fi >= 0 && fi < faixas.length - 1 && (lim - p.valor) / lim < alerta;
        const y = cy + ((k * 37) % 30 - 15);
        const g = el('g', { style: 'cursor:pointer' }, s);
        if (perto) el('circle', { cx: X(p.valor), cy: y, r: 9, style: 'fill:none;stroke:var(--warn);stroke-width:2' }, g);
        el('circle', { cx: X(p.valor), cy: y, r: 5, style: `fill:${p.cor || 'var(--cyan)'};stroke:var(--panel-solid);stroke-width:1.5` }, g);
        g.addEventListener('pointermove', e => showTip(`<b>${esc(p.label)}</b><div>${fmt(p.valor)} · faixa ${fi + 1}</div>${perto ? '<div class="warn-t">perto do próximo limite</div>' : ''}`, e.clientX, e.clientY));
        g.addEventListener('pointerleave', hideTip);
        dots.push(g);
      });
      host.appendChild(s);
      if (first) gsap.from(dots, { opacity: 0, y: -14, duration: .5 * D, stagger: .03, ease: 'back.out(2)' });
    });
  }

  // ---------- trilha de meta com marcos ----------
  // trilha(host, { atual, marcos: [{ valor, rotulo, sub }] })
  function trilha(host, { atual, marcos, cor = 'linear-gradient(90deg,var(--cyan),var(--royal))' }) {
    const ini = marcos[0].valor, fim = marcos[marcos.length - 1].valor, pc = v => Math.max(0, Math.min(100, (v - ini) / (fim - ini) * 100));
    host.innerHTML = `<div class="k-trail"><div class="k-trail-bar"><i style="width:${pc(atual)}%;background:${cor}"></i><b class="k-trail-dot" style="left:${pc(atual)}%"></b></div>
      ${marcos.map(m => `<div class="k-trail-m" style="left:${pc(m.valor)}%"><span></span><b class="num">${esc(m.valor)}</b><small>${esc(m.rotulo || '')}</small>${m.sub ? `<small class="faint">${esc(m.sub)}</small>` : ''}</div>`).join('')}</div>`;
    gsap.from(host.querySelector('.k-trail-bar i'), { width: 0, duration: 1.2 * D, ease: 'power3.out' });
    gsap.from(host.querySelector('.k-trail-dot'), { left: 0, duration: 1.2 * D, ease: 'power3.out' });
  }

  // ---------- cronômetro em anel ----------
  // cronometro(el, { desde: Date.now() - ms, alertas: [5, 10] (minutos), tamanho }) → devolve stop()
  function cronometro(host, { desde, alertas = [5, 10], tamanho = 64 }) {
    host.innerHTML = `<div class="k-timer" style="--sz:${tamanho}px"><span class="num"></span></div>`;
    const t = host.firstElementChild, txt = t.firstElementChild;
    const tick = () => {
      const seg = Math.max(0, Math.floor((Date.now() - desde) / 1000)), min = seg / 60;
      const cor = min < alertas[0] ? 'var(--pos)' : min < alertas[1] ? 'var(--warn)' : 'var(--neg)';
      t.style.setProperty('--p', Math.min(1, min / alertas[1]) * 360 + 'deg'); t.style.setProperty('--c', cor);
      txt.textContent = min >= 60 ? `${Math.floor(min / 60)}h${String(Math.floor(min % 60)).padStart(2, '0')}` : `${String(Math.floor(min)).padStart(2, '0')}:${String(seg % 60).padStart(2, '0')}`;
    };
    tick(); const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }

  return { spark, flow, sankey, radialCalendar, waterfall, donut, hbars, funnel, polar, prescricao, calor: prescricao, treemap, anel, empilhada, colunas, regua, trilha, cronometro, responsive, formato, showTip, hideTip, fmt: v => fmt(v), fmtK: v => fmtK(v), esc, css };
})();
