/* The look of the wedding's film: warm highlights, soft lifted blacks, a little grain, darker corners, now and then a light leak,
   and the couple's names with their wedding day in the corner. Everything is drawn here on the guest's phone. */
const cv = (w, h, read) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: !!read })] };
const curve = pts => { const t = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) { const x = i / 255; let k = 1; while (k < pts.length - 1 && x > pts[k][0]) k++; const [a, b] = [pts[k - 1], pts[k]], p = (x - a[0]) / (b[0] - a[0]), s = p * p * (3 - 2 * p) * .35 + p * .65; t[i] = 255 * (a[1] + (b[1] - a[1]) * s) } return t };
const R = curve([[0, .055], [.25, .25], [.55, .63], [.8, .87], [1, .99]]), G = curve([[0, .045], [.25, .232], [.55, .585], [.8, .83], [1, .965]]), B = curve([[0, .07], [.25, .228], [.55, .52], [.8, .74], [1, .875]]);
let NOISE = null; const noise = () => { if (NOISE) return NOISE; NOISE = new Int8Array(65536); for (let i = 0; i < 65536; i++) NOISE[i] = (Math.random() + Math.random() + Math.random() - 1.5) * 15; return NOISE };

/* The couple's names in the script of their card, the wedding day under them: small, in the bottom right corner of every picture.
   The page says once what it reads (names, ISO date); a shot waits at most 1.5 s for the fonts and is kept either way. */
