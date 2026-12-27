/*
 * venue3d-people.js — the people of the 3D venue: the bride and groom, and their guests.
 *
 * Bodies, faces and clothes grew out of MakeHuman's free people and wardrobe (CC0), then were dressed and posed for this
 * wedding. The faces are made up: they are nobody's portrait. Files in assets/people/:
 *   couple.bin, guests.bin   shapes, bones, poses (points in the order they are used, numbers as small steps, zipped; see open())
 *   *.webp                   skin, eyes, lashes, hair, lace, wool, and one picture for all the guests' clothes and faces
 * Everything arrives in the background after the venue is on screen (loadPeople), so it never holds the page up.
 *
 *   const P = await loadPeople(T, {aniso, breath, init});
 *   const c = P.couple({far: false});  scene.add(c.g);  c.home({at: [x, y, z, facing], walk, floor, ground});  c.step(now, dt, camera.position);  c.cheer();  c.show(true);
 *   const g = P.crowd([{k: 'f1', x, z, ry, color}], {far: false});  scene.add(g.g);  g.step(now, dt, camera.position, party);
 */
const HERE = n => new URL('./assets/people/' + n, import.meta.url).href;
const PIC = {faceF: 'skin-f', faceM: 'skin-m', bodyF: 'body-f', bodyM: 'body-m', eyeF: 'eye-f', eyeM: 'eye-m', lashF: 'lash-f', lashM: 'lash-m', hair: 'hair', lace: 'lace', weave: 'weave', crease: 'crease', guests: 'guests'};
const BOX = [.63, .13, 1, .84];   // the head's corner of the skin picture
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;
const turnTo = d => { while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };

/* ---------------- files ---------------- */
async function unzip(u) {
  if (u[0] !== 31 || u[1] !== 139) return u.buffer;
  if (self.DecompressionStream) try { return await new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } catch (e) { /* the slow way, then */ }
  return inflate(u).buffer;
}
export function inflate(u) {   // for phones without DecompressionStream (before iOS 16.4)
  const n = u.length, out = new Uint8Array((u[n - 4] | u[n - 3] << 8 | u[n - 2] << 16 | u[n - 1] << 24) >>> 0); let p = 10, hold = 0, have = 0, o = 0, last = 0;
  const bits = k => { while (have < k) { hold |= u[p++] << have; have += 8; } const v = hold & (1 << k) - 1; hold >>>= k; have -= k; return v; };
  const tree = L => { const cnt = new Uint16Array(16), of = new Uint16Array(16), sym = new Uint16Array(L.length); for (const l of L) cnt[l]++; cnt[0] = 0; for (let i = 1; i < 16; i++) of[i] = of[i - 1] + cnt[i - 1]; L.forEach((l, s) => { if (l) sym[of[l]++] = s; }); return {cnt, sym}; };
  const next = t => { let c = 0, f = 0, i = 0; for (let l = 1; l < 16; l++) { c |= bits(1); const k = t.cnt[l]; if (c - k < f) return t.sym[i + c - f]; i += k; f = f + k << 1; c <<= 1; } throw Error('zip'); };
  const LB = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258], LX = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0], DB = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
  while (!last) {
    last = bits(1); const type = bits(2); let lt, dt;
    if (!type) { hold = have = 0; const l = u[p] | u[p + 1] << 8; p += 4; out.set(u.subarray(p, p + l), o); p += l; o += l; continue; }
    if (type === 1) { const L = new Uint8Array(288); for (let i = 0; i < 288; i++) L[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; lt = tree(L); dt = tree(new Uint8Array(30).fill(5)); }
    else { const nl = bits(5) + 257, nd = bits(5) + 1, nc = bits(4) + 4, C = new Uint8Array(19), L = new Uint8Array(nl + nd); for (let i = 0; i < nc; i++) C[[16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15][i]] = bits(3); const ct = tree(C); for (let i = 0; i < nl + nd;) { const s = next(ct); if (s < 16) L[i++] = s; else { let v = 0, r; if (s === 16) { v = L[i - 1]; r = 3 + bits(2); } else r = s === 17 ? 3 + bits(3) : 11 + bits(7); while (r--) L[i++] = v; } } lt = tree(L.subarray(0, nl)); dt = tree(L.subarray(nl)); }
    for (;;) { const s = next(lt); if (s < 256) { out[o++] = s; continue; } if (s === 256) break; const l = LB[s - 257] + bits(LX[s - 257]), d = next(dt), D = DB[d] + bits(d < 4 ? 0 : (d >> 1) - 1); for (let i = 0; i < l; i++, o++) out[o] = out[o - D]; }
  }
  return out;
}
export function open(b) {   // a JSON head, then arrays kept as the small step from one number to the next, low bytes first
  const n = new DataView(b).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), B = new Uint8Array(b, 4 + n);
  const get = (A, at, c, s) => { const two = A.BYTES_PER_ELEMENT === 2, o = new A(c * s); for (let k = 0; k < s; k++) { const lo = at + k * c * (two ? 2 : 1), hi = lo + c; let p = 0; for (let i = 0; i < c; i++) { const z = two ? B[lo + i] | B[hi + i] << 8 : B[lo + i]; p = p + (z >> 1 ^ -(z & 1)) | 0; o[i * s + k] = p; } } return o; };
  const tri = (at, c) => { const o = new Uint16Array(c); let w = 0; for (let i = 0; i < c; i++) { const z = B[at + i] | B[at + c + i] << 8; o[i] = z ? w - z : w++; } return o; };
  const pos = (at, c, h) => { const q = get(Uint16Array, at, c, 3), p = new Float32Array(c * 3); for (let k = 0; k < p.length; k++) p[k] = h.lo[k % 3] + q[k] / 65535 * h.sz[k % 3]; return p; };
  return {H, get, tri, pos};
}

