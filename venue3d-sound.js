/* Sound for the 3D venue, all of it made on the spot with Web Audio (no audio files).
 * venue3d.js loads this the first time a guest taps the sound button; nothing plays before that tap.
 * createSound(ctx, {songOn}) -> play(name, arg), dance(on), sleep(on), stop()
 *   songOn(): the host page is already playing the couple's own song, so the first dance uses that instead of our waltz. */
export function createSound(ctx, {songOn = () => false} = {}) {
  const now = () => ctx.currentTime, rnd = (a, b) => a + Math.random() * (b - a), hz = n => 440 * Math.pow(2, (n - 69) / 12);
  const out = ctx.createGain(), comp = ctx.createDynamicsCompressor(); out.gain.value = 0; out.connect(comp); comp.connect(ctx.destination);
  const dl = ctx.createDelay(1), fb = ctx.createGain(), wet = ctx.createGain(), lp = ctx.createBiquadFilter();   // a little room around everything
  dl.delayTime.value = .27; fb.gain.value = .34; wet.gain.value = .3; lp.type = 'lowpass'; lp.frequency.value = 2600;
  dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(out);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

  function env(t, vol, a, d, to = out, echo) { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(to); if (echo) g.connect(dl); return g; }
  function tone(t, f, vol, d, {type = 'sine', to, a = .008, slide, echo = true} = {}) { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d * .8); o.connect(env(t, vol, a, d, to, echo)); o.start(t); o.stop(t + a + d + .05); }
  function hiss(t, vol, d, {type = 'lowpass', f = 900, end = f, q = .7, a = .005, echo = false} = {}) { const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(end, t + a + d); s.connect(b); b.connect(env(t, vol, a, d, out, echo)); s.start(t, Math.random()); s.stop(t + a + d + .05); }
  const bell = (t, n, vol = .09, d = 1.5, to) => { tone(t, hz(n), vol, d, {to}); tone(t, hz(n) * 2, vol * .28, d * .5, {to}); tone(t, hz(n) * 3, vol * .08, d * .25, {to}); };

  let boomAt = -1;
  const S = {
    rise(t, s) { hiss(t, .05, Math.max(.3, s || 1), {type: 'bandpass', f: 700, end: 2300, q: 5, a: .15}); },
    boom(t) {
      if (t - boomAt < .12) return; boomAt = t; const v = rnd(.7, 1);   // never a wall of them after the page was asleep
      tone(t, 95, .5 * v, .6, {slide: 34, echo: false}); hiss(t, .42 * v, 1.3, {f: 1100, end: 90, echo: true});
      for (let i = 0; i < 16; i++) hiss(t + rnd(.35, 1.7), rnd(.015, .05), .05, {type: 'highpass', f: 3200});
    },
    petals(t) { [74, 78, 81, 85, 86, 90, 93, 98].forEach((n, i) => bell(t + i * .13, n, .055, 1.8)); hiss(t, .025, 2.4, {type: 'bandpass', f: 1800, end: 600, a: .8}); },
    lanterns(t) { hiss(t, .05, 2.2, {f: 300, end: 900, a: .7}); [[50, 0], [57, .15], [62, .3], [66, .5], [69, .9], [74, 1.6], [78, 2.4]].forEach(([n, d]) => tone(t + d, hz(n), .05, 4, {a: .5})); },
    candles(t) { hiss(t, .1, .35, {type: 'highpass', f: 2200, a: .03}); [69, 73, 76, 81].forEach((n, i) => bell(t + .3 + i * .22, n, .055, 2.2)); },
    hearts(t) { bell(t, 83, .07, .7); bell(t + .11, 88, .07, 1); },
    chime(t) { [74, 78, 81, 86].forEach((n, i) => bell(t + i * .1, n, .08, 1.6)); },
    shutter(t) { hiss(t, .2, .035, {type: 'highpass', f: 2400}); hiss(t + .09, .15, .05, {type: 'bandpass', f: 1500}); },
    meow(t) {
      const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = env(t, .16, .07, .42, out, true); o.type = 'sawtooth'; b.type = 'bandpass'; b.Q.value = 3.2;
      o.frequency.setValueAtTime(520, t); o.frequency.linearRampToValueAtTime(760, t + .16); o.frequency.exponentialRampToValueAtTime(430, t + .5);
      b.frequency.setValueAtTime(900, t); b.frequency.linearRampToValueAtTime(2100, t + .18); b.frequency.exponentialRampToValueAtTime(800, t + .5);
      o.connect(b); b.connect(g); o.start(t); o.stop(t + .6);
    }
  };

  /* the first dance: our own little waltz in G on a music box (eight bars, twice through with a turn) */
  const BASS = [43, 47, 48, 50, 43, 40, 48, 50], CH = [[67, 71, 74], [66, 71, 74], [67, 72, 76], [66, 69, 74], [67, 71, 74], [67, 71, 76], [67, 72, 76], [66, 69, 72]];
  const MEL = [[79, 0, 83], [86, 0, 83], [84, 83, 79], [81, 0, 0], [83, 0, 86], [88, 86, 83], [84, 81, 79], [78, 81, 0], [79, 0, 83], [86, 0, 90], [91, 88, 84], [86, 0, 0], [83, 86, 91], [88, 83, 79], [81, 84, 78], [79, 0, 0]];
  const BEAT = 60 / 104; let bus = null, timer = 0, next = 0, beat = 0;
  function tick() {
    if (songOn()) { dance(false); return; }   // the guest has just started the couple's song: let it have the floor
    if (next < now()) next = now() + .05;
    while (next < now() + .4) {
      const bar = Math.floor(beat / 3) % 16, b = beat % 3, c = CH[bar % 8], m = MEL[bar][b];
      if (b === 0) tone(next, hz(BASS[bar % 8]), .13, 1.5, {to: bus, a: .02}); else c.forEach(n => tone(next, hz(n), .02, .5, {to: bus, type: 'triangle'}));
      if (m) bell(next, m, .085, 1.6, bus);
      next += BEAT; beat++;
    }
  }
  function dance(on) {
    if (on === !!bus || on && songOn()) return;
    if (on) { bus = ctx.createGain(); bus.gain.setValueAtTime(0, now()); bus.gain.linearRampToValueAtTime(1, now() + .8); bus.connect(out); beat = 0; next = now() + .1; tick(); timer = setInterval(tick, 120); }
    else { const b = bus; bus = null; clearInterval(timer); b.gain.cancelScheduledValues(now()); b.gain.setValueAtTime(b.gain.value, now()); b.gain.linearRampToValueAtTime(0, now() + 1); setTimeout(() => b.disconnect(), 1400); }
  }

  out.gain.linearRampToValueAtTime(.8, now() + .15);
  return {
    play(n, arg) { if (S[n] && ctx.state === 'running') S[n](now() + .01, arg); },
    dance, get dancing() { return !!bus; },
    sleep(on) { if (ctx.state === 'closed') return; (on ? ctx.suspend() : ctx.resume()).catch(() => {}); },
    stop() { dance(false); out.gain.cancelScheduledValues(now()); out.gain.setValueAtTime(out.gain.value, now()); out.gain.linearRampToValueAtTime(0, now() + .2); setTimeout(() => ctx.close().catch(() => {}), 400); }
  };
}