let CAP = null, ready = null;
const has = f => { try { return [...document.fonts].some(x => x.family.replace(/["']/g, '') === f && x.status === 'loaded') } catch (e) { return false } };
export function caption(names, iso) { const d = new Date(iso + 'T00:00:00Z'); CAP = { names, date: isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) };
  return ready = Promise.race([Promise.all([document.fonts.load('400 80px Allura', names), document.fonts.load('400 80px Charm', names), document.fonts.load('500 40px "Cormorant Garamond"', CAP.date), document.fonts.load('400 40px Trirong', CAP.date)]).catch(() => { }), new Promise(r => setTimeout(r, 1500))]) }
export const capReady = () => ready || Promise.resolve();
export function capMark(x, W, H) {
  if (!CAP || !CAP.names) return; const s = Math.min(W, H) / 1200, script = has('Allura') || has('Charm'), nf = z => script ? `400 ${z * s}px Allura, Charm, serif` : `italic 400 ${z * .72 * s}px Georgia, "Times New Roman", serif`,
    // numbers stand in Trirong, as on every picture of the card: Cormorant's own are old-style and a canvas can't ask for lining ones
    df = t => /\d/.test(t) ? `400 ${37 * s}px Trirong, "Times New Roman", serif` : `500 ${43 * s}px "Cormorant Garamond", Georgia, serif`;
  x.save(); x.textBaseline = 'alphabetic'; x.textAlign = 'center'; let z = 118; x.font = nf(z); let w = x.measureText(CAP.names).width; if (w > W * .6) { z *= W * .6 / w; x.font = nf(z); w = x.measureText(CAP.names).width }
  const R = W - 62 * s, B = H - 60 * s, cx = R - w / 2, up = CAP.date ? 60 * s : 0;
  // ivory on most pictures; wine ink where the corner is light (a table cloth, a white dress), so it always reads
  const bx = Math.max(0, Math.floor(cx - w / 2)), by = Math.max(0, Math.floor(B - up - z * s)), px = x.getImageData(bx, by, Math.min(W - bx, Math.ceil(w)), Math.min(H - by, Math.ceil(up + z * s * 1.1))).data; let sum = 0, dark = 0, n = 0; for (let i = 0; i < px.length; i += 44) { const l = px[i] * .3 + px[i + 1] * .59 + px[i + 2] * .11; sum += l; if (l < 105) dark++; n++ }
  const mean = sum / n, ink = mean > 158 && dark / n < .1;
  if (!ink) { const r = Math.hypot(w + 120 * s, 330 * s), g = x.createRadialGradient(W, H, 0, W, H, r), a = .2 + .42 * Math.min(1, Math.max(0, (mean - 40) / 110)); g.addColorStop(0, `rgba(30,8,12,${a})`); g.addColorStop(.45, `rgba(30,8,12,${a * .72})`); g.addColorStop(1, 'rgba(30,8,12,0)'); x.fillStyle = g; x.fillRect(W - r, H - r, r, r) }
  x.fillStyle = ink ? '#5B1725' : '#FFF6EA'; x.shadowColor = ink ? 'rgba(255,250,244,.75)' : 'rgba(24,6,10,.6)'; x.shadowBlur = 12 * s; x.shadowOffsetY = ink ? 0 : 2 * s;
  x.font = nf(z); x.fillText(CAP.names, cx, B - up); if (CAP.date) { if ('letterSpacing' in x) x.letterSpacing = 2.4 * s + 'px'; const run = CAP.date.match(/\d+|\D+/g).map(t => { x.font = df(t); return [t, x.font, x.measureText(t).width] });
    let X = cx + 1.2 * s - run.reduce((a, r) => a + r[2], 0) / 2; x.textAlign = 'left'; for (const [t, f, m] of run) { x.font = f; x.fillText(t, X, B); X += m } } x.restore() }

/* source (video, image, canvas) → a developed picture on a canvas; portrait 3:4 or landscape 4:3 */
export function develop(src, { land = false, long = 1600, seed = Math.random() } = {}) {
  const W = land ? long : Math.round(long * .75), H = land ? Math.round(long * .75) : long, sw = src.videoWidth || src.naturalWidth || src.width, sh = src.videoHeight || src.naturalHeight || src.height, k = Math.max(W / sw, H / sh);
  const [c, x] = cv(W, H, true); x.imageSmoothingQuality = 'high'; x.drawImage(src, (sw - W / k) / 2, (sh - H / k) / 2, W / k, H / k, 0, 0, W, H);
  // corners and the leak first, so the grain lies over them as on real film
  let g = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .42, W / 2, H / 2, Math.hypot(W, H) * .56); g.addColorStop(0, 'rgba(40,12,16,0)'); g.addColorStop(1, 'rgba(34,8,14,.42)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
  if (seed < .42) { const left = seed < .21, y = H * (.15 + seed * 1.7); x.save(); x.globalCompositeOperation = 'screen'; g = x.createRadialGradient(left ? -W * .06 : W * 1.06, y, 0, left ? -W * .06 : W * 1.06, y, W * .52); g.addColorStop(0, 'rgba(255,120,48,.62)'); g.addColorStop(.45, 'rgba(255,86,60,.24)'); g.addColorStop(1, 'rgba(255,70,60,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore() }
  const im = x.getImageData(0, 0, W, H), d = im.data, n = noise(), ox = Math.random() * 256 | 0, oy = Math.random() * 256 | 0;
  for (let j = 0, i = 0; j < H; j++) { const row = ((j + oy) & 255) << 8; for (let q = 0; q < W; q++, i += 4) { const r = R[d[i]], e = G[d[i + 1]], b = B[d[i + 2]], l = r * .3 + e * .59 + b * .11, z = n[row | ((q + ox) & 255)] * (l > 205 ? .45 : 1); d[i] = l + (r - l) * .93 + z; d[i + 1] = l + (e - l) * .93 + z; d[i + 2] = l + (b - l) * .9 + z } }
  x.putImageData(im, 0, 0); capMark(x, W, H); return c }

const blob = (c, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('photo')), 'image/jpeg', q));
/* the two files of a shot: large (kept under 620 KB, so a whole wedding fits the free storage) and small for the album wall */
export async function files(c) { let q = .8, l = await blob(c, q); while (l.size > 62e4 && q > .5) { q -= .08; l = await blob(c, q) }
  const k = 480 / Math.max(c.width, c.height), [s, x] = cv(Math.round(c.width * k), Math.round(c.height * k)); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, s.width, s.height); return { l, s: await blob(s, .72), w: c.width, h: c.height } }
