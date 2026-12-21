/* Kit visual · cenas 3D (Three.js)
   Kit3D.Globe: globo de partículas "360°" para fundo de tela (login, hub).
     Globe.init(canvas, { cores: [c1, c2], anel, brilho }) · Globe.mode('login' | 'hub' | 'off') · Globe.dive() · Globe.theme()
   Kit3D.mountBars(host, { labels, series: [{ name, values, color }, { name, values, color }], linha: { color } }, onHover) → desmontar()
   Sem cores passadas, tudo sai das variáveis CSS do kit.css (--cyan, --royal, --sky, --neg, --pos). */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const cssVar = (n, d) => (getComputedStyle(document.documentElement).getPropertyValue(n).trim() || d);
// aceita '#hex' ou 'var(--nome)'
const corDe = (c, d) => !c ? d : c.startsWith('var(') ? cssVar(c.slice(4, -1).split(',')[0].trim(), d) : c;
const isLight = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'light' : matchMedia('(prefers-color-scheme: light)').matches;
};

// ---------- globo "360°" ----------
const Globe = (() => {
  let renderer, scene, camera, group, mat, canvas, raf = 0, running = false, pendente = null;
  const mouse = { x: 0, y: 0 }, offset = { x: 0, y: 0, s: 1 };

  function init(c, opt = {}) {
    if (canvas) return; // já iniciado
    canvas = c;
    const [corA, corB] = (opt.cores || ['var(--cyan)', 'var(--royal)']).map((c, i) => corDe(c, i ? '#2858E8' : '#00AEEF'));
    const corAnel = corDe(opt.anel || 'var(--sky)', '#249EE2');
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, 1, .1, 100);
    camera.position.set(0, 0, 8);
    group = new THREE.Group(); scene.add(group);

    const N = 3200, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), size = new Float32Array(N);
    const a = new THREE.Color(corA), b = new THREE.Color(corB), w = new THREE.Color(opt.brilho || '#E8F1FB');
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = i * 2.399963;
      const R = 2.3 + (Math.random() - .5) * .04;
      pos.set([Math.cos(th) * r * R, y * R, Math.sin(th) * r * R], i * 3);
      const c = a.clone().lerp(b, (y + 1) / 2);
      if (Math.random() < .06) c.copy(w);
      col.set([c.r, c.g, c.b], i * 3);
      size[i] = Math.random() < .04 ? 5.5 : 2.4 + Math.random() * 1.8;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixel: { value: renderer.getPixelRatio() }, uLight: { value: 0 } },
      vertexShader: `
        attribute vec3 aColor; attribute float aSize;
        uniform float uTime; uniform float uPixel; uniform float uLight;
        varying vec3 vColor; varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          float tw = .55 + .45 * sin(uTime * 1.4 + position.x * 3.0 + position.y * 4.0);
          float front = smoothstep(-10.5, -6.0, mv.z);
          vAlpha = mix(.22, 1.0, front) * (.35 + .65 * tw);
          vColor = mix(aColor, aColor * .55, uLight);
          gl_PointSize = aSize * uPixel * (14.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - .5);
          if (d > .5) discard;
          gl_FragColor = vec4(vColor, smoothstep(.5, .0, d) * vAlpha);
        }`,
    });
    group.add(new THREE.Points(geo, mat));

    // anéis de órbita + marcador de 360 graus
    const ringMat = new THREE.LineBasicMaterial({ color: corAnel, transparent: true, opacity: .35 });
    [[3.0, .35, 0], [3.35, -.5, .6], [2.75, 1.2, -.3]].forEach(([r, rx, rz]) => {
      const pts = Array.from({ length: 181 }, (_, i) => new THREE.Vector3(Math.cos(i / 180 * Math.PI * 2) * r, 0, Math.sin(i / 180 * Math.PI * 2) * r));
      const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), ringMat);
      l.rotation.set(rx, 0, rz); group.add(l);
    });
    const ticks = [];
    for (let i = 0; i < 360; i += 3) {
      const ang = i / 180 * Math.PI, r0 = 3.0, r1 = i % 30 === 0 ? 3.22 : 3.08;
      ticks.push(Math.cos(ang) * r0, 0, Math.sin(ang) * r0, Math.cos(ang) * r1, 0, Math.sin(ang) * r1);
    }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(ticks, 3));
    const tl = new THREE.LineSegments(tg, new THREE.LineBasicMaterial({ color: corA, transparent: true, opacity: .6 }));
    tl.rotation.x = .35; group.add(tl);

    // satélites
    const satGeo = new THREE.SphereGeometry(.05, 12, 12);
    group.userData.sats = [[3.0, .35, 0, 1], [3.35, -.5, .6, -.7], [2.75, 1.2, -.3, 1.3]].map(([r, rx, rz, sp]) => {
      const pivot = new THREE.Group(); pivot.rotation.set(rx, 0, rz);
      const m = new THREE.Mesh(satGeo, new THREE.MeshBasicMaterial({ color: opt.brilho || '#E8F1FB' })); m.position.x = r;
      pivot.add(m); group.add(pivot); return { pivot, sp };
    });

    addEventListener('resize', resize); resize();
    addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth - .5; mouse.y = e.clientY / innerHeight - .5; });
    theme();
    start();
    if (pendente) { const m = pendente; pendente = null; mode(m); }
  }
  function theme() {
    if (!mat) return;
    const light = isLight();
    mat.blending = light ? THREE.NormalBlending : THREE.AdditiveBlending;
    mat.uniforms.uLight.value = light ? 1 : 0; mat.needsUpdate = true;
  }
  function resize() {
    if (!renderer) return;
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const s = t / 1000;
    mat.uniforms.uTime.value = s;
    if (!reduce) group.rotation.y += .0018;
    group.rotation.x += ((mouse.y * .35) - group.rotation.x) * .04;
    group.position.x += ((offset.x + mouse.x * .3) - group.position.x) * .05;
    group.position.y += ((offset.y - mouse.y * .2) - group.position.y) * .05;
    group.scale.setScalar(group.scale.x + (offset.s - group.scale.x) * .05);
    group.userData.sats.forEach(o => { o.pivot.rotation.y = s * o.sp * .6; });
    renderer.render(scene, camera);
  }
  function start() { if (!running) { running = true; raf = requestAnimationFrame(frame); } }
  function stop() { running = false; cancelAnimationFrame(raf); }
  // modo: posição do globo em cada tela
  function mode(m) {
    if (!canvas) { pendente = m; return; } // chamado antes do init: aplica quando o globo existir
    const wide = innerWidth > 900, k = wide ? 1 : Math.min(1, innerWidth / innerHeight * 1.1);
    if (m === 'login') { Object.assign(offset, { x: wide ? 1.5 : 0, y: wide ? 0 : 1.6, s: k }); canvas.style.opacity = wide ? 1 : .5; start(); }
    else if (m === 'hub') { Object.assign(offset, { x: wide ? 2.6 : 0, y: wide ? .8 : 2, s: .95 * k }); canvas.style.opacity = wide ? .55 : .35; start(); }
    else { canvas.style.opacity = 0; setTimeout(() => { if (canvas.style.opacity === '0') stop(); }, 900); }
    if (!group.userData.placed) { group.userData.placed = true; group.position.set(offset.x, offset.y, 0); group.scale.setScalar(offset.s); }
  }
  // mergulho na entrada
  function dive() {
    return new Promise(res => {
      if (!camera || reduce) return res();
      gsap.timeline({ onComplete: () => { camera.position.z = 8; res(); } })
        .to(offset, { x: 0, y: 0, duration: .5, ease: 'power2.inOut' })
        .to(camera.position, { z: 2.2, duration: .9, ease: 'power3.in' }, '<.15')
        .to(canvas, { opacity: 0, duration: .4 }, '-=.35');
    });
  }
  return { init, mode, dive, theme };
})();

