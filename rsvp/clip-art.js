/* The invitation as a short vertical film with the guest's name (1080×1920, 15 s, with its own music), made on the couple's own device.
   The velvet envelope waits, the wax rim cracks (the heart never breaks: it lifts out whole), the card comes out folded in half, just
   the size of its envelope, and is opened out; the guest's name is written in gold ink, the couple's names and the day follow, and the WM seal is pressed on.
   Every frame is drawn from its time alone (draw(t)), so the film is the same however fast the device is.
   makeClip() encodes the frames with WebCodecs (Chrome 94+, Safari 16.4+) and writes the MP4 here; nothing is uploaded.
   The music (clip-music.aac) was composed for these 15 seconds by tools/clip-music.mjs, so no licence is needed. It is laid in as it is,
   already AAC, so the device only has to encode pictures. When a moment in draw(t) moves, move its bar there too. */
import { loadArt, paint, line, names, rule, INK, INK2, IVORY, GOLD } from './letter-art.js';

export const W = 1080, H = 1920, FPS = 30, SECS = 15;
const SCRIPT = '"Allura","Charm",cursive', DISP = '"Cormorant Garamond","Trirong",serif', BODY = '"Lato","Sarabun",sans-serif';
const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src });
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')] };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const at = (t, a, b) => clamp((t - a) / (b - a));                       // 0..1 between two moments
const out = p => 1 - Math.pow(1 - p, 3), io = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, back = p => 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);
const mix = (a, b, p) => a + (b - a) * p;
const rnd = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };

/* words = {to, name, lead, nameA, nameB, date, place, cta, special} : every line as it should be read. save = a save-the-date, whose lead line is the
   news itself */
