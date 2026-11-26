import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

// ---------- Konfiguracja ----------
const RAL = [
  { code: '7016', name: 'Antracyt', hex: '#383e42' },
  { code: '9005', name: 'Czarny', hex: '#0e0e10' },
  { code: '9006', name: 'Srebrny', hex: '#a5a8a6' },
  { code: '8017', name: 'Brąz czekoladowy', hex: '#45322e' },
  { code: '9010', name: 'Biały', hex: '#f1ece1', premium: true },
  { code: '3009', name: 'Czerwień tlenkowa', hex: '#6d342d', premium: true },
  { code: '6005', name: 'Zieleń mchu', hex: '#114232', premium: true },
];
const FRAME_COLOR = '#2b2f33';           // konstrukcja: RAL 7021 (stały)
const POST = 0.12;                         // słup 12x12 cm
const BEAM_H = 0.16, BEAM_W = 0.10;        // belki obwodowe
const RAFTER_H = 0.10, RAFTER_W = 0.06;    // krokwie
const RAFTER_STEP = 0.8;                   // maks. rozstaw krokwi [m]
const ROOF_T = 0.03;                       // grubość poszycia
const OVERHANG = 0.2;                      // okap przód/tył
const SIDE_OVER = 0.15;                    // okap boczny

const state = { width: 4.0, length: 3.5, height: 2.4, angle: 5, ral: RAL[0] };

// ---------- Scena ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xe4eaee);
scene.fog = new THREE.Fog(0xe4eaee, 18, 40);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
camera.position.set(6.5, 4.2, 7.5);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 3;
controls.maxDistance = 22;
controls.maxPolarAngle = Math.PI * 0.49;

