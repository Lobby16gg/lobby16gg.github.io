// The trophies as 3D models: our own work, shaped after the real ones. The site turns them by hand, and tools/trophies.html makes the still pictures from them.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const PI = Math.PI;
const gold = o => new T.MeshPhysicalMaterial({ color: 0xffd873, metalness: 1, roughness: .19, clearcoat: .5, clearcoatRoughness: .12, envMapIntensity: 1.35, ...o });
const G = gold(), DEEP = gold({ color: 0xf0b84a, roughness: .3 }), BLACK = new T.MeshPhysicalMaterial({ color: 0x14161a, metalness: .55, roughness: .22, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.5 }), DARK = new T.MeshPhysicalMaterial({ color: 0x2a2d33, metalness: .8, roughness: .35 });
const add = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
const box = (w, h, d) => new T.BoxGeometry(w, h, d), cyl = (a, b, h, n = 64, open = false, s = 0, l = 2 * PI) => new T.CylinderGeometry(a, b, h, n, 1, open, s, l);
const lathe = (p, n = 96) => new T.LatheGeometry(p.map(([x, y]) => new T.Vector2(x, y)), n);
const flat = g => { const n = g.toNonIndexed(); n.computeVertexNormals(); return n; };
const taper = (g, f) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = new T.Vector3().fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
// Raised gold lettering as a thin see-through sheet.
function words(text, w, h, px, color = '#ffd873', font = '900 {}px Figtree') {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const x = c.getContext('2d'); x.font = font.replace('{}', px); x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = color; x.fillText(text, 512, c.height / 2 + px * .04);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return new T.MeshPhysicalMaterial({ map: t, transparent: true, metalness: .75, roughness: .28, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .3 });
}
const strip = (P, n, N) => { const v = [], ix = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= n; i++) v.push(...P(i, j)); for (let j = 0; j < N; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, d, a, d, c); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; };
const ring = (g, text, r, y, h, px, color) => { const m = words(text, 2 * PI * r * .5, h, px, color); add(g, cyl(r, r, h, 64, true, -PI / 2, PI), m, 0, y, 0); };

// The helmet every BGMI player knows, simplified.
function helmet(m = G, dark = DARK) {
  const g = new T.Group();
  add(g, taper(new T.SphereGeometry(.62, 64, 40, 0, 2 * PI, 0, PI * .56), v => { v.y *= 1.04; v.z *= 1.1; }), m);
  add(g, taper(cyl(.625, .6, .34, 64, true), v => { v.z *= 1.1; }), m, 0, -.2, 0);
  add(g, taper(new T.TorusGeometry(.612, .035, 14, 72), v => { v.y *= 1.1; }), m, 0, -.37, 0, PI / 2);
  add(g, taper(cyl(.66, .67, .3, 48, true, -PI * .36, PI * .72), v => { v.z *= 1.14; }), m, 0, -.1, .03);
  add(g, taper(cyl(.675, .685, .07, 48, true, -PI * .3, PI * .6), v => { v.z *= 1.15; }), dark, 0, -.07, .03);
  for (const y of [.06, -.26]) add(g, taper(new T.TorusGeometry(.67, .03, 12, 48, PI * .72), v => { v.y *= 1.14; }), m, 0, y, .03, -PI / 2, 0, PI * .14).rotation.set(PI / 2, 0, PI * .14);
  for (const s of [-1, 1]) { add(g, box(.12, .34, .3), m, s * .64, -.12, 0); add(g, cyl(.09, .09, .06, 24), dark, s * .71, -.1, .02, 0, 0, PI / 2); }
  add(g, box(.1, .05, .95), m, 0, .62, -.02); return g;
}
const base = (g, r, text, m = BLACK, h = .42) => { add(g, cyl(r, r * 1.06, h, 96), m, 0, h / 2, 0); add(g, new T.TorusGeometry(r, .035, 14, 96), G, 0, h, 0, PI / 2); add(g, new T.TorusGeometry(r * 1.06, .04, 14, 96), G, 0, .03, 0, PI / 2); ring(g, text, r * 1.045, h / 2, h * .8, 104, m === BLACK ? undefined : '#5b3703'); return h; };