export async function clipScene(base, words) {
  const [art, sealIm, grain, s1, s2, rings] = await Promise.all([loadArt(base), img(base + 'env/seal.webp'), img(base + 'env/grain.webp'), img(base + 'env/sprig-1.webp'), img(base + 'env/sprig-2.webp'), img(base + 'deco/rings-gold.webp'),
    ...['400 60px "Trirong"', '300 60px "Trirong"', '400 60px "Cormorant Garamond"', 'italic 400 40px "Cormorant Garamond"', 'italic 500 40px "Cormorant Garamond"', '400 60px "Allura"', '400 60px "Charm"', '400 30px "Lato"', '400 30px "Sarabun"'].map(f => document.fonts.load(f, 'กขA&0123456789').catch(() => 0))]);
  const L = { x: 90, y: 300, w: 900, h: 1200 }, E = { w: 880, h: 620, x: 100, y: 660 }, SC = { x: W / 2, y: E.y + E.h * .6, w: E.w * .29 };

  /* ---- still layers, drawn once ---- */
  const room = (() => {
    const [c, x] = cv(W, H); paint(x, { W, H, frame: 36, letter: { x: -9000, y: L.y, w: L.w, h: L.h }, rose: { tl: 0, br: 0 }, seal: null, lights: null, petals: [] }, { petals: [] });
    const g = x.createRadialGradient(W / 2, 960, 0, W / 2, 960, 900); g.addColorStop(0, 'rgba(255,214,170,.16)'); g.addColorStop(1, 'rgba(255,214,170,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H);
    return c })();
  const letter = (() => {
    const [c, x] = cv(W, H); paint(x, { W, H, frame: 36, letter: L, rose: { tl: 236, br: 330 }, seal: null, lights: null, petals: [] }, art);
    const [d, y] = cv(L.w, L.h); y.beginPath(); y.roundRect ? y.roundRect(0, 0, L.w, L.h, 6) : y.rect(0, 0, L.w, L.h); y.clip(); y.drawImage(c, -L.x, -L.y);
    const m = L.h / 2, g = y.createLinearGradient(0, m - 26, 0, m + 26); g.addColorStop(0, 'rgba(120,84,60,0)'); g.addColorStop(.48, 'rgba(120,84,60,.13)'); g.addColorStop(.5, 'rgba(110,74,52,.17)'); g.addColorStop(.53, 'rgba(255,255,255,.34)'); g.addColorStop(1, 'rgba(255,255,255,0)'); y.fillStyle = g; y.fillRect(0, m - 26, L.w, 52); return d })();   // the fold it was carried in
  // the outside of the folded card: half the letter, the size that fits the envelope
  const HH = L.h / 2, cover = (() => {
    const [c, x] = cv(L.w, HH), g = x.createLinearGradient(0, 0, L.w * .5, HH); g.addColorStop(0, '#FFFDF9'); g.addColorStop(1, '#F3E8DF'); x.fillStyle = g; x.fillRect(0, 0, L.w, HH);
    x.strokeStyle = GOLD; x.lineWidth = 3; x.strokeRect(26, 26, L.w - 52, HH - 52); x.lineWidth = 1.2; x.globalAlpha = .7; x.strokeRect(38, 38, L.w - 76, HH - 76); x.globalAlpha = 1;
    if (rings) { const w = 214, h = w * rings.height / rings.width; x.drawImage(rings, L.w / 2 - w / 2, HH / 2 - h / 2 - 30, w, h) } rule(x, L.w / 2, HH / 2 + 128, 300);
    const s = x.createLinearGradient(0, HH - 16, 0, HH); s.addColorStop(0, 'rgba(110,74,52,0)'); s.addColorStop(1, 'rgba(110,74,52,.22)'); x.fillStyle = s; x.fillRect(0, HH - 16, L.w, 16); return c })();
  /* the card in the frame: (cx, top) of its upper half, k = scale, turn 0 folded .. 1 open. The front half is hinged on the fold and swings down towards us */
  const card = (x, mx, top, k, turn, shade) => {
    const w = L.w * k, h = HH * k, hinge = top + h, a = Math.PI * turn, co = Math.cos(a), si = Math.sin(a), D = 4300;
    x.save(); x.shadowColor = `rgba(20,2,8,${shade})`; x.shadowBlur = 44; x.shadowOffsetY = 26; x.fillStyle = '#EFE3D8'; x.fillRect(mx - w / 2, top, w, turn >= 1 ? h * 2 : h); x.restore();
    if (turn >= 1) { x.drawImage(letter, mx - w / 2, top, w, h * 2); return }
    if (turn <= 0) { x.fillStyle = '#D9C8B8'; x.fillRect(mx - w / 2 + 1, top - 3, w - 2, 4); x.drawImage(cover, mx - w / 2, top, w, h); return }
    x.drawImage(letter, 0, 0, L.w, HH, mx - w / 2, top, w, h);
    if (co > 0) { const g = x.createLinearGradient(0, hinge, 0, top); g.addColorStop(0, `rgba(60,24,20,${.3 * co})`); g.addColorStop(1, `rgba(60,24,20,${.12 * co})`); x.fillStyle = g; x.fillRect(mx - w / 2, top, w, h) }
    const im = co > 0 ? cover : letter, step = 5, yy = r => { const s = D / (D - r * k * si); return [hinge - r * k * co * s, s] };
    for (let r = 0; r < HH; r += step) { const [y0, s0] = yy(r), [y1] = yy(Math.min(HH, r + step)), sw = w * s0, lo = Math.min(y0, y1), dh = Math.abs(y1 - y0); if (dh < .02) continue; x.drawImage(im, 0, co > 0 ? HH - r - step : HH + r, L.w, step, mx - sw / 2, lo - .4, sw, dh + .8) }
    const [ye, se] = yy(HH), dark = .34 * Math.pow(si, 1.5); x.beginPath(); x.moveTo(mx - w / 2, hinge); x.lineTo(mx + w / 2, hinge); x.lineTo(mx + w * se / 2, ye); x.lineTo(mx - w * se / 2, ye); x.closePath(); x.fillStyle = co > 0 ? `rgba(70,34,28,${dark * .7})` : `rgba(70,34,28,${dark})`; x.fill();
    x.strokeStyle = 'rgba(255,250,244,.85)'; x.lineWidth = 2.4; x.beginPath(); x.moveTo(mx - w * se / 2, ye); x.lineTo(mx + w * se / 2, ye); x.stroke() };
  const velvet = (x, p) => { if (!grain) return; for (const [s, r, a] of [[150, 0, .9], [215, .54, .5]]) { const q = x.createPattern(grain, 'repeat'); q.setTransform(new DOMMatrix().rotate(r * 57.3).scale(s / grain.width)); x.save(); x.globalAlpha = a; x.fillStyle = q; x.fill(p); x.restore() } };
  const sx = E.w / 142, P = (d, h = 100) => { const p = new Path2D(); p.addPath(new Path2D(d), new DOMMatrix().scale(sx, E.h / h * (h === 100 ? 1 : .6))); return p };
  const lin = (x, x0, y0, x1, y1, ...st) => { const g = x.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, c]) => g.addColorStop(o, c)); return g };
  const pocket = (() => {
    const [c, x] = cv(E.w, E.h), l = P('M0 1.5 68 56 0 100Z'), r = P('M142 1.5 74 56 142 100Z'), b = P('M0 100 71 45 142 100Z');
    x.fillStyle = lin(x, 0, 110, 420, 380, [0, '#8A1C30'], [1, '#560D1A']); x.fill(l); velvet(x, l);
    x.fillStyle = lin(x, E.w, 110, 460, 380, [0, '#701526'], [1, '#470A15']); x.fill(r); velvet(x, r);
    x.save(); x.shadowColor = 'rgba(10,0,4,.7)'; x.shadowBlur = 26; x.shadowOffsetY = -5; x.fillStyle = lin(x, 0, E.h * .45, 0, E.h, [0, '#5C0F1C'], [.5, '#7A1A2C'], [1, '#661421']); x.fill(b); x.restore(); velvet(x, b);
    x.strokeStyle = '#D2AE68'; x.lineWidth = 3.4; x.lineJoin = 'round'; x.stroke(P('M.5 2.2 62.5 51.6 71 45.6 79.5 51.6 141.5 2.2')); return c })();
  const flapOut = (() => {
    const h = E.h * .6, [c, x] = cv(E.w, h + 4), p = P('M0 0H142L74 57.5Q71 60 68 57.5Z', 60);
    x.fillStyle = lin(x, 0, 0, 0, h, [0, '#992339'], [.55, '#7B1A2B'], [1, '#62111F']); x.fill(p); velvet(x, p);
    x.strokeStyle = 'rgba(224,130,142,.45)'; x.lineWidth = 2; x.stroke(P('M1 .6 68 57.4Q71 59.9 74 57.4L141 .6', 60)); return c })();
  const flapIn = (() => {
    const h = E.h * .6, [c, x] = cv(E.w, h + 4); x.fillStyle = '#4A0B16'; x.fill(P('M0 60H142L74 2.5Q71 0 68 2.5Z', 60));
    x.fillStyle = lin(x, 0, h, 0, 0, [0, '#E9DECB'], [1, '#F6EFE3']); x.fill(P('M6.5 60H135.5L73 7.8Q71 6.2 69 7.8Z', 60));
    x.strokeStyle = '#C9A45C'; x.lineWidth = 3; x.stroke(P('M6.5 60 69 7.8Q71 6.2 73 7.8L135.5 60', 60)); return c })();
  // the wax seal: rim in two halves along a jagged crack, the heart medallion whole
  const S = SC.w, wax = (clip, hole) => { const [c, x] = cv(S, S); if (!sealIm) return c; x.beginPath(); clip.forEach(([a, b], i) => i ? x.lineTo(a * S, b * S) : x.moveTo(a * S, b * S)); x.closePath(); x.clip(); x.drawImage(sealIm, 0, 0, S, S);
    if (hole) { x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.arc(.545 * S, .49 * S, .335 * S, 0, 7); x.fill() } return c };
  const J = [[.56, -.4], [.56, .035], [.53, .075], [.57, .11], [.545, .15], [.545, .83], [.58, .87], [.535, .915], [.56, .965], [.56, 1.4]];
  const waxL = wax([[-.4, -.4], ...J, [-.4, 1.4]], 1), waxR = wax([[1.4, -.4], ...J, [1.4, 1.4]], 1);
  const heart = (() => { const [c, x] = cv(S, S); if (sealIm) { x.beginPath(); x.arc(.545 * S, .49 * S, .34 * S, 0, 7); x.clip(); x.drawImage(sealIm, 0, 0, S, S) } return c })();

  /* ---- the words, each on its own layer ---- */
  const lay = f => { const [c, x] = cv(W, H); f(x); return c };
  const cx = W / 2, thai = s => /[\u0E00-\u0E7F]/.test(s || '');
  const NAME = String(words.name || '').trim(), nameSize = (() => { const [, x] = cv(10, 10); let z = thai(NAME) ? 118 : 138; do { x.font = `400 ${z}px ${SCRIPT}`; if (x.measureText(NAME).width <= 700) break; z -= 3 } while (z > 44); return { z, w: Math.min(720, x.measureText(NAME).width) } })();
  const DY = 45, NY = 640 + DY, TOY = NY - (thai(NAME) ? 184 : 142), tName = lay(x => { const { z, w } = nameSize; x.font = `400 ${z}px ${SCRIPT}`; x.textAlign = 'center'; const g = lin(x, cx - w / 2, NY - z, cx + w / 2, NY, [0, '#8A6428'], [.3, '#B98C42'], [.5, '#8F6A2C'], [.72, '#C09449'], [1, '#855F25']);
    x.shadowColor = 'rgba(90,58,14,.35)'; x.shadowBlur = 2; x.shadowOffsetY = 2; x.fillStyle = g; x.fillText(NAME, cx, NY) });
  const tTo = lay(x => line(x, words.to, `400 S ${BODY}`, 34, INK2, cx, TOY, 600));
  const tLead = lay(x => words.save ? line(x, words.lead, `italic 500 S ${DISP}`, 66, '#7D2638', cx, 778 + DY, 720) : line(x, words.lead, `${thai(words.lead) ? '' : 'italic '}400 S ${DISP}`, thai(words.lead) ? 40 : 44, INK2, cx, 772 + DY, 720));
  const tNames = lay(x => names(x, words.nameA, words.nameB, cx, (thai(words.nameA) ? 946 : 936) + DY, 168, 740, SCRIPT, '"Cormorant Garamond",serif'));
  const tRule = lay(x => rule(x, cx, 1018 + DY, 330));
  const tDate = lay(x => line(x, words.date, `400 S ${DISP}`, 50, INK, cx, 1122 + DY, 740));
  const tPlace = lay(x => line(x, words.place, `400 S ${BODY}`, 34, INK2, cx, 1186 + DY, 720));
  const tCta = lay(x => line(x, words.cta, `400 S ${BODY}`, 38, IVORY, cx, 1706, 900));
  const tSpec = lay(x => line(x, words.special, thai(words.special) ? `400 S ${DISP}` : `italic 400 S ${DISP}`, 50, 'rgba(251,247,241,.92)', cx, 520, 900));
  const [tmp, tx] = cv(W, 420), TY = NY - 250;                         // where the name is masked while the pen passes

  /* ---- things that fall ---- */
  const R = rnd(27), petals = Array.from({ length: 14 }, (_, i) => ({ x: R() * W, d: 3 + R() * 9, v: 210 + R() * 120, s: 34 + R() * 34, w: 40 + R() * 70, p: R() * 6.3, r: (R() - .5) * 4, k: i % 3 }));
  const foil = Array.from({ length: 70 }, () => { const a = -Math.PI / 2 + (R() - .5) * 2.6, v = 420 + R() * 900; return { vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 7 + R() * 11, r: R() * 6.3, w: 3 + R() * 9, c: ['#E9CF97', '#C7A46A', '#F6E3B8', '#B4505E'][R() * 4 | 0], h: R() < .22 } });
  const crumbs = [[.54, .06, -90, -230], [.55, .12, 150, -190], [.19, .47, -240, -90], [.87, .52, 230, -100], [.54, .88, -120, -30], [.56, .94, 110, -20]];
  const spark = (x, px, py, r, a) => { x.save(); x.globalAlpha *= a; x.globalCompositeOperation = 'lighter'; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(255,240,205,.95)'); g.addColorStop(.18, 'rgba(255,214,140,.55)'); g.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r);
    x.fillStyle = 'rgba(255,246,224,.9)'; x.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, m = i % 2 ? r * .06 : r * .6; x.lineTo(px + Math.cos(q) * m, py + Math.sin(q) * m) } x.fill(); x.restore() };
  // the nib: a small gold glint that shows on ivory paper
  const nib = (x, px, py, r, a) => { x.save(); x.globalAlpha *= a; const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(214,164,72,.75)'); g.addColorStop(.35, 'rgba(226,186,110,.3)'); g.addColorStop(1, 'rgba(226,186,110,0)'); x.fillStyle = g; x.fillRect(px - r, py - r, 2 * r, 2 * r);
    x.fillStyle = '#A9782C'; x.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, m = i % 2 ? r * .07 : r * .62; x.lineTo(px + Math.cos(q) * m, py + Math.sin(q) * m) } x.fill(); x.restore() };
  const heartPath = new Path2D('M0 .9C-1.3 0-1 -1-.4 -1-.1 -1 0 -.7 0 -.6 0 -.7 .1 -1 .4 -1 1 -1 1.3 0 0 .9Z');

  /* a line of words rising out from behind its own baseline */
  const rise = (x, c, p, y, h) => { if (p <= 0) return; if (p >= 1) { x.drawImage(c, 0, 0); return } const e = out(p); x.save(); x.beginPath(); x.rect(0, y - h, W, h + 30); x.clip(); x.globalAlpha = e; x.drawImage(c, 0, (1 - e) * h * .7); x.restore() };

  return function draw(x, t) {
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.imageSmoothingQuality = 'high'; x.drawImage(room, 0, 0);
    const sway = Math.sin(t * .9) * .012; [[s1, W - 190, 210, 330, 1], [s2, 168, H - 186, 262, -1]].forEach(([im, a, b, w, d]) => { if (!im) return; x.save(); x.translate(a, b); x.rotate(sway * d); x.globalAlpha = out(at(t, .1, 1)); x.drawImage(im, -w / 2, -w / 2 * im.height / im.width, w, w * im.height / im.width); x.restore() });
    petals.forEach(p => { const im = art.petals[p.k % (art.petals.length || 1)], a = t - p.d; if (!im || a < 0) return; const y = -60 + a * p.v; if (y > H + 60) return; const h = p.s * im.height / im.width; x.save(); x.translate(p.x + Math.sin(a * 1.4 + p.p) * p.w, y); x.rotate(p.p + a * p.r * .5); x.scale(1, .55 + .45 * Math.cos(a * 2 + p.p)); x.globalAlpha = .94; x.drawImage(im, -p.s / 2, -h / 2, p.s, h); x.restore() });
    if (t < 3.2) { x.globalAlpha = out(at(t, .25, 1)) * (1 - at(t, 2.3, 2.8)); x.drawImage(tSpec, 0, 0); x.globalAlpha = 1 }

    const sink = io(at(t, 3.7, 4.9)), zoom = 1 + .035 * io(at(t, 0, 2.3)), envOn = t < 4.9;
    const ey = E.y + sink * 1850, up = io(at(t, 3, 3.95)), near = io(at(t, 3.75, 4.6)), turn = io(at(t, 4.3, 5.15));
    const place = () => { x.translate(W / 2, E.y + E.h / 2); x.scale(zoom, zoom); x.translate(-W / 2, -(E.y + E.h / 2)) };
    // the folded card keeps its size from the envelope to the hand: only the camera's own few percent are added
    const k0 = E.w * .945 / L.w, zy = y => (y - E.y - E.h / 2) * zoom + E.y + E.h / 2, k = mix(k0 * zoom, 1, near), ly = mix(zy(mix(E.y + 44, E.y - HH * k0 + 40, up)), L.y, near);
    const flap = io(at(t, 2.45, 3.1));                                    // 0 closed .. 1 laid back
    if (envOn) {
      x.save(); place();
      if (flap > .5) { const k = (flap - .5) * 2; x.save(); x.translate(E.x, ey); x.scale(1, k); x.drawImage(flapIn, 0, -E.h * .6); x.restore() }
      x.save(); x.shadowColor = 'rgba(6,0,2,.75)'; x.shadowBlur = 70; x.shadowOffsetY = 44; x.fillStyle = lin(x, 0, ey, 0, ey + E.h, [0, '#E9DFCC'], [1, '#D6C6AC']); x.fillRect(E.x, ey, E.w, E.h); x.restore(); x.restore() }
    if (t > 2.4) card(x, W / 2, ly, k, turn, .22 + .33 * near);
    if (envOn) {
      x.save(); place(); x.drawImage(pocket, E.x, ey);
      if (flap < .5) { const k = 1 - flap * 2; x.save(); x.shadowColor = 'rgba(8,0,3,.6)'; x.shadowBlur = 22; x.shadowOffsetY = 10; x.translate(E.x, ey); x.scale(1, k); x.drawImage(flapOut, 0, 0); x.restore() }
      // the seal: pressed, cracked, the rim drops, the heart lifts out in a glow
      const press = 1 - .05 * Math.sin(Math.PI * at(t, 1.35, 1.6)), crack = at(t, 1.55, 1.75), fall = at(t, 1.8, 2.6), lift = at(t, 1.8, 2.75);
      if (lift < 1) {
        const ox = SC.x - S / 2 - S * .02, oy = SC.y - S / 2;
        if (fall > 0) { const a = Math.sin(Math.PI * clamp(lift * 1.15)); const g = x.createRadialGradient(SC.x, SC.y - lift * 60, 0, SC.x, SC.y - lift * 60, S * 1.1); g.addColorStop(0, `rgba(255,222,165,${.75 * a})`); g.addColorStop(1, 'rgba(255,200,130,0)'); x.fillStyle = g; x.fillRect(SC.x - S * 1.3, SC.y - S * 1.5, S * 2.6, S * 2.6) }
        x.save(); x.shadowColor = 'rgba(10,1,4,.55)'; x.shadowBlur = 18; x.shadowOffsetY = 10;
        for (const [c, d] of [[waxL, -1], [waxR, 1]]) { x.save(); x.globalAlpha = 1 - at(fall, .6, 1); x.translate(SC.x + d * fall * 90, SC.y + 620 * fall * fall); x.rotate(d * fall * .8); x.scale(press, press); x.drawImage(c, -S / 2 - S * .02, -S / 2); x.restore() }
        x.save(); x.globalAlpha = 1 - at(lift, .55, 1); x.translate(SC.x, SC.y - 120 * out(lift)); const hs = press * (1 + .28 * out(lift)); x.scale(hs, hs); x.drawImage(heart, -S / 2 - S * .02, -S / 2); x.restore(); x.restore();
        if (crack > 0 && fall < .12) { x.save(); x.translate(ox, oy); x.strokeStyle = 'rgba(255,222,200,.9)'; x.lineWidth = 2.6; x.lineCap = 'round'; x.beginPath(); J.slice(1, 5).reverse().forEach(([a, b], i) => i ? x.lineTo(a * S, b * S) : x.moveTo(a * S, b * S)); J.slice(5, 9).forEach(([a, b], i) => i ? x.lineTo(a * S, b * S) : x.moveTo(a * S, b * S)); x.stroke(); x.beginPath(); x.arc(.545 * S, .49 * S, .34 * S, 0, 6.2832 * crack); x.stroke(); x.restore() }
        if (fall > 0) crumbs.forEach(([a, b, vx, vy], i) => { x.save(); x.globalAlpha = 1 - fall; x.fillStyle = i % 2 ? '#8F1F30' : '#B23A4A'; x.translate(ox + a * S + vx * fall, oy + b * S + vy * fall + 700 * fall * fall); x.rotate(fall * 6 + i); x.fillRect(-7, -5, 14, 10); x.restore() });
        [[.26, .28, 0], [.82, .22, .12], [.88, .64, .24], [.2, .72, .18], [.56, .06, .34]].forEach(([a, b, d]) => { const q = at(lift, d, d + .5); if (q > 0 && q < 1) spark(x, ox + a * S, oy + b * S - lift * 60, 46, Math.sin(Math.PI * q)) }) }
      x.restore() }

    // the letter is read out
    if (t > 5) {
      rise(x, tTo, at(t, 5.15, 5.7), TOY, 60);
      const p = io(at(t, 5.6, 7.5)), { w, z } = nameSize, x0 = cx - w / 2 - 40, px = x0 + (w + 110) * p;
      if (p > 0) { if (p < 1) { tx.globalCompositeOperation = 'source-over'; tx.clearRect(0, 0, W, 420); tx.drawImage(tName, 0, -TY); tx.globalCompositeOperation = 'destination-in'; const g = tx.createLinearGradient(px - 70, -26, px, 26); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); tx.fillStyle = g; tx.fillRect(0, 0, W, 420); x.drawImage(tmp, 0, TY);
          const py = NY - z * .28 + Math.sin(p * 34) * z * .24; nib(x, px - 38, py, 50, Math.min(1, p * 8, (1 - p) * 8)); for (let i = 1; i < 6; i++) nib(x, px - 38 - i * 26, py + Math.sin(i * 2.1 + p * 20) * 34 + i * 7, 26 - i * 3, .55 * Math.min(1, (1 - p) * 8) * (1 - i / 7)) } else x.drawImage(tName, 0, 0) }
      rise(x, tLead, at(t, 7.5, 8.15), 772 + DY, 64); rise(x, tNames, at(t, 7.95, 8.9), 960 + DY, 210);
      const q = out(at(t, 8.8, 9.5)); if (q > 0) { x.save(); x.beginPath(); x.rect(cx - 170 * q, 960 + DY, 340 * q, 120); x.clip(); x.drawImage(tRule, 0, 0); x.restore() }
      rise(x, tDate, at(t, 9.2, 9.9), 1130 + DY, 80); rise(x, tPlace, at(t, 9.6, 10.2), 1190 + DY, 60);
      const sp = at(t, 10.5, 10.95); if (sp > 0 && art.seal) { const k = sp < 1 ? mix(1.7, 1, out(sp)) : 1 + .04 * Math.sin(Math.PI * at(t, 10.95, 11.2)), w2 = 196 * k, h2 = w2 * art.seal.height / art.seal.width; x.save(); x.globalAlpha = Math.min(1, sp * 2.4); x.shadowColor = 'rgba(20,2,8,.5)'; x.shadowBlur = 34 * k; x.shadowOffsetY = 12 * k * k; x.drawImage(art.seal, cx - w2 / 2, L.y + L.h - h2 / 2, w2, h2); x.restore() }
      rise(x, tCta, at(t, 11.4, 12.1), 1712, 66);
      const ft = t - 10.92; if (ft > 0 && ft < 3) foil.forEach(f => { const d = 1 - Math.exp(-2.1 * ft), fx = cx + f.vx * d / 2.1, fy = L.y + L.h + f.vy * d / 2.1 + 190 * ft * ft; x.save(); x.globalAlpha = 1 - at(ft, 1.7, 3); x.translate(fx, fy); x.rotate(f.r + ft * f.w * .4); x.fillStyle = f.c; if (f.h) { x.scale(f.s, f.s); x.fill(heartPath) } else { x.scale(1, Math.cos(ft * f.w)); x.fillRect(-f.s / 2, -f.s / 4, f.s, f.s / 2) } x.restore() }) }

    if (t < .45) { x.fillStyle = `rgba(30,4,12,${1 - t / .45})`; x.fillRect(0, 0, W, H) }
  };
}

