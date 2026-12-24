/* The music of the invitation clip (rsvp/clip-art.js): 15 seconds written for it, every sound made here, so no licence is needed.
     node tools/clip-music.mjs out.wav
     ffmpeg -i out.wav -c:a aac -b:a 128k -f adts rsvp/clip-music.aac
   A slow Celtic ballad in D, 3/4: an Irish whistle over soft piano, clarinet, horn and a warm pad. The tune is our own. A bar is 1.83 s, so the first beats fall on what happens in the picture:
   0 the envelope waits · 1.80 the heart lifts out · 3.63 the folded card is out, 4.3 to 5.1 it opens · 5.46 the name is written · 7.29 the couple's names ·
   9.12 the date · 10.95 the seal is pressed. Change the times in the clip and the bars here together. */
import fs from 'node:fs';
const SR = 48000, SECS = 15, N = SR * SECS, BAR = 1.83, B0 = -.03, beat = (b, q = 0) => B0 + b * BAR + q * BAR / 3, hz = n => 440 * 2 ** ((n - 69) / 12);
const dry = [new Float32Array(N), new Float32Array(N)], send = [new Float32Array(N), new Float32Array(N)];
let seed = 271027; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 };
const put = (t, s, vol, pan = 0, wet = .35) => { const i0 = Math.max(0, Math.round(t * SR)), l = Math.cos((pan + 1) * Math.PI / 4) * vol, r = Math.sin((pan + 1) * Math.PI / 4) * vol; for (let i = 0; i < s.length && i0 + i < N; i++) { dry[0][i0 + i] += s[i] * l; dry[1][i0 + i] += s[i] * r; send[0][i0 + i] += s[i] * l * wet; send[1][i0 + i] += s[i] * r * wet } };

/* piano, played softly: each partial a little sharp of the last (stiff strings), three strings a note that drift apart, a quick
   and a slow way of dying, and a felt hammer. The pedal holds a note until `dur`, then the damper settles on it */
function piano(t, n, vel = .4, dur = BAR, pan = (n - 64) / 60) { const f = hz(n), len = Math.min(N, Math.round(SR * (dur + .5))), o = new Float32Array(len), B = .00018 * 2 ** ((n - 48) / 14), top = 1900 + 3800 * vel, slow = 5.2 * 2 ** (-(n - 48) / 17);
  for (let h = 1; h <= 18; h++) { const fh = f * h * Math.sqrt((1 + B * h * h) / (1 + B)); if (fh > 7000) break; const a = Math.abs(Math.sin(Math.PI * h * .119)) / .365 / h ** .75 * Math.exp(-fh / top) * (h === 1 ? 1.15 : 1), td = slow / (1 + .32 * (h - 1)); if (a < .002) continue;
    for (const c of [-.35, 0, .42]) { const w = 2 * Math.PI * fh * 2 ** (c / 1200) / SR, p0 = rnd() * .5, k1 = Math.exp(-1 / (SR * td * .22)), k2 = Math.exp(-1 / (SR * td)); let e1 = .72 * a / 3, e2 = .28 * a / 3; for (let i = 0; i < len; i++) { o[i] += Math.sin(w * i + p0) * (e1 + e2); e1 *= k1; e2 *= k2 } } }
  let l = 0; const up = SR * (.007 - .004 * vel); for (let i = 0; i < len; i++) { const s = i / SR; l += .035 * ((rnd() * 2 - 1) - l); const on = i < up ? .5 - .5 * Math.cos(Math.PI * i / up) : 1, off = s > dur ? Math.max(0, 1 - (s - dur) / .5) ** 2 : 1; o[i] = (o[i] * on + l * .16 * Math.exp(-s * 55)) * off * Math.min(1, (len - i) / 200) } put(t, o, vel * .29 * 2 ** ((n - 62) / 38), pan, .42) }