export const CUPS = {
  // Black column, golden airdrop crate, helmet on top.
  BGIS(g) {
    add(g, taper(box(1.36, 2.75, 1.36), v => { const k = 1.06 - (v.y + 1.375) / 2.75 * .1; v.x *= k; v.z *= k; }), BLACK, 0, 1.375, 0);
    add(g, box(1.56, .1, 1.56), G, 0, .05, 0);
    const front = words('BGIS', 1.2, .7, 330), side = words('CHAMPIONS', 1.85, .42, 170);
    add(g, new T.PlaneGeometry(1.2, .7), front, 0, .75, .725, -.018); add(g, new T.PlaneGeometry(1.85, .42), side, .727, 1.06, 0, 0, PI / 2, PI / 2);
    const y = 2.72; add(g, box(1.42, 1.0, 1.42), DEEP, 0, y + .32, 0);
    for (let i = 0; i < 9; i++) for (const [a, b] of [[0, 1], [1, 0]]) for (const s of [-1, 1]) { const o = -.64 + i * .16, len = 1.08 + ((i * 7) % 5) * .07; add(g, a ? box(.1, len, .09) : box(.1, len, .09), G, a ? s * .73 : o, y + .84 - len / 2, a ? o : s * .73, 0, a ? PI / 2 : 0, 0); }
    add(g, box(1.66, .2, 1.66), G, 0, y + .9, 0); add(g, taper(box(1.6, .16, 1.6), v => { if (v.y > 0) { v.x *= .9; v.z *= .9; } }), G, 0, y + 1.06, 0);
    for (const x of [-.42, .42]) { add(g, box(.12, .62, 1.7), DEEP, x, y + .66, 0); add(g, box(.12, .05, 1.64), DEEP, x, y + 1.15, 0); }
    for (const x of [-.8, .8]) for (const z of [-.8, .8]) add(g, new T.ConeGeometry(.13, .5, 4), G, x * .98, y + .56, z * .98, PI, PI / 4);
    const h = helmet(); h.scale.setScalar(.82); h.position.set(0, y + 1.5, 0); h.rotation.y = -.25; g.add(h); return 4.75;
  },
  // Tall golden bucket held by three arms.
  BMPS(g) {
    const h = base(g, .82, 'CHAMPIONS', DEEP, .4);
    add(g, lathe([[0, h], [.62, h], [.5, h + .12], [.3, h + .4], [.26, h + .6], [.36, h + .95], [.58, h + 1.3], [.86, h + 1.62], [.92, h + 1.75], [.98, h + 2.5], [1.06, h + 3.05], [1.16, h + 3.12], [1.18, h + 3.32], [1.1, h + 3.38], [.98, h + 3.3], [.9, h + 2.6], [0, h + 2.5]]), G);
    add(g, new T.TorusGeometry(.95, .035, 12, 96), DEEP, 0, h + 1.9, 0, PI / 2); add(g, new T.TorusGeometry(1.03, .03, 12, 96), DEEP, 0, h + 2.86, 0, PI / 2);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, c = new T.CatmullRomCurve3([[.62, h - .02], [.7, h + .5], [.98, h + 1.15], [1.26, h + 1.75], [1.3, h + 2.05], [1.02, h + 2.2]].map(([r, y]) => new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r))), s = new T.Shape(); s.moveTo(-.05, -.13); s.lineTo(.05, -.13); s.lineTo(.05, .13); s.lineTo(-.05, .13); s.closePath(); add(g, new T.TubeGeometry(c, 40, .085, 6), G); }
    add(g, new T.PlaneGeometry(1.0, .6), words('BMPS', 1.0, .6, 330, '#5b3703'), 0, h + 2.38, 1.0, -.09); return 3.85;
  },
  // Slim column with the heavy squared head.
  BGMS(g) {
    add(g, flat(cyl(1.12, 1.22, .26, 8)), BLACK, 0, .13, 0, 0, PI / 8); add(g, flat(cyl(.98, 1.08, .3, 8)), G, 0, .4, 0, 0, PI / 8); add(g, flat(cyl(.76, .94, .2, 8)), DEEP, 0, .64, 0, 0, PI / 8);
    add(g, box(1.0, .34, .1), BLACK, 0, .3, 1.06, -.14); add(g, new T.PlaneGeometry(.98, .32), words('BGMS', .98, .32, 230), 0, .305, 1.125, -.14);
    add(g, lathe([[.72, .72], [.62, 1.0], [.5, 1.5], [.45, 2.1], [.47, 2.6], [.56, 2.95], [.6, 3.0]]), G);
    for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6; add(g, taper(box(.2, 2.3, .1), v => { v.x *= 1 - (v.y + 1.15) / 2.3 * .3; }), DEEP, Math.sin(a) * .54, 1.86, Math.cos(a) * .54, .08 * Math.cos(a), a, -.08 * Math.sin(a) * 0); }
    add(g, cyl(.72, .62, .22, 96), G, 0, 3.1, 0); add(g, cyl(.76, .76, .52, 96), DEEP, 0, 3.46, 0); add(g, new T.TorusGeometry(.77, .04, 12, 96), G, 0, 3.24, 0, PI / 2); add(g, new T.TorusGeometry(.77, .05, 12, 96), G, 0, 3.72, 0, PI / 2); add(g, cyl(.82, .82, .3, 96), G, 0, 3.9, 0); add(g, cyl(.62, .7, .12, 96), DEEP, 0, 4.08, 0);
    for (let i = 0; i < 10; i++) { const a = i * PI / 5; add(g, box(.22, .2, .06), BLACK, Math.sin(a) * .77, 3.48, Math.cos(a) * .77, 0, a); } return 4.15;
  },
  // Twisting black and gold pillar under a helmet.
  BMSD(g) {
    const h = base(g, .84, 'CHAMPIONS', BLACK, .5), n = 9, N = 26, tall = 2.35, P = (i, j) => { const t = j / N, r = .74 - .42 * Math.sin(PI * Math.min(1, t * 1.08)) ** .8 + .12 * t, a = i / n * 2 * PI + t * 1.35; return [Math.sin(a) * r, h + t * tall, Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) { add(g, strip((a, j) => P(i + a, j), 1, N), i % 3 === 1 ? BLACK : i % 3 === 0 ? G : DEEP); }
    add(g, cyl(.5, .42, .12, 64), G, 0, h + tall + .02, 0); const k = helmet(G); k.scale.setScalar(1.32); k.position.set(0, h + tall + .62, 0); k.rotation.y = -.3; g.add(k); return 4.35;
  },
  // Dark crown cup with golden points on a fluted stem.
  BMIC(g) {
    add(g, flat(cyl(.95, 1.05, .3, 8)), BLACK, 0, .15, 0, 0, PI / 8); add(g, new T.TorusGeometry(.92, .04, 4, 8), G, 0, .31, 0, PI / 2, 0, PI / 8);
    for (let i = 0; i < 20; i++) { const a = i / 20 * 2 * PI, c = new T.CatmullRomCurve3([[.82, .3], [.5, .8], [.32, 1.3], [.36, 1.75]].map(([r, y]) => new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r))); add(g, new T.TubeGeometry(c, 20, .06, 6), i % 2 ? G : DEEP); }
    const n = 8, r0 = .38, r1 = 1.16, y0 = 1.65, y1 = 3.55; add(g, flat(cyl(r1, r0, y1 - y0, n, true)), new T.MeshPhysicalMaterial({ ...{ color: 0x1b1d22, metalness: .7, roughness: .16, clearcoat: 1, side: T.DoubleSide, envMapIntensity: 1.7 } }), 0, (y0 + y1) / 2, 0, 0, PI / 8);
    for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + PI / 8, m = (i + .5) / n * 2 * PI + PI / 8, k = Math.cos(PI / n), v = (r, y, b) => new T.Vector3(Math.sin(b) * r, y, Math.cos(b) * r); add(g, new T.TubeGeometry(new T.LineCurve3(v(r0, y0, a), v(r1, y1, a)), 2, .035, 8), G);
      const A = v(r1, y1, a), B = v(r1, y1, a + 2 * PI / n), C = v(r1 * 1.12 * k, y1 + .62, m), D = v(r1 * k * .98, y1 - .3, m), s = new T.BufferGeometry(); s.setAttribute('position', new T.Float32BufferAttribute([A, D, C, D, B, C].flatMap(p => p.toArray()), 3)); s.computeVertexNormals(); add(g, s, gold({ side: T.DoubleSide })); }
    add(g, new T.PlaneGeometry(.78, .5), words('BMIC', .78, .5, 330), 0, 2.95, .915, -.38); return 4.2;
  },
  // World championship: two golden waves rising around a cup.
  WORLD(g) {
    const h = base(g, .86, 'CHAMPIONS', BLACK, .46); add(g, lathe([[0, h], [.6, h], [.42, h + .14], [.22, h + .5], [.2, h + .8], [.4, h + 1.15], [.72, h + 1.6], [.86, h + 2.2], [.84, h + 2.7], [.78, h + 2.74], [.7, h + 2.2], [0, h + 1.8]]), G);
    for (let i = 0; i < 3; i++) { const a = i * 2 * PI / 3 + .3, pts = [], n = 46; for (let j = 0; j <= n; j++) { const t = j / n, r = .3 + 1.0 * Math.sin(PI * (.12 + t * .62)), b = a + t * 1.9, y = h + .25 + t * 3.35, w = .05 + .34 * Math.sin(PI * Math.min(1, .1 + t * .95)); pts.push([new T.Vector3(Math.sin(b) * r, y, Math.cos(b) * r), new T.Vector3(Math.sin(b + w * .9) * r * .93, y - w * .8, Math.cos(b + w * .9) * r * .93)]); } add(g, strip((a, j) => pts[j][a].toArray(), 1, n), gold({ side: T.DoubleSide, roughness: .16 })); add(g, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => p[0])), 80, .045, 8), G); }
    return 4.2;
  },
  // Chennai: four golden claws around a dark gem.
  CEGC(g) {
    const h = base(g, .86, 'CHAMPIONS', DEEP, .44); add(g, flat(cyl(.34, .66, .7, 6)), G, 0, h + .35, 0);
    for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, c = new T.CatmullRomCurve3([[.42, h + .3], [.4, h + 1.1], [.72, h + 1.9], [1.0, h + 2.6], [.86, h + 3.3], [.62, h + 3.75]].map(([r, y]) => new T.Vector3(Math.sin(a) * r, y, Math.cos(a) * r))), t = new T.TubeGeometry(c, 60, .24, 5), p = t.attributes.position; for (let k = 0; k < p.count; k++) { const s = Math.floor(k / 6) / 60, q = c.getPoint(s), z = Math.max(.08, 1 - s ** 2 * .95); p.setXYZ(k, q.x + (p.getX(k) - q.x) * z, q.y + (p.getY(k) - q.y) * z, q.z + (p.getZ(k) - q.z) * z); } add(g, flat(t), i % 2 ? G : DEEP); }
    add(g, new T.OctahedronGeometry(.56), BLACK, 0, h + 2.35, 0, 0, .5).scale.y = 1.25; add(g, flat(cyl(.3, .36, 1.2, 6)), G, 0, h + 1.1, 0); return 4.3;
  },
  // Everything else.
  CUP(g) {
    const h = base(g, .8, 'CHAMPIONS', BLACK, .46); add(g, lathe([[0, h], [.56, h], [.4, h + .16], [.17, h + .55], [.15, h + .9], [.3, h + 1.1], [.74, h + 1.4], [1.0, h + 1.95], [1.08, h + 2.7], [1.16, h + 3.05], [1.12, h + 3.1], [1.0, h + 2.7], [0, h + 2.2]]), G); add(g, new T.TorusGeometry(.2, .06, 14, 60), DEEP, 0, h + .92, 0, PI / 2);
    for (const s of [-1, 1]) add(g, new T.TubeGeometry(new T.CatmullRomCurve3([[1.08, 2.85], [1.62, 2.8], [1.72, 2.2], [1.3, 1.6], [.8, 1.5]].map(([x, y]) => new T.Vector3(s * x, h + y, 0))), 50, .075, 12), G); return 3.65;
  },
};