export async function loadPeople(T, {aniso = 4, breath = async () => {}, init = null} = {}) {
  // pictures are unpacked away from the page where the browser can do that (and turn them the right way up)
  const HOW = {imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none'}; let aside = false; try { const c = document.createElement('canvas'); c.width = 1; c.height = 2; const g = c.getContext('2d', {willReadFrequently: true}); g.fillStyle = '#f00'; g.fillRect(0, 0, 1, 1); const b = await createImageBitmap(c, HOW); g.clearRect(0, 0, 1, 2); g.drawImage(b, 0, 0); aside = g.getImageData(0, 1, 1, 1).data[0] > 200; } catch (e) { /* the usual way, then */ }
  const files = [], pic = async k => { let im, f; if (aside) { const r = await fetch(HERE(PIC[k] + '.webp')); if (!r.ok) throw Error(k + ' ' + r.status); im = await createImageBitmap(f = await r.blob(), HOW); } else { im = new Image(); im.decoding = 'async'; im.src = HERE(PIC[k] + '.webp'); await im.decode(); } const t = new T.Texture(im); t.flipY = !aside; t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; t.needsUpdate = true; if (f) files.push([t, f]); return t; };
  const hand = t => { if (!init) return; init(t); if (aside) { t.image.close(); t.image = null; } };   // once the graphics card has a picture the page lets go of it (45 MB in all)
  const bin = async n => { const r = await fetch(HERE(n)); if (!r.ok) throw Error(n + ' ' + r.status); return open(await unzip(new Uint8Array(await r.arrayBuffer()))); };
  const keys = Object.keys(PIC), [C, G, ...tx] = await Promise.all([bin('couple.bin'), bin('guests.bin'), ...keys.map(pic)]), X = Object.fromEntries(keys.map((k, i) => [k, tx[i]]));
  for (const k of ['faceF', 'faceM']) { X[k].repeat.set(1 / (BOX[2] - BOX[0]), 1 / (BOX[3] - BOX[1])); X[k].offset.set(-BOX[0] / (BOX[2] - BOX[0]), -BOX[1] / (BOX[3] - BOX[1])); }
  for (const k of ['lace', 'weave']) X[k].wrapS = X[k].wrapT = T.RepeatWrapping; X.weave.repeat.set(30, 30);
  await breath(); for (const k of keys) { hand(X[k]); await breath(); }
  const couple = await makeCouple(T, C, X, breath), crowd = await makeCrowd(T, G, X.guests, breath);
  const again = async () => { for (const [t, f] of files) { t.image = await createImageBitmap(f, HOW); t.needsUpdate = true; hand(t); await breath(); } };
  return {couple, crowd, again, kinds: G.H.g.map(g => g.n)};
}

/* ---------------- the couple: shapes ---------------- */
function solid(T, f, h, far) {
  const v = h.v, g = new T.BufferGeometry(), N = f.get(Int8Array, h.N, v, 3), N4 = new Int8Array(v * 4), at = (n, a, s, u) => g.setAttribute(n, new T.BufferAttribute(a, s, u)); for (let i = 0; i < v; i++) for (let d = 0; d < 3; d++) N4[i * 4 + d] = N[i * 3 + d];
  at('position', f.pos(h.p, v, h), 3); at('normal', N4, 4, true);
  if (h.u !== undefined) { const u = f.get(Int16Array, h.u, v, 2); at('uv', Float32Array.from(u, x => x / 32767 * h.us), 2); } else at('uv', new Float32Array(v * 2), 2);
  if (h.c !== undefined) {
    const c = f.get(Uint8Array, h.c, v, 3);
    if (/flower|pearl|shirt|tie/.test(h.m)) {   // these carry their own colour; petals a little richer
      const q = new Uint16Array(v * 3), L = x => x < .04045 ? x / 12.92 : Math.pow((x + .055) / 1.055, 2.4), fl = h.m === 'flower'; for (let i = 0; i < v; i++) { let r = L(c[i * 3] / 255), e = L(c[i * 3 + 1] / 255), b = L(c[i * 3 + 2] / 255); if (fl) { const y = r * .3 + e * .5 + b * .2, k = 1 + .22 * smooth(.05, .3, (r - Math.min(e, b)) / Math.max(r, .01)); r = Math.max(0, y + (r - y) * k); e = Math.max(0, y + (e - y) * k); b = Math.max(0, y + (b - y) * k); } q[i * 3] = Math.min(65535, r * 65535); q[i * 3 + 1] = Math.min(65535, e * 65535); q[i * 3 + 2] = Math.min(65535, b * 65535); }
      at('color', q, 3, true);
    } else at('color', c, 3, true);
  } else at('color', new Uint8Array(v * 3).fill(255), 3, true);
  if (h.j !== undefined) { at('skinIndex', f.get(Uint8Array, h.j, v, 4), 4); at('skinWeight', f.get(Uint8Array, h.k, v, 4), 4, true); }
  g.setIndex(new T.BufferAttribute(f.tri(h.i, h.t), 1)); const out = {near: g, far: g};
  if (h.f !== undefined) { const q = new T.BufferGeometry(); for (const [n, a] of Object.entries(g.attributes)) q.setAttribute(n, a); q.setIndex(new T.BufferAttribute(f.get(Uint16Array, h.f, h.ft, 1), 1)); out.far = h.ft ? q : null; }
  if (h.mo) { g.morphTargetsRelative = true; g.morphAttributes = {position: [], normal: []}; for (const m of h.mo) { const id = f.get(Uint16Array, m.i, m.c, 1), d = f.get(Int16Array, m.p, m.c, 3), e = f.get(Int8Array, m.N, m.c, 3), p = new Float32Array(v * 3), q = new Float32Array(v * 3); for (let k = 0; k < m.c; k++) for (let c = 0; c < 3; c++) { p[id[k] * 3 + c] = d[k * 3 + c] / 32767 * m.s; q[id[k] * 3 + c] = e[k * 3 + c] / 63; } g.morphAttributes.position.push(new T.BufferAttribute(p, 3)); g.morphAttributes.normal.push(new T.BufferAttribute(q, 3)); } }
  return out;
}
function locks(T, f, h, far) {   // hair: ribbons along the way each lock falls; far away fewer and wider ones
  const head = f.get(Int16Array, h.h, h.lk, 8), p = f.pos(h.p, h.v, h), m = f.get(Int8Array, h.N, h.v, 3), wid = f.get(Uint8Array, h.W, h.v, 1), L = []; let a0 = 0, nv = 0, ni = 0;
  for (let i = 0; i < h.lk; i++) { const n = head[i * 8]; if (!far || i % 2 === 0) { const rows = far ? [0, n >> 1, n - 1] : null, r = far ? 3 : n, c = far ? 2 : head[i * 8 + 1] >> 3; L.push([i, a0, rows, r, c]); nv += r * c; ni += (r - 1) * (c - 1) * 6; } a0 += n; }
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), S = new Int8Array(nv * 4), U = new Float32Array(nv * 2), C = new Uint8Array(nv * 4), I = new Uint16Array(ni); let v = 0, q = 0;
  for (const [i, a, rows, r, cols] of L) {
    const [n, fl, s0, s1, v0, v1, bow, rnd] = head.subarray(i * 8, i * 8 + 8), kind = fl & 3, flip = fl >> 2 & 1, b = v;
    for (let k = 0; k < r; k++) {
      const j = rows ? rows[k] : k, A = (a + Math.max(0, j - 1)) * 3, B = (a + Math.min(n - 1, j + 1)) * 3, c = (a + j) * 3; let tx = p[B] - p[A], ty = p[B + 1] - p[A + 1], tz = p[B + 2] - p[A + 2], l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
      let sx = ty * m[c + 2] - tz * m[c + 1], sy = tz * m[c] - tx * m[c + 2], sz = tx * m[c + 1] - ty * m[c]; l = Math.hypot(sx, sy, sz) || 1; sx /= l; sy /= l; sz /= l;
      const nx = sy * tz - sz * ty, ny = sz * tx - sx * tz, nz = sx * ty - sy * tx, F = j / (n - 1), W = wid[a + j] / 255 * h.mw / 2 * (far ? 1.7 : 1), sh = clamp(s0 + (s1 - s0) * F, 0, 255);
      for (let e = 0; e < cols; e++, v++) { const x = e / (cols - 1) * 2 - 1, o = -bow / 100 * W * x * x, V = v * 3, t = x * rnd / 100; P[V] = p[c] + sx * x * W + nx * o; P[V + 1] = p[c + 1] + sy * x * W + ny * o; P[V + 2] = p[c + 2] + sz * x * W + nz * o; const ax = nx + sx * t, ay = ny + sy * t, az = nz + sz * t; l = 127 / (Math.hypot(ax, ay, az) || 1); N[v * 4] = ax * l; N[v * 4 + 1] = ay * l; N[v * 4 + 2] = az * l; S[v * 4] = tx * 127; S[v * 4 + 1] = ty * 127; S[v * 4 + 2] = tz * 127; U[v * 2] = (kind + (flip ? .5 - x * .46 : .5 + x * .46)) / 4; U[v * 2 + 1] = 1 - v0 / 255 - F * (v1 - v0) / 255; C[v * 4] = C[v * 4 + 1] = C[v * 4 + 2] = sh; C[v * 4 + 3] = 255; }
    }
    for (let k = 0; k < r - 1; k++) for (let e = 0; e < cols - 1; e++) { const A = b + k * cols + e; I[q++] = A; I[q++] = A + cols; I[q++] = A + 1; I[q++] = A + 1; I[q++] = A + cols; I[q++] = A + cols + 1; }
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 4, true)); g.setAttribute('strand', new T.BufferAttribute(S, 4, true)); g.setAttribute('uv', new T.BufferAttribute(U, 2)); g.setAttribute('color', new T.BufferAttribute(C, 4, true)); g.setIndex(new T.BufferAttribute(I, 1)); return g;
}

