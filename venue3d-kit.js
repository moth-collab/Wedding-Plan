/*
 * venue3d-kit.js — the parts box for venue3d.js: painted textures, shaped geometry (roses, pleats, gilt chairs),
 * the little bride, groom and orange cat, the sky, glows, fireworks, sky lanterns and petals.
 * Everything is drawn in code (no model files). `T` is the three.js module, handed in by venue3d.js.
 */
export const lerp = (a, b, t) => a + (b - a) * t;
export function prng(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
const TAU = Math.PI * 2;

export function createKit(T) {
  /* ---------------- painted textures ---------------- */
  function paint(w, h, draw, o = {}) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = o.aniso || 4;
    if (o.srgb !== false) t.colorSpace = T.SRGBColorSpace;
    return t;
  }
  const speck = (g, w, h, n, cols, rnd, a = .2, s = 2) => { for (let i = 0; i < n; i++) { g.globalAlpha = a * rnd(); g.fillStyle = cols[i % cols.length]; g.fillRect(rnd() * w, rnd() * h, s * (.4 + rnd()), s * (.4 + rnd())); } g.globalAlpha = 1; };
  const TX = {
    planks: () => paint(512, 512, (g, w, h) => {
      const r = prng(4), rows = 8, rh = h / rows;
      for (let i = 0; i < rows; i++) { let x = -r() * 200; while (x < w) { const l = 170 + r() * 160, v = r(); g.fillStyle = `hsl(${28 + v * 5},${32 + v * 8}%,${66 + v * 9}%)`; g.fillRect(x, i * rh, l, rh); g.strokeStyle = 'rgba(90,60,35,.10)'; for (let k = 0; k < 7; k++) { const y = i * rh + r() * rh; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + l * .3, y + r() * 5 - 2.5, x + l * .7, y + r() * 5 - 2.5, x + l, y); g.stroke(); } g.fillStyle = 'rgba(70,42,24,.42)'; g.fillRect(x + l - 1.5, i * rh, 1.5, rh); x += l; } g.fillStyle = 'rgba(70,42,24,.42)'; g.fillRect(0, i * rh, w, 1.5); }
    }),
    herring: () => paint(512, 512, (g, w) => {
      const r = prng(9), u = w / 8, tile = (x, y, a, b) => { const v = r(); g.fillStyle = `hsl(${27 + v * 6},${34 + v * 8}%,${61 + v * 11}%)`; g.fillRect(x, y, a, b); g.strokeStyle = 'rgba(80,50,30,.35)'; g.lineWidth = 1.4; g.strokeRect(x + .7, y + .7, a - 1.4, b - 1.4); };
      for (let i = -8; i < 16; i++) for (let j = -2; j < 5; j++) { const x = i * u, y = (i + j * 4) * u; for (const o of [-w, 0]) { tile(x, y + o, u * 2, u); tile(x, y + u + o, u, u * 2); } }
    }),
    marble: () => paint(512, 512, (g, w, h) => {
      const r = prng(21); g.fillStyle = '#F3ECE3'; g.fillRect(0, 0, w, h);
      for (const [ox, oy] of [[0, 0], [256, 0], [0, 256], [256, 256]]) {
        g.save(); g.beginPath(); g.rect(ox, oy, 256, 256); g.clip(); g.fillStyle = `rgba(${205 + r() * 30},${185 + r() * 30},${165 + r() * 30},.22)`; g.fillRect(ox, oy, 256, 256);
        for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(${165 + r() * 30},${138 + r() * 30},${118 + r() * 25},${.05 + r() * .16})`; g.lineWidth = .6 + r() * 3.4; let x = ox + r() * 256, y = oy; g.beginPath(); g.moveTo(x, y); while (y < oy + 256) { x += r() * 60 - 24; y += 18 + r() * 34; g.lineTo(x, y); } g.stroke(); }
        g.restore(); g.strokeStyle = 'rgba(170,138,96,.55)'; g.lineWidth = 2; g.strokeRect(ox + 1, oy + 1, 254, 254);
      }
    }),
    grass: () => paint(512, 512, (g, w, h) => {
      const r = prng(31); g.fillStyle = '#8CA869'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h, l = 3 + r() * 7; g.strokeStyle = `hsla(${82 + r() * 26},${28 + r() * 18}%,${34 + r() * 30}%,.5)`; g.lineWidth = .7 + r(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 4 - 2, y - l); g.stroke(); }
    }),
    paving: () => paint(512, 512, (g, w, h) => {
      const r = prng(15); g.fillStyle = '#E9DFCE'; g.fillRect(0, 0, w, h); speck(g, w, h, 5000, ['#B8A68C', '#FFF9EE', '#A8937A'], r, .3, 2.4);
      g.strokeStyle = 'rgba(140,118,90,.38)'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.strokeRect(0, i * 128, w, 128); for (let j = 0; j < 3; j++) { g.beginPath(); g.moveTo((j + (i % 2) * .5) * 171, i * 128); g.lineTo((j + (i % 2) * .5) * 171, i * 128 + 128); g.stroke(); } }
    }),
    facade: () => paint(256, 256, (g, w, h) => {
      const r = prng(5); g.fillStyle = '#E8E6E4'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 150 + r() * 40; g.fillStyle = `rgb(${v},${v + 8},${v + 16})`; g.fillRect(x * 16 + 3, y * 16 + 4, 10, 9); }
    }),
    facadeLit: () => paint(256, 256, (g, w, h) => {
      const r = prng(8); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) if (r() < .42) { g.fillStyle = ['#FFD9A0', '#FFC27A', '#FFE9C8', '#F9B8A8', '#CFE0FF'][Math.floor(r() * r() * 5)]; g.globalAlpha = .45 + r() * .55; g.fillRect(x * 16 + 3, y * 16 + 4, 10, 9); } g.globalAlpha = 1;
    }),
    waves: () => {   // tileable ripples, as a normal map
      const N = 256, H = new Float32Array(N * N), r = prng(77), W = [];
      for (let i = 0; i < 26; i++) { const m = 1 + Math.floor(r() * r() * 15), a = r() * TAU, kx = Math.round(Math.cos(a) * m), ky = Math.round(Math.sin(a) * m) || 1; W.push([kx, ky, r() * TAU, 1 / (1.5 + m * .8)]); }
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (const [kx, ky, p, a] of W) s += Math.sin((x * kx + y * ky) / N * TAU + p) * a; H[y * N + x] = s; }
      return paint(N, N, (g) => { const im = g.createImageData(N, N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, dx = (H[y * N + (x + 1) % N] - H[y * N + (x + N - 1) % N]) * 2.2, dy = (H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x]) * 2.2, l = Math.hypot(dx, dy, 1); im.data.set([(-dx / l * .5 + .5) * 255, (dy / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255, 255], i * 4); } g.putImageData(im, 0, 0); }, {srgb: false, aniso: 8});
    },
    blob: () => paint(64, 64, (g) => { const a = g.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, 'rgba(255,255,255,1)'); a.addColorStop(.45, 'rgba(255,255,255,.62)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); }),
    streak: () => paint(32, 128, (g) => { const im = g.createImageData(32, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) { const u = 1 - Math.abs(x - 15.5) / 16, v = y / 127, a = Math.pow(u, 1.6) * Math.pow(1 - v, 1.3) * (.72 + .28 * Math.sin(y * .9 + Math.sin(x * .7) * 1.4)); im.data.set([255, 255, 255, a * 255], (y * 32 + x) * 4); } g.putImageData(im, 0, 0); }),
    beam: () => paint(8, 128, (g) => { const a = g.createLinearGradient(0, 0, 0, 128); a.addColorStop(0, 'rgba(255,255,255,.85)'); a.addColorStop(.35, 'rgba(255,255,255,.28)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 8, 128); })
  };
  const made = {};
  const tex = (n, rx, ry) => { const t = made[n] || (made[n] = TX[n]()); if (rx == null) return t; const c = t.clone(); c.repeat.set(rx, ry == null ? rx : ry); c.needsUpdate = true; return c; };

  /* ---------------- geometry helpers ---------------- */
  const E3 = new T.Euler(), Q = new T.Quaternion(), V = (x, y, z) => new T.Vector3(x, y, z);
  const at = (x = 0, y = 0, z = 0, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) => new T.Matrix4().compose(V(x, y, z), Q.setFromEuler(E3.set(rx, ry, rz, 'YXZ')).clone(), V(sx, sy, sz));
  function merge(parts) {   // many small shapes, each with its own colour, as one mesh
    const G = parts.map(p => { const g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); if (p.m) g.applyMatrix4(p.m); return g; });
    const n = G.reduce((s, g) => s + g.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new T.Color();
    let o = 0;
    G.forEach((g, i) => { const k = g.attributes.position.count, gc = g.attributes.color; pos.set(g.attributes.position.array.subarray(0, k * 3), o * 3); nor.set(g.attributes.normal.array.subarray(0, k * 3), o * 3); c.set(parts[i].c == null ? 0xFFFFFF : parts[i].c); for (let j = 0; j < k; j++) { const q = (o + j) * 3; col[q] = c.r * (gc ? gc.getX(j) : 1); col[q + 1] = c.g * (gc ? gc.getY(j) : 1); col[q + 2] = c.b * (gc ? gc.getZ(j) : 1); } o += k; g.dispose(); });
    const out = new T.BufferGeometry(); out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('color', new T.BufferAttribute(col, 3)); return out;
  }
  function grid(nu, nv, f, shade) {   // a surface from f(u,v) -> [x,y,z]
    const p = [], ix = [], uv = [], c = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; p.push(...f(u, v)); uv.push(u, v); if (shade) { const s = shade(u, v); c.push(s, s, s); } }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1; ix.push(a, b, d, b, e, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); if (shade) g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const lathe = (pts, seg = 28) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg);
  const ball = (seg = 14) => new T.SphereGeometry(1, seg, Math.round(seg * .75));
  const S14 = ball(14), S8 = ball(8), CY = new T.CylinderGeometry(1, 1, 1, 14), CY6 = new T.CylinderGeometry(1, 1, 1, 6), CO = new T.ConeGeometry(1, 1, 12), BX = new T.BoxGeometry(1, 1, 1);

  /* a rose: a tight bud and three rings of cupped petals, darker towards the heart */
  function roseGeo(rings) {
    const parts = [{g: S8, m: at(0, .34, 0, .15, .26, .15), c: 0xA89A98}];
    rings.forEach(([n, r0, r1, h, w, curl, dark], k) => { for (let i = 0; i < n; i++) {
      const a0 = i / n * TAU + k * .7;
      parts.push({g: grid(3, 2, (u, v) => { const wd = w * (.55 + .75 * Math.sin(Math.PI * (.18 + v * .62))), a = a0 + (u - .5) * wd, r = lerp(r0, r1, Math.pow(v, 1.25)) * (1 - .05 * Math.cos((u - .5) * TAU)); return [Math.cos(a) * r, h * v - curl * v * v * v + (1 - Math.pow(Math.abs(u - .5) * 2, 2)) * .05 * v, Math.sin(a) * r]; }, (u, v) => lerp(dark, 1, v))});
    } });
    return merge(parts);
  }
  const rose = roseGeo([[3, .1, .27, .66, 2.5, .04, .5], [5, .15, .58, .58, 1.75, .12, .55], [6, .2, .95, .42, 1.45, .22, .62]]);
  const petal = grid(3, 3, (u, v) => { const w = Math.sin(Math.PI * (.08 + v * .84)) * .5; return [(u - .5) * 2 * w, .22 * Math.pow(u - .5, 2) * 2 + .14 * v * v, v - .5]; }, (u, v) => .78 + .22 * v);
  const leaf = grid(2, 3, (u, v) => { const w = Math.sin(Math.PI * Math.min(1, .06 + v * .94)) * .34; return [(u - .5) * 2 * w, Math.abs(u - .5) * .22 - v * v * .18, v]; }, (u, v) => .7 + .3 * v);
  const foliage = (() => {   // a soft tree crown: five lumpy balls, lit from above
    const r = prng(3), parts = [];
    for (const [x, y, z, s] of [[0, .25, 0, .74], [.5, -.05, .16, .52], [-.46, 0, .22, .54], [.05, -.1, -.5, .55], [-.05, .58, -.05, .5]]) {
      const g = new T.IcosahedronGeometry(1, 2), p = g.attributes.position, c = [];
      for (let i = 0; i < p.count; i++) { const n = V(p.getX(i), p.getY(i), p.getZ(i)), b = 1 + .1 * Math.sin(n.x * 7 + x * 9) * Math.cos(n.z * 6 + y * 5) + .07 * Math.sin(n.y * 11 + z * 7); p.setXYZ(i, n.x * b, n.y * b, n.z * b); const s2 = .62 + .38 * Math.min(1, Math.max(0, n.y * .5 + .5 + y * .3)) + Math.sin(n.x * 13 + n.z * 11 + n.y * 9) * .04; c.push(s2, s2, s2 * .96); }
      g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); parts.push({g, m: at(x, y, z, s, s * .9, s, 0, r() * 6)});
    }
    return merge(parts);
  })();
  const bush = (() => { const parts = [], r = prng(6); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; parts.push({g: new T.IcosahedronGeometry(1, 1), m: at(Math.cos(a) * .5, .1 + (i % 3) * .14, Math.sin(a) * .5, .5 + r() * .12), c: [0xE6E6E6, 0xFFFFFF, 0xCFCFCF][i % 3]}); } parts.push({g: new T.IcosahedronGeometry(1, 1), m: at(0, .42, 0, .6)}); return merge(parts); })();

  /* cloth: a table top with a skirt that breaks into folds, and pleated curtains */
  const skirt = (profile, folds, amp, seg = 84) => { const top = new T.CircleGeometry(profile[0][0], 40); top.rotateX(-Math.PI / 2); top.translate(0, profile[0][1], 0); const n = profile.length - 1;
    return merge([{g: top}, {g: grid(seg, n, (u, v) => { const i = Math.round(v * n), [r, y] = profile[i], a = -u * TAU, f = r + amp * (profile[i][2] == null ? v : profile[i][2]) * (Math.cos(a * folds) + .4 * Math.cos(a * (folds * 2 + 1))); return [Math.cos(a) * f, y, Math.sin(a) * f]; })}]); };
  const tableCloth = skirt([[1, 1], [1.02, .97], [1.03, .7], [1.06, .35], [1.1, 0]], 11, .055);
  const cocktailCloth = skirt([[.4, 1.1, 0], [.405, 1.06, .1], [.3, .92, .5], [.17, .7, .7], [.125, .55, .3], [.18, .36, .8], [.27, .14, 1], [.33, 0, 1.2]], 7, .022, 56);
  const drape = (w, h, folds, amp) => grid(Math.round(folds * 6), 4, (u, v) => { const a = u * folds * TAU; return [(u - .5) * w, v * h, Math.sin(a) * amp * (1.15 - v * .35) + Math.sin(a * .5 + 1) * amp * .3]; });
  const tied = (w, h, folds, amp) => grid(Math.round(folds * 6), 10, (u, v) => { const pinch = 1 - .62 * Math.exp(-Math.pow((v - .4) * 4.2, 2)), a = u * folds * TAU; return [(u * pinch - .5) * w, v * h, Math.sin(a) * amp * (.6 + pinch * .5)]; });
  const swag = grid(26, 5, (u, v) => { const s = Math.sin(u * Math.PI); return [u - .5, -(.12 + v * .88) * s - v * .05, .08 * Math.sin(v * 9) * s + .1 * s]; });

  const chairFrame = (() => {
    const c = 0xFFFFFF, p = [], leg = (x, z, h, y) => p.push({g: CY6, m: at(x, y, z, .016, h, .016), c});
    for (const x of [-.18, .18]) { leg(x, -.18, .46, .23); leg(x, .18, .95, .475); }
    for (const [y, z] of [[.2, -.18], [.2, .18], [.6, .18], [.93, .18], [.86, .18]]) p.push({g: CY6, m: at(0, y, z, .012, .36, .012, 0, 0, Math.PI / 2), c});
    for (const x of [-.18, .18]) p.push({g: CY6, m: at(x, .24, 0, .012, .36, .012, Math.PI / 2), c});
    for (const x of [-.12, -.06, 0, .06, .12]) p.push({g: CY6, m: at(x, .73, .18, .008, .27, .008), c});
    p.push({g: BX, m: at(0, .45, 0, .4, .035, .4), c}); return merge(p);
  })();
  const cushion = (() => { const g = new T.SphereGeometry(1, 16, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), f = v => Math.sign(v) * Math.pow(Math.abs(v), .55); p.setXYZ(i, f(x) * .2, p.getY(i) * .045, f(z) * .2); } g.computeVertexNormals(); g.translate(0, .5, 0); return g; })();
  const setting = merge([{g: CY, m: at(0, .006, 0, .15, .01, .15), c: 0xD9B36C}, {g: CY, m: at(0, .014, 0, .125, .012, .125), c: 0xFFFDF8}, {g: BX, m: at(0, .026, 0, .06, .012, .17), c: 0xE3B4B0}, {g: S8, m: at(0, .04, 0, .018), c: 0x8E2C3E}, {g: BX, m: at(-.18, .004, 0, .012, .006, .17), c: 0xD9B36C}, {g: BX, m: at(.18, .004, 0, .012, .006, .17), c: 0xD9B36C}]);
  const goblet = lathe([[.032, 0], [.03, .004], [.005, .012], [.005, .085], [.03, .11], [.036, .15], [.031, .19]], 12);
  const candle = merge([{g: CY, m: at(0, .5, 0, 1, 1, 1), c: 0xFFF6E6}]);
  const flame = lathe([[.001, 0], [.34, .22], [.42, .42], [.24, .72], [.001, 1]], 8);
  const lantern = lathe([[.62, 0], [.8, .55], [.92, 1.1], [.82, 1.5], [.4, 1.72], [.001, 1.78]], 14);
  const arch = (r, t) => new T.TorusGeometry(r, t, 8, 48, Math.PI);
  const heart = (() => { const s = new T.Shape(); s.moveTo(0, -.9); s.bezierCurveTo(-1.5, .15, -.85, 1.15, 0, .45); s.bezierCurveTo(.85, 1.15, 1.5, .15, 0, -.9); const g = new T.ExtrudeGeometry(s, {depth: .22, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 2, curveSegments: 8}); g.translate(0, 0, -.11); return g; })();
  const boatHull = (l, w, h) => grid(20, 6, (u, v) => { const x = (u - .5) * l, e = Math.pow(Math.sin(Math.PI * Math.min(1, .05 + u * .93)), .5), a = (v - .5) * Math.PI; return [x, -Math.cos(a) * h * e + h * (1 + Math.pow(Math.abs(u - .42) * 1.9, 3) * .9), Math.sin(a) * w * .5 * e]; });

  function city(list) {   // boxes whose windows keep the same size whatever the building's size
    const P = [], N = [], U = [], C = [], c = new T.Color();
    for (const b of list) {
      const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2, y0 = b.y || 0, y1 = y0 + b.h, k = 1 / 34, o = (b.x * 7.3 % 16 | 0) / 16; c.set(b.c || 0xFFFFFF);
      const quad = (a, d, e, f, n, w) => { const v = [a, d, e, a, e, f], uv = [[0, 0], [w, 0], [w, b.h], [0, 0], [w, b.h], [0, b.h]]; v.forEach((q, i) => { P.push(...q); N.push(...n); U.push(uv[i][0] * k + o, uv[i][1] * k + o); C.push(c.r, c.g, c.b); }); };
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], b.w); quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], b.w);
      quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], b.d); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], b.d);
      const s = U.length; quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], b.w); for (let i = s; i < U.length; i++) U[i] = 0;
    }
    const g = new T.BufferGeometry(); for (const [n, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]]) g.setAttribute(n, new T.Float32BufferAttribute(a, s)); return g;
  }

  /* ---------------- the little people ---------------- */
  const SKIN = 0xFBDCC8, HAIR = 0x4A2F26, INK = 0x3A2320;
  const VC = new T.MeshStandardMaterial({color: 0xFFFFFF, vertexColors: true, roughness: .68});
  const limb = (x0, y0, z0, x1, y1, z1, r, c) => { const a = V(x0, y0, z0), b = V(x1, y1, z1), d = b.clone().sub(a), q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); return {g: new T.CapsuleGeometry(1, d.length() / r, 3, 8), m: new T.Matrix4().compose(a.add(b).multiplyScalar(.5), q, V(r, r, r)), c}; };
  const face = (y, o = {}) => { const p = [{g: S14, m: at(0, y, 0, .3, .285, .285), c: SKIN}];
    for (const s of [-1, 1]) p.push({g: S8, m: at(s * .112, y - .02, .262, .034, .05, .022), c: INK}, {g: S8, m: at(s * .112 + .012, y + .002, .282, .011, .014, .008), c: 0xFFFFFF}, {g: S8, m: at(s * .182, y - .098, .222, .045, .026, .016, 0, s * .6), c: 0xF3A9A2}, {g: S8, m: at(s * .3, y - .03, 0, .05, .065, .035), c: SKIN}, {g: S8, m: at(s * .112, y + .066, .27, .042, .009, .012, 0, 0, s * -.12), c: HAIR});
    p.push({g: S8, m: at(0, y - .112, .266, .036, .024, .016), c: 0xB4434A}); return p; };
  const cap = (y, c, tilt = -.42, r = .325) => ({g: new T.SphereGeometry(1, 20, 12, 0, TAU, 0, 1.72), m: at(0, y + .03, -.02, r, r * .98, r, tilt), c});
  function groom() {
    const SUIT = 0x3B3436, p = [...face(1.2), cap(1.2, HAIR, -.5)];
    for (const [x, y, z, rz, s] of [[-.2, 1.42, .15, .7, .13], [-.08, 1.47, .2, .45, .14], [.06, 1.48, .2, .1, .14], [.19, 1.43, .14, -.5, .13], [0, 1.53, .02, .3, .15], [-.13, 1.5, -.08, .6, .14], [.15, 1.5, -.06, -.5, .14]]) p.push({g: S8, m: at(x, y, z, s, s * .5, s * .8, .5, 0, rz), c: HAIR});
    for (const s of [-1, 1]) p.push({g: CY, m: at(s * .085, .25, 0, .078, .42, .085), c: SUIT}, {g: S8, m: at(s * .09, .045, .04, .08, .05, .13), c: 0x231A1A}, limb(s * .19, .84, 0, s * .27, .56, .06, .056, SUIT), {g: S8, m: at(s * .275, .5, .07, .05), c: SKIN}, {g: BX, m: at(s * .055, .74, .172, .035, .26, .02, -.1, 0, s * -.24), c: 0x2C2527}, {g: CO, m: at(s * .034, .91, .185, .032, .06, .02, 0, 0, s * Math.PI / 2), c: 0x1E1718});
    p.push({g: lathe([[.001, .4], [.17, .41], [.195, .5], [.18, .68], [.205, .82], [.17, .91], [.07, .97], [.001, .97]], 20), c: SUIT}, {g: S8, m: at(0, .8, .12, .085, .14, .085), c: 0xFFFDF8}, {g: CY, m: at(0, .96, 0, .07, .1, .07), c: SKIN}, {g: S8, m: at(.12, .82, .165, .033), c: 0xFFF6EE}, {g: S8, m: at(.145, .8, .155, .02), c: 0x7E9C6A});
    return new T.Mesh(merge(p), VC);
  }
  function bride() {
    const G = new T.Group(), gown = lathe([[.001, 0], [.52, 0], [.515, .04], [.45, .18], [.33, .4], [.19, .6], [.135, .68], [.165, .8], [.155, .87], [.001, .89]], 56), q = gown.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), y = q.getY(i), r = Math.hypot(x, z), a = Math.atan2(z, x), f = y < .62 && r > .01 ? 1 + .055 * Math.cos(a * 13) * (1 - y / .62) : 1; q.setX(i, x * f); q.setZ(i, z * f); } gown.computeVertexNormals();
    const p = [...face(1.2), cap(1.2, 0x5A382C, -.36), {g: gown, c: 0xFFFBF6}, {g: S14, m: at(0, .885, 0, .15, .055, .1), c: SKIN}, {g: CY, m: at(0, .95, 0, .06, .1, .06), c: SKIN}, {g: S14, m: at(0, 1.33, -.27, .15), c: 0x5A382C}, {g: CY, m: at(0, .66, 0, .142, .035, .142), c: 0xE2BE80}];
    for (const s of [-1, 1]) p.push({g: S14, m: at(s * .2, 1.33, .12, .15, .11, .15, .3, 0, s * -.7), c: 0x5A382C}, limb(s * .275, 1.2, .05, s * .27, 1.0, .06, .028, 0x5A382C), {g: S8, m: at(s * .175, .85, .01, .07, .04, .08), c: 0xFFFBF6}, limb(s * .175, .82, .02, s * .14, .66, .18, .038, SKIN), limb(s * .14, .66, .18, s * .03, .68, .27, .036, SKIN));
    for (let i = 0; i < 13; i++) { const a = (i / 12 - .5) * 2.7; p.push({g: S8, m: at(Math.sin(a) * .305, 1.43 - Math.abs(a) * .045, Math.cos(a) * .2 + .03, i % 3 ? .022 : .036), c: i % 3 ? 0xFFFFFF : 0xF9DAD6}); }
    const r = prng(12); for (let i = 0; i < 15; i++) { const a = i * 2.4, d = Math.sqrt(i / 15) * .1; p.push({g: S8, m: at(Math.cos(a) * d, .72 + Math.sin(a) * d * .8, .33 - d * .3, .04 + r() * .012), c: [0x8E2C3E, 0xF1CFCB, 0xFFF8F0, 0xC05664][i % 4]}); } p.push({g: CO, m: at(0, .6, .3, .035, .16, .035, Math.PI), c: 0x7E9C6A});
    G.add(new T.Mesh(merge(p), VC));
    const veil = new T.Mesh(grid(20, 8, (u, v) => { const a = Math.PI * (1.16 + u * .68), r = lerp(.26, .62, Math.pow(1 - v, 1.3)) * (1 + .05 * Math.cos(u * 34) * (1 - v)); return [Math.cos(a) * r, lerp(.03, 1.45, v), Math.sin(a) * r * 1.05 - .04]; }), new T.MeshStandardMaterial({color: 0xFFFFFF, transparent: true, opacity: .42, roughness: .9, side: T.DoubleSide, depthWrite: false})); veil.userData.soft = 1; G.add(veil);
    return G;
  }
  function cat() {   // orange, folded ears, burgundy bow tie
    const O = 0xF0A552, S = 0xD07C2E, W = 0xFFF8EE, p = [{g: S14, m: at(0, .23, 0, .17, .22, .16), c: O}, {g: S14, m: at(0, .2, .065, .115, .165, .11), c: W}, {g: S14, m: at(0, .55, .01, .205, .175, .18), c: O}, {g: S8, m: at(0, .5, .155, .085, .058, .05), c: W}, {g: S8, m: at(0, .527, .203, .018, .013, .012), c: 0xE0787A}, {g: S8, m: at(0, .392, .16, .022), c: 0x7D2638}];
    for (const s of [-1, 1]) p.push({g: S8, m: at(s * .08, .565, .165, .024, .034, .018), c: INK}, {g: S8, m: at(s * .08 + .008, .578, .181, .008), c: 0xFFFFFF}, {g: CO, m: at(s * .128, .69, .03, .062, .085, .04, .75, 0, s * -.45), c: S}, {g: S8, m: at(s * .13, .5, .13, .03, .017, .012, 0, s * .6), c: 0xF3A08C}, {g: CO, m: at(s * .055, .395, .155, .042, .085, .03, 0, 0, s * Math.PI / 2), c: 0x7D2638}, {g: S8, m: at(s * .085, .035, .1, .055, .038, .075), c: W}, limb(s * .14, .32, .06, s * .17, .16, .12, .042, O), {g: S8, m: at(s * .172, .14, .125, .042), c: W}, {g: S8, m: at(s * .165, .26, -.03, .02, .012, .1, 0, 0, s * .4), c: S}, {g: S8, m: at(s * .19, .56, .03, .022, .011, .07), c: S});
    for (const x of [-.045, 0, .045]) p.push({g: S8, m: at(x, .705, .075, .012, .01, .05, .5), c: S});
    p.push({g: new T.TubeGeometry(new T.CatmullRomCurve3([V(0, .1, -.12), V(.1, .1, -.27), V(.2, .26, -.29), V(.17, .42, -.24)]), 12, .034, 7), c: O}, {g: S8, m: at(.168, .43, -.24, .04), c: W});
    return new T.Mesh(merge(p), VC);
  }
  // guests: a tinted outfit, a head and hair, so a crowd is six instanced meshes
  const G_HEAD = merge(face(1.16)), G_DRESS = merge([{g: lathe([[.001, 0], [.36, 0], [.33, .1], [.2, .5], [.13, .68], [.16, .8], [.12, .9], [.001, .92]], 20)}, limb(-.16, .82, 0, -.23, .56, .06, .042, 0xFFFFFF), limb(.16, .82, 0, .16, .68, .2, .042, 0xFFFFFF)]);
  const G_SUIT = merge([{g: lathe([[.001, .38], [.17, .4], [.19, .5], [.175, .68], [.2, .82], [.15, .92], [.001, .95]], 18)}, {g: CY, m: at(-.085, .22, 0, .075, .42, .08), c: 0xE4DCD6}, {g: CY, m: at(.085, .22, 0, .075, .42, .08), c: 0xE4DCD6}, {g: S8, m: at(0, .82, .125, .07, .11, .07), c: 0xFFFFFF}, limb(-.19, .83, 0, -.26, .55, .05, .055, 0xFFFFFF), limb(.19, .83, 0, .17, .7, .2, .055, 0xFFFFFF)]);
  const G_BUN = merge([cap(1.16, 0xFFFFFF, -.36), {g: S14, m: at(0, 1.42, -.2, .14)}, {g: S14, m: at(.17, 1.3, .13, .15, .1, .14, .3, 0, -.7)}, {g: S14, m: at(-.17, 1.3, .13, .15, .1, .14, .3, 0, .7)}]);
  const G_SHORT = merge([cap(1.16, 0xFFFFFF, -.5), {g: S8, m: at(-.1, 1.42, .16, .16, .08, .12, .4, 0, .4)}, {g: S8, m: at(.1, 1.42, .15, .15, .08, .12, .4, 0, -.3)}]);

  /* ---------------- sky ---------------- */
  function sky() {
    const u = {top: {value: new T.Color()}, mid: {value: new T.Color()}, hor: {value: new T.Color()}, cloudC: {value: new T.Color()}, sunC: {value: new T.Color()}, sunD: {value: V(0, 1, 0)}, stars: {value: 0}, clouds: {value: .8}, t: {value: 0}};
    const m = new T.Mesh(new T.SphereGeometry(100, 32, 20), new T.ShaderMaterial({uniforms: u, side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: 'varying vec3 v;void main(){v=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=vec4(p.xy,p.w*.99999,p.w);}',
      fragmentShader: `varying vec3 v;uniform vec3 top,mid,hor,cloudC,sunC,sunD;uniform float stars,clouds,t;
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 d=normalize(v);float y=max(d.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.26,y));c=mix(c,top,smoothstep(.18,.8,y));
      float s=max(dot(d,sunD),0.);c+=sunC*(smoothstep(.9988,.9994,s)*1.2+pow(s,90.)*.3+pow(s,9.)*.24);
      if(d.y>.015){vec2 q=d.xz/(d.y+.16)*1.25+vec2(t*.006,t*.002);float f=n(q)*.55+n(q*2.1+3.)*.28+n(q*4.3+7.)*.17;c=mix(c,cloudC+sunC*pow(s,6.)*.25,smoothstep(.5,.8,f)*clouds*smoothstep(.015,.2,d.y));
      vec2 g=d.xz/(d.y+.4)*62.;vec2 k=floor(g);float r=h(k+.5);vec2 o=vec2(h(k+7.1),h(k+3.7))*.6+.2;c+=vec3(1.,.95,.86)*step(.955,r)*smoothstep(.13,.0,length(fract(g)-o))*(.55+.45*sin(t*1.7+r*400.))*smoothstep(.03,.25,d.y)*stars;}
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
      }`}));
    m.frustumCulled = false; m.renderOrder = -10; return {mesh: m, u};
  }

  /* ---------------- glows (bulbs, candles, lamps): one additive point cloud per scene ---------------- */
  function halos(list) {   // [x, y, z, size, hex, flicker]
    const g = new T.BufferGeometry(), c = new T.Color(), p = [], s = [], co = [], f = [];
    list.forEach(h => { p.push(h[0], h[1], h[2]); s.push(h[3]); c.set(h[4]); co.push(c.r, c.g, c.b); f.push(h[5] || 0); });
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('size', new T.Float32BufferAttribute(s, 1)); g.setAttribute('col', new T.Float32BufferAttribute(co, 3)); g.setAttribute('fl', new T.Float32BufferAttribute(f, 1));
    const u = {k: {value: 1}, scale: {value: 600}, t: {value: 0}};
    const m = new T.Points(g, new T.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
      vertexShader: 'attribute float size,fl;attribute vec3 col;uniform float k,scale,t;varying vec3 c;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float a=k*(1.-fl*(.28+.28*sin(t*8.+position.x*41.+2.*sin(t*4.7+position.z*29.))));c=col*a;m.z+=size*.16;gl_Position=projectionMatrix*m;gl_PointSize=clamp(size*scale/max(.2,-m.z),0.,360.);}',
      fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;float g=pow(max(0.,1.-d),2.6)*.75+pow(max(0.,1.-d*2.4),2.)*.6;gl_FragColor=vec4(c*g,1.);}'}));
    m.frustumCulled = false; m.renderOrder = 5; return {mesh: m, u};
  }

  /* ---------------- fireworks: every spark's whole flight is worked out on the GPU ---------------- */
  function fireworks() {
    const PER = 350, SH = 9, N = PER * SH, g = new T.BufferGeometry(), A = (n, s) => { const a = new T.BufferAttribute(new Float32Array(N * s), s); a.setUsage(T.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    const o = A('position', 3), v = A('vel', 3), c = A('col', 3), b = A('born', 2); b.array.fill(-99);
    const u = {t: {value: 0}, scale: {value: 600}};
    const m = new T.Points(g, new T.ShaderMaterial({uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
      vertexShader: 'attribute vec3 vel,col;attribute vec2 born;uniform float t,scale;varying vec3 c;void main(){float a=t-born.x,l=a/born.y;vec3 p=position+vel*(1.-exp(-2.1*a))/2.1;p.y-=.9*a*a;vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;float on=step(0.,a)*step(a,born.y);float tw=l>.55?.55+.45*sin(t*38.+position.x*9.+vel.y*31.):1.;c=mix(vec3(1.,.96,.88),col,smoothstep(0.,.18,l))*pow(max(0.,1.-l),1.25)*tw*on*1.5;gl_PointSize=on*clamp(1.5*scale/max(1.,-m.z),2.,44.);}',
      fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(pow(max(0.,1.-d),2.2)*.8+smoothstep(.34,.0,d)),1.);}'}));
    m.frustumCulled = false; m.renderOrder = 6;
    const COL = [0xFFC76B, 0xF2788A, 0xFFE3B0, 0xD93B57, 0xF7B7B7, 0xFFFFFF].map(h => new T.Color(h)); let next = 0, count = 0;
    function burst(t, p, dir, R) {   // dir = where the viewer stands, so hearts and rings face them
      const s0 = (next++ % SH) * PER, kind = count++ % 4, c1 = COL[Math.floor(Math.random() * COL.length)], c2 = COL[Math.floor(Math.random() * COL.length)], rise = 1.05, trail = 26, rx = V(dir.z, 0, -dir.x).normalize();
      let e = null; for (let i = 0; i < PER; i++) { const j = s0 + i;
        if (i < trail) { const q = i / trail; o.setXYZ(j, p.x + Math.sin(q * 9) * .25, lerp(p.y - 30, p.y, 1 - Math.pow(1 - q, 1.7)), p.z); v.setXYZ(j, 0, -1.5, 0); c.setXYZ(j, 1, .78, .45); b.setXY(j, t + q * rise, .55); continue; }
        const n = Math.floor((i - trail) / 3), lag = (i - trail) % 3, dirs = (PER - trail) / 3, q = n / dirs; let x, y, z = 0, s = R;
        if (lag) { const f = lag === 1 ? .6 : .32; v.setXYZ(j, e[0], e[1], e[2]); c.setXYZ(j, e[3] * f, e[4] * f, e[5] * f); o.setXYZ(j, p.x, p.y, p.z); b.setXY(j, t + rise + lag * .05, e[6]); continue; }
        if (kind === 1) { const a = q * TAU, w = Math.random() < .25 ? .6 : 1; x = 16 * Math.pow(Math.sin(a), 3) / 17 * w; y = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 17 * w; z = (Math.random() - .5) * .06; const k = V(rx.x * x + dir.x * z, y, rx.z * x + dir.z * z); v.setXYZ(j, k.x * s * 2, k.y * s * 2, k.z * s * 2); }
        else { const ph = Math.acos(1 - 2 * q), th = n * 2.39996; s *= kind === 2 && n % 3 === 0 ? 1.1 : 1.75 + Math.random() * .3; v.setXYZ(j, Math.sin(ph) * Math.cos(th) * s, Math.cos(ph) * s, Math.sin(ph) * Math.sin(th) * s); }
        o.setXYZ(j, p.x, p.y, p.z); const k = kind === 1 ? COL[3] : n % 3 ? c1 : c2, life = 1.9 + Math.random() * .9; c.setXYZ(j, k.r, k.g, k.b); b.setXY(j, t + rise, life); e = [v.getX(j), v.getY(j), v.getZ(j), k.r, k.g, k.b, life];
      }
      o.needsUpdate = v.needsUpdate = c.needsUpdate = b.needsUpdate = true; return rise;
    }
    return {mesh: m, u, burst};
  }

  /* ---------------- things that drift: petals, hearts, sky lanterns ---------------- */
  const petalMat = new T.MeshStandardMaterial({color: 0xFFFFFF, vertexColors: true, roughness: .75, side: T.DoubleSide});
  function drift(geo, mat, n) {
    const m = new T.InstancedMesh(geo, mat, n), d = new T.Object3D(), P = Array.from({length: n}, () => ({on: false})); m.frustumCulled = false; m.count = n; m.visible = false; d.scale.setScalar(0); d.updateMatrix(); for (let i = 0; i < n; i++) m.setMatrixAt(i, d.matrix);
    return {mesh: m, P, spawn(f, n2, cols) { let k = 0; const c = new T.Color(); for (let i = 0; i < n && k < n2; i++) if (!P[i].on) { P[i] = Object.assign({on: true, age: 0, r: Math.random() * 6, w: .6 + Math.random()}, f(k)); m.setColorAt(i, c.set(cols[k % cols.length])); k++; } if (m.instanceColor) m.instanceColor.needsUpdate = true; m.visible = true; },
      step(dt, f) { if (!m.visible) return; let any = false; for (let i = 0; i < n; i++) { const p = P[i]; if (!p.on) continue; any = true; p.age += dt; if (f(p, d, dt) === false) { p.on = false; d.scale.setScalar(0); } d.updateMatrix(); m.setMatrixAt(i, d.matrix); } m.instanceMatrix.needsUpdate = true; if (!any) m.visible = false; },
      clear() { d.scale.setScalar(0); d.updateMatrix(); P.forEach((p, i) => { p.on = false; m.setMatrixAt(i, d.matrix); }); m.instanceMatrix.needsUpdate = true; m.visible = false; }};
  }

  return {paint, tex, at, merge, grid, lathe, drape, tied, arch, boatHull, city, groom, bride, cat, sky, halos, fireworks, drift, petalMat, VC,
    geo: {rose, petal, leaf, foliage, bush, tableCloth, cocktailCloth, swag, chairFrame, cushion, setting, goblet, candle, flame, lantern, heart, head: G_HEAD, dress: G_DRESS, suit: G_SUIT, bun: G_BUN, short: G_SHORT}};
}