scene.add(new THREE.HemisphereLight(0xffffff, 0xb9b2a5, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(6, 10, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 });
sun.shadow.bias = -0.0005;
scene.add(sun);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(16, 48),
  new THREE.MeshStandardMaterial({ color: 0xcfd6c4, roughness: 1 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

// materiały współdzielone
const frameMat = new THREE.MeshStandardMaterial({ color: FRAME_COLOR, roughness: 0.55, metalness: 0.35 });
const pavingMat = new THREE.MeshStandardMaterial({ color: 0xb9b5ad, roughness: 0.95 });
const roofMat = new THREE.MeshStandardMaterial({ color: state.ral.hex, roughness: 0.45, metalness: 0.4, map: ribTexture() });

function ribTexture() {
  // pionowe przetłoczenia blachy trapezowej – tekstura proceduralna, zero plików do pobrania
  const c = document.createElement('canvas');
  c.width = 64; c.height = 4;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.42, '#ffffff');
  grad.addColorStop(0.5, '#c9c9c9'); grad.addColorStop(0.58, '#ffffff'); grad.addColorStop(1, '#ffffff');
  g.fillStyle = grad; g.fillRect(0, 0, 64, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let model = null;

function box(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

// geometria wyliczona z parametrów – używana też przez rzuty w PDF
function derive(s) {
  const a = THREE.MathUtils.degToRad(s.angle);
  const rise = s.length * Math.tan(a);
  const backH = s.height + rise;
  const slopeLen = s.length / Math.cos(a);
  const xs = [-s.width / 2 + POST / 2, s.width / 2 - POST / 2];
  if (s.width > 4.6) xs.splice(1, 0, 0);       // słup pośredni przy szerokiej wiacie
  const rafters = Math.ceil((s.width - RAFTER_W) / RAFTER_STEP) + 1;
  const rafterXs = Array.from({ length: rafters }, (_, i) =>
    -s.width / 2 + RAFTER_W / 2 + i * (s.width - RAFTER_W) / (rafters - 1));
  const roofW = s.width + 2 * SIDE_OVER;
  const roofLen = slopeLen + 2 * OVERHANG;
  return { a, rise, backH, slopeLen, xs, posts: xs.length * 2, rafters, rafterXs, roofW, roofLen, roofArea: roofW * roofLen };
}

function build() {
  if (model) {
    scene.remove(model);
    model.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  }
  const s = state, d = derive(s);
  model = new THREE.Group();

  // kostka pod wiatą
  const paving = box(s.width + 0.6, 0.04, s.length + 0.6, pavingMat);
  paving.castShadow = false;
  paving.position.y = 0.02;
  model.add(paving);

  // słupy (przód niższy, tył wyższy – dach jednospadowy do przodu)
  const zFront = s.length / 2 - POST / 2, zBack = -s.length / 2 + POST / 2;
  for (const x of d.xs) {
    const pf = box(POST, s.height - BEAM_H, POST, frameMat);
    pf.position.set(x, (s.height - BEAM_H) / 2, zFront);
    const pb = box(POST, d.backH - BEAM_H, POST, frameMat);
    pb.position.set(x, (d.backH - BEAM_H) / 2, zBack);
    model.add(pf, pb);
  }
  // belki przód / tył
  const bf = box(s.width, BEAM_H, BEAM_W, frameMat);
  bf.position.set(0, s.height - BEAM_H / 2, zFront);
  const bb = box(s.width, BEAM_H, BEAM_W, frameMat);
  bb.position.set(0, d.backH - BEAM_H / 2, zBack);
  model.add(bf, bb);

  // część pochyła: obracamy całą grupę o kąt dachu
  const roof = new THREE.Group();
  roof.position.set(0, (s.height + d.backH) / 2, 0);
  roof.rotation.x = d.a;
  for (const side of [-1, 1]) {
    const sb = box(BEAM_W, BEAM_H, d.slopeLen, frameMat);
    sb.position.set(side * (s.width / 2 - BEAM_W / 2), -BEAM_H / 2, 0);
    roof.add(sb);
  }
  for (const x of d.rafterXs) {
    const r = box(RAFTER_W, RAFTER_H, d.slopeLen + OVERHANG, frameMat);
    r.position.set(x, RAFTER_H / 2, 0);
    roof.add(r);
  }
  roofMat.map.repeat.set(d.roofW / 0.25, 1);    // przetłoczenie co 25 cm
  const panel = box(d.roofW, ROOF_T, d.roofLen, roofMat);
  panel.position.set(0, RAFTER_H + ROOF_T / 2, 0);
  roof.add(panel);
  // rynna z przodu
  const gutter = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, d.roofW, 16, 1, false, 0, Math.PI), roofMat);
  gutter.rotation.z = Math.PI / 2;
  gutter.rotation.y = Math.PI;
  gutter.position.set(0, RAFTER_H - 0.02, d.roofLen / 2);
  gutter.castShadow = true;
  roof.add(gutter);
  model.add(roof);

  scene.add(model);
  controls.target.set(0, Math.min(1.4, d.backH * 0.45), 0);
  fitCamera(d);
}

// kamera zachowuje kierunek patrzenia, ale oddala się tak, żeby cała wiata była w kadrze
function fitCamera(d) {
  const radius = Math.hypot(d.roofW, state.length + 2 * OVERHANG, d.backH) / 2;
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const need = radius / Math.sin(Math.min(vFov, hFov) / 2) * 1.08;
  const dir = camera.position.clone().sub(controls.target).normalize();
  camera.position.copy(controls.target).addScaledVector(dir, THREE.MathUtils.clamp(need, controls.minDistance, controls.maxDistance));
}

// ---------- Cena (wzór demonstracyjny – do podmiany na cennik firmy) ----------
function price(s) {
  const d = derive(s);
  const area = s.width * s.length;
  let p = 1800                                   // projekt, transport, montaż
    + area * 390                                 // konstrukcja
    + d.posts * 220                              // słupy + kotwy
    + Math.max(0, s.height - 2.2) * area * 80    // wyższa konstrukcja
    + d.roofArea * 95 * (s.ral.premium ? 1.06 : 1); // poszycie
  p = Math.round(p / 50) * 50;
  return { mid: p, low: Math.round(p * 0.92 / 50) * 50, high: Math.round(p * 1.08 / 50) * 50 };
}
const zl = n => n.toLocaleString('pl-PL') + ' zł';
// polska odmiana: 1 słup, 2–4 słupy, 5+ słupów (ale 12–14 słupów)
const plural = (n, one, few, many) =>
  n === 1 ? one : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14)) ? few : many;

// ---------- UI ----------
const $ = id => document.getElementById(id);
const fmtM = v => v.toFixed(2).replace('.', ',') + ' m';
const outputs = {
  width: v => fmtM(v), length: v => fmtM(v), height: v => fmtM(v),
  angle: v => v.toString().replace('.', ',') + '°',
};

function sync() {
  for (const k of Object.keys(outputs)) $(k + 'Out').textContent = outputs[k](state[k]);
  $('ralOut').textContent = `RAL ${state.ral.code} · ${state.ral.name}`;
  const p = price(state);
  $('price').textContent = `${zl(p.low)} – ${zl(p.high)}`;
  const d = derive(state);
  $('priceNote').textContent = `Powierzchnia ${(state.width * state.length).toFixed(1).replace('.', ',')} m² · ${d.posts} ${plural(d.posts, 'słup', 'słupy', 'słupów')} · ${d.rafters} ${plural(d.rafters, 'krokiew', 'krokwie', 'krokwi')} · tył ${fmtM(d.backH)}`;
}

let raf = 0;
for (const k of Object.keys(outputs)) {
  $(k).addEventListener('input', e => {
    state[k] = parseFloat(e.target.value);
    sync();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(build);           // maks. 1 przebudowa na klatkę
  });
}

const sw = $('swatches');
RAL.forEach((c, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'swatch';
  b.style.background = c.hex;
  b.title = `RAL ${c.code} ${c.name}`;
  b.setAttribute('role', 'radio');
  b.setAttribute('aria-label', `RAL ${c.code} ${c.name}`);
  b.setAttribute('aria-checked', i === 0);
  b.addEventListener('click', () => {
    state.ral = c;
    roofMat.color.set(c.hex);
    sw.querySelectorAll('.swatch').forEach(x => x.setAttribute('aria-checked', x === b));
    sync();
  });
  sw.appendChild(b);
});

// ---------- Pętla renderowania ----------
function resize() {
  const { clientWidth: w, clientHeight: h } = canvas;
  if (canvas.width !== Math.floor(w * renderer.getPixelRatio()) || canvas.height !== Math.floor(h * renderer.getPixelRatio())) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
}
const fpsEl = $('fps');
const showFps = new URLSearchParams(location.search).has('fps');
fpsEl.hidden = !showFps;
let frames = 0, last = performance.now();
renderer.setAnimationLoop(() => {
  resize();
  controls.update();
  renderer.render(scene, camera);
  if (showFps) {
    frames++;
    const now = performance.now();
    if (now - last >= 1000) { fpsEl.textContent = `${frames} FPS`; frames = 0; last = now; }
  }
});
controls.addEventListener('start', () => { $('hint').style.opacity = 0; }, { once: true });

resize();
build();
sync();
$('loading').remove();

// waga strony – dowód, że rozwiązanie jest lekkie
window.addEventListener('load', () => setTimeout(() => {
  const kb = performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation'))
    .reduce((s, e) => s + (e.transferSize || e.encodedBodySize || 0), 0) / 1024;
  if (kb > 0) $('weight').textContent = `strona: ${Math.round(kb)} kB`;
}, 300));

// ---------- Specyfikacja PDF ----------
$('specBtn').addEventListener('click', async () => {
  const btn = $('specBtn');
  btn.disabled = true;
  btn.textContent = 'Generuję PDF…';
  try {
    await makePdf();
    $('lead').hidden = false;
    $('lead').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    console.error(err);
    alert('Nie udało się wygenerować PDF. Spróbuj ponownie.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Generuj specyfikację (PDF)';
  }
});

function snapshot() {
  // osobny kadr 3/4 niezależnie od tego, jak użytkownik obrócił model
  const w = 1100, h = 560;
  const cam = new THREE.PerspectiveCamera(38, w / h, 0.1, 100);
  const d = derive(state);
  const r = Math.max(state.width, state.length) * 0.95 + 1.6;
  cam.position.set(r * 0.78, d.backH * 0.9 + r * 0.32, r * 0.92);
  cam.lookAt(0, d.backH * 0.42, 0);
  const prevSize = renderer.getSize(new THREE.Vector2());
  const prevRatio = renderer.getPixelRatio();
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.render(scene, cam);
  const url = renderer.domElement.toDataURL('image/jpeg', 0.9);
  renderer.setPixelRatio(prevRatio);
  renderer.setSize(prevSize.x, prevSize.y, false);
  return url;
}

function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
}

async function makePdf() {
  if (!window.jspdf) throw new Error('jsPDF nie załadowany');
  const s = { ...state }, d = derive(s), p = price(s);
  const W = 1240, H = 1754;                       // A4 @150 dpi
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);

  // nagłówek
  g.fillStyle = '#2f6f4f'; g.fillRect(0, 0, W, 110);
  g.fillStyle = '#fff';
  g.font = '600 40px system-ui, sans-serif'; g.fillText('Specyfikacja wiaty', 60, 68);
  g.font = '22px system-ui, sans-serif';
  g.fillText(new Date().toLocaleDateString('pl-PL') + ' · wersja demonstracyjna', W - 470, 68);

  // wizualizacja
  const img = await loadImg(snapshot());
  g.drawImage(img, 70, 140, 1100, 560);
  g.strokeStyle = '#ddd'; g.lineWidth = 2; g.strokeRect(70, 140, 1100, 560);

  // tabela parametrów
  const rows = [
    ['Szerokość', fmtM(s.width)], ['Długość (głębokość)', fmtM(s.length)],
    ['Wysokość z przodu', fmtM(s.height)], ['Wysokość z tyłu', fmtM(d.backH)],
    ['Kąt dachu', outputs.angle(s.angle)], ['Kolor poszycia', `RAL ${s.ral.code} ${s.ral.name}`],
    ['Powierzchnia zabudowy', (s.width * s.length).toFixed(2).replace('.', ',') + ' m²'],
    ['Powierzchnia dachu', d.roofArea.toFixed(2).replace('.', ',') + ' m²'],
    ['Słupy / krokwie', `${d.posts} szt. / ${d.rafters} szt.`],
  ];
  let y = 760;
  g.font = '600 26px system-ui, sans-serif'; g.fillStyle = '#1d2124';
  g.fillText('Parametry', 70, y);
  y += 16;
  g.font = '22px system-ui, sans-serif';
  rows.forEach(([k, v], i) => {
    const ry = y + i * 40;
    if (i % 2 === 0) { g.fillStyle = '#f5f4f1'; g.fillRect(70, ry, 560, 40); }
    g.fillStyle = '#6b7075'; g.fillText(k, 84, ry + 28);
    g.fillStyle = '#1d2124'; g.fillText(v, 360, ry + 28);
  });
  // cena
  g.fillStyle = '#f1f6f3'; g.fillRect(680, 776, 490, 170);
  g.fillStyle = '#6b7075'; g.font = '22px system-ui, sans-serif';
  g.fillText('Cena orientacyjna netto', 704, 818);
  g.fillStyle = '#1d2124'; g.font = '600 38px system-ui, sans-serif';
  g.fillText(`${zl(p.low)} – ${zl(p.high)}`, 704, 870);
  g.fillStyle = '#6b7075'; g.font = '18px system-ui, sans-serif';
  g.fillText('Dokładną wycenę przygotuje biuro handlowe.', 704, 912);
  g.fillStyle = s.ral.hex; g.fillRect(1100, 798, 48, 48);
  g.strokeStyle = '#ccc'; g.strokeRect(1100, 798, 48, 48);

  // rzuty
  const top = 1210;
  g.fillStyle = '#1d2124'; g.font = '600 26px system-ui, sans-serif';
  g.fillText('Rzuty (wymiary w mm)', 70, top - 20);
  drawTop(g, s, d, 70, top, 340, 470);
  drawFront(g, s, d, 450, top, 340, 470);
  drawSide(g, s, d, 830, top, 340, 470);

  g.fillStyle = '#9a9ea3'; g.font = '16px system-ui, sans-serif';
  g.fillText('Dokument wygenerowany automatycznie przez konfigurator. Wymiary orientacyjne, do potwierdzenia przy pomiarze.', 70, H - 40);

  const page = c.toDataURL('image/jpeg', 0.92);
  if (new URLSearchParams(location.search).has('debug')) window.__specPage = page;   // podgląd w testach
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  pdf.addImage(page, 'JPEG', 0, 0, 210, 297);
  pdf.save(`specyfikacja-wiaty-${Math.round(s.width * 100)}x${Math.round(s.length * 100)}.pdf`);
}

