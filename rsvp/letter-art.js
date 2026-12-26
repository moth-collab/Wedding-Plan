/* The invitation's opening as a picture: the ivory letter on the wine table, as the envelope shows it. Wine room with a gold double
   frame, warm string lights (as inside the pop-up card), petals on the table, the letter with the hero's rose corners and the envelope
   letter's gold hairlines, and the couple's WM wax seal (the drawn seal with the initials if the picture can't load).
   Shared by the guest's story card (rsvp/, drawStory, 1080×1920) and the picture the couple sends with each guest's link (the app,
   cardImage, 1080×1350). paint() draws the scene; each caller then writes its own words with line(), names() and rule().
   Canvas only. Load the art with loadArt(base) and the fonts with document.fonts.load() before painting. */

const img = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src });
// the hero's red and blush roses and the couple's WM wax seal (img/deco/), the envelope's rose petals (img/env/)
export const loadArt = base => Promise.all(['deco/roses-red-tl.webp', 'deco/roses-red-br.webp', 'deco/seal-wm.webp', 'env/petal-a.webp', 'env/petal-b.webp', 'env/petal-c.webp'].map(f => img(base + f)))
  .then(([tl, br, sl, ...p]) => ({ tl, br, seal: sl, petals: p.filter(Boolean) }));

// the invitation's colours: ink on the paper, gold, ivory on the wine
export const INK = '#39252A', INK2 = '#6E5852', GOLD = '#C7A46A', GOLD_INK = '#8A6A35', IVORY = '#F7EBDD', IVORY2 = 'rgba(247,235,221,.8)', GOLD_LIGHT = '#D9B97E';

/* L = {W, H, frame, letter:{x,y,w,h}, rose:{tl,br} (corner widths), seal:{r, mark, font} | null (on the letter's bottom edge),
        lights:{y, sag, inset} | null, petals:[[x, y, width, degrees, which]]} */
export function paint(x, L, art) {
  const { W, H } = L, b = L.letter;
  x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
  // the wine room, a little warmer behind the letter
  let g = x.createRadialGradient(W / 2, H * .4, 0, W / 2, H * .4, Math.hypot(W, H) * .62);
  g.addColorStop(0, '#7A2236'); g.addColorStop(.52, '#5B1725'); g.addColorStop(1, '#3A0C17');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const mx = b.x + b.w / 2;
  g = x.createRadialGradient(mx, b.y + b.h * .45, 0, mx, b.y + b.h * .45, b.w);
  g.addColorStop(0, 'rgba(255,222,196,.13)'); g.addColorStop(1, 'rgba(255,222,196,0)');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  // gold double frame
  const f = L.frame;
  x.strokeStyle = 'rgba(199,164,106,.5)'; x.lineWidth = 2; x.strokeRect(f, f, W - 2 * f, H - 2 * f);
  x.strokeStyle = 'rgba(199,164,106,.2)'; x.lineWidth = 1.5; x.strokeRect(f + 13, f + 13, W - 2 * f - 26, H - 2 * f - 26);
  if (L.lights) lights(x, W, L.lights);
  for (const [px, py, s, deg, k] of L.petals || []) {
    const p = art.petals[k % (art.petals.length || 1)]; if (!p) continue;
    const h = s * p.height / p.width;
    x.save(); x.translate(px, py); x.rotate(deg * Math.PI / 180); x.shadowColor = 'rgba(20,0,6,.4)'; x.shadowBlur = 10; x.shadowOffsetY = 5;
    x.drawImage(p, -s / 2, -h / 2, s, h); x.restore();
  }
  // the letter
  const box = () => { x.beginPath(); if (x.roundRect) x.roundRect(b.x, b.y, b.w, b.h, 6); else x.rect(b.x, b.y, b.w, b.h) };
  x.save(); x.shadowColor = 'rgba(20,2,8,.55)'; x.shadowBlur = 70; x.shadowOffsetY = 34; box();
  g = x.createLinearGradient(0, b.y, 0, b.y + b.h); g.addColorStop(0, '#FFFDFA'); g.addColorStop(1, '#F4E9E0');
  x.fillStyle = g; x.fill(); x.restore();
  // the envelope letter's two gold hairlines, fading out where the rose corners sit
  const tl = L.rose.tl * (art.tl ? art.tl.width / 376 : 1), br = L.rose.br,   // the bunch is wider than its three roses (376 px), the sprays run past them
    hc = document.createElement('canvas'); hc.width = W; hc.height = H; const hx = hc.getContext('2d');
  hx.strokeStyle = 'rgba(199,164,106,.8)'; hx.lineWidth = 2; hx.strokeRect(b.x + 22, b.y + 22, b.w - 44, b.h - 44);
  hx.strokeStyle = 'rgba(199,164,106,.42)'; hx.lineWidth = 1.2; hx.strokeRect(b.x + 33, b.y + 33, b.w - 66, b.h - 66);
  hx.globalCompositeOperation = 'destination-out';
  const fade = (cx, cy, r) => { const q = hx.createRadialGradient(cx, cy, r * .5, cx, cy, r); q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); hx.fillStyle = q; hx.fillRect(cx - r, cy - r, 2 * r, 2 * r) };
  if (art.tl) fade(b.x, b.y, tl); if (art.br) fade(b.x + b.w, b.y + b.h, br);
  x.drawImage(hc, 0, 0);
  // the hero's rose corners
  x.save(); box(); x.clip();
  if (art.tl) x.drawImage(art.tl, b.x, b.y, tl, tl * art.tl.height / art.tl.width);
  if (art.br) { const h = br * art.br.height / art.br.width; x.drawImage(art.br, b.x + b.w - br, b.y + b.h - h, br, h) }
  x.restore();
  if (L.seal) { if (art.seal) sealArt(x, art.seal, mx, b.y + b.h, L.seal.r); else seal(x, mx, b.y + b.h, L.seal.r, L.seal.mark, L.seal.font) }
}

