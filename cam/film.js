/* The look of the wedding's film: warm highlights, soft lifted blacks, a little grain, darker corners, now and then a light leak,
   and the orange date a point-and-shoot camera prints in the corner. Everything is drawn here on the guest's phone. */
const cv = (w, h, read) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: !!read })] };
const curve = pts => { const t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { const x = i / 255; let k = 1; while (k < pts.length - 1 && x > pts[k][0]) k++; const [a, b] = [pts[k - 1], pts[k]], p = (x - a[0]) / (b[0] - a[0]), s = p * p * (3 - 2 * p) * .35 + p * .65; t[i] = 255 * (a[1] + (b[1] - a[1]) * s) } return t };
const R = curve([[0, .055], [.25, .25], [.55, .63], [.8, .87], [1, .99]]), G = curve([[0, .045], [.25, .232], [.55, .585], [.8, .83], [1, .965]]), B = curve([[0, .07], [.25, .228], [.55, .52], [.8, .74], [1, .875]]);
let NOISE = null; const noise = () => { if (NOISE) return NOISE; NOISE = new Int8Array(65536); for (let i = 0; i < 65536; i++) NOISE[i] = (Math.random() + Math.random() + Math.random() - 1.5) * 15; return NOISE };

/* the date, in the seven little bars of a camera's date back */
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg' };
function digit(x, ch, X, Y, w, h, t) { const on = SEG[ch] || '', g = t * .32, bar = (x0, y0, x1, y1) => { x.moveTo(x0, y0); x.lineTo(x1, y1) }; x.beginPath(); const m = Y + h / 2, r = X + w, b = Y + h;
  if (on.includes('a')) bar(X + g, Y, r - g, Y); if (on.includes('b')) bar(r, Y + g, r, m - g); if (on.includes('c')) bar(r, m + g, r, b - g); if (on.includes('d')) bar(X + g, b, r - g, b); if (on.includes('e')) bar(X, m + g, X, b - g); if (on.includes('f')) bar(X, Y + g, X, m - g); if (on.includes('g')) bar(X + g, m, r - g, m); x.stroke() }
export function dateMark(x, W, H, d) { const p = n => String(n).padStart(2, '0'), s = Math.min(W, H) / 1200, h = 40 * s, w = 21 * s, gap = 15 * s, t = 5.4 * s, text = `${p(d.getDate())} ${p(d.getMonth() + 1)} '${p(d.getFullYear() % 100)}`;
  let len = 0; for (const c of text) len += c === ' ' ? 19 * s : c === "'" ? 14 * s : w + gap; let X = W - 62 * s - len, Y = H - 62 * s - h; x.save(); x.lineCap = 'round'; x.lineWidth = t; x.strokeStyle = '#FF9A3D'; x.shadowColor = 'rgba(255,96,20,.85)'; x.shadowBlur = 14 * s; x.transform(1, 0, -.08, 1, .08 * (Y + h), 0);
  for (const c of text) { if (c === ' ') { X += 19 * s; continue } if (c === "'") { x.beginPath(); x.moveTo(X + 3 * s, Y); x.lineTo(X + 1 * s, Y + 9 * s); x.stroke(); X += 14 * s; continue } digit(x, c, X, Y, w, h, t); X += w + gap } x.restore() }

/* source (video, image, canvas) → a developed picture on a canvas; portrait 3:4 or landscape 4:3 */
export function develop(src, { land = false, date = new Date(), long = 1600, seed = Math.random() } = {}) {
  const W = land ? long : Math.round(long * .75), H = land ? Math.round(long * .75) : long, sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height, k = Math.max(W / sw, H / sh);
  const [c, x] = cv(W, H, true); x.imageSmoothingQuality = 'high'; x.drawImage(src, (sw - W / k) / 2, (sh - H / k) / 2, W / k, H / k, 0, 0, W, H);
  // corners and the leak first, so the grain lies over them as on real film
  let g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .42, W / 2, H / 2, Math.hypot(W, H) * .56); g.addColorStop(0, 'rgba(40,12,16,0)'); g.addColorStop(1, 'rgba(34,8,14,.42)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (seed < .42) { const left = seed < .21, y = H * (.15 + seed * 1.7); x.save(); x.globalCompositeOperation = 'screen'; g = x.createRadialGradient(left ? -W * .06 : W * 1.06, y, 0, left ? -W * .06 : W * 1.06, y, W * .52); g.addColorStop(0, 'rgba(255,120,48,.62)'); g.addColorStop(.45, 'rgba(255,86,60,.24)'); g.addColorStop(1, 'rgba(255,70,60,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore() }
  const im = x.getImageData(0, 0, W, H), d = im.data, n = noise(), ox = Math.random() * 256 | 0, oy = Math.random() * 256 | 0;
  for (let j = 0, i = 0; j < H; j++) { const row = ((j + oy) & 255) << 8; for (let q = 0; q < W; q++, i += 4) { const r = R[d[i]], e = G[d[i + 1]], b = B[d[i + 2]], l = r * .3 + e * .59 + b * .11, z = n[row | ((q + ox) & 255)] * (l > 205 ? .45 : 1); d[i] = l + (r - l) * .93 + z; d[i + 1] = l + (e - l) * .93 + z; d[i + 2] = l + (b - l) * .9 + z } }
  x.putImageData(im, 0, 0); if (date) dateMark(x, W, H, date); return c }

const blob = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('photo')), 'image/jpeg', q));
/* the two files of a shot: large (kept under 620 KB, so a whole wedding fits the free storage) and small for the album wall */
export async function files(c) { let q = .8, l = await blob(c, q); while (l.size > 62e4 && q > .5) { q -= .08; l = await blob(c, q) }
  const k = 480 / Math.max(c.width, c.height), [s, x] = cv(Math.round(c.width * k), Math.round(c.height * k)); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, s.width, s.height); return { l, s: await blob(s, .72), w: c.width, h: c.height } }