// ---------- torres 3D (duas séries por mês) ----------
function mountBars(host, { labels, series, linha = {} }, onHover) {
  const [sA, sB] = series, rec = sA.values, desp = sB.values;
  const corA = corDe(sA.color || 'var(--cyan)', '#00AEEF'), corB = corDe(sB.color || 'var(--neg)', '#FF6B7A');
  const W = () => host.clientWidth, H = () => host.clientHeight;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(W(), H());
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W() / H(), .1, 200);
  camera.position.set(-3, 6.8, 12.5);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 2.4, 0); controls.enableZoom = false; controls.enablePan = false; controls.enableDamping = true;
  controls.autoRotate = !reduce; controls.autoRotateSpeed = .5; controls.minPolarAngle = .5; controls.maxPolarAngle = 1.45;
  controls.addEventListener('start', () => { controls.autoRotate = false; });

  scene.add(new THREE.HemisphereLight('#bfe9ff', '#0a1a30', 1.4));
  const dl = new THREE.DirectionalLight('#ffffff', 1.6); dl.position.set(6, 12, 8); scene.add(dl);
  const light = isLight();

  const n = labels.length, gap = 1.25, max = Math.max(...rec, ...desp), k = 6 / max;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(n * gap + 2, 4.5), new THREE.MeshBasicMaterial({ color: light ? '#0F2744' : '#00AEEF', transparent: true, opacity: light ? .05 : .06 }));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const grid = new THREE.GridHelper(n * gap + 2, n * 2 + 2, light ? '#94A3B8' : '#249EE2', light ? '#cbd5e1' : '#123456');
  grid.material.transparent = true; grid.material.opacity = light ? .5 : .35; grid.scale.z = 4.5 / (n * gap + 2); scene.add(grid);

  const geo = new THREE.BoxGeometry(.42, 1, .42); geo.translate(0, .5, 0);
  const bars = [];
  const mk = (color, x, z, v, i, tipo) => {
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: .35, metalness: .15, emissive: color, emissiveIntensity: .12, transparent: true, opacity: .95 }));
    m.position.set(x, 0, z); m.scale.y = .001; m.userData = { i, tipo, v, h: Math.max(.02, v * k) };
    scene.add(m); bars.push(m);
  };
  labels.forEach((l, i) => {
    const x = (i - (n - 1) / 2) * gap;
    mk(corA, x - .24, -.25, rec[i], i, sA.name);
    mk(corB, x + .24, .25, desp[i], i, sB.name);
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 48;
    const cx = cv.getContext('2d'); cx.fillStyle = light ? '#52637B' : '#94A3B8'; cx.font = '600 26px Lexend, sans-serif'; cx.textAlign = 'center'; cx.fillText(l, 64, 34);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), transparent: true }));
    sp.scale.set(1.5, .56, 1); sp.position.set(x, .05, 1.7); scene.add(sp);
  });
  // linha do resultado flutuando
  const resPts = labels.map((_, i) => new THREE.Vector3((i - (n - 1) / 2) * gap, Math.max(.05, (rec[i] - desp[i]) * k * 2) + .1, 1.0));
  const curve = new THREE.CatmullRomCurve3(resPts);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, .035, 8, false), new THREE.MeshBasicMaterial({ color: corDe(linha.color || 'var(--pos)', '#2DD4A4') }));
  tube.geometry.setDrawRange(0, 0); scene.add(tube);
  const totalIdx = tube.geometry.index.count;

  bars.forEach((b, j) => gsap.to(b.scale, { y: b.userData.h, duration: reduce ? .01 : 1.3, delay: reduce ? 0 : .2 + (j >> 1) * .06, ease: 'elastic.out(1, .65)' }));
  const dr = { v: 0 };
  gsap.to(dr, { v: totalIdx, duration: reduce ? .01 : 1.6, delay: reduce ? 0 : 1, ease: 'power2.inOut', onUpdate: () => tube.geometry.setDrawRange(0, Math.floor(dr.v / 3) * 3) });

  const ray = new THREE.Raycaster(), p = new THREE.Vector2();
  let hovered = null;
  const onMove = e => {
    const r = renderer.domElement.getBoundingClientRect();
    p.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(p, camera);
    const hit = ray.intersectObjects(bars)[0]?.object || null;
    if (hovered && hovered !== hit) { hovered.material.emissiveIntensity = .12; }
    hovered = hit;
    if (hit) { hit.material.emissiveIntensity = .7; onHover && onHover({ ...hit.userData, label: labels[hit.userData.i], a: rec[hit.userData.i], b: desp[hit.userData.i], x: e.clientX, y: e.clientY }); }
    else onHover && onHover(null);
    renderer.domElement.style.cursor = hit ? 'pointer' : '';
  };
  renderer.domElement.addEventListener('pointermove', onMove);
  renderer.domElement.addEventListener('pointerleave', () => { if (hovered) hovered.material.emissiveIntensity = .12; hovered = null; onHover && onHover(null); });

  const ro = new ResizeObserver(() => { renderer.setSize(W(), H()); camera.aspect = W() / H(); camera.updateProjectionMatrix(); });
  ro.observe(host);
  let raf;
  const loop = () => { raf = requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); };
  loop();
  return () => {
    cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
    scene.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
    renderer.dispose(); renderer.domElement.remove();
  };
}

window.Kit3D = { Globe, mountBars };
document.dispatchEvent(new Event('kit3d-ready'));