/* winds: one player each. Their overtones open with the breath, the vibrato comes in late, and a little air rides on the note */
const WIND = { whistle: { h: [1, .2, .1, .03, .012], a: .07, vib: .0058, vr: 5.2, trem: .13, air: .06, lvl: .25 }, clarinet: { h: [1, .05, .4, .035, .2, .03, .09, .02, .04], a: .1, vib: .0007, vr: 4.8, trem: .02, air: .012, lvl: .17 }, horn: { h: [1, .6, .32, .15, .07, .03], a: .2, vib: .0008, vr: 4.6, trem: .02, air: .006, lvl: .15 } };
function wind(kind, t, dur, n, vel = .5, pan = 0, { r = .16, swell = .25, cut = 0, scoop = 0, wet = .55 } = {}) { const w = WIND[kind], len = Math.round(SR * (dur + r)), o = new Float32Array(len), f = hz(n); let ph = 0, lo = 0, bd = 0; const kf = 2 * Math.sin(Math.PI * Math.min(6000, f * 2) / SR);
  for (let i = 0; i < len; i++) { const s = i / SR, on = Math.min(1, s / w.a), rel = s > dur ? Math.max(0, 1 - (s - dur) / r) : 1, e = on * on * (3 - 2 * on) * rel * rel * (3 - 2 * rel) * (1 - swell + swell * Math.sin(Math.PI * Math.min(1, s / dur) * .8)), late = Math.min(1, Math.max(0, s - .22) / .4), v = Math.sin(2 * Math.PI * w.vr * s) * late; ph += 2 * Math.PI * f * (1 + w.vib * v - .006 * Math.exp(-s * 45)) * (cut && s < .075 ? 1 + (2 ** (cut / 12) - 1) * Math.min(1, (.075 - s) / .014) : 1) * (scoop ? 2 ** (-scoop * Math.exp(-s * 22) / 12) : 1) / SR;
    let y = 0; for (let h = 0; h < w.h.length; h++) y += Math.sin(ph * (h + 1)) * w.h[h] * Math.pow(Math.max(.001, e), h * .16 * (kind === 'horn' ? 1.8 : 1)); lo += kf * bd; const hi = (rnd() * 2 - 1) - lo - bd * .7; bd += kf * hi; o[i] = (y * (1 + w.trem * v) + bd * w.air * (1 + 3 * Math.exp(-s * 28))) * e } put(t, o, vel * w.lvl, pan, wet) }

/* a pad: five slightly different voices a note, dark, that only ever swell and fade */
function pad(t, dur, n, vel = .3, pan = 0) { const r = 1, len = Math.round(SR * (dur + r)), o = new Float32Array(len), f = hz(n), a = .8, H = Math.min(8, Math.floor(2600 / f)); for (let p = 0; p < 5; p++) { let ph = rnd() * 6.28; const w = 2 * Math.PI * f * 2 ** ((p - 2) * 4 / 1200) / SR; for (let i = 0; i < len; i++) { const s = i / SR, e = Math.min(1, s / a) * (s > dur ? Math.max(0, 1 - (s - dur) / r) : 1); ph += w; let v = 0; for (let h = 0; h < H; h++) v += Math.sin(ph * (h + 1)) / (h + 1) ** 1.7; o[i] += v * e * e * (3 - 2 * e) } } put(t, o, vel * .05, pan, .6) }

/* small sounds of the picture itself, kept under the music */
function hiss(t, d, vol, f0, f1, { a = .1, q = 1.2, pan = 0 } = {}) { const len = Math.round(SR * d), o = new Float32Array(len); let l = 0, b = 0; for (let i = 0; i < len; i++) { const p = i / len, f = f0 * (f1 / f0) ** p, k = 2 * Math.sin(Math.PI * f / SR); l += k * b; const h = (rnd() * 2 - 1) - l - b / q; b += k * h; o[i] = b * Math.min(1, p / a) * (1 - p) ** 1.8 } put(t, o, vol, pan, .3) }
function thump(t, vol) { const len = Math.round(SR * .5), o = new Float32Array(len); let ph = 0; for (let i = 0; i < len; i++) { const s = i / SR; ph += 2 * Math.PI * (52 + 60 * Math.exp(-s * 34)) / SR; o[i] = Math.sin(ph) * Math.exp(-s * 11) * Math.min(1, i / 100) } put(t, o, vol, 0, .2) }