// the wax seal picture, about as wide as the drawn one
function sealArt(x, im, cx, cy, R) {
  const w = R * 2.2, h = w * im.height / im.width;
  x.save(); x.shadowColor = 'rgba(20,2,8,.5)'; x.shadowBlur = R * .4; x.shadowOffsetY = R * .14; x.drawImage(im, cx - w / 2, cy - h / 2, w, h); x.restore();
}

// warm string lights hung in two swags, as inside the pop-up card
function lights(x, W, { y, sag, inset = 96 }) {
  const m = W / 2, swags = [[inset, m], [m, W - inset]];
  const at = (x0, x1, t) => { const u = 1 - t; return [u * u * x0 + 2 * u * t * (x0 + x1) / 2 + t * t * x1, u * u * y + 2 * u * t * (y + 2 * sag) + t * t * y] };
  x.save(); x.strokeStyle = 'rgba(199,164,106,.6)'; x.lineWidth = 2;
  for (const [x0, x1] of swags) { x.beginPath(); x.moveTo(x0, y); x.quadraticCurveTo((x0 + x1) / 2, y + 2 * sag, x1, y); x.stroke() }
  for (const [x0, x1] of swags) for (let k = 1; k < 6; k++) {
    const [bx, by0] = at(x0, x1, k / 6), by = by0 + 8;
    x.globalCompositeOperation = 'screen';
    const gl = x.createRadialGradient(bx, by, 0, bx, by, 48); gl.addColorStop(0, 'rgba(255,204,140,.55)'); gl.addColorStop(1, 'rgba(255,204,140,0)');
    x.fillStyle = gl; x.fillRect(bx - 48, by - 48, 96, 96);
    x.globalCompositeOperation = 'source-over'; x.fillStyle = '#FFE8BC'; x.beginPath(); x.arc(bx, by, 7, 0, Math.PI * 2); x.fill();
  }
  x.restore();
}

// a rose wax seal pressed with the couple's initials
export function seal(x, cx, cy, R, mark, font) {
  const s = R / 48, ring = (r, w, c) => { x.lineWidth = w * s; x.strokeStyle = c; x.beginPath(); x.arc(cx, cy, r * s, 0, Math.PI * 2); x.stroke() };
  x.save(); x.beginPath();
  for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 2, r = (48 + 2.4 * Math.sin(a * 9) + 1.3 * Math.sin(a * 4 + 1)) * s, px = cx + r * Math.cos(a), py = cy + r * Math.sin(a); if (i) x.lineTo(px, py); else x.moveTo(px, py) }
  x.closePath();
  const g = x.createRadialGradient(cx - 12 * s, cy - 18 * s, 0, cx - 12 * s, cy - 18 * s, 78 * s);
  g.addColorStop(0, '#C46877'); g.addColorStop(.55, '#7D2638'); g.addColorStop(1, '#4E1220');
  x.shadowColor = 'rgba(20,2,8,.5)'; x.shadowBlur = 20 * s; x.shadowOffsetY = 7 * s; x.fillStyle = g; x.fill(); x.shadowColor = 'transparent';
  ring(36, 1.5, 'rgba(231,205,160,.55)'); ring(31, 1, 'rgba(40,8,15,.25)');
  if (mark) {
    const latin = /^[A-Za-z]+$/.test(mark);
    x.font = `400 ${(latin ? 38 : 26) * s}px ${font}`; x.fillStyle = '#F1DDB4'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    x.fillText(mark, cx, cy + (latin ? 12 : 10) * s);
  }
  x.restore();
}