/* ---- encoding ---- */
const TRY = [[1080, 1920, 'avc1.640028'], [1080, 1920, 'avc1.4d0028'], [1080, 1920, 'avc1.420028'], [720, 1280, 'avc1.64001f'], [720, 1280, 'avc1.42001f']];
async function pick() {
  if (!('VideoEncoder' in window) || !('VideoFrame' in window)) return null;
  for (const [width, height, codec] of TRY) { const c = { codec, width, height, bitrate: width > 1000 ? 3.2e6 : 2.2e6, framerate: FPS, avc: { format: 'avc' } }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c } catch (e) { } }
  return null }
export const canClip = async () => !!(await pick());

/* the music as AAC frames: an .aac file is frame after frame, each with a small header (ADTS) that an MP4 keeps in one place instead */
export async function loadMusic(src = new URL('./clip-music.aac', import.meta.url)) {
  const r = await fetch(src); if (!r.ok) throw new Error('music ' + r.status); const b = new Uint8Array(await r.arrayBuffer()), frames = []; let sr = 0, ch = 0, asc = null;
  for (let p = 0; p + 7 <= b.length;) { if (b[p] !== 255 || (b[p + 1] & 0xF0) !== 0xF0) throw new Error('music');
    const head = b[p + 1] & 1 ? 7 : 9, len = (b[p + 3] & 3) << 11 | b[p + 4] << 3 | b[p + 5] >> 5; if (len <= head || p + len > b.length) break;
    if (!asc) { const ot = (b[p + 2] >> 6) + 1, fi = b[p + 2] >> 2 & 15; ch = (b[p + 2] & 1) << 2 | b[p + 3] >> 6; sr = [96000, 88200, 64000, 48000, 44100, 32000, 24000][fi]; asc = new Uint8Array([ot << 3 | fi >> 1, (fi & 1) << 7 | ch << 3]) }
    frames.push(b.subarray(p + head, p + len)); p += len }
  if (!sr || !frames.length) throw new Error('music'); return { frames, sr, ch, asc } }

