// The 3D maps on the home page. Everything here is our own artwork: a painted ground, a terrain picture and a list of
// trees, houses and towns for each map. They are painted by tools/maps.html. The second and third are loaded only when they are shown.
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

const S = 10, LIFT = 2.1, SEA = .02 / .75;
const load = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
// Every map has its own sea: steel blue, turquoise and jade.
const SEAS = { erangel: [[.02, .19, .36], [.34, .62, .70]], miramar: [[.012, .27, .42], [.20, .78, .74]], rondo: [[.0, .33, .33], [.36, .92, .70]] };
const FILES = { erangel: ['maps/erangel.png', 'maps/erangel.webp', 'maps/erangel.json'], miramar: ['maps/miramar.png', 'maps/miramar.webp', 'maps/miramar.json'], rondo: ['maps/rondo.png', 'maps/rondo.webp', 'maps/rondo.json'] };

export async function createIsland(canvas, { still = false, night = false, onFrame = () => {}, shot = null } = {}) { // `shot` sets the camera for the pictures made by tools/shots.html
  const read = async name => {
    const [a, b, c] = FILES[name], [heights, ground, props] = await Promise.all([load(a), new T.TextureLoader().loadAsync(b), fetch(c).then(r => r.json())]);
    const n = heights.width, c2 = Object.assign(document.createElement('canvas'), { width: n, height: n }), g2 = c2.getContext('2d', { willReadFrequently: true }); g2.drawImage(heights, 0, 0);
    const px = g2.getImageData(0, 0, n, n).data; ground.colorSpace = T.SRGBColorSpace; ground.anisotropy = 4;
    const at = (u, v) => {
      const x = Math.min(n - 1.001, Math.max(0, u * (n - 1))), y = Math.min(n - 1.001, Math.max(0, v * (n - 1))), i = x | 0, j = y | 0, a = x - i, b = y - j, p = (X, Y) => px[(Y * n + X) * 4] / 255;
      return Math.max(0, ((p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b - SEA) * .75 * LIFT);
    };
    // places for the team flags: the towns first, then other spots on land with room around them
    const spots = [...props.towns]; for (const [u, v] of props.trees) { if (spots.length >= 16) break; if (at(u, v) > .05 && spots.every(a => Math.hypot(a[0] - u, a[1] - v) > .1)) spots.push([u, v]); }
    return { name, ground, props, at, spots };
  };
  // while one map turns into the next, `cur` is the new one, `old` the last one and `m` how far it has got
  let cur = await read('erangel'), old = null, m = 1; const maps = new Map([['erangel', cur]]);
  const at = (u, v) => (old ? old.at(u, v) * (1 - U.part.value) + cur.at(u, v) * U.part.value : cur.at(u, v));
  const pos = (u, v, up = 0) => new T.Vector3((u - .5) * S, at(u, v) + up, (v - .5) * S);

  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75));
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 80);
  const sun = new T.DirectionalLight(0xffffff, 2.2), sky = new T.HemisphereLight(0xffffff, 0x9fc7a0, 1.7);
  sun.position.set(-5, 8, -4); scene.add(sun, sky);

  // ground and sea: one painted sheet, cut to a disc, with the play zone tinted in the shader
  const geo = new T.PlaneGeometry(S, S, 200, 200).rotateX(-Math.PI / 2), P = geo.attributes.position;
  const rise = (w, a) => { for (let i = 0; i < a.count; i++) a.array[i] = w.at(P.getX(i) / S + .5, P.getZ(i) / S + .5); a.needsUpdate = true; }, yA = new T.BufferAttribute(new Float32Array(P.count), 1), yB = new T.BufferAttribute(new Float32Array(P.count), 1);
  rise(cur, yA); geo.setAttribute('yA', yA); geo.setAttribute('yB', yB);
  const U = { zone: { value: new T.Vector3(0, 0, 9) }, time: { value: 0 }, dark: { value: 0 }, deep: { value: new T.Vector3(...SEAS.erangel[0]) }, shal: { value: new T.Vector3(...SEAS.erangel[1]) }, next: { value: cur.ground }, part: { value: 0 } };
  const land = new T.MeshBasicMaterial({ map: cur.ground });
  land.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;attribute float yA;attribute float yB;uniform float part;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y=mix(yA,yB,part);vP=transformed;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;uniform vec3 zone;uniform float time;uniform float dark;uniform float part;uniform sampler2D next;uniform vec3 deep;uniform vec3 shal;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        if(part>0.)diffuseColor=mix(diffuseColor,texture2D(next,vMapUv),part);
        float far=length(vP.xz);if(far>4.9)discard;
        float wet=1.-smoothstep(.0,.03,vP.y);
        float shallow=smoothstep(.02,.34,diffuseColor.g);
        vec3 water=mix(deep,shal,shallow)+.03*sin(vP.x*5.+time*1.3+sin(vP.z*3.+time))*sin(vP.z*6.-time);
        water=mix(water,vec3(.85,1.,.97),smoothstep(.42,.7,diffuseColor.g)*.8);
        diffuseColor.rgb=mix(diffuseColor.rgb*1.45,water,wet);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.24,.32,.56),dark);
        float z=length(vP.xz-zone.xy)-zone.z;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.34,.98),smoothstep(0.,.05,z)*.34);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),(1.-smoothstep(.025,.05,abs(z)))*step(zone.z,8.));`);
  };
  const sheet = new T.Mesh(geo, land); sheet.frustumCulled = false; scene.add(sheet);
  // the thick edge that makes it look like a slice of sea
  const rim = new T.CylinderGeometry(4.9, 4.55, .62, 128, 6, true), col = [], q = rim.attributes.position;
  for (let i = 0; i < q.count; i++) { const k = (q.getY(i) + .31) / .62, a = new T.Color(0x0a5a78).lerp(new T.Color(0x27b7c4), k); col.push(a.r, a.g, a.b); }
  rim.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const rimM = new T.MeshBasicMaterial({ vertexColors: true }), edge = new T.Mesh(rim, rimM); edge.position.y = -.31; scene.add(edge);

  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), C = new T.Color();
  const lam = o => new T.MeshLambertMaterial(o), walls = lam({ color: 0xfff3dc, emissive: 0xffc04d, emissiveIntensity: 0 }), adobe = lam({ color: 0xf3cf9a, emissive: 0xffb040, emissiveIntensity: 0 }), panes = lit => { const c = Object.assign(document.createElement('canvas'), { width: 32, height: 32 }), g = c.getContext('2d'); g.fillStyle = lit ? '#000' : '#fff'; g.fillRect(0, 0, 32, 32); for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) { g.fillStyle = lit ? ((x * 7 + y * 5 + x * y) % 3 ? '#e8a94e' : '#1d2b48') : '#b4c8d6'; g.fillRect(x * 16 + 3, y * 8 + 2, 10, 4); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }, towers = lam({ map: panes(false), emissiveMap: panes(true), emissive: 0xffffff, emissiveIntensity: 0 }), plain = lam({ vertexColors: true });
  // several coloured shapes in one, so a cactus or a pagoda is drawn as quickly as a plain cone
  const fuse = list => { const p = [], n = [], c = [], g = new T.BufferGeometry(); for (const [x, hex] of list) { const f = x.index ? x.toNonIndexed() : x; p.push(...f.attributes.position.array); n.push(...f.attributes.normal.array); C.setHex(hex); for (let i = 0; i < f.attributes.position.count; i++) c.push(C.r, C.g, C.b); } for (const [k, v] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new T.Float32BufferAttribute(v, 3)); return g; };
  const tube = (a, b, h, x, y, z, k = 5) => new T.CylinderGeometry(a, b, h, k).translate(x, y, z), cone = (a, h, x, y, z, k = 6) => new T.ConeGeometry(a, h, k).translate(x, y, z), cube = (w, h, d, x, y, z) => new T.BoxGeometry(w, h, d).translate(x, y, z);
  const SHAPES = {
    cactus: () => fuse([[tube(.024, .028, .21, 0, .1, 0, 6), 0xffffff], [tube(.014, .014, .06, .04, .09, 0).rotateZ(0), 0xe6f5da], [cube(.05, .02, .02, .03, .07, 0), 0xe6f5da], [tube(.013, .013, .05, -.038, .13, 0), 0xe6f5da], [cube(.05, .018, .018, -.026, .11, 0), 0xe6f5da]]),
    round: () => fuse([[tube(.012, .016, .08, 0, .04, 0), 0xc99a6a], [new T.IcosahedronGeometry(.075, 1).scale(1, .86, 1).translate(0, .125, 0), 0xffffff]]),
    bamboo: () => fuse([[-.03, 0, .24], [.026, .02, .3], [0, -.03, .2]].flatMap(([x, z, h]) => [[tube(.007, .009, h, x, h / 2, z, 4), 0xf2f0a0], [cone(.036, .13, x, h, z, 5), 0xffffff]])),
    tank: () => fuse([...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => [tube(.01, .01, .3, x * .06, .15, z * .06, 4), 0x8c5a3a]), [tube(.1, .1, .14, 0, .36, 0, 12), 0xd9e4e6], [cone(.115, .07, 0, .465, 0, 12), 0xe8593c]]),
    pine: () => fuse([[tube(.01, .013, .05, 0, .025, 0, 4), 0xa07a55], [cone(.06, .12, 0, .1, 0), 0xffffff], [cone(.044, .1, 0, .17, 0), 0xffffff]]),
    bridge: () => fuse([[cube(1, .035, .1, 0, .16, 0), 0xd9d3c4], [cube(1, .05, .012, 0, .2, .05), 0xc24a34], [cube(1, .05, .012, 0, .2, -.05), 0xc24a34], ...[-.3, 0, .3].flatMap(x => [[cube(.045, .3, .12, x, .02, 0), 0xb9b2a2], [cube(.03, .2, .014, x, .28, .05), 0xc24a34], [cube(.03, .2, .014, x, .28, -.05), 0xc24a34], [cube(.03, .02, .11, x, .37, 0), 0xc24a34]])]),
    radar: () => fuse([[cube(.16, .07, .12, 0, .035, 0), 0xd8d2c0], [tube(.016, .02, .3, .12, .15, 0), 0xe9eef0], [tube(.021, .021, .05, .12, .13, 0), 0xe0492f], [tube(.019, .019, .05, .12, .24, 0), 0xe0492f], [new T.IcosahedronGeometry(.075, 1).translate(-.02, .13, 0), 0xf4f7f8]]),
    stacks: () => fuse([[cube(.24, .1, .14, 0, .05, 0), 0xc9b89a], ...[-.06, .06].flatMap(x => [[tube(.026, .036, .34, x, .22, 0, 8), 0xe7e0d2], [tube(.028, .029, .05, x, .36, 0, 8), 0xd4462e]])]),
    pagoda: () => fuse([[cube(.26, .04, .26, 0, .02, 0), 0xe8dcc4], ...[0, 1, 2].flatMap(i => [[cube(.17 - i * .035, .085, .17 - i * .035, 0, .08 + i * .125, 0), 0xd8452f], [new T.ConeGeometry(.19 - i * .035, .07, 4).rotateY(Math.PI / 4).translate(0, .155 + i * .125, 0), 0x2f6f6b]]), [cone(.012, .08, 0, .46, 0, 4), 0xffd65c]]),
  }, made = {}, shape = k => made[k] ||= SHAPES[k]();
  const build = w => {
    const G = new T.Group(), { props, name } = w, spot = (u, v, up = 0) => new T.Vector3((u - .5) * S, w.at(u, v) + up, (v - .5) * S);
    const many = (g, m, list, put) => { const x = new T.InstancedMesh(g, m, list.length); list.forEach((o, i) => put(o, i, x)); x.frustumCulled = false; G.add(x); return x; };
    const plant = (g, mat, list, hue) => list.length && many(g, mat, list, ([u, v, s], i, x) => { x.setMatrixAt(i, M.compose(spot(u, v, -.01), Q.setFromEuler(E.set(0, name === 'erangel' ? 0 : i * 2.4, 0)), V.set(s, s * (1 + (i % 5) * .1), s))); x.setColorAt(i, hue(i)); });
    if (name === 'erangel') { plant(shape('pine'), plain, props.trees.filter(t => t[3] !== 2), i => C.setHSL(.36 + (i % 7) * .012, .4, .17 + (i % 4) * .025)); plant(shape('round'), plain, props.trees.filter(t => t[3] === 2), i => C.setHSL(.1 + (i % 6) * .014, .6, .36 + (i % 4) * .03)); }
    else if (name === 'miramar') plant(shape('cactus'), plain, props.trees, i => C.setHSL(.27 + (i % 5) * .012, .42, .33 + (i % 4) * .03));
    else { plant(shape('round'), plain, props.trees.filter(t => !t[3]), i => C.setHSL(.33 + (i % 7) * .014, .55, .3 + (i % 4) * .035)); plant(shape('round'), plain, props.trees.filter(t => t[3] === 2), i => C.setHSL(.94 + (i % 5) * .009, .72, .62 + (i % 4) * .04)); plant(shape('bamboo'), plain, props.trees.filter(t => t[3] === 1), i => C.setHSL(.24 + (i % 4) * .012, .58, .42 + (i % 3) * .035)); }
    const roofs = name === 'miramar' ? [0xe2703f, 0xf6e3c0, 0x49b3b0, 0xd9a05b, 0xf0b34a] : name === 'rondo' ? [0x35505e, 0x2f6f6b, 0x4b7f78, 0x46525f, 0x5b7f8f] : [0xc8452f, 0xb5392b, 0xd8623f, 0x8f3a2c, 0xc98a4a], flat = name === 'miramar';
    const set = up => ([u, v, a, w, h], i, x) => x.setMatrixAt(i, M.compose(spot(u, v, up), Q.setFromEuler(E.set(0, -a, 0)), V.set(w * .0175, 1, h * .0175)));
    many(new T.BoxGeometry(1, .1, 1), flat ? adobe : walls, props.houses, set(.045)); const roof = many(flat ? new T.BoxGeometry(.9, .022, .9) : new T.ConeGeometry(.78, .075, 4).rotateY(Math.PI / 4), lam({}), props.houses, set(flat ? .1 : .13)); props.houses.forEach((h, i) => roof.setColorAt(i, C.setHex(roofs[h[5] % 5])));
    if (props.blocks) { const tint = flat ? [0xf0d2a0, 0xe0a56c, 0xf7e6c6, 0xd98e63, 0xcfe0da] : [0xbfd9ea, 0x8fb9d6, 0xe9f1f5, 0x6f9fc4, 0xd5e4e0], b = many(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), towers, props.blocks, ([u, v, a, w, h, up], i, x) => x.setMatrixAt(i, M.compose(spot(u, v, -.02), Q.setFromEuler(E.set(0, -a, 0)), V.set(w * .0175, up, h * .0175)))); props.blocks.forEach((h, i) => b.setColorAt(i, C.setHex(tint[h[6] % 5]))); }
    for (const [k, u, v, a, s] of props.marks || []) { const o = new T.Mesh(shape(k), plain); o.position.copy(spot(u, v)); o.rotation.y = a; o.scale.setScalar(s); G.add(o); }
    w.group = G; G.visible = false; scene.add(G); return w;
  };
  build(cur).group.visible = true;

  // zone wall
  const wall = new T.Mesh(new T.CylinderGeometry(1, 1, 1.5, 96, 1, true).translate(0, .75, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: U,
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 u;uniform float time;void main(){float s=.75+.25*sin(u.y*26.-time*2.);gl_FragColor=vec4(mix(vec3(.2,.5,1.),vec3(.75,.93,1.),1.-u.y),pow(1.-u.y,1.7)*.5*s);}' }));
  scene.add(wall);

  // clouds, plane and airdrops
  const puff = new T.SphereGeometry(1, 14, 10), cloudM = lam({ color: 0xffffff, transparent: true, opacity: .93 }), clouds = [];
  for (let i = 0; i < 6; i++) { const g = new T.Group(); for (let k = 0; k < 4; k++) { const m = new T.Mesh(puff, cloudM); m.scale.set(.36 - Math.abs(k - 1.4) * .09, .19, .25); m.position.set(k * .29 - .43, (k % 2) * .08, (k % 3) * .1); g.add(m); } g.userData = { a: i * 1.05, r: 5.3 + (i % 3) * .5, y: 1.9 + (i % 2) * .7 }; scene.add(g); clouds.push(g); }
  const plane = new T.Group(), grey = lam({ color: 0xf4f7fa }), red = lam({ color: 0xff5a3c }), part = (g, m, x, y, z) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); plane.add(o); };
  part(new T.CapsuleGeometry(.1, .62, 4, 10).rotateZ(Math.PI / 2), grey, 0, 0, 0); part(new T.BoxGeometry(.2, .025, 1.25), red, .03, .05, 0); part(new T.BoxGeometry(.1, .02, .42), red, -.36, .06, 0); part(new T.BoxGeometry(.12, .2, .02), red, -.37, .14, 0); scene.add(plane);
  const dome = new T.SphereGeometry(.2, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), box = new T.BoxGeometry(.11, .11, .11), crate = lam({ color: 0xc98a4b }), drops = [];
  for (let i = 0; i < 9; i++) { const g = new T.Group(), d = new T.Mesh(dome, lam({ color: 0xff5a3c, side: T.DoubleSide })), b = new T.Mesh(box, crate); d.position.y = .3; d.scale.y = .8; g.add(d, b); g.visible = false; scene.add(g); drops.push(g); }
  let palette = [0xff5a3c, 0xffc833, 0x22b8f0], turn = 0;
  const drop = (x, z, y, color) => { const g = drops.find(d => !d.visible); if (!g || Math.hypot(x, z) > 4.3) return; g.visible = true; g.scale.setScalar(1); g.position.set(x, y, z); g.children[0].material.color.set(color ?? palette[turn++ % palette.length]); g.userData = { t: turn }; };

  const spots = cur.spots.map(s => [...s]); let asked = '', az = -.35, vel = 0, want = null, zone = { x: 0, z: 0, r: 9 }, goal = { ...zone }, drag = null, on = true, last = 0, lit = night ? 1 : 0, w = 0, h = 0, t = 3, next = 0, moved = 0;
  const look = new T.Vector3(0, .1, 0), lookTo = look.clone(); let dist = 1, distTo = 1;
  const size = () => { const b = canvas.parentElement.getBoundingClientRect(); if (Math.abs(b.width - w) > 1 || Math.abs(b.height - h) > 1) { w = b.width; h = b.height; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); } };
  const frame = dt => {
    size(); if (!w) return; t += dt; const k = still ? 1 : 1 - Math.exp(-dt * 3.2);
    if (!drag) { if (!still) az += vel * dt + (want ? 0 : .055 * dt); vel *= Math.exp(-dt * 3); }
    for (const a of ['x', 'z', 'r']) zone[a] += (goal[a] - zone[a]) * k;
    lit += ((night ? 1 : 0) - lit) * k; look.lerp(lookTo, k); dist += (distTo - dist) * k;
    if (old) {
      m = still ? 1 : Math.min(1, m + dt / 1.7); const e = m * m * (3 - 2 * m); U.part.value = e; old.group.scale.y = Math.max(.001, 1 - e); cur.group.scale.y = Math.max(.001, e); [U.deep, U.shal].forEach((v, k) => v.value.set(...SEAS[old.name][k]).lerp(V.set(...SEAS[cur.name][k]), e)); spots.forEach((s, i) => { const a = old.spots[i], b = cur.spots[i]; s[0] = a[0] + (b[0] - a[0]) * e; s[1] = a[1] + (b[1] - a[1]) * e; });
      if (m === 1) { old.group.visible = false; old = null; yA.array.set(yB.array); yA.needsUpdate = true; land.map = cur.ground; U.part.value = 0; }
    }
    U.time.value = t; U.dark.value = lit; U.zone.value.set(zone.x, zone.z, zone.r); wall.position.set(zone.x, 0, zone.z); wall.scale.set(zone.r, 1, zone.r); wall.visible = zone.r < 6;
    sun.intensity = 2.2 - lit * 1.75; sky.intensity = 1.7 - lit * 1.05; sun.color.setHSL(.6, lit * .6, 1 - lit * .25); walls.emissiveIntensity = adobe.emissiveIntensity = lit * .9; towers.emissiveIntensity = lit; rimM.color.setScalar(1 - lit * .5); cloudM.opacity = .93 - lit * .5;
    clouds.forEach(g => { const u = g.userData, a = u.a + t * .03; g.position.set(Math.cos(a) * u.r, u.y, Math.sin(a) * u.r); g.rotation.y = -a; });
    const lap = 16, p = (t % lap) / lap, dir = Math.floor(t / lap) * 2.2 + .5, s = p * 17 - 8.5, off = Math.sin(dir * 3) * 1.6; plane.position.set(Math.cos(dir) * s - Math.sin(dir) * off, 2.15, Math.sin(dir) * s + Math.cos(dir) * off); plane.rotation.y = -dir; plane.visible = !still && Math.abs(s) < 7.5;
    if (!still && t > next && Math.abs(s) < 3.6) { next = t + .75; drop(plane.position.x, plane.position.z, 2.05); }
    for (const g of drops) if (g.visible) { const u = g.position.x / S + .5, v = g.position.z / S + .5, floor = at(u, v) + .06; if (g.position.y > floor) { g.position.y -= dt * .42; g.rotation.z = Math.sin(t * 2 + g.userData.t) * .16; } else { g.scale.multiplyScalar(Math.exp(-dt * 2.4)); if (g.scale.x < .08) g.visible = false; } }
    const D = (cam.aspect < 1.15 ? 24.5 / Math.max(.72, cam.aspect) * .82 : 20.5) * dist, el = .66;
    cam.position.set(look.x + Math.sin(az) * D * Math.cos(el), look.y + D * Math.sin(el), look.z + Math.cos(az) * D * Math.cos(el)); cam.lookAt(look);
    if (shot) { clouds.forEach(g => { g.visible = false; }); cam.fov = shot.fov; cam.setViewOffset(w, h, -(shot.shift || 0) * w, (shot.lift || 0) * h, w, h); cam.position.set(...shot.from); cam.lookAt(...shot.look); } r.render(scene, cam); onFrame();
  };
  const loop = now => { if (!on) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; frame(dt); requestAnimationFrame(loop); };
  const wake = v => { if (still) return; const go = v && !document.hidden; if (go && !on) { on = true; last = performance.now(); requestAnimationFrame(loop); } else if (!go) on = false; };
  let seen = true; const io = new IntersectionObserver(e => { seen = e[0].isIntersecting; wake(seen); }); io.observe(canvas); document.addEventListener('visibilitychange', () => wake(seen));
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, az, t: performance.now() }; moved = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; const d = e.clientX - drag.x; moved = Math.abs(d); vel = ((drag.az - d * .008) - az) * 30; az = drag.az - d * .008; if (still) frame(0); });
  const up = () => { drag = null; vel = Math.max(-2.5, Math.min(2.5, vel)); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const ro = new ResizeObserver(() => still && frame(0)); ro.observe(canvas.parentElement);
  if (still) frame(0); else requestAnimationFrame(loop);

  const poke = () => still && frame(0);
  return {
    spots,
    project(u, v) { const p = pos(u, v, .28).project(cam); return { x: (p.x + 1) / 2 * w, y: (1 - p.y) / 2 * h, z: p.z }; },
    setZone(z) { goal = z ? { x: (z[0] - .5) * S, z: (z[1] - .5) * S, r: z[2] * S } : { x: 0, z: 0, r: 9 }; poke(); },
    focus(spot) { want = spot; lookTo.copy(spot ? pos(...spot) : new T.Vector3(0, .1, 0)); distTo = spot ? .62 : 1; poke(); },
    airdrop(spot, color) { const p = pos(...spot); drop(p.x, p.z, 2.1, color); },
    // Turns the ground into another map: the old trees sink, the hills move and the flags fly to their new places.
    async show(name) {
      asked = name;
      if (!maps.has(name)) { const w = build(await read(name)); r.initTexture(w.ground); maps.set(name, w); }
      while (old && asked === name) await new Promise(ok => setTimeout(ok, 80)); // the last change is still running
      const w = maps.get(name); if (w === cur || asked !== name) return false;
      old = cur; cur = w; m = 0; rise(w, yB); U.next.value = w.ground; w.group.scale.y = .001; w.group.visible = true; if (!still) vel += .9; poke(); return true;
    },
    aim(s) { shot = s; frame(0); },
    setNight(v) { night = v; poke(); }, setPalette(v) { palette = v; }, wasDragged: () => moved > 6,
  };
}