// one centred line, made smaller until it fits; font has S where the size goes ('400 S Prompt')
// Cormorant's own figures are old-style (its 10 reads "IO") and a canvas can't ask for lining ones, so numbers in its lines are set in Trirong:
// light and a little smaller beside Cormorant's fine letters, the same size and weight beside Thai, which is Trirong already
export function line(x, t, font, size, color, cx, y, max, spacing) {
  if (!t) return;
  const ls = spacing && 'letterSpacing' in x, serif = /Cormorant/.test(font), th = /[\u0E01-\u0E4E]/.test(t);
  if (ls) x.letterSpacing = spacing;
  const runs = (serif ? String(t).split(/(\d+)/).filter(Boolean) : [t]).map(s => [s, serif && /^\d/.test(s)]);
  const set = (z, num) => { x.font = num ? `${th ? 400 : 300} ${Math.round(z * (th ? 1 : .88))}px Trirong,serif` : font.replace('S', z + 'px') };
  let z = size + 2, w; do { z -= 2; w = 0; for (const r of runs) { set(z, r[1]); r[2] = x.measureText(r[0]).width; w += r[2] } } while (w > max && z > 16);
  x.fillStyle = color; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  let at = cx - w / 2; for (const [s, num, sw] of runs) { set(z, num); x.fillText(s, at, y); at += sw }
  if (ls) x.letterSpacing = '0px';
}

// the couple's names as in the hero: script names with a small gold italic ampersand between them
export function names(x, A, B, cx, y, size, max, script, display) {
  let z = size, wa, wb, wm, gap;
  for (;;) {
    x.font = `400 ${z}px ${script}`; wa = x.measureText(A).width; wb = x.measureText(B).width;
    x.font = `italic 400 ${Math.round(z * .42)}px ${display}`; wm = x.measureText('&').width; gap = z * .16;
    if (wa + wb + wm + 2 * gap <= max || z <= 24) break; z -= 2;
  }
  let left = cx - (wa + wb + wm + 2 * gap) / 2;
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.fillStyle = INK; x.font = `400 ${z}px ${script}`; x.fillText(A, left, y); left += wa + gap;
  x.fillStyle = GOLD_INK; x.font = `italic 400 ${Math.round(z * .42)}px ${display}`; x.fillText('&', left, y - z * .08); left += wm + gap;
  x.fillStyle = INK; x.font = `400 ${z}px ${script}`; x.fillText(B, left, y);
  x.textAlign = 'center';
}

// a gold divider with a small burgundy heart (drawn, after the invitation's first divider), centred at (cx, y) and w wide
const DIV = {
  gold: ['M6 14h74M140 14h74', 'M84 14c6-1 10-4 13-8M136 14c-6-1-10-4-13-8M84 14c6 1 10 4 13 8M136 14c-6 1-10 4-13 8',
    'M92 9.5c-3-3-2.5-6.5.5-7.5.8 3.2-.2 6-.5 7.5zM128 9.5c3-3 2.5-6.5-.5-7.5-.8 3.2.2 6 .5 7.5zM92 18.5c-3 3-2.5 6.5.5 7.5.8-3.2-.2-6-.5-7.5zM128 18.5c3 3 2.5 6.5-.5 7.5-.8-3.2.2-6 .5-7.5z'],
  heart: ['M110 19.5c-4.2-1.6-6-4.8-4.4-7.6 1-1.7 2.9-2 4.4-.8 1.5-1.2 3.4-.9 4.4.8 1.6 2.8-.2 6-4.4 7.6z', 'M107.6 12.6c.9 1.6 3.9 1.6 4.8 0']
};
export function rule(x, cx, y, w) {
  const s = w / 220; x.save(); x.translate(cx - w / 2, y - 14 * s); x.scale(s, s); x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = GOLD; x.lineWidth = 1.1; DIV.gold.forEach(d => x.stroke(new Path2D(d)));
  x.fillStyle = GOLD; for (const c of [80, 140]) { x.beginPath(); x.arc(c, 14, 1.4, 0, Math.PI * 2); x.fill() }
  x.strokeStyle = '#7D2638'; x.lineWidth = 1.2; DIV.heart.forEach(d => x.stroke(new Path2D(d)));
  x.restore();
}