/* ---------------- what things are made of ---------------- */
// thread and hair edges are cut finely; the page behind the picture must never show through them
const cut = T => ({alphaToCoverage: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ZeroFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, side: T.DoubleSide});
// light goes a little way round the edge of skin and comes back warm (k = how much of it is skin)
const warmEdge = (T, k) => T.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', 'float rawNL = dot( geometryNormal, directLight.direction ); vec3 irradiance = dotNL * directLight.color; vec3 soft = ( smoothstep( vec3( -.34, -.16, -.12 ), vec3( 1. ), vec3( rawNL ) ) - smoothstep( 0., 1., rawNL ) ) * directLight.color * vec3( .50, .26, .18 )' + k + ';').replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'reflectedLight.directDiffuse += ( irradiance + max( soft, vec3( 0. ) ) ) * BRDF_Lambert( material.diffuseColor );');
function materials(T, X, face) {
  const S = o => new T.MeshStandardMaterial(o), inc = n => `#include <${n}>`;
  const hook = (id, m, u, v, f) => { m.onBeforeCompile = s => { for (const k in u) s.uniforms[k] = {value: u[k]}; s.vertexShader = s.vertexShader.replace(inc('common'), inc('common') + '\n' + (v[0] || '')).replace(inc('begin_vertex'), inc('begin_vertex') + '\n' + (v[1] || '')).replace(inc('project_vertex'), inc('project_vertex') + '\n' + (v[2] || '')); let t = s.fragmentShader.replace(inc('common'), inc('common') + '\n' + (f.head || '')); for (const k in f) if (k !== 'head') t = t.replace(inc(k), f[k]); s.fragmentShader = t; }; m.customProgramCacheKey = () => 'v3d-' + id; return m; };
  // folds and threads as real relief, the same from near and far
  const RELIEF = 'vec3 relief(vec3 n,vec2 dh,float k){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dh.x*r1+dh.y*r2)*k;return normalize(abs(d)*n-g);}vec2 rise(sampler2D t,vec2 u,float h){return vec2(texture2D(t,u+dFdx(u)).r,texture2D(t,u+dFdy(u)).r)-h;}\n';
  const skin = (map, k, r) => hook('skin', S({map, roughness: r, envMapIntensity: .85, vertexColors: true}), {eyeC: new T.Vector3(...face[k].eye), ipd: face[k].ipd}, ['varying vec3 vR;', 'vR=position;'], {head: 'varying vec3 vR;uniform vec3 eyeC;uniform float ipd;',
    roughnessmap_fragment: 'float roughnessFactor=roughness;{vec3 q=(vR-eyeC)/ipd;float isF=smoothstep(-2.4,-1.9,q.y),lip=smoothstep(1.75,2.5,sampledDiffuseColor.r/max(sampledDiffuseColor.g,.01))*isF,tz=isF*(exp(-(q.x*q.x*.8+(q.y-.95)*(q.y-.95)*2.2))*.8+exp(-(q.x*q.x*30.+(q.y+.25)*(q.y+.25)*3.5))+exp(-((abs(q.x)-.72)*(abs(q.x)-.72)*10.+(q.y+.36)*(q.y+.36)*17.))*.9);roughnessFactor=mix(roughnessFactor-.13*min(tz,1.),.32,lip);}', lights_physical_fragment: inc('lights_physical_fragment') + '\nmaterial.specularColor*=.12+.88*smoothstep(.02,.15,dot(sampledDiffuseColor.rgb*vColor,vec3(.33)));',
    lights_physical_pars_fragment: warmEdge(T, '')});
  const collar = 'float bone(vec3 p){float a=abs(p.x),y=1.334+.085*(a-.02)+.0035*sin((a-.02)*42.),d=p.y-y,f=step(0.,p.z);float r=.0040*exp(-d*d/(.0078*.0078))*smoothstep(.010,.028,a)*smoothstep(.150,.105,a);float h=-.0034*exp(-(d-.021)*(d-.021)/(.0125*.0125))*smoothstep(.022,.045,a)*smoothstep(.150,.085,a);float n=-.0042*exp(-(a*a*1.5+(p.y-1.350)*(p.y-1.350))/(.0095*.0095));return (r+h+n)*f;}';
  const body = (map, relief, r) => hook('body' + relief, S({map, roughness: r, envMapIntensity: .85, vertexColors: true}), {}, ['varying vec3 vR;', 'vR=position;'], {head: 'varying vec3 vR;\n' + (relief ? RELIEF + collar : ''), lights_physical_pars_fragment: warmEdge(T, ''), ...(relief ? {normal_fragment_maps: 'if(vR.y>1.28&&vR.y<1.42)normal=relief(normal,vec2(bone(vR+dFdx(vR)),bone(vR+dFdy(vR)))-bone(vR),1.);'} : {})});
  // a wet, round eye with the light of a window in it, wherever the eye looks
  const eye = map => hook('eye', S({map, roughness: .3, envMapIntensity: .5, vertexColors: true}), {}, [], {lights_physical_fragment: inc('lights_physical_fragment') + '\nmaterial.specularColor*=.45;material.specularF90=.16;', map_fragment: inc('map_fragment') + '\n{vec3 A=diffuseColor.rgb;float lu=dot(A,vec3(.33));diffuseColor.rgb=mix(pow(A,vec3(1.45))*.95,A*.92,smoothstep(.16,.42,lu));vec2 ep=vMapUv-.5;diffuseColor.rgb=mix(diffuseColor.rgb,vColor*vec3(.56,.485,.465)*(1.-.62*smoothstep(.10,.46,ep.y)),smoothstep(.31,.41,length(ep)));}', opaque_fragment: '{vec3 e=normalize(vNormal);float a=smoothstep(.100,.055,length((e.xy-vec2(-.150,.120))*vec2(1.,1.15))),b=smoothstep(.10,.0,length((e.xy-vec2(.13,-.15))*vec2(.8,1.5)))*.06;outgoingLight+=vec3(1.,.97,.93)*(a*.8+b)*step(0.,e.z);}\n' + inc('opaque_fragment')});
  const hair = (color, gloss) => hook('hair', S({map: X.hair, color, vertexColors: true, alphaTest: .32, roughness: .62, envMapIntensity: .55, ...cut(T)}), {gloss: new T.Color(gloss)}, ['attribute vec4 strand;varying vec3 vStrand;', '', 'vec3 st=strand.xyz;\n#ifdef USE_SKINNING\nst=(skinMatrix*vec4(st,0.)).xyz;\n#endif\nvStrand=normalize(normalMatrix*st);'], {head: 'varying vec3 vStrand;uniform vec3 gloss;',
    map_fragment: inc('map_fragment') + '\n{vec2 q=vMapUv*vec2(1024.,512.);float ml=max(0.,.5*log2(max(dot(dFdx(q),dFdx(q)),dot(dFdy(q),dFdy(q)))));diffuseColor.a*=1.+ml*.3;}', normal_fragment_begin: 'float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',
    lights_fragment_end: inc('lights_fragment_end') + '\n#if NUM_DIR_LIGHTS > 0\n{vec3 V=normalize(vViewPosition);float sh=(sampledDiffuseColor.r-.5)*.55;vec3 t1=normalize(vStrand+normal*(sh-.08)),t2=normalize(vStrand+normal*(sh+.22));for(int i=0;i<NUM_DIR_LIGHTS;i++){vec3 L=directionalLights[i].direction,h=normalize(L+V);float a=dot(t1,h),b=dot(t2,h),w=smoothstep(-.15,.7,dot(normal,L));reflectedLight.directSpecular+=directionalLights[i].color*w*vColor.rgb*(sampledDiffuseColor.r*2.)*(vec3(.13)*pow(max(0.,1.-a*a),60.)+gloss*.16*pow(max(0.,1.-b*b),14.));}}\n#endif'});
  // satin with lace sewn on: the lace picture says where there is thread
  const gown = hook('gown', S({map: X.lace, vertexColors: true, roughness: 1, alphaTest: .5, side: T.DoubleSide, envMapIntensity: .9}), {satin: new T.Color(0xF1EBE4), thread: new T.Color(0xFBF8F2)}, [], {head: RELIEF + 'uniform vec3 satin,thread;float lk;', map_fragment: 'vec4 lt=texture2D(map,vMapUv);lk=lt.r;diffuseColor.rgb*=mix(satin,thread,smoothstep(.05,.7,lk));diffuseColor.a*=lt.a;', roughnessmap_fragment: 'float roughnessFactor=mix(.42,.78,smoothstep(.04,.6,lk));', normal_fragment_maps: 'normal=relief(normal,rise(map,vMapUv,lk),.0011);'});
  const lace = hook('lace', S({map: X.lace, color: 0xF8F4EE, vertexColors: true, roughness: .8, alphaTest: .28, ...cut(T)}), {}, [], {map_fragment: 'vec4 lt=texture2D(map,vMapUv);diffuseColor.a*=lt.a*smoothstep(.10,.5,lt.r);'});
  // tulle: almost nothing face on, white where it folds away, a corded edge with small flowers sewn along it
  const veil = hook('veil', S({color: 0xFFFDFB, roughness: .85, transparent: true, depthWrite: false, side: T.DoubleSide, envMapIntensity: .8}), {}, ['varying vec2 vE;', 'vE=uv;'], {head: 'varying vec2 vE;', opaque_fragment: '{float fv=1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),ed=min(vE.x,1.-vE.x),hw=.045+.5*(1.-vE.y),d1=ed*2.*hw,d2=vE.y*2.,dE=min(d1,d2),al=(d1<d2?(1.-vE.y)*2.:vE.x*2.*hw)/.038,sx=fract(al)*2.-1.,ct=.010*(1.-sqrt(max(0.,1.-sx*sx))),dd=dE-ct,on=smoothstep(.93,.85,vE.y),near=smoothstep(.0035,.0012,fwidth(dE));vec2 fc=vec2(sx*.019,dE-.0175);float fr=length(fc),fa=atan(fc.y,fc.x),pt=smoothstep(.0012,-.0006,fr-.0088*(.55+.45*abs(cos(fa*2.5))))*smoothstep(.0010,.0020,fr),cd=smoothstep(.0030,.0012,abs(dd-.0014)),ic=smoothstep(.0016,.0006,abs(dE-.0285-.0022*cos(al*6.2832)));diffuseColor.a=.10+.44*pow(fv,2.3)+on*mix(.22*smoothstep(.03,.004,dE),.58*cd+.40*pt+.36*ic+.06*step(dE,.0285),near);if(on>.5&&dd<0.)diffuseColor.a*=1.-near;diffuseColor.a*=smoothstep(1.,.965,vE.y);}\n' + inc('opaque_fragment')});
  // wool: matte, folds where a jacket folds, a little pale along the edges
  const cloth = hook('cloth', S({map: X.weave, vertexColors: true, color: 0x38373A, roughness: .88, side: T.DoubleSide, envMapIntensity: .8}), {folds: X.crease}, ['varying vec2 vE;', 'vE=uv;'], {head: RELIEF + 'varying vec2 vE;uniform sampler2D folds;', map_fragment: 'float ch=texture2D(folds,vE).r,wv=texture2D(map,vMapUv).r;diffuseColor.rgb*=mix(.78,1.22,wv/.62*.5)*mix(.80,1.06,smoothstep(.30,.62,ch));', normal_fragment_maps: 'normal=relief(normal,rise(folds,vE,ch),.0142);', opaque_fragment: 'outgoingLight+=(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.6)*1.1;\n' + inc('opaque_fragment')});
  const shirt = hook('shirt', S({vertexColors: true, color: 0xF3F1EE, roughness: .72, side: T.DoubleSide}), {}, ['varying vec3 vR;', 'vR=position;'], {head: RELIEF + 'varying vec3 vR;', normal_fragment_maps: '{float px=vR.x*118.,w=max(fwidth(px),.001),f0=abs(fract(px)-.5)*2.,fx=abs(fract(px+dFdx(px))-.5)*2.,fy=abs(fract(px+dFdy(px))-.5)*2.,on=smoothstep(.062,.055,abs(vR.x))*step(.02,abs(vR.x))*smoothstep(.7,.3,w)*step(.05,vR.z)*smoothstep(1.392,1.380,vR.y);normal=relief(normal,vec2(fx-f0,fy-f0),.0009*on);}'});
  const lash = map => S({map, transparent: true, depthWrite: false, roughness: .7, side: T.DoubleSide}), M = {gown, lace, veil, cloth, shirt};
  M['face-f'] = skin(X.faceF, 'f', .52); M['face-m'] = skin(X.faceM, 'm', .56); M['body-f'] = body(X.bodyF, 1, .54); M['body-m'] = body(X.bodyM, 0, .58); for (const [k, c] of [['face-f', [1.24, 1.09, 1.04]], ['body-f', [1.24, 1.09, 1.04]], ['face-m', [1.17, 1.06, 1.02]], ['body-m', [1.17, 1.06, 1.02]]]) M[k].color.setRGB(...c);   // a living, rosy skin under the warm lamps
  M['eye-f'] = eye(X.eyeF); M['eye-m'] = eye(X.eyeM); M['lash-f'] = lash(X.lashF); M['lash-m'] = lash(X.lashM); M['hair-f'] = hair(0x5B3A2E, 0xB98468); M['hair-m'] = hair(0x3A2B26, 0x94786A);
  M.satin = S({color: 0xF1E7DC, vertexColors: true, roughness: .38, side: T.DoubleSide}); M.flower = S({vertexColors: true, roughness: .72, side: T.DoubleSide, envMapIntensity: .8}); M.pearl = S({vertexColors: true, roughness: .22, envMapIntensity: 1.25, side: T.DoubleSide}); M.lapel = S({color: 0x18161B, vertexColors: true, roughness: .4, side: T.DoubleSide, envMapIntensity: .8}); M.tie = S({vertexColors: true, roughness: .36, side: T.DoubleSide}); M.shoe = S({color: 0x15110F, vertexColors: true, roughness: .26, side: T.DoubleSide});
  return M;
}