// --- rysowanie rzutów ---
const mm = v => Math.round(v * 1000).toString();
function frame(g, x, y, w, h, title) {
  g.strokeStyle = '#e3e0da'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
  g.fillStyle = '#1d2124'; g.font = '600 20px system-ui, sans-serif'; g.fillText(title, x + 14, y + 30);
}
function dim(g, x1, y1, x2, y2, label, off = 0, vertical = false) {
  g.save();
  g.strokeStyle = '#2f6f4f'; g.fillStyle = '#2f6f4f'; g.lineWidth = 1.5;
  g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
  const tick = (x, y) => { g.beginPath(); g.moveTo(x - 6, y + 6); g.lineTo(x + 6, y - 6); g.stroke(); };
  tick(x1, y1); tick(x2, y2);
  g.font = '17px system-ui, sans-serif'; g.textAlign = 'center';
  if (vertical) {
    g.translate((x1 + x2) / 2 - 8 + off, (y1 + y2) / 2); g.rotate(-Math.PI / 2); g.fillText(label, 0, 0);
  } else {
    g.fillText(label, (x1 + x2) / 2, (y1 + y2) / 2 - 8 + off);
  }
  g.restore();
}
function fit(w, h, ew, eh) { return Math.min((w - 100) / ew, (h - 130) / eh); }

