/* The photo mosaic: guests' photos fly onto the big screen one by one until together they make the couple's picture.
   Drawn on one canvas. Each tile is a guest's photo cut square and tinted with the piece of the picture it stands for, so faces stay
   readable close up and the couple appears from across the room. Used by #mosaic in the app; nothing is uploaded from here. */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), out = p => 1 - Math.pow(1 - p, 3), io = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2, mix = (a, b, p) => a + (b - a) * p;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: w <= 200 })] };
/* the mean colour of every block of q × q pixels */
const means = (x, c, r, q) => { const d = x.getImageData(0, 0, c * q, r * q).data, o = []; for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) { let a = 0, b = 0, e = 0; for (let v = 0; v < q; v++) for (let u = 0; u < q; u++) { const k = ((j * q + v) * c * q + i * q + u) * 4; a += d[k]; b += d[k + 1]; e += d[k + 2] } o.push([a / q / q, b / q / q, e / q / q]) } return o };
const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
export const loadPic = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('photo')); i.src = src });
const TILE = 112, TINT = .54, HOLD = 2600, FLY = 1500, CELLS = 1900;

/* target = loaded image, goal = how many photos fill the picture, calm = no movement */
export function createMosaic({ canvas, target, goal = 60, calm = false, onCount, onFull, script = '"Allura","Charm",cursive' }) {
  const ar = target.naturalWidth / target.naturalHeight, rows = Math.round(Math.sqrt(CELLS / ar)), cols = Math.max(1, Math.round(rows * ar)), N = rows * cols;
  const ctx = canvas.getContext('2d');
  let px = 0, base, bx, alive = true, raf = 0, last = 0;                      // px = size of a cell on the working picture
  const photos = [], owner = new Int32Array(N).fill(-1), queue = [];
  const r = rng(271027), free = Array.from({ length: N }, (_, i) => i); for (let i = N - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[free[i], free[j]] = [free[j], free[i]] }
  // the average colour of every cell of the couple's picture
  const Q = 4, [, sx] = cv(cols * Q, rows * Q); sx.imageSmoothingQuality = 'high'; sx.drawImage(target, 0, 0, cols * Q, rows * Q); const tones = means(sx, cols, rows, Q), tone = i => tones[i];

  const tileInto = (x, i, at, s) => { const c = i % cols, w = i / cols | 0, p = photos[owner[i]], X = at ? at[0] : c * s, Y = at ? at[1] : w * s; if (!p) return;
    x.drawImage(p.t, X, Y, s, s);
    // bring the photo's own light and colour to that of its place (darker by multiplying, lighter by adding), so no row of tiles stands out
    const t = tone(i), m = p.c.map((a, k) => Math.round(255 * mix(1, Math.min(1, t[k] / Math.max(a, 1)), .85))), l = p.c.map((a, k) => Math.round(Math.max(0, t[k] - a) * .8));
    x.globalCompositeOperation = 'multiply'; x.fillStyle = `rgb(${m})`; x.fillRect(X, Y, s, s); if (l[0] + l[1] + l[2] > 6) { x.globalCompositeOperation = 'lighter'; x.fillStyle = `rgb(${l})`; x.fillRect(X, Y, s, s) } x.globalCompositeOperation = 'source-over';
    x.globalAlpha = TINT; const u = target.naturalWidth / cols, v = target.naturalHeight / rows; x.drawImage(target, c * u, w * v, u, v, X, Y, s, s); x.globalAlpha = 1 };
  const blank = (x, s) => { x.fillStyle = '#FBF4EE'; x.fillRect(0, 0, cols * s, rows * s); x.save(); x.globalAlpha = .1; x.drawImage(target, 0, 0, cols * s, rows * s); x.restore();
    x.strokeStyle = 'rgba(199,164,106,.24)'; x.lineWidth = Math.max(1, s * .03); x.beginPath(); for (let i = 1; i < cols; i++) { x.moveTo(i * s, 0); x.lineTo(i * s, rows * s) } for (let j = 1; j < rows; j++) { x.moveTo(0, j * s); x.lineTo(cols * s, j * s) } x.stroke() };
  function build() { [base, bx] = cv(cols * px, rows * px); bx.imageSmoothingQuality = 'high'; blank(bx, px); for (let i = 0; i < N; i++) if (owner[i] >= 0) tileInto(bx, i, null, px) }
  function size() { const b = canvas.parentNode.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), h = Math.min(b.height, b.width / ar), w = h * ar; if (w < 20) return;
    canvas.style.width = Math.floor(w) + 'px'; canvas.style.height = Math.floor(h) + 'px'; canvas.width = Math.floor(w * dpr); canvas.height = Math.floor(h * dpr);
    const want = clamp(Math.ceil(canvas.width / cols * 1.6), 16, 56); if (want !== px) { px = want; build() } paint(performance.now()) }

  /* which cells a photo takes: its share of the picture, from the free ones, nearest to its own colour first */
  function take(n, rgb) { const pool = free.splice(0, Math.min(free.length, n * 5)); pool.sort((a, b) => near(a, rgb) - near(b, rgb)); const got = pool.splice(0, n); for (const i of pool) free.splice(r() * (free.length + 1) | 0, 0, i); return got }
  const near = (i, c) => { const t = tone(i); return (t[0] - c[0]) ** 2 + (t[1] - c[1]) ** 2 * 1.4 + (t[2] - c[2]) ** 2 };
  function share() { const k = photos.length; if (k > goal) return Math.max(2, Math.round(N / k)); return Math.round(N * Math.min(1, k / goal)) - Math.round(N * Math.min(1, (k - 1) / goal)) }
  function adopt(img, name) { const [t, x] = cv(TILE, TILE), w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, s = Math.min(w, h), y0 = h > w ? (h - s) * .36 : 0; x.imageSmoothingQuality = 'high'; x.drawImage(img, (w - s) / 2, y0, s, s, 0, 0, TILE, TILE);
    const [, o] = cv(14, 14); o.imageSmoothingQuality = 'high'; o.drawImage(t, 0, 0, 14, 14); const d = means(o, 1, 1, 14)[0], was = photos.length; photos.push({ t, name, c: d }); const n = share();
    // every photo keeps a place: once the picture is full, a newcomer borrows tiles from whoever has the most
    let cells = photos.length <= goal ? take(n, d) : []; if (photos.length > goal) { const have = {}; owner.forEach(q => { have[q] = (have[q] || 0) + 1 }); const idx = Array.from({ length: N }, (_, i) => i).filter(i => have[owner[i]] > 1).sort(() => r() - .5).sort((a, b) => have[owner[b]] - have[owner[a]]); cells = idx.slice(0, n) }
    return { id: was, cells } }
  const settle = (id, cells) => cells.forEach(i => { owner[i] = id; tileInto(bx, i, null, px) });

  /* the photos that are there when the screen opens: no show, they rise in a quick wave */
  let wave = null;
  function fill(list) { const all = []; list.forEach(p => { const a = adopt(p.img, p.name); a.cells.forEach(i => { owner[i] = a.id; all.push(i) }) }); count();
    if (calm || !all.length) { all.forEach(i => tileInto(bx, i, null, px)); paint(performance.now()); return } wave = { t0: performance.now(), all: all.sort((a, b) => ((a % cols) + (a / cols | 0) * .9) - ((b % cols) + (b / cols | 0) * .9)), k: 0 }; go() }
  const count = () => onCount && onCount(photos.length, Math.min(1, photos.length / goal));
  let wasFull = false; const full = () => { if (!wasFull && photos.length >= goal && !wave) { wasFull = true; gleam = performance.now(); onFull && onFull() } };

  /* a new photo: held up large with the guest's name, then it breaks into its tiles, which fly home */
  let show = null, gleam = 0, look = null, nextLook = 0;
  const add = p => { queue.push(p); go() };
  function start(now) { const p = queue.shift(), a = adopt(p.img, p.name), cap = a.cells.slice(0, 90); show = { p, a, t0: now, cap: cap.map((i, k) => ({ i, d: k / cap.length * .45, s: r() < .5 ? -1 : 1, w: .3 + r() * .5 })), done: false }; if (look) look.end = Math.min(look.end, now + 400) }
  const cover = (x, im, X, Y, w, h) => { const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.max(w / iw, h / ih); x.drawImage(im, (iw - w / k) / 2, (ih - h / k) * .36, w / k, h / k, X, Y, w, h) };

  function paint(now) {
    const W = canvas.width, H = canvas.height, s = W / cols; if (!base) return; let busy = false;
    if (wave) { const upto = Math.floor(wave.all.length * out(clamp((now - wave.t0) / 2400))); while (wave.k < upto) tileInto(bx, wave.all[wave.k++], null, px); if (wave.k >= wave.all.length) { wave = null; full() } busy = true }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingQuality = 'high';
    // between arrivals the picture leans in on a few faces, then steps back
    let z = 1, fx = .5, fy = .5; if (look) { const q = (now - look.t0) / (look.end - look.t0); if (q >= 1) { look = null; nextLook = now + 9000 } else { const e = Math.min(io(clamp(q / .3)), io(clamp((1 - q) / .3))); z = mix(1, look.z, e); fx = mix(.5, look.x + (q - .5) * .05, e); fy = mix(.5, look.y, e); busy = true } }
    const vw = base.width / z, vh = base.height / z; ctx.drawImage(base, clamp(fx * base.width - vw / 2, 0, base.width - vw), clamp(fy * base.height - vh / 2, 0, base.height - vh), vw, vh, 0, 0, W, H);
    if (gleam) { const q = (now - gleam) / 2200; if (q >= 1) gleam = 0; else { const g = ctx.createLinearGradient(W * (q * 2.4 - .9), 0, W * (q * 2.4 - .3), H * .5); g.addColorStop(0, 'rgba(255,240,205,0)'); g.addColorStop(.5, 'rgba(255,240,205,.55)'); g.addColorStop(1, 'rgba(255,240,205,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); busy = true } }
    if (show) { busy = true; const t = now - show.t0, im = show.p.img, iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, k = Math.min(W * .62 / iw, H * .56 / ih), w = iw * k, h = ih * k, pad = W * .022, foot = W * .1, cx = W / 2, cy = H * .47;
      if (calm) { settle(show.a.id, show.a.cells); show = null; count(); full(); return true }
      if (t < HOLD) { const e = out(clamp(t / 700)), gone = clamp((t - HOLD + 220) / 220), S = mix(.7, 1, e); ctx.save(); ctx.globalAlpha = e; ctx.fillStyle = 'rgba(60,12,24,.34)'; ctx.fillRect(0, 0, W, H); ctx.translate(cx, cy + (1 - e) * H * .2); ctx.rotate(mix(-.12, -.018, e)); ctx.scale(S, S);
        ctx.save(); ctx.shadowColor = 'rgba(30,4,12,.55)'; ctx.shadowBlur = W * .05; ctx.shadowOffsetY = W * .02; ctx.fillStyle = '#FFFDFA'; ctx.fillRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad + foot); ctx.restore(); ctx.drawImage(im, -w / 2, -h / 2, w, h);
        if (show.p.name) { let z2 = W * .06; ctx.fillStyle = '#7D2638'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; do { ctx.font = `400 ${z2}px ${script}`; z2 *= .94 } while (ctx.measureText(show.p.name).width > w && z2 > W * .025); ctx.fillText(show.p.name, 0, h / 2 + foot * .66) }
        if (gone > 0) { ctx.globalAlpha = gone; ctx.fillStyle = '#FFF8EC'; ctx.fillRect(-w / 2 - pad, -h / 2 - pad, w + pad * 2, h + pad + foot) } ctx.restore() }
      else { const q = clamp((t - HOLD) / FLY), veil = 1 - clamp(q * 1.6); if (veil > 0) { ctx.fillStyle = `rgba(60,12,24,${.34 * veil})`; ctx.fillRect(0, 0, W, H) }
        const m = Math.ceil(Math.sqrt(show.cap.length)); show.cap.forEach((c, n) => { const e = clamp((q - c.d) / .55); if (e >= 1) { if (!c.in) { c.in = 1; owner[c.i] = show.a.id; tileInto(bx, c.i, null, px) } return }
          const f = io(e), gx = cx + ((n % m + .5) / m - .5) * w, gy = cy + ((Math.floor(n / m) + .5) / m - .5) * h, tx = (c.i % cols + .5) * s, ty = ((c.i / cols | 0) + .5) * s, big = Math.max(w, h) / m, z3 = mix(big, s, f), bow = Math.sin(Math.PI * f) * W * .12 * c.w * c.s;
          ctx.save(); ctx.translate(mix(gx, tx, f) + bow, mix(gy, ty, f) - Math.abs(bow) * .5); ctx.rotate(Math.sin(Math.PI * f) * c.s * .9); ctx.shadowColor = 'rgba(30,4,12,.4)'; ctx.shadowBlur = z3 * .3; ctx.drawImage(photos[show.a.id].t, -z3 / 2, -z3 / 2, z3, z3); ctx.restore() });
        if (q >= 1) { settle(show.a.id, show.a.cells); show = null; count(); full() } } }
    return busy }

  function tick(now) { raf = 0; if (!alive) return; if (!canvas.isConnected) { destroy(); return }
    if (!show && queue.length && !wave) start(now);
    if (!calm && !show && !queue.length && !wave && !gleam && !look && photos.length > goal * .25 && now > nextLook && nextLook) { const a = []; for (let i = 0; i < 40; i++) { const c = r() * N | 0; if (owner[c] >= 0) { a.push(c); break } } if (a.length) look = { t0: now, end: now + 9000, x: (a[0] % cols + .5) / cols, y: ((a[0] / cols | 0) + .5) / rows, z: 3.4 } } if (!nextLook) nextLook = now + 9000;
    const step = look && !show ? 30 : 0; if (now - last >= step) { last = now; const b = paint(now); if (!b && !queue.length) { clearTimeout(tick.t); tick.t = setTimeout(go, 1000); return } } go() }
  const go = () => { if (alive && !raf) raf = requestAnimationFrame(tick) };

  /* a file big enough to print: every tile at 80 px, about 3000 × 4000 (an iPhone's canvas stops at 16.7 million pixels) */
  function save() { const s = Math.min(TILE, Math.floor(Math.sqrt(16e6 / N))), [c, x] = cv(cols * s, rows * s); x.imageSmoothingQuality = 'high'; blank(x, s); for (let i = 0; i < N; i++) if (owner[i] >= 0) tileInto(x, i, null, s); return new Promise((ok, no) => c.toBlob(b => { c.width = c.height = 1; b ? ok(b) : no(new Error('picture')) }, 'image/jpeg', .92)) }
  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => size()) : null; if (ro) ro.observe(canvas.parentNode); size(); go();
  function destroy() { alive = false; cancelAnimationFrame(raf); clearTimeout(tick.t); if (ro) ro.disconnect() }
  return { fill, add, save, destroy, get count() { return photos.length }, get queued() { return queue.length }, get waiting() { return queue.length + (show ? 1 : 0) } }
}