/* → Blob (video/mp4); .silent is true when the music could not be loaded. onFrame(canvas, 0..1) runs as it goes; signal = AbortSignal */
export async function makeClip(base, words, { onFrame, signal } = {}) {
  const cfg = await pick(); if (!cfg) throw new Error('unsupported'); const music = loadMusic().catch(() => null);
  const draw = await clipScene(base, words), [c, x] = cv(W, H), small = cfg.width !== W ? cv(cfg.width, cfg.height) : null;
  const chunks = []; let desc = null, cs = null, fail = null;
  const enc = new VideoEncoder({ output: (k, m) => { const b = new Uint8Array(k.byteLength); k.copyTo(b); chunks.push({ b, key: k.type === 'key', ts: k.timestamp }); const d = m && m.decoderConfig; if (d && d.description && !desc) { desc = new Uint8Array(ArrayBuffer.isView(d.description) ? d.description.buffer.slice(d.description.byteOffset, d.description.byteOffset + d.description.byteLength) : d.description.slice(0)); cs = d.colorSpace } }, error: e => { fail = e } });
  try {
    enc.configure(cfg); const n = FPS * SECS; let seen = performance.now();
    for (let i = 0; i < n; i++) {
      if (signal && signal.aborted) throw new DOMException('stopped', 'AbortError'); if (fail) throw fail;
      draw(x, i / FPS); if (small) small[1].drawImage(c, 0, 0, cfg.width, cfg.height);
      const f = new VideoFrame(small ? small[0] : c, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      if (onFrame) onFrame(c, (i + 1) / n);
      while (enc.encodeQueueSize > 4 && !fail) await new Promise(r => setTimeout(r, 4));
      if (performance.now() - seen > 24) { await new Promise(r => setTimeout(r, 0)); seen = performance.now() } }      // let the page breathe
    await enc.flush(); if (fail) throw fail } finally { if (enc.state !== 'closed') enc.close() }
  if (!desc || !chunks.length) throw new Error('encoder');
  const au = await music, film = mp4(chunks, desc, cfg.width, cfg.height, cs, au); film.silent = !au; return film }

/* a plain MP4: one H.264 track and, with au, one AAC track, laid down second by second; index first so it starts playing at once */
export function mp4(chunks, avcC, w, h, cs, au) {
  const TS = 90000, D = TS / FPS, n = chunks.length, dur = n * D;
  const u8 = (...a) => new Uint8Array(a), u16 = v => u8(v >> 8 & 255, v & 255), u32 = v => u8(v >>> 24, v >>> 16 & 255, v >>> 8 & 255, v & 255), str = s => new Uint8Array([...s].map(c => c.charCodeAt(0)));
  const cat = a => { const o = new Uint8Array(a.reduce((s, b) => s + b.length, 0)); let p = 0; a.forEach(b => { o.set(b, p); p += b.length }); return o };
  const box = (t, ...b) => { const d = cat(b); return cat([u32(d.length + 8), str(t), d]) }, full = (t, v, f, ...b) => box(t, u8(v), u8(f >> 16 & 255, f >> 8 & 255, f & 255), ...b);
  const mat = cat([u32(65536), u32(0), u32(0), u32(0), u32(65536), u32(0), u32(0), u32(0), u32(0x40000000)]);
  // frames come in decoding order; when some are shown later (B-frames) the difference goes in ctts
  const off = chunks.map((c, i) => Math.round(c.ts * TS / 1e6) - i * D), lag = -Math.min(...off), late = off.some(o => o !== 0);
  const keys = chunks.map((c, i) => c.key ? i + 1 : 0).filter(Boolean);
  const P = { bt709: 1, bt470bg: 5, smpte170m: 6 }, M = { bt709: 1, bt470bg: 5, smpte170m: 6, rgb: 0 }, T = { bt709: 1, smpte170m: 6, 'iec61966-2-1': 13 };
  const colr = cs && cs.primaries in P && cs.matrix in M && cs.transfer in T ? box('colr', str('nclx'), u16(P[cs.primaries]), u16(T[cs.transfer]), u16(M[cs.matrix]), u8(cs.fullRange ? 128 : 0)) : new Uint8Array(0);
  const ftyp = box('ftyp', str('isom'), u32(512), str('isomiso2avc1mp41'));
  // one piece of each track per second of film, so a player never has to look far ahead
  const A = au ? au.frames.slice(0, Math.ceil((dur / TS * au.sr + 1024) / 1024)) : [], vs = [], as = [], order = [];
  for (let i = 0, a = 0; i < n; i += FPS) { const v = chunks.slice(i, i + FPS).map(c => c.b), end = i + FPS >= n ? A.length : Math.min(A.length, Math.round((i + FPS) / FPS * au?.sr / 1024) || 0), s = A.slice(a, end); a = end; vs.push(v); order.push([0, v]); if (s.length) { as.push(s); order.push([1, s]) } }
  const bytes = l => l.reduce((s, b) => s + b.length, 0), stsc = l => full('stsc', 0, 0, u32(l.length), ...l.map((s, i) => cat([u32(i + 1), u32(s.length), u32(1)]))), stco = (at, k) => { let p = at; const o = []; order.forEach(([t, l]) => { if (t === k) o.push(u32(p)); p += bytes(l) }); return full('stco', 0, 0, u32(o.length), ...o) };
  // the encoder's first 1024 samples are run-in: the edit list skips them so the beat stays on the picture
  const des = (tag, ...b) => { const d = cat(b); return cat([u8(tag, 128, 128, 128, d.length), d]) };
  const sound = at => box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(2), u32(0), u32(dur), u32(0), u32(0), u16(0), u16(0), u16(256), u16(0), mat, u32(0), u32(0)),
    box('edts', full('elst', 0, 0, u32(1), u32(dur), u32(1024), u32(65536))),
    box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(au.sr), u32(A.length * 1024), u16(0x55C4), u16(0)), full('hdlr', 0, 0, u32(0), str('soun'), new Uint8Array(12), str('Sound\0')),
      box('minf', full('smhd', 0, 0, u32(0)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
        box('stbl', full('stsd', 0, 0, u32(1), box('mp4a', new Uint8Array(6), u16(1), new Uint8Array(8), u16(au.ch), u16(16), u32(0), u32(au.sr * 65536),
          full('esds', 0, 0, des(3, u16(2), u8(0), des(4, u8(0x40, 0x15, 0, 0, 0), u32(160000), u32(128000), des(5, au.asc)), des(6, u8(2)))))),
          full('stts', 0, 0, u32(1), u32(A.length), u32(1024)), stsc(as), full('stsz', 0, 0, u32(0), u32(A.length), ...A.map(b => u32(b.length))), stco(at, 1)))));
  const moov = at => box('moov',
    full('mvhd', 0, 0, u32(0), u32(0), u32(TS), u32(dur), u32(65536), u16(256), u16(0), u32(0), u32(0), mat, new Uint8Array(24), u32(3)),
    box('trak', full('tkhd', 0, 3, u32(0), u32(0), u32(1), u32(0), u32(dur), u32(0), u32(0), u16(0), u16(0), u16(0), u16(0), mat, u32(w * 65536), u32(h * 65536)),
      ...(late && lag ? [box('edts', full('elst', 0, 0, u32(1), u32(dur), u32(lag), u32(65536)))] : []),
      box('mdia', full('mdhd', 0, 0, u32(0), u32(0), u32(TS), u32(dur), u16(0x55C4), u16(0)), full('hdlr', 0, 0, u32(0), str('vide'), new Uint8Array(12), str('Video\0')),
        box('minf', full('vmhd', 0, 1, new Uint8Array(8)), box('dinf', full('dref', 0, 0, u32(1), full('url ', 0, 1))),
          box('stbl', full('stsd', 0, 0, u32(1), box('avc1', new Uint8Array(6), u16(1), new Uint8Array(16), u16(w), u16(h), u32(0x480000), u32(0x480000), u32(0), u16(1), new Uint8Array(32), u16(24), u8(255, 255), box('avcC', avcC), colr)),
            full('stts', 0, 0, u32(1), u32(n), u32(D)), full('stss', 0, 0, u32(keys.length), ...keys.map(u32)),
            ...(late ? [full('ctts', 0, 0, u32(n), ...off.map(o => cat([u32(1), u32(o + lag)])))] : []),
            stsc(vs), full('stsz', 0, 0, u32(0), u32(n), ...chunks.map(c => u32(c.b.length))), stco(at, 0))))), ...(A.length ? [sound(at)] : []));
  const size = order.reduce((s, [, l]) => s + bytes(l), 0), head = ftyp.length + moov(0).length + 8;
  return new Blob([ftyp, moov(head), u32(size + 8), str('mdat'), ...order.flatMap(([, l]) => l)], { type: 'video/mp4' }) }