function drawTop(g, s, d, x, y, w, h) {
  frame(g, x, y, w, h, 'Rzut z góry');
  const planLen = s.length + 2 * OVERHANG * Math.cos(d.a);
  const k = fit(w, h, d.roofW, planLen);
  const cx = x + w / 2, cy = y + h / 2 + 15;
  g.fillStyle = 'rgba(56,62,66,0.08)'; g.strokeStyle = '#1d2124'; g.lineWidth = 2;
  g.fillRect(cx - d.roofW * k / 2, cy - planLen * k / 2, d.roofW * k, planLen * k);
  g.strokeRect(cx - d.roofW * k / 2, cy - planLen * k / 2, d.roofW * k, planLen * k);
  g.setLineDash([6, 5]); g.strokeStyle = '#8a8f94'; g.lineWidth = 1;
  for (const rx of d.rafterXs) { g.beginPath(); g.moveTo(cx + rx * k, cy - s.length * k / 2); g.lineTo(cx + rx * k, cy + s.length * k / 2); g.stroke(); }
  g.setLineDash([]);
  g.fillStyle = '#2b2f33';
  for (const px of d.xs) for (const pz of [-1, 1]) {
    const zz = pz * (s.length / 2 - POST / 2);
    g.fillRect(cx + (px - POST / 2) * k, cy + (zz - POST / 2) * k, Math.max(5, POST * k), Math.max(5, POST * k));
  }
  const by = cy + planLen * k / 2 + 30;
  dim(g, cx - s.width * k / 2, by, cx + s.width * k / 2, by, mm(s.width));
  const bx = cx + d.roofW * k / 2 + 26;
  dim(g, bx, cy - s.length * k / 2, bx, cy + s.length * k / 2, mm(s.length), 26, true);
  g.fillStyle = '#6b7075'; g.font = '15px system-ui, sans-serif'; g.textAlign = 'center';
  g.fillText('przód ↓ (spadek)', cx, y + h - 14); g.textAlign = 'left';
}