/* ---------------- the couple: bones, looks, steps ---------------- */
async function makeCouple(T, f, X, breath) {
  const H = f.H, geo = []; for (const h of H.parts) { geo.push(h.lk ? {near: locks(T, f, h, 0), far: locks(T, f, h, 1)} : solid(T, f, h)); if (h.v > 2500) await breath(); }
  const M = materials(T, X, H.face), BI = Object.fromEntries(H.bones.map((b, i) => [b, i])), V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), QF = (a, r) => new T.Quaternion().setFromAxisAngle(a, r), AX = {x: V(1, 0, 0), y: V(0, 1, 0), z: V(0, 0, 1)}, EYE = V(0, .0002, -.0095), BALL = new T.Sphere(V(0, .9, 0), 1.3);
  const POSE = {}; for (const [n, p] of Object.entries(H.poses)) POSE[n] = Object.fromEntries(['m', 'f'].map(k => [k, {q: p[k].q.map(a => new T.Quaternion(...a)), o: V(...p[k].o), y: p[k].y}]));
  const LEG = {}; for (const s of ['L', 'R']) { const j = n => V(...H.J.m[BI[n + s]]), hip = j('thigh'), knee = j('shin'), ank = j('foot'), a = knee.clone().sub(hip), b = ank.clone().sub(knee); LEG[s] = {hip: hip.sub(V(...H.J.m[0])), l1: a.length(), l2: b.length(), a: a.normalize(), b: b.normalize(), x: ank.x, z: ank.z, y: ank.y - H.sole}; }
  const basis = (dir, side) => { const m = new T.Matrix4(), z = V().crossVectors(side, dir); m.makeBasis(side, dir, z); return new T.Quaternion().setFromRotationMatrix(m); };
  for (const s of ['L', 'R']) { const l = LEG[s], sd = d => V().crossVectors(d, AX.z).normalize(); l.qa = basis(l.a, sd(l.a)).invert(); l.qb = basis(l.b, sd(l.b)).invert(); }

  function person(k, far) {
    const g = new T.Group(), J = H.J[k], bones = H.bones.map((n, i) => { const b = new T.Bone(), p = H.par[i]; b.name = n; b.position.fromArray(J[i]); if (p >= 0) b.position.sub(V(...J[p])); return b; }); H.par.forEach((p, i) => { if (p >= 0) bones[p].add(bones[i]); }); g.add(bones[0]); g.updateMatrixWorld(true);
    const o = {}, sk = new T.Skeleton(bones), I = new T.Matrix4(), faces = [], eyes = [], posy = [];
    H.parts.forEach((h, i) => {
      if (h.w !== k) return; const G = far ? geo[i].far : geo[i].near; if (!G) return; let m;
      if (h.b) { m = new T.Mesh(G, /pearl|satin/.test(h.m) ? M[h.m + 'B'] ||= M[h.m].clone() : M[h.m]); m.position.fromArray(h.off); bones[BI[h.b]].add(m); } else { m = new T.SkinnedMesh(G, M[h.m]); m.bind(sk, I); m.boundingSphere = BALL; g.add(m); }
      m.frustumCulled = false; m.name = h.n; m.castShadow = !/lash|eye|veil/.test(h.m); m.receiveShadow = !/lash|eye/.test(h.m); m.renderOrder = /veil/.test(h.m) ? 4 : /lash/.test(h.m) ? 3 : 0;
      if (h.mo && !far) { m.updateMorphTargets(); if (h.mo[0].n === 'grip') o.grip = m; else if (h.mo[0].n === 'stride') o.stride = m; else faces.push(m); }
      if (/^.eye/.test(h.n)) { m.userData.off = m.position.clone(); eyes.push(m); } if (h.prop) posy.push(m);
    });
    const Q = () => bones.map(() => new T.Quaternion()); return {...o, k, g, bones, faces, eyes, posy, sk, q: Q(), from: Q(), to: Q(), o0: V(), o1: V(), at: V(), y0: 0, y1: 0, yaw: 0, hips: bones[0].position.clone(), look: [0, 0], eyeAt: [0, 0], mind: 'cam', next: 1 + Math.random() * 3, blink: 1 + Math.random() * 3};
  }

  return function make({pose = 'stand', far = false, flowers = true} = {}) {
    const g = new T.Group(), P = {m: person('m', far), f: person('f', far)}, body = new T.Group(); body.position.y = -H.sole; body.add(P.m.g, P.f.g); g.add(body);
    const c = {g, P, base: pose, pose: null, k: 1, len: 1, smile: .7, cheerT: 0, ground: () => 0, d: 0, path: null, dancing: 0, turn: 0, busy: false}, v1 = V(), v2 = V(), v3 = V(), v4 = V(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion(), inv = new T.Matrix4();
    const add = (p, b, a, r) => p.bones[BI[b]].quaternion.multiply(q1.setFromAxisAngle(AX[a], r));
    c.set = (n, secs = 0) => { if (c.pose === n && secs) return; c.pose = n; c.k = secs ? 0 : 1; c.len = secs || 1; for (const k of ['m', 'f']) { const p = P[k], t = POSE[n][k]; p.from.forEach((q, i) => q.copy(p.q[i])); p.to.forEach((q, i) => q.copy(t.q[i])); p.o0.copy(p.at); p.y0 = p.yaw; p.o1.copy(t.o); if (k === 'm') p.o1.y = 0; p.y1 = p.y0 + turnTo(t.y - p.y0); if (!secs) { p.q.forEach((q, i) => q.copy(t.q[i])); p.at.copy(p.o1); p.yaw = p.y1; } } };
    c.flowers = on => { P.f.posy.forEach(m => { m.visible = on; }); if (P.f.grip) P.f.grip.morphTargetInfluences[0] = on ? 1 : 0; };

    /* feet: each one stays where it was put down until the body has moved on, then takes a step */
    const F = {}; for (const s of ['L', 'R']) F[s] = {p: V(), yaw: 0, a: V(), b: V(), ya: 0, yb: 0, u: -1, dur: .4, lift: .05, pitch: 0}; let lastFoot = 'R', planted = false, sink = 0;
    const ideal = (s, out, ahead = 0) => { out.set(LEG[s].x, 0, LEG[s].z + ahead).applyMatrix4(P.m.g.matrixWorld); out.y = c.ground(out.x, out.z); return out; }, facing = () => g.rotation.y + P.m.yaw;
    const plant = () => { P.m.g.updateWorldMatrix(true, false); for (const s of ['L', 'R']) { ideal(s, F[s].p); F[s].yaw = facing(); F[s].u = -1; F[s].pitch = 0; } planted = true; };
    const lift = (s, ahead, dur, high) => { const t = F[s]; t.a.copy(t.p); t.ya = t.yaw; ideal(s, t.b, ahead); t.yb = t.ya + turnTo(facing() - t.ya); t.u = 0; t.dur = dur; t.lift = high; lastFoot = s; };
    function legs(dt, v) {   // v = how fast they walk
      const p = P.m, S = g.scale.x; p.g.updateWorldMatrix(true, false); if (!planted) plant();
      for (const s of ['L', 'R']) { const t = F[s]; if (t.u < 0) continue; t.u = Math.min(1, t.u + dt / t.dur); const u = t.u, e = u * u * (3 - 2 * u); t.p.lerpVectors(t.a, t.b, e); t.p.y = t.a.y + (t.b.y - t.a.y) * smooth(t.b.y > t.a.y ? 0 : .35, t.b.y > t.a.y ? .6 : 1, u) + Math.sin(u * Math.PI) * t.lift; t.yaw = t.ya + (t.yb - t.ya) * e; t.pitch = (u < .45 ? Math.sin(u / .45 * Math.PI) * .42 : -Math.sin((u - .45) / .55 * Math.PI) * .20) * Math.min(1, t.lift * 16); if (u >= 1) { t.u = -1; t.pitch = 0; t.p.copy(t.b); } }
      const still = F.L.u < 0 && F.R.u < 0;
      if (still && v < .05) { let w = 0, best = ''; for (const s of ['L', 'R']) { ideal(s, v1); const e = Math.hypot(v1.x - F[s].p.x, v1.z - F[s].p.z) + Math.abs(turnTo(facing() - F[s].yaw)) * .13 - (s === lastFoot ? .02 : 0); if (e > w) { w = e; best = s; } } if (w > .055 * S) lift(best, 0, .42, .035); }
      // the hips go with the lower foot, and a little down so that both feet can reach
      const low = Math.min(F.L.u < 0 ? F.L.p.y : F.L.b.y, F.R.u < 0 ? F.R.p.y : F.R.b.y), want = (low - g.position.y) / S - (v > .05 ? .02 : .006); sink += (want - sink) * (dt ? Math.min(1, dt * 6) : 1); c.low = sink;
      inv.copy(p.g.matrixWorld).invert(); const root = p.bones[0], rq = root.quaternion;
      for (const s of ['L', 'R']) {
        const l = LEG[s], t = F[s]; v1.copy(l.hip).applyQuaternion(rq).add(root.position); let yaw = turnTo(t.yaw - facing()), pit = t.pitch;
        v2.copy(t.p).applyMatrix4(inv); const back = t.u < 0 ? v1.z - v2.z : 0; if (back > .13) pit = Math.min(.8, (back - .13) * 3.4);   // the heel comes up before the foot leaves
        const by = l.y - .02, bz = -.125, cy = Math.cos(pit), sy = Math.sin(pit); if (pit > 0) { v3.set(0, .02 + by * cy - bz * sy, .125 + by * sy + bz * cy); } else v3.set(0, l.y - sy * .05, 0); v3.applyAxisAngle(AX.y, yaw); v2.add(v3);
        v3.copy(v2).sub(v1); const L = clamp(v3.length(), .3, (l.l1 + l.l2) * .9992); v3.normalize(); v2.copy(v1).addScaledVector(v3, L);
        const fw = v4.set(Math.sin(yaw * .6), 0, Math.cos(yaw * .6)), side = V().crossVectors(v3, fw).normalize(), a = Math.acos(clamp((l.l1 * l.l1 + L * L - l.l2 * l.l2) / (2 * l.l1 * L), -1, 1)), kd = v3.clone().applyAxisAngle(side, a), knee = v1.clone().addScaledVector(kd, l.l1), sd = v2.clone().sub(knee).normalize();
        const qa = basis(kd, side).multiply(l.qa), qb = basis(sd, side).multiply(l.qb); p.bones[BI['thigh' + s]].quaternion.copy(q2.copy(rq).invert().multiply(qa)); p.bones[BI['shin' + s]].quaternion.copy(q2.copy(qa).invert().multiply(qb)); p.bones[BI['foot' + s]].quaternion.copy(q2.copy(qb).invert().multiply(q3.setFromAxisAngle(AX.y, yaw)).multiply(q1.setFromAxisAngle(AX.x, pit)));
      }
    }

    /* where the eyes go: the visitor, each other, and back */
    function mind(p, dt, cam, near) {
      p.next -= dt; const other = P[p.k === 'm' ? 'f' : 'm']; if (p.next < 0) { const r = Math.random(); p.mind = p.mind !== 'cam' ? 'cam' : r < .55 ? 'mate' : 'off'; p.next = p.mind === 'cam' ? 3.5 + Math.random() * 5 : 1.4 + Math.random() * 1.8; }
      let who = c.dancing > .5 ? 'mate' : c.cheerT > 1.7 ? 'mate' : c.cheerT > 0 ? 'cam' : p.mind; if (who === 'cam' && !near) who = 'off';
      const head = p.bones[BI.head]; head.updateWorldMatrix(true, false); const m = head.matrixWorld.elements, hx = m[12], hy = m[13], hz = m[14]; let y = 0, x = 0;
      if (who !== 'off') {
        if (who === 'cam') v1.copy(cam); else { other.bones[BI.head].updateWorldMatrix(true, false); v1.setFromMatrixPosition(other.bones[BI.head].matrixWorld); }
        const dx = v1.x - hx, dy = v1.y - hy - .02, dz = v1.z - hz, wy = Math.atan2(dx, dz), wx = -Math.atan2(dy, Math.hypot(dx, dz)), fy = Math.atan2(m[8], m[10]), fx = -Math.asin(clamp(m[9] / Math.hypot(m[8], m[9], m[10]), -1, 1)); y = turnTo(wy - fy + p.look[0]); x = wx - fx + p.look[1]; if (Math.abs(y) > 1.75) y = x = 0;
      }
      const lim = who === 'mate' ? .62 : .72, hy1 = clamp(y * .8, -lim, lim), hx1 = clamp(x * .8, -.32, .30), e = 1 - Math.exp(-dt * 3.4); p.look[0] += (hy1 - p.look[0]) * e; p.look[1] += (hx1 - p.look[1]) * e; const q = 1 - Math.exp(-dt * 14); p.eyeAt[0] += (clamp(y - p.look[0], -.42, .42) - p.eyeAt[0]) * q; p.eyeAt[1] += (clamp(x - p.look[1], -.25, .25) - p.eyeAt[1]) * q;
    }

    c.step = (now, dt, cam = null) => {
      const t = now / 1000; if (c.k < 1) c.k = Math.min(1, c.k + dt / c.len); const e = c.k * c.k * c.k * (c.k * (c.k * 6 - 15) + 10); let v = 0;
      if (c.path) {   // walking arm in arm: slow start, slow end, feet and skirt go with the way covered
        const w = c.path; w.t += dt; v = .64 * smooth(0, .9, w.t) * Math.max(.17, smooth(-.05, .45, w.len - c.d)); if (w.t < .25) v = 0; c.d = Math.min(w.len, c.d + v * dt); let d = c.d, i = 0; while (i < w.seg.length - 1 && d > w.seg[i].l) d -= w.seg[i++].l; const s = w.seg[i], f = s.l ? d / s.l : 1; g.position.x = s.a[0] + (s.b[0] - s.a[0]) * f; g.position.z = s.a[1] + (s.b[1] - s.a[1]) * f; g.rotation.y += turnTo(s.y - g.rotation.y) * Math.min(1, dt * 2.2);
        if (!far && F.L.u < 0 && F.R.u < 0 && v > .05 && c.d - w.last > .30 * Math.min(1, v / .5)) { const s2 = lastFoot === 'L' ? 'R' : 'L'; P.m.g.updateWorldMatrix(true, false); const left = w.len - c.d, dur = .44; lift(s2, Math.min(left, v * dur + .20) / g.scale.x, dur, .055); w.last = c.d + v * dur * .5; }
        if (w.len - c.d < .004) { const done = w.done; c.path = null; c.busy = false; const y = c.ground(g.position.x, g.position.z); c.low = sink -= (y - g.position.y) / g.scale.x; g.position.y = y; if (done) done(); }   // they have come down the steps: from here on this is their floor
      }
      c.dancing += ((c.wantDance ? 1 : 0) - c.dancing) * Math.min(1, dt * 1.4); if (c.dancing < .002) c.dancing = 0;
      if (c.dancing && c.floor) { c.turn += dt * .34 * c.dancing; g.rotation.y -= dt * .34 * c.dancing; const r = .32 * c.dancing; g.position.x = c.floor[0] + Math.sin(c.turn * .8) * r; g.position.z = c.floor[1] + Math.sin(c.turn * 1.6) * r * .6; }
      else if (c.face != null) { const a = turnTo(c.face - g.rotation.y); g.rotation.y += clamp(a * Math.min(1, dt * 2), -dt * .8, dt * .8); }
      c.cheerT = Math.max(0, c.cheerT - dt); if (c.pose === 'wave' && c.cheerT <= 0 && c.k >= 1) c.set(c.base, 1); const near = cam && Math.hypot(cam.x - g.position.x, cam.z - g.position.z) < 9, happy = c.cheerT > 0 ? 1 : c.dancing > .5 ? .75 : P.f.mind === 'mate' || P.m.mind === 'mate' ? .9 : .7; c.smile += (happy - c.smile) * Math.min(1, dt * 3);
      const phase = c.path || v ? c.d / .46 * Math.PI : 0; c.walk = (c.walk || 0) + ((v > .05 ? 1 : 0) - (c.walk || 0)) * Math.min(1, dt * 5); if (P.f.stride) P.f.stride.morphTargetInfluences[0] = Math.max(0, Math.sin(phase)) * .9 * c.walk;
      for (const k of ['m', 'f']) {
        const p = P[k], s = k === 'm' ? 0 : 1.9, w = 1 + c.dancing * 1.6; p.at.lerpVectors(p.o0, p.o1, c.k < 1 ? e : 1); p.yaw = p.y0 + (p.y1 - p.y0) * (c.k < 1 ? e : 1); p.g.position.copy(p.at); p.g.rotation.y = p.yaw; p.q.forEach((q, i) => { q.slerpQuaternions(p.from[i], p.to[i], c.k < 1 ? e : 1); p.bones[i].quaternion.copy(q); });
        const br = Math.sin(t * 1.35 + s), sh = Math.sin(t * .52 + s * .6), da = Math.sin(t * 1.9) * c.dancing; add(p, 'chest', 'x', -br * .010); add(p, 'neck', 'x', br * .006); add(p, 'spine1', 'z', sh * .010 * w + da * .022); add(p, 'chest', 'z', -sh * .006 * w - da * .010); add(p, 'head', 'z', Math.sin(t * .41 + s * 2) * .018); add(p, 'neck', 'y', p.look[0] * .38); add(p, 'neck', 'x', p.look[1] * .35); add(p, 'head', 'y', p.look[0] * .62 + Math.sin(t * .33 + s) * .02); add(p, 'head', 'x', p.look[1] * .65);
        if (c.walk > .01) { const a = Math.cos(phase) * c.walk; add(p, 'spine2', 'y', a * .035); add(p, 'root', 'y', -a * .045); if (k === 'm') { add(p, 'uarmR', 'x', a * .13); add(p, 'farmR', 'x', -Math.max(0, -a) * .10); } }
        if (k === 'm') { c.wv = (c.wv || 0) + ((c.pose === 'wave' && c.k > .7 ? 1 : 0) - (c.wv || 0)) * Math.min(1, dt * 6); if (c.wv > .01) { add(p, 'farmR', 'z', Math.sin(t * 9.4) * .2 * c.wv); add(p, 'handR', 'z', Math.sin(t * 9.4 - .7) * .16 * c.wv); } }
        p.bones[0].position.set(p.hips.x + sh * .004, p.hips.y + (c.low || 0) + Math.abs(Math.sin(phase)) * .012 * c.walk, p.hips.z);
        if (cam) mind(p, dt, cam, near); for (const m of p.eyes) { m.rotation.set(p.eyeAt[1] * .62, p.eyeAt[0] * .62, 0); m.position.copy(m.userData.off).add(EYE).sub(v1.copy(EYE).applyEuler(m.rotation)); }
        p.blink -= dt; let bl = 0; if (p.blink < 0) { const u = -p.blink / .17; if (u >= 1) p.blink = 2.2 + Math.random() * 3.4; else bl = Math.sin(Math.min(1, u) * Math.PI); } for (const m of p.faces) { m.morphTargetInfluences[0] = bl; m.morphTargetInfluences[1] = c.smile; }
      }
      if (!far) legs(dt, v); if (c.blob) c.blob.position.y = .018 + (c.low || 0); c.moving = !!(c.path || c.dancing || c.k < 1 || F.L.u >= 0 || F.R.u >= 0);
    };
    c.cheer = () => { if (c.busy || c.dancing > .05) { c.cheerT = 1.6; return; } c.cheerT = 4.2; if (c.pose === c.base) setTimeout(() => { if (c.pose === c.base && !c.busy) c.set('wave', .9); }, 900); };
    // walk to a place, one point after the other, then call back
    c.go = (pts, y1, done) => { const seg = []; let a = [g.position.x, g.position.z], len = 0; for (const b of pts) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push({a, b, l, y: Math.atan2(b[0] - a[0], b[1] - a[1])}); len += l; a = b; } c.busy = true; c.d = 0; c.face = null; c.set('walk', .8); c.path = {seg, len, t: 0, last: -.2, done: () => { c.face = y1; if (done) done(); }}; };
    c.dance = (on, at) => { c.wantDance = !!on; if (on) { c.floor = at || [g.position.x, g.position.z]; c.turn = 0; c.face = null; c.set('dance', 1.9); } else { c.floor = null; c.set(c.base, 1.8); } };
    // the first dance: down to the floor arm in arm, then slowly round; afterwards they stay there and turn to their guests
    c.show = on => { const s = c.spot; c.want = on; if (on) { if (s.walk && !c.down) c.go(s.walk, null, () => { c.down = true; if (c.want) c.dance(true, s.floor); else { c.set(c.base, 1); c.face = 0; } }); else if (!c.path) c.dance(true, s.floor); } else if (!c.path && c.wantDance) { c.dance(false); c.face = 0; } };
    // put them in their place: {at: [x, y, z, facing], walk: [[x, z], …], floor: [x, z], ground: (x, z) => height}
    c.home = (spot, s = 1.04) => { const [x, y, z, ry] = spot.at; Object.assign(c, {spot, path: null, busy: false, want: false, wantDance: false, down: false, dancing: 0, floor: null, face: null, walk: 0, d: 0, cheerT: 0, low: 0, ground: spot.ground || (() => y)}); sink = 0; g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); c.set(c.base); planted = false; g.updateMatrixWorld(true); c.step(0, 0, null); };
    c.flowers(flowers); c.set(pose); return c;
  };
}

