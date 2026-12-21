/* Kit visual · interface: animações, componentes e micro-interações.
   Precisa de GSAP (com Flip e Draggable registrados) e, opcionalmente, do Motion (molas).
   Tudo fica em window.KitUI. Veja o LEIA-ME para exemplos de uso. */
window.KitUI = (() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const M = window.Motion;
  if (window.Flip && window.Draggable) gsap.registerPlugin(Flip, Draggable);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- ícones de traço (24x24) ----------
  const I = {
    dash: '<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    users: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7M16 4.1a4 4 0 0 1 0 7.8M22 21c0-3-1.8-5.6-4.5-6.6"/>',
    funnel: '<path d="M3 4h18l-7 8v6l-4 2v-8z"/>',
    coin: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2s1 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.4 0-2.6-.6-3-1.6M12 6v2m0 8v2"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>',
    spark: '<path d="M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z"/>',
    home: '<path d="M3 11l9-8 9 8M5 10v10h14V10"/>',
    cube: '<path d="M12 2l9 5v10l-9 5-9-5V7z"/><path d="M12 22V12M21 7l-9 5-9-5"/>',
    wave: '<path d="M3 17l6-6 4 4 8-8M14 7h7v7"/>',
    alert: '<path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M8.5 15l2 2 4-4"/>',
    card: '<rect x="2.5" y="6" width="19" height="13" rx="2"/><path d="M2.5 10h19"/><path d="M6 15h4"/>',
    chart: '<path d="M3 3v18h18"/><path d="M7 15l4-4 3 3 5-6"/>',
    doc: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    chat: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8 11h8M8 14h5"/>',
  };
  const icon = (n, cls = '') => `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true">${I[n] || ''}</svg>`;
  // marca genérica (dois traços). Troque pelo seu logo.
  const marca = (c1 = 'var(--petrol)', c2 = 'var(--sky)') => `<svg class="mark" viewBox="0 0 40 50" aria-hidden="true"><path d="M3 4v26l6 7M3 4l20 24-11 13 8 8" fill="none" style="stroke:${c1}" stroke-width="4.2"/><path d="M37 4v26L20 49M37 4 25 18.5" fill="none" style="stroke:${c2}" stroke-width="4.2"/></svg>`;

  // ---------- números que contam ----------
  // <b data-count="51640" data-fmt="brl|k|pct|n">0</b>
  function contar(root = document) {
    $$('[data-count]', root).forEach(e => {
      const alvo = +e.dataset.count, f = e.dataset.fmt;
      const out = v => f === 'brl' ? KitCharts.fmt(v) : f === 'k' ? KitCharts.fmtK(v) : f === 'pct' ? v.toFixed(1).replace('.', ',') + '%' : Math.round(v).toLocaleString('pt-BR');
      if (reduce) { e.textContent = out(alvo); return; }
      const o = { v: 0 }; gsap.to(o, { v: alvo, duration: 1.6, ease: 'power3.out', onUpdate: () => { e.textContent = out(o.v); } });
    });
  }
  // <div data-spark="[1,2,3]" data-color="var(--cyan)"></div>
  const sparks = (root = document) => $$('[data-spark]', root).forEach(e => { if (!e.childElementCount) KitCharts.spark(e, JSON.parse(e.dataset.spark), e.dataset.color); });

  // ---------- controle segmentado com pílula que desliza ----------
  // <div class="seg"><button class="on" data-v="a">A</button>…</div>
  function posPilula(seg, anim) {
    let pill = $('.seg-pill', seg);
    if (!pill) { pill = document.createElement('i'); pill.className = 'seg-pill'; seg.prepend(pill); }
    const on = $('button.on', seg); if (!on) return;
    const p = { left: on.offsetLeft, width: on.offsetWidth };
    anim ? gsap.to(pill, { ...p, duration: .45, ease: 'power3.out' }) : gsap.set(pill, p);
  }
  function seg(el, onChange) {
    posPilula(el);
    el.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      $$('button', el).forEach(x => x.classList.toggle('on', x === b)); posPilula(el, true); onChange && onChange(b.dataset.v);
    });
  }

  // ---------- botões que afundam ao clicar (mola) ----------
  function prensar(root = document) {
    if (!M) return;
    $$('.btn', root).forEach(b => {
      if (b._press) return; b._press = true;
      M.press(b, el => { M.animate(el, { scale: .95 }, { type: 'spring', stiffness: 600, damping: 30 }); return () => M.animate(el, { scale: 1 }, { type: 'spring', stiffness: 500, damping: 18 }); });
    });
  }

  // ---------- luz que segue o cursor (cards, módulos, farol) ----------
  let luzLigada = false;
  function luzCursor(sel = '.card, .mod, .k-farol') {
    if (luzLigada) return; luzLigada = true;
    document.addEventListener('pointermove', e => {
      const c = e.target.closest?.(sel); if (!c) return;
      const r = c.getBoundingClientRect(); c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  // ---------- inclinação 3D que segue o mouse (Motion) ----------
  function inclinar(els, { grau = 12 } = {}) {
    if (!M || reduce) return;
    (Array.isArray(els) ? els : $$(els)).forEach(card => {
      card.style.transformStyle = 'preserve-3d';
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        M.animate(card, { rotateY: x * grau, rotateX: -y * grau * .8, scale: 1.02 }, { type: 'spring', stiffness: 260, damping: 22 });
      });
      card.addEventListener('pointerleave', () => M.animate(card, { rotateY: 0, rotateX: 0, scale: 1 }, { type: 'spring', stiffness: 200, damping: 18 }));
    });
  }

  // ---------- entrada em cascata ----------
  function entrar(els, opt = {}) {
    if (reduce) return;
    gsap.from(typeof els === 'string' ? $$(els) : els, { y: 26, opacity: 0, duration: .7, stagger: .05, ease: 'power3.out', clearProps: 'transform,opacity', ...opt });
  }
  // aparece ao rolar até o elemento
  function aoVer(els, fn, { margem = '0px 0px -10% 0px' } = {}) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }), { rootMargin: margem });
    // aceita seletor, elemento ou lista de seletores/elementos
    const lista = typeof els === 'string' ? $$(els) : els instanceof Element ? [els] : [...els].flatMap(x => typeof x === 'string' ? $$(x) : x ? [x] : []);
    lista.forEach(e => io.observe(e));
    return () => io.disconnect();
  }

  // tudo de uma vez num pedaço de tela
  function hidratar(root = document) { contar(root); sparks(root); $$('.seg', root).forEach(s => posPilula(s)); prensar(root); }

  // ---------- abertura (login) ----------
  // abertura({ marca: '.brand', palavras: '.split', resto: '.hero p, .hero-stat', cartao: '.login-card' })
  function abertura(sel) {
    if (reduce) return gsap.timeline();
    return gsap.timeline()
      .from(sel.marca, { y: -20, opacity: 0, duration: .6 })
      .from(sel.palavras, { yPercent: 60, opacity: 0, rotateX: -50, duration: .9, stagger: .12, ease: 'power4.out' }, '-=.3')
      .from(sel.resto, { y: 20, opacity: 0, duration: .6, stagger: .08 }, '-=.5')
      .from(sel.cartao, { x: 40, opacity: 0, duration: .8, ease: 'power3.out' }, .2);
  }
  // treme (erro de senha, campo inválido)
  const tremer = el => gsap.fromTo(el, { x: -10 }, { x: 0, duration: .5, ease: 'elastic.out(1,.3)' });

  // ---------- tema claro/escuro ----------
  const tema = {
    claro() { const t = document.documentElement.dataset.theme; return t ? t === 'light' : matchMedia('(prefers-color-scheme: light)').matches; },
    alternar() { const nx = this.claro() ? 'dark' : 'light'; document.documentElement.dataset.theme = nx; try { localStorage.setItem('kit-tema', nx); } catch (e) { /* ignora */ } window.Kit3D?.Globe.theme(); return nx; },
    restaurar() { try { const t = localStorage.getItem('kit-tema'); if (t) document.documentElement.dataset.theme = t; } catch (e) { /* ignora */ } },
  };

  // ---------- indicador que desliza no menu ----------
  // <nav class="nav"><i class="nav-glow"></i><a class="on">…</a>…</nav>
  function navGlow(nav, anim = true) {
    const on = $('a.on', nav), glow = $('.nav-glow', nav);
    if (on && glow) gsap.to(glow, { y: on.offsetTop, height: on.offsetHeight, duration: anim ? .5 : 0, ease: 'power3.out' });
  }

  // ---------- aviso (toast) ----------
  function toast(msg, ic = 'check') {
    let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.appendChild(box); }
    const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `${icon(ic)}<span>${msg}</span>`; box.appendChild(t);
    M ? M.animate(t, { opacity: [0, 1], x: [40, 0] }, { type: 'spring', bounce: .35, duration: .6 }) : gsap.from(t, { x: 40, opacity: 0 });
    setTimeout(() => gsap.to(t, { opacity: 0, x: 30, duration: .3, onComplete: () => t.remove() }), 3200);
  }

  // ---------- janela (modal) com mola ----------
  // modal({ title, sub, body, actions: [{ label, cls, submit, onClick({ close, form, data }) }], onOpen })
  function modal({ title, sub = '', body = '', actions = [{ label: 'Fechar', cls: 'ghost' }], onOpen }) {
    const ov = document.createElement('div'); ov.className = 'overlay';
    ov.innerHTML = `<form class="modal" novalidate><h2>${title}</h2>${sub ? `<p class="msub">${sub}</p>` : '<div style="height:14px"></div>'}<div>${body}</div><div class="modal-actions"></div></form>`;
    const form = $('form', ov), acts = $('.modal-actions', ov);
    const fechaEsc = e => { if (e.key === 'Escape') close(); };
    const close = () => { document.removeEventListener('keydown', fechaEsc); gsap.to(ov, { opacity: 0, duration: .2, onComplete: () => ov.remove() }); };
    actions.forEach(a => {
      const b = document.createElement('button'); b.type = a.submit ? 'submit' : 'button'; b.className = `btn ${a.cls || ''}`; b.innerHTML = a.label;
      if (!a.submit) b.addEventListener('click', () => (a.onClick ? a.onClick({ close, form }) : close()));
      acts.appendChild(b);
    });
    form.addEventListener('submit', e => { e.preventDefault(); actions.find(x => x.submit)?.onClick({ close, form, data: Object.fromEntries(new FormData(form)) }); });
    ov.addEventListener('pointerdown', e => { if (e.target === ov) close(); });
    document.addEventListener('keydown', fechaEsc);
    document.body.appendChild(ov);
    gsap.from(ov, { opacity: 0, duration: .2 });
    M ? M.animate(form, { opacity: [0, 1], scale: [.94, 1], y: [24, 0] }, { type: 'spring', bounce: .28, duration: .55 }) : gsap.from(form, { scale: .94, opacity: 0 });
    prensar(ov); onOpen && onOpen({ form, close });
    return { close, form };
  }

  // ---------- gaveta lateral ----------
  function gaveta({ title, body = '' }) {
    const bg = document.createElement('div'); bg.className = 'k-drawer-bg';
    const d = document.createElement('aside'); d.className = 'k-drawer';
    d.innerHTML = `<div class="card-h"><h3 style="font-size:19px">${title}</h3><div class="grow"></div><button class="btn icon ghost" data-fechar title="Fechar">${icon('x')}</button></div>${body}`;
    document.body.append(bg, d);
    const close = () => { gsap.to(d, { x: '100%', duration: .35, ease: 'power3.in' }); gsap.to(bg, { opacity: 0, duration: .3, onComplete: () => { bg.remove(); d.remove(); } }); };
    bg.addEventListener('click', close); $('[data-fechar]', d).addEventListener('click', close);
    gsap.from(bg, { opacity: 0, duration: .25 }); gsap.from(d, { x: '100%', duration: .5, ease: 'power3.out' });
    prensar(d);
    return { close, el: d };
  }

  // ---------- busca global (Ctrl K) ----------
  // paleta(() => [{ g: 'Grupo', t: 'Título', ic: 'dash', k: 'detalhe', run() {} }]) — liga o atalho e devolve abrir()
  function paleta(itensFn) {
    const abrir = () => {
      if ($('.cmdk')) return;
      const items = itensFn();
      const ov = document.createElement('div'); ov.className = 'overlay';
      ov.innerHTML = `<div class="cmdk"><input placeholder="Buscar…" aria-label="Buscar"><div class="res"></div></div>`;
      document.body.appendChild(ov);
      const inp = $('input', ov), res = $('.res', ov); let sel = 0, vis = [];
      const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
      const draw = () => {
        const q = norm(inp.value.trim()); vis = items.filter(i => !q || norm(i.t + ' ' + (i.k || '')).includes(q)).slice(0, 40);
        sel = Math.min(sel, Math.max(0, vis.length - 1)); let g = '';
        res.innerHTML = vis.map((i, n) => { const h = i.g !== g ? `<div class="grp">${esc(i.g)}</div>` : ''; g = i.g; return `${h}<div class="it ${n === sel ? 'on' : ''}" data-n="${n}">${icon(i.ic)}<span>${esc(i.t)}</span><span class="k">${esc(i.k || '')}</span></div>`; }).join('') || '<div class="empty">Nada encontrado.</div>';
      };
      const close = () => gsap.to(ov, { opacity: 0, duration: .15, onComplete: () => ov.remove() });
      const run = n => { const it = vis[n]; if (it) { close(); it.run && it.run(); } };
      inp.addEventListener('input', () => { sel = 0; draw(); });
      inp.addEventListener('keydown', e => {
        if (e.key === 'ArrowDown') { sel = Math.min(vis.length - 1, sel + 1); draw(); e.preventDefault(); }
        else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
        else if (e.key === 'Enter') run(sel); else if (e.key === 'Escape') close();
        $('.it.on', res)?.scrollIntoView({ block: 'nearest' });
      });
      res.addEventListener('click', e => { const it = e.target.closest('.it'); if (it) run(+it.dataset.n); });
      ov.addEventListener('pointerdown', e => { if (e.target === ov) close(); });
      draw(); inp.focus();
      gsap.from(ov, { opacity: 0, duration: .15 });
      M && M.animate($('.cmdk', ov), { opacity: [0, 1], y: [-20, 0], scale: [.97, 1] }, { type: 'spring', bounce: .3, duration: .45 });
    };
    document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); abrir(); } });
    return abrir;
  }

  // ---------- quadro arrastável (kanban) ----------
  // kanban(raiz, { aoMover(card, colunaDe, colunaPara) → false para cancelar, aoClicar(card) })
  // estrutura: .kanban > .kcol[data-col] > .kbody > .kcard
  function kanban(raiz, { aoMover, aoClicar } = {}) {
    const colAt = (x, y) => document.elementsFromPoint(x, y).find(e => e.classList?.contains('kcol') && raiz.contains(e));
    const drags = $$('.kcard', raiz).map(card => {
      let over = null;
      return Draggable.create(card, {
        type: 'x,y', zIndexBoost: true, minimumMovement: 6,
        onPress() { card.classList.add('dragging'); }, onRelease() { card.classList.remove('dragging'); },
        onDrag() { const pe = this.pointerEvent, pt = pe.changedTouches ? pe.changedTouches[0] : pe; const c = colAt(pt.clientX, pt.clientY); if (c !== over) { over?.classList.remove('over'); over = c; over?.classList.add('over'); } },
        onDragEnd() {
          over?.classList.remove('over');
          const de = card.closest('.kcol'), para = over; over = null;
          const volta = () => gsap.to(card, { x: 0, y: 0, duration: .5, ease: 'back.out(1.7)' });
          if (!para || para === de || (aoMover && aoMover(card, de, para) === false)) return volta();
          const st = Flip.getState($$('.kcard', raiz));
          gsap.set(card, { x: 0, y: 0 });
          $('.kbody', para).prepend(card);
          Flip.from(st, { duration: .55, ease: 'power3.out' });
        },
        onClick() { aoClicar && aoClicar(card); },
      })[0];
    });
    return () => drags.forEach(d => d.kill());
  }

  // ---------- reorganizar com animação (Flip) ----------
  // flip(container, () => { /* mude a ordem ou filtre os filhos */ })
  function flip(container, mudar) {
    const st = Flip.getState(container.children);
    mudar();
    Flip.from(st, { duration: .5, ease: 'power3.inOut', absolute: true, onEnter: e => gsap.fromTo(e, { opacity: 0, scale: .9 }, { opacity: 1, scale: 1, duration: .4 }), onLeave: e => gsap.to(e, { opacity: 0, scale: .9, duration: .3 }) });
  }

  // ---------- confete ----------
  function confete(el) {
    if (reduce) return;
    const r = el.getBoundingClientRect(), cores = ['var(--cyan)', 'var(--pos)', 'var(--royal)', 'var(--warn)', 'var(--sky)'];
    for (let i = 0; i < 28; i++) {
      const p = document.createElement('i');
      p.style.cssText = `position:fixed;left:${r.left + r.width / 2}px;top:${r.top + 20}px;width:7px;height:7px;border-radius:2px;z-index:200;pointer-events:none;background:${cores[i % 5]}`;
      document.body.appendChild(p);
      gsap.to(p, { x: (Math.random() - .5) * 280, y: -60 - Math.random() * 150, rotation: Math.random() * 540, duration: .7, ease: 'power2.out' });
      gsap.to(p, { y: '+=190', opacity: 0, duration: .9, delay: .6, ease: 'power1.in', onComplete: () => p.remove() });
    }
  }

  // ---------- status que cicla ao clicar ----------
  // <button class="k-status" data-s="0">A fazer</button>; estados = ['A fazer','Feito','Com pendência','N/A']
  function ciclo(btn, estados = ['A fazer', 'Feito', 'Com pendência', 'Não se aplica'], aoMudar) {
    btn.addEventListener('click', () => {
      const n = ((+btn.dataset.s || 0) + 1) % estados.length;
      btn.dataset.s = n; btn.textContent = estados[n];
      gsap.fromTo(btn, { scale: .85 }, { scale: 1, duration: .45, ease: 'back.out(3)' });
      aoMudar && aoMudar(n, estados[n]);
    });
  }

  // ---------- assinatura à mão (canvas) ----------
  function assinatura(canvas) {
    const ctx = canvas.getContext('2d'); let des = false, ult = null;
    const ajusta = () => { const r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1; canvas.width = r.width * d; canvas.height = r.height * d; ctx.scale(d, d); ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0F2744'; };
    ajusta();
    const pt = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { des = true; ult = pt(e); canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!des) return; const p = pt(e); ctx.beginPath(); ctx.moveTo(...ult); ctx.lineTo(...p); ctx.stroke(); ult = p; });
    ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { des = false; }));
    return { limpar: () => { ctx.clearRect(0, 0, canvas.width, canvas.height); }, imagem: () => canvas.toDataURL('image/png') };
  }

  // ---------- área de soltar arquivos ----------
  function soltar(el, aoReceber) {
    const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.hidden = true; el.appendChild(inp);
    el.addEventListener('click', () => inp.click());
    inp.addEventListener('change', () => aoReceber([...inp.files]));
    ['dragenter', 'dragover'].forEach(t => el.addEventListener(t, e => { e.preventDefault(); el.classList.add('over'); }));
    ['dragleave', 'drop'].forEach(t => el.addEventListener(t, e => { e.preventDefault(); el.classList.remove('over'); }));
    el.addEventListener('drop', e => aoReceber([...e.dataTransfer.files]));
  }

  return { $, $$, esc, icon, marca, contar, sparks, seg, posPilula, prensar, luzCursor, inclinar, entrar, aoVer, hidratar, abertura, tremer, tema, navGlow, toast, modal, gaveta, paleta, kanban, flip, confete, ciclo, assinatura, soltar, reduce };
})();