function drawFront(g, s, d, x, y, w, h) {
  frame(g, x, y, w, h, 'Widok z przodu');
  const topH = d.backH + RAFTER_H + ROOF_T;
  const k = fit(w, h, d.roofW, topH);
  const cx = x + w / 2, gy = y + h - 70;
  g.strokeStyle = '#8a8f94'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 20, gy); g.lineTo(x + w - 20, gy); g.stroke();
  // dach widoczny od frontu: pas od krawędzi przedniej do tylnej
  g.fillStyle = 'rgba(56,62,66,0.15)'; g.strokeStyle = '#1d2124'; g.lineWidth = 2;
  const yFront = gy - (s.height + RAFTER_H) * k, yBack = gy - topH * k;
  g.fillRect(cx - d.roofW * k / 2, yBack, d.roofW * k, yFront - yBack + ROOF_T * k);
  g.strokeRect(cx - d.roofW * k / 2, yBack, d.roofW * k, yFront - yBack + ROOF_T * k);
  g.fillStyle = '#2b2f33';
  for (const px of d.xs) g.fillRect(cx + (px - POST / 2) * k, gy - s.height * k, Math.max(5, POST * k), s.height * k);
  g.fillRect(cx - s.width * k / 2, gy - s.height * k, s.width * k, BEAM_H * k);
  dim(g, cx - s.width * k / 2, gy + 30, cx + s.width * k / 2, gy + 30, mm(s.width));
  const lx = cx - d.roofW * k / 2 - 24;
  dim(g, lx, gy, lx, gy - s.height * k, mm(s.height), 0, true);
  const rx = cx + d.roofW * k / 2 + 24;
  dim(g, rx, gy, rx, gy - d.backH * k, mm(d.backH), 26, true);
}