/* ---- the score ---- */
// bar:        0 D add9                  1 G maj7                  2 A / C#                  3 B m7                    4 G maj9                  5 A sus4, A
const LEFT = [[50, 57, 64, 66, 69, 66], [43, 50, 59, 62, 66, 62], [49, 57, 64, 69, 64, 57], [47, 54, 62, 66, 69, 66], [43, 50, 57, 59, 62, 66], [45, 52, 62, 61, 64, 69]];
// the hands breathe: a hair late on the first note, never twice the same, and the pedal changes with the bar
LEFT.forEach((a, b) => a.forEach((n, i) => { const at = beat(b, i / 2) + rnd() * .014 + (i ? 0 : .004), v = [.3, .33, .35, .36, .41, .42][b] * [1.12, .82, .86, .92, .84, .78][i]; piano(Math.max(.01, at), n, v, beat(b + 1) - at + .06) }));
// a few notes in the right hand where the tune rests
[[0, 2, 81, .24], [2, 1, 81, .26], [2, 1.5, 76, .24], [3, 1, 78, .26], [4, 1, 86, .28], [4, 1.5, 83, .26], [5, 1.5, 81, .28], [5, 2.5, 76, .28]].forEach(([b, q, n, v]) => piano(beat(b, q) + rnd() * .012, n, v, 1.5));
// the heart lifts out: four quiet notes going up
[[1.83, 78], [2.02, 81], [2.23, 86], [2.5, 90]].forEach(([t, n], i) => piano(t, n, .32 - i * .025, 2.2));
// gold ink: the right hand follows the pen, 5.7 to 7.2 s, like a sigh
[66, 69, 74, 76, 78, 81, 85, 88, 90].forEach((n, i, l) => { const p = i / (l.length - 1); piano(5.72 + 1.42 * (p < .5 ? Math.sqrt(p / 2) : 1 - Math.sqrt((1 - p) / 2)), n, .17 + .07 * Math.sin(Math.PI * p), 1.5) });
// the seal: one soft chord, opened from the bottom, then three notes that go home with the whistle
[38, 45, 54, 57, 62, 64, 69, 74].forEach((n, i) => piano(beat(6) + i * .034, n, .36 - i * .012, 4)); piano(beat(6) + .36, 81, .26, 3.4); piano(beat(6) + .62, 86, .24, 3);
[[12.17, 81, .28], [12.78, 78, .26], [13.39, 74, .26], [13.42, 57, .24], [13.4, 50, .26]].forEach(([t, n, v]) => piano(t, n, v, 2));

// the whistle sings: alone and close at first, up to the couple's names, home on the seal. cut = a flick from the note above, scoop = leaning into it from below
[[0, 0, 78, 1.5, .4, { scoop: .7 }], [0, 1.5, 76, .5, .36], [0, 2, 74, 1, .4], [1, 0, 71, 1, .42], [1, 1, 74, .5, .42], [1, 1.5, 76, .5, .46], [1, 2, 74, 1, .46, { cut: 2 }], [2, 0, 76, 1.5, .54], [2, 1.5, 81, 1.5, .62, { scoop: .8 }], [3, 0, 83, 1, .66, { cut: 3 }], [3, 1, 81, .5, .6], [3, 1.5, 78, 1.5, .6], [4, 0, 86, 1.5, .74, { scoop: 1 }], [4, 1.5, 83, .5, .66], [4, 2, 81, 1, .68, { cut: 2 }], [5, 0, 78, 1, .7], [5, 1, 76, 1, .66, { cut: 2 }], [5, 2, 73, .5, .6], [5, 2.5, 76, .5, .6], [6, 0, 74, 2, .62, { cut: 2 }], [6, 2, 81, 1, .46, { scoop: .7 }], [7, 0, 78, 1, .42], [7, 1, 74, 2.6, .42, { cut: 2 }]].forEach(([b, q, n, l, v, x]) => wind('whistle', Math.max(.02, beat(b, q) - .04 - (x && x.cut ? .06 : 0)), l * BAR / 3 + .02 + (x && x.cut ? .06 : 0), n, v, -.08, { r: b === 7 && q ? .8 : .2, wet: .85, ...x }));
// clarinet: long low notes at first, a second voice under the whistle from the name on
[[1, 0, 62, 3, .28], [2, 0, 64, 3, .34], [3, 0, 74, 1.5, .4], [3, 1.5, 71, 1.5, .4], [4, 0, 79, 1.5, .46], [4, 1.5, 74, 1.5, .46], [5, 0, 74, 1, .48], [5, 1, 69, 2, .48], [6, 0, 66, 3.6, .42]].forEach(([b, q, n, l, v]) => wind('clarinet', beat(b, q) - .05, l * BAR / 3 + .01, n, v, .28, { r: b === 6 ? .9 : .24 }));
// horn: warmth underneath that grows towards the names
[[2, 0, 57, 3, .28], [3, 0, 59, 3, .36], [4, 0, 55, 3, .5], [4, 0, 62, 3, .4], [5, 0, 57, 3, .54], [5, 0, 64, 3, .4], [6, 0, 50, 3.6, .38], [6, 0, 57, 3.6, .38]].forEach(([b, q, n, l, v]) => wind('horn', beat(b, q) - .1, l * BAR / 3 + .04, n, v, .4, { r: b === 6 ? 1.1 : .36, swell: .4 }));
// pad: a mist that thickens
[[0, [50, 57, 62], .3], [1, [50, 55, 62], .34], [2, [49, 57, 64], .42], [3, [47, 54, 62, 66], .5], [4, [43, 55, 62, 67], .66], [5, [45, 57, 62, 64], .7], [6, [38, 50, 57, 62, 66], .6]].forEach(([b, l, v]) => l.forEach((n, i) => pad(Math.max(0, beat(b) - .3), b === 6 ? 2.6 : BAR, n, v, (i - 1.5) * .4)));