/* ---------------- the guests ---------------- */
// how each of them moves between their two moments: 0 and 1, and everything in between
const pulse = (t, every, up, hold, down) => { const u = t % every; return u < up ? smooth(0, up, u) : u < up + hold ? 1 : 1 - smooth(up + hold, up + hold + down, u); }, clap = (t, party) => { const on = party ? 1 : pulse(t, 11, .3, 2.4, .4); return .62 + on * (Math.sin(t * 15) * .38) + (1 - on) * .2; }, talk = t => .5 + .5 * Math.sin(t * 1.15 + Math.sin(t * .47) * 2.2);
const MOVES = {f1: t => .5 + .5 * Math.sin(t * .55 + 1), f7: (t, p) => pulse(t + 5, p ? 7 : 12, 1.3, 2.4, 1.6), f8: (t, p) => pulse(t, p ? 7 : 11, 1.4, 2.6, 1.7), m6: clap, m1: (t, p) => pulse(t + 2, p ? 7 : 13, 1.4, 2.2, 1.7), f2: clap, m2: clap, f3: t => talk(t), m5: t => talk(t * .9 + 4), f4: t => .5 + .5 * Math.sin(t * .6), m3: t => .5 + .5 * Math.sin(t * .5 + 2), f5: t => pulse(t, 16, 1.2, 1.9, 1.5), m4: t => pulse(t, 14, 1.6, 4, 1.8), f6: t => { const on = pulse(t, 7, .3, 3, .4); return .5 + on * .5 * Math.sin(t * 9.5); }};
async function makeCrowd(T, f, map, breath) {
  const U = {uT: {value: 0}, uSway: {value: 1}}, inc = k => `#include <${k}>`, mat = new T.MeshStandardMaterial({map, roughness: 1, alphaTest: .42, envMapIntensity: .85, ...cut(T)});
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace(inc('common'), inc('common') + '\nattribute vec3 posB,normB;attribute vec4 tone;attribute vec2 surf;attribute vec2 who;uniform float uT,uSway;varying vec2 vSurf;').replace(inc('color_vertex'), 'vColor=tone.rgb*tone.rgb;\n#ifdef USE_INSTANCING_COLOR\nvColor*=mix(vec3(1.),instanceColor.rgb,tone.a);\n#endif\nvSurf=surf;').replace(inc('beginnormal_vertex'), 'vec3 objectNormal=normalize(mix(normal,normB,who.x));').replace(inc('begin_vertex'), 'vec3 transformed=position+posB*who.x;{float h=max(0.,position.y);transformed.x+=sin(uT*.8+who.y)*.0085*h*h*uSway;transformed.z+=sin(uT*.57+who.y*1.7)*.0055*h*h*uSway;}');
    s.fragmentShader = s.fragmentShader.replace(inc('common'), inc('common') + '\nvarying vec2 vSurf;').replace(inc('roughnessmap_fragment'), 'float roughnessFactor=vSurf.x;').replace(inc('lights_physical_pars_fragment'), warmEdge(T, '*vSurf.y'));
  }; mat.customProgramCacheKey = () => 'v3dguest';
  // shadows are drawn once and stay, so the parts that move (arms, a phone, a glass) leave none behind
  const depth = new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking}); depth.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace(inc('common'), inc('common') + '\nattribute vec3 posB;varying float vMv;').replace(inc('begin_vertex'), inc('begin_vertex') + '\nvMv=dot(posB,posB);'); s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vMv;\nvoid main() {\nif(vMv>.0049)discard;'); };
  const K = {}; for (const g of f.H.g) {
    const G = new T.BufferGeometry(), v = g.v, d = f.get(Int16Array, g.b, v, 3), N = f.get(Int8Array, g.N, v, 3), NB = f.get(Int8Array, g.M, v, 3), N4 = new Int8Array(v * 4), M4 = new Int8Array(v * 4), uv = f.get(Uint16Array, g.u, v, 2); for (let k = 0; k < v; k++) for (let c = 0; c < 3; c++) { N4[k * 4 + c] = N[k * 3 + c]; M4[k * 4 + c] = N[k * 3 + c] + NB[k * 3 + c]; } for (let k = 0; k < uv.length; k++) uv[k] = Math.round(uv[k] * 65535 / 8192);
    const at = (n, a, s, u) => G.setAttribute(n, new T.BufferAttribute(a, s, u)); at('position', f.pos(g.p, v, g), 3); at('posB', Float32Array.from(d, x => x / 32767 * g.ds), 3); at('normal', N4, 4, true); at('normB', M4, 4, true); at('uv', uv, 2, true); at('tone', f.get(Uint8Array, g.c, v, 4), 4, true); at('surf', f.get(Uint8Array, g.s, v, 2), 2, true); G.computeBoundingSphere(); G.boundingSphere.radius += .15;
    K[g.n] = {G, lod: [f.tri(g.i, g.t), f.get(Uint16Array, g.m, g.mt, 1), f.get(Uint16Array, g.f, g.ft, 1)].map(i => new T.BufferAttribute(i, 1)), h: g.h}; await breath();
  }
  const shape = (k, lod, who) => { const q = new T.BufferGeometry(), b = K[k]; for (const [n, a] of Object.entries(b.G.attributes)) q.setAttribute(n, a); q.setAttribute('who', who); q.setIndex(b.lod[lod]); q.boundingSphere = b.G.boundingSphere; return q; };
  const put = (m, i, g) => { m.setMatrixAt(i, new T.Matrix4().compose(new T.Vector3(g.x, g.y || 0, g.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), g.ry || 0), new T.Vector3(1, 1, 1).multiplyScalar(g.s || 1))); m.setColorAt(i, new T.Color(g.color ?? 0xffffff)); };
  // list = [{k: which guest, x, y, z, ry, s, color}]
  return function crowd(list, {far = false} = {}) {
    const g = new T.Group(), L = [];
    if (far) { const by = {}; list.forEach(a => (by[a.k] = by[a.k] || []).push(a)); for (const k in by) { const w = new T.InstancedBufferAttribute(new Float32Array(by[k].length * 2), 2), m = new T.InstancedMesh(shape(k, 2, w), mat, by[k].length); by[k].forEach((a, i) => { put(m, i, a); w.setXY(i, (i * .618 + .3) % 1, i * 2.4 + a.x); }); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.computeBoundingSphere(); g.add(m); } }
    else list.forEach((a, i) => { const w = new T.InstancedBufferAttribute(new Float32Array([0, i * 2.4]), 2); w.setUsage(T.DynamicDrawUsage); const geo = [0, 1].map(l => shape(a.k, l, w)), m = new T.InstancedMesh(geo[0], mat, 1); put(m, 0, a); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.computeBoundingSphere(); m.name = a.k; g.add(m); L.push({a, m, w, geo, lod: 0, t: i * 3.7 + 1, hi: 0}); });
    return {g, step(now, dt, cam, party) {
      U.uT.value = now / 1000; for (const p of L) { const d = Math.hypot(cam.x - p.a.x, cam.z - p.a.z), l = d > (p.lod ? 5.2 : 5.8) ? 1 : 0; if (l !== p.lod) { p.lod = l; p.m.geometry = p.geo[l]; }
        p.t += dt; if (/f5|f6/.test(p.a.k) && d < 3.4 && !p.hi) { p.hi = 1; p.t = 0; } else if (d > 5) p.hi = 0;   // a wai or a wave when the visitor comes close
        p.w.setX(0, clamp((MOVES[p.a.k] || talk)(p.t, party), 0, 1)); p.w.needsUpdate = true; }
    }};
  };
}