// A photo studio in a box: soft panels that give metal something to reflect.
export function studio(r) {
  const s = new T.Scene(), p = (x, y, z, w, h, c, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new T.Color(0x4a3f2c); p(-6, 3, 4, 4, 10, 0xfff8ea, 9); p(7, 2, 3, 3, 10, 0xfff0d2, 7); p(0, 9, 0, 10, 7, 0xffffff, 7); p(2.5, 1, 8, 1.6, 8, 0xffffff, 6); p(-1.5, 0, 9, 3, 7, 0xffe9b8, 1.5); p(-3, -1, -7, 8, 5, 0x5aa9d6, 1.6); p(0, -7, 2, 10, 6, 0xa97c3a, 1.3); p(-8, -1, -2, 2, 6, 0xffcf8a, 2);
  const g = new T.PMREMGenerator(r); return g.fromScene(s, .025).texture;
}


// Opens one trophy to turn by hand, with everyone who has won it. Without 3D the picture is shown instead.
let dlg, stop;
export async function openCup({ name, title, sub, picture, list }) {
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.className = 'cupd'; document.body.append(dlg);
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-do=close]') || e.target.closest('a')) dlg.close(); });
    dlg.addEventListener('close', () => { stop?.(); stop = null; });
  }
  dlg.setAttribute('aria-label', title); dlg.innerHTML = `<div class="cupv"><img src="${picture}" alt=""><canvas aria-label="${title} trophy in 3D. Drag to turn it."></canvas><p>Drag to turn</p></div><div class="cupi"><h2>${title}</h2><p>${sub}</p><div class="cupl">${list}</div><button class="btn" data-do="close">Close</button></div>`;
  dlg.showModal(); stop?.();
  const cv = dlg.querySelector('canvas'), view = dlg.querySelector('.cupv'); let r, id, dead = false; stop = () => { dead = true; cancelAnimationFrame(id); if (r) { r.dispose(); r.forceContextLoss(); } };
  try {
    await Promise.all([document.fonts.load('900 100px Figtree'), document.fonts.load('800 100px "Baloo 2"')]); if (dead) return;
    r = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
    const s = new T.Scene(), g = new T.Group(); s.environment = studio(r); CUPS[name](g); s.add(g);
    const key = new T.DirectionalLight(0xfff0d0, 2.2); key.position.set(-4, 6, 6); s.add(key);
    const b = new T.Box3().setFromObject(g), c = b.getCenter(new T.Vector3()), z = b.getSize(new T.Vector3()), cam = new T.PerspectiveCamera(22, 1, .1, 100), wide = Math.hypot(z.x, z.z);
    const fit = () => { const w = view.clientWidth, h = view.clientHeight; r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.setSize(w, h, false); cam.aspect = w / h; const d = Math.max(z.y * 1.26, wide * 1.04 / cam.aspect) / 2 / Math.tan(PI * 11 / 180) + wide / 2; cam.position.set(0, c.y + d * .15, d); cam.lookAt(0, c.y, 0); cam.updateProjectionMatrix(); };
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let turn = name === 'BGIS' ? -.62 : -.28, speed = 0, from = null, idle = 0; fit(); addEventListener('resize', fit); const end = stop; stop = () => { removeEventListener('resize', fit); end(); };
    cv.addEventListener('pointerdown', e => { from = e.clientX; cv.setPointerCapture(e.pointerId); view.classList.add('held'); }); cv.addEventListener('pointermove', e => { if (from === null) return; speed = (e.clientX - from) * .009; turn += speed; from = e.clientX; idle = 0; }); for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => { from = null; });
    const frame = () => { if (dead) return; id = requestAnimationFrame(frame); if (from === null) { turn += speed; speed *= .95; if (!calm && ++idle > 40) turn += .006; } g.rotation.y = turn; r.render(s, cam); };
    view.classList.add('on'); frame();
  } catch (e) { console.warn('3D is not available here, showing the picture instead', e); }
}