hiss(1.55, .05, .08, 4200, 2200, { a: .02, q: 2 }); hiss(1.6, .16, .045, 3000, 1100, { a: .02, q: 2 });     // the wax cracks
hiss(2.4, .7, .035, 900, 2400, { a: .5, q: .8, pan: -.2 }); hiss(3.05, .95, .04, 700, 2000, { a: .5, q: .8, pan: .1 });   // flap, and the card drawn out
hiss(4.35, .8, .04, 600, 2300, { a: .6, q: .8 }); thump(5.08, .05); thump(10.95, .07);     // it is opened; the seal is pressed

/* ---- a hall: eight delay lines feeding each other ---- */
const T = [1601, 1867, 2053, 2251, 2399, 2617, 2797, 3011].map(v => Math.round(v * 1.45)), bufs = T.map(v => new Float32Array(v)), g = T.map(v => 10 ** (-3 * v / SR / 3.6)), lp = new Float32Array(8), pre = Math.round(SR * .022), pos = new Int32Array(8), wet = [new Float32Array(N), new Float32Array(N)];
for (let i = 0; i < N; i++) { const iL = i >= pre ? send[0][i - pre] : 0, iR = i >= pre ? send[1][i - pre] : 0, o = bufs.map((b, k) => b[pos[k]]); let s = 0; for (let k = 0; k < 8; k++) { lp[k] += .3 * (o[k] - lp[k]); s += lp[k] } for (let k = 0; k < 8; k++) { bufs[k][pos[k]] = (k % 2 ? iR : iL) * .5 + (lp[k] - s / 4) * g[k]; pos[k] = (pos[k] + 1) % T[k] } wet[0][i] = o[0] + o[2] - o[4] + o[6]; wet[1][i] = o[1] + o[3] - o[5] + o[7] }

/* ---- mix: no rumble, a gentle ceiling, a soft top, fades at both ends ---- */
let pk = 0; const mix = [0, 1].map(c => { const o = new Float32Array(N); let px = 0, py = 0, s1 = 0; for (let i = 0; i < N; i++) { const v = dry[c][i] + wet[c][i] * .62, y = v - px + .9965 * py; px = v; py = y; s1 += .46 * (y - s1); o[i] = .6 * y + .4 * s1; pk = Math.max(pk, Math.abs(o[i])) } return o });
const K = .8 / pk, w = Buffer.alloc(44 + N * 4); w.write('RIFF', 0); w.writeUInt32LE(36 + N * 4, 4); w.write('WAVEfmt ', 8); w.writeUInt32LE(16, 16); w.writeUInt16LE(1, 20); w.writeUInt16LE(2, 22); w.writeUInt32LE(SR, 24); w.writeUInt32LE(SR * 4, 28); w.writeUInt16LE(4, 32); w.writeUInt16LE(16, 34); w.write('data', 36); w.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) { const t = i / SR, f = Math.min(1, t / .05) * (t > 13.6 ? Math.cos((t - 13.6) / 1.4 * Math.PI / 2) ** 1.5 : 1); for (let c = 0; c < 2; c++) w.writeInt16LE(Math.round(Math.tanh(mix[c][i] * K) / Math.tanh(.8) * .64 * (f || 0) * 32767), 44 + i * 4 + c * 2) }
fs.writeFileSync(process.argv[2], w); console.log('peak before the ceiling', pk.toFixed(2));