function drawSide(g, s, d, x, y, w, h) {
  frame(g, x, y, w, h, 'Widok z boku');
  const ext = s.length + 2 * OVERHANG;
  const topH = d.backH + RAFTER_H + ROOF_T + OVERHANG * Math.sin(d.a);
  const k = fit(w, h, ext, topH);
  const cx = x + w / 2, gy = y + h - 70;
  const X = z => cx + z * k, Y = v => gy - v * k;   // z: tył (−) po lewej, przód (+) po prawej
  g.strokeStyle = '#8a8f94'; g.lineWidth = 1; g.beginPath(); g.moveTo(x + 20, gy); g.lineTo(x + w - 20, gy); g.stroke();
  g.fillStyle = '#2b2f33';
  g.fillRect(X(-s.length / 2), Y(d.backH), Math.max(5, POST * k), d.backH * k);
  g.fillRect(X(s.length / 2 - POST), Y(s.height), Math.max(5, POST * k), s.height * k);
  // połać
  const ux = Math.cos(d.a), uy = Math.sin(d.a);
  const z0 = -s.length / 2 - OVERHANG * ux, v0 = d.backH + OVERHANG * uy;
  const z1 = s.length / 2 + OVERHANG * ux, v1 = s.height - OVERHANG * uy;
  const th = RAFTER_H + ROOF_T;
  g.fillStyle = 'rgba(56,62,66,0.15)'; g.strokeStyle = '#1d2124'; g.lineWidth = 2;
  g.beginPath();
  g.moveTo(X(z0), Y(v0)); g.lineTo(X(z1), Y(v1)); g.lineTo(X(z1), Y(v1 + th)); g.lineTo(X(z0), Y(v0 + th)); g.closePath();
  g.fill(); g.stroke();
  dim(g, X(-s.length / 2), gy + 30, X(s.length / 2), gy + 30, mm(s.length));
  dim(g, X(-s.length / 2) - 24, gy, X(-s.length / 2) - 24, Y(d.backH), mm(d.backH), 0, true);
  dim(g, X(s.length / 2) + 24, gy, X(s.length / 2) + 24, Y(s.height), mm(s.height), 26, true);
  g.fillStyle = '#2f6f4f'; g.font = '600 19px system-ui, sans-serif';
  g.fillText(`α = ${outputs.angle(s.angle)}`, X(0) - 30, Y((d.backH + s.height) / 2 + th) - 22);
}

// ---------- Formularz zapytania (demo) ----------
$('lead').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const ok = $('leadOk');
  ok.hidden = false;
  ok.textContent = `Dziękujemy, ${f.get('name')}! W tej wersji demo formularz niczego nie wysyła. ` +
    'W wersji produkcyjnej zapytanie z parametrami i PDF trafi na e-mail biura handlowego.';
});
