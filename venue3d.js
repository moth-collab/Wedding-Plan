/*
 * venue3d.js — interactive 3D venue model shared by the app (#invite) and the guest page (rsvp/).
 *
 * The model is an illustrative, not-to-scale interpretation of RARIN (riverside, Chao Phraya):
 * a curved white three-storey building wrapping the circular Ring Garden, a curved-glass riverside
 * room on level 2, a rooftop, and a private courtyard with a spiral stair. Positions of rooms are
 * approximations from the venue's public descriptions, so the UI always says "ภาพจำลอง".
 *
 * Usage (ES module, loaded with dynamic import from classic scripts):
 *   const {createVenue} = await import('./venue3d.js');
 *   const v = createVenue({usage:{garden:'ค็อกเทล 17:30'}, schedule:[{time,title,zone}], mode:'night'});
 *   host.appendChild(v.el);          // v.el can be moved between parents without losing the WebGL context
 *   v.focus('garden'); v.setMode('day'); v.destroy();
 */
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
const D = Math.PI / 180;

export const ZONES = {
  garden:   {name:'Ring Garden', th:'สวนวงกลมริมน้ำ', desc:'สนามหญ้าวงกลมกลางแจ้งริมแม่น้ำ ล้อมด้วยตึกโค้งสีขาว ไฟระย้าเหนือสนามยามค่ำ', facts:['กลางแจ้ง','นั่ง 100 · พิธีแบบแถว 150']},
  hall:     {name:'Rarin Hall', th:'ห้องจัดเลี้ยงริมน้ำ', desc:'ห้องจัดเลี้ยงหลักชั้นล่าง ประตูกระจกโค้งเปิดออกสู่สวน มองเห็นแม่น้ำเจ้าพระยา', facts:['ในร่ม · ชั้น 1','นั่ง 300 · ยืน 400']},
  ballad:   {name:'Ballad Riverside', th:'ห้องกระจกโค้งชั้น 2', desc:'ห้องกระจกโค้งบนชั้นสอง วิวแม่น้ำกว้าง 180 องศา', facts:['ในร่ม · ชั้น 2','ประมาณ 100 คน']},
  rooftop:  {name:'Rooftop', th:'ดาดฟ้า', desc:'ดาดฟ้าส่วนตัว มองเห็นสะพานพระราม 3 และพระราม 9 เหมาะกับช่วงหลังงาน', facts:['กลางแจ้ง · ดาดฟ้า','100–150 คน']},
  moonlight:{name:'Moonlight', th:'ห้องเล็กและคอร์ทบันไดเวียน', desc:'ห้องขนาดเล็กเปิดสู่คอร์ทส่วนตัว ขึ้นด้วยบันไดเวียนจาก Ring Courtyard', facts:['ในร่ม + คอร์ท','นั่ง 50 · แบบแถว 80']}
};
const ZONE_ORDER = ['garden','hall','ballad','rooftop','moonlight'];

/* ---------------- styles (injected once, themed from the host page's tokens) ---------------- */
const CSS = `
.v3d{--v3d-acc:var(--sage,#6C8466);--v3d-gold:var(--champ,var(--gold,#B4935A));--v3d-ink:var(--ink,#2C2823);--v3d-ink2:var(--ink-2,#6A6157);--v3d-ink3:var(--ink-3,#9B9184);--v3d-line:var(--hair,var(--line,#E3D9C8));--v3d-card:var(--surface,var(--card,#FFFDF8));display:flex;flex-direction:column;gap:14px;min-width:0}
.v3d-stage{position:relative;aspect-ratio:16/10;min-height:300px;border-radius:24px;overflow:hidden;isolation:isolate;background:linear-gradient(180deg,#DCE7E6 0%,#EEF0E8 46%,#F6F1E7 100%);box-shadow:0 1px 1px rgba(70,55,30,.04),0 18px 40px -22px rgba(70,55,30,.35);transition:background .9s ease}
.v3d-stage::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px rgba(120,100,70,.12);pointer-events:none;z-index:4}
.v3d[data-mode="night"] .v3d-stage{background:radial-gradient(1px 1px at 12% 18%,#fff9 50%,transparent 51%),radial-gradient(1px 1px at 32% 9%,#fff7 50%,transparent 51%),radial-gradient(1.5px 1.5px at 58% 14%,#fffb 50%,transparent 51%),radial-gradient(1px 1px at 76% 6%,#fff8 50%,transparent 51%),radial-gradient(1px 1px at 88% 22%,#fff6 50%,transparent 51%),radial-gradient(1px 1px at 46% 26%,#fff5 50%,transparent 51%),linear-gradient(180deg,#111827 0%,#1E2638 45%,#3A3A4C 100%)}
.v3d-stage canvas{position:absolute;inset:0;width:100%!important;height:100%!important;display:block;touch-action:pan-y;cursor:grab;opacity:0;transition:opacity .9s ease;outline:none}
.v3d-stage canvas.on{opacity:1}
.v3d-stage canvas:active{cursor:grabbing}
.v3d-stage:focus-within{box-shadow:0 0 0 2px var(--v3d-acc),0 18px 40px -22px rgba(70,55,30,.35)}
.v3d-wait{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:var(--v3d-ink2);font-size:.9rem;padding:20px;z-index:1}
.v3d-wait svg{width:120px;height:70px;color:var(--v3d-gold);margin:0 auto 10px;display:block}
.v3d-labels{position:absolute;inset:0;pointer-events:none;z-index:2;overflow:hidden}
.v3d-lab{position:absolute;left:0;top:0;pointer-events:auto;display:flex;align-items:center;gap:6px;transform:translate(-50%,-100%);font:inherit;font-size:.8rem;line-height:1.2;white-space:nowrap;padding:6px 11px 6px 8px;border-radius:999px;border:1px solid rgba(255,255,255,.7);background:rgba(255,253,248,.86);color:#2C2823;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 6px 18px -8px rgba(40,30,15,.45);transition:opacity .25s,background .2s,transform .2s;will-change:left,top}
.v3d-lab::after{content:"";position:absolute;left:50%;bottom:-7px;width:1px;height:7px;background:rgba(255,253,248,.9)}
.v3d-lab i{width:8px;height:8px;border-radius:50%;background:var(--v3d-gold);flex:none;box-shadow:0 0 0 3px rgba(199,164,106,.24)}
.v3d-lab.used i{background:var(--v3d-acc);box-shadow:0 0 0 3px rgba(201,143,145,.28)}
.v3d-lab[aria-pressed="true"]{background:#2C2823;color:#FBF8F1;border-color:#2C2823}
.v3d-lab[aria-pressed="true"]::after{background:#2C2823}
.v3d-lab.dim{opacity:.55}
.v3d-lab.off{opacity:0;pointer-events:none}
.v3d-lab:focus-visible{outline:2px solid var(--v3d-acc);outline-offset:2px}
.v3d-tools{position:absolute;top:12px;right:12px;z-index:3;display:flex;gap:8px;align-items:center}
.v3d-seg{display:inline-flex;padding:3px;border-radius:999px;background:rgba(255,253,248,.82);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 4px 14px -6px rgba(40,30,15,.35)}
.v3d-seg button,.v3d-btn{font:inherit;font-size:.8rem;border:none;background:transparent;color:#4A443C;border-radius:999px;padding:6px 11px;min-height:32px;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
.v3d-seg button[aria-pressed="true"]{background:#2C2823;color:#FBF8F1}
.v3d-seg svg,.v3d-btn svg{width:15px;height:15px}
.v3d-btn{background:rgba(255,253,248,.82);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);box-shadow:0 4px 14px -6px rgba(40,30,15,.35);padding:6px 9px}
.v3d-btn:hover,.v3d-seg button:hover{color:#2C2823}
.v3d-zoom{position:absolute;right:12px;bottom:12px;z-index:3;display:flex;gap:6px}
.v3d-note{position:absolute;left:14px;bottom:12px;z-index:3;font-size:.72rem;color:#4A443C;background:rgba(255,253,248,.72);padding:4px 10px;border-radius:999px;max-width:calc(100% - 150px);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
.v3d[data-mode="night"] .v3d-note{background:rgba(20,24,36,.6);color:#E9E3D6}
.v3d-zones{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px}
.v3d-zones::-webkit-scrollbar{display:none}
.v3d-chip{flex:none;font:inherit;font-size:.86rem;display:inline-flex;align-items:center;gap:8px;padding:8px 14px;min-height:40px;border-radius:999px;border:1px solid var(--v3d-line);background:var(--v3d-card);color:var(--v3d-ink);cursor:pointer;transition:background .2s,border-color .2s}
.v3d-chip i{width:8px;height:8px;border-radius:50%;background:var(--v3d-gold);flex:none}
.v3d-chip.used i{background:var(--v3d-acc)}
.v3d-chip small{color:var(--v3d-ink3);font-size:.76rem}
.v3d-chip:hover{border-color:var(--v3d-gold)}
.v3d-chip[aria-pressed="true"]{background:var(--v3d-ink);color:var(--v3d-card);border-color:var(--v3d-ink)}
.v3d-chip[aria-pressed="true"] small{color:inherit;opacity:.75}
.v3d-info{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 18px;align-items:start;padding:16px 18px;border-radius:18px;border:1px solid var(--v3d-line);background:var(--v3d-card)}
.v3d-info h3{font-family:var(--f-display,Georgia,serif);font-weight:400;font-size:1.25rem;margin:0;line-height:1.3}
.v3d-info h3 span{font-family:var(--f-body,system-ui,sans-serif);font-size:.86rem;color:var(--v3d-ink3);margin-left:8px}
.v3d-info p{margin:0;color:var(--v3d-ink2);font-size:.92rem;line-height:1.6;grid-column:1/-1}
.v3d-facts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.v3d-facts span{font-size:.76rem;padding:3px 10px;border-radius:999px;background:color-mix(in srgb,var(--v3d-gold) 14%,transparent);color:var(--v3d-ink2);white-space:nowrap}
.v3d-use{grid-column:1/-1;display:flex;flex-direction:column;gap:6px;margin-top:6px;padding-top:10px;border-top:1px solid var(--v3d-line)}
.v3d-use b{font-weight:500;color:var(--v3d-ink);font-size:.86rem}
.v3d-use ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.v3d-use li{display:flex;gap:12px;font-size:.9rem;color:var(--v3d-ink2)}
.v3d-use li time{font-family:var(--f-display,Georgia,serif);color:var(--v3d-ink);min-width:3.2em;font-variant-numeric:tabular-nums}
@media (max-width:640px){
  .v3d-stage{aspect-ratio:4/5;min-height:340px;border-radius:20px}
  .v3d-info{grid-template-columns:minmax(0,1fr);padding:14px 16px}
  .v3d-facts{justify-content:flex-start}
  .v3d-note{max-width:calc(100% - 110px)}
}
@media (prefers-reduced-motion: reduce){.v3d-stage,.v3d-stage canvas,.v3d-lab{transition:none}}
`;
function injectCSS() {
  if (document.getElementById('v3d-css')) return;
  const s = document.createElement('style'); s.id = 'v3d-css'; s.textContent = CSS; document.head.appendChild(s);
}

const ICO = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>'
};
const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------------- public factory ---------------- */
export function createVenue(opts = {}) {
  injectCSS();
  const usage = opts.usage || {};
  const sched = (opts.schedule || []).filter(x => x && x.zone);
  const zones = {};
  ZONE_ORDER.forEach(k => { zones[k] = Object.assign({}, ZONES[k], (opts.zones || {})[k] || {}); });
  const used = k => !!(usage[k] || sched.some(x => x.zone === k));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let mode = opts.mode === 'night' ? 'night' : 'day';
  let sel = null;

  const el = document.createElement('div');
  el.className = 'v3d'; el.dataset.mode = mode;
  el.innerHTML = `
  <div class="v3d-stage">
    <div class="v3d-wait" aria-hidden="true"><div><svg viewBox="0 0 120 70" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M8 62h104"/><path d="M22 62V34a38 26 0 0 1 76 0v28" /><path d="M34 62V38a26 18 0 0 1 52 0v24" opacity=".6"/><ellipse cx="60" cy="58" rx="16" ry="3" opacity=".5"/></svg><span>กำลังสร้างภาพสามมิติของสถานที่…</span></div></div>
    <div class="v3d-labels"></div>
    <div class="v3d-tools"><span class="v3d-seg" role="group" aria-label="ช่วงเวลา"><button type="button" data-v="day" aria-pressed="${mode==='day'}">${svg('sun')}<span>กลางวัน</span></button><button type="button" data-v="night" aria-pressed="${mode==='night'}">${svg('moon')}<span>ยามค่ำ</span></button></span></div>
    <div class="v3d-zoom"><button type="button" class="v3d-btn" data-v="in" aria-label="ซูมเข้า">${svg('plus')}</button><button type="button" class="v3d-btn" data-v="out" aria-label="ซูมออก">${svg('minus')}</button><button type="button" class="v3d-btn" data-v="reset" aria-label="กลับมุมมองเริ่มต้น">${svg('reset')}</button></div>
    <p class="v3d-note">ภาพจำลอง ไม่ใช่ผังจริง · ลากเพื่อหมุน</p>
  </div>
  <div class="v3d-zones" role="group" aria-label="โซนในสถานที่">${ZONE_ORDER.map(k => `<button type="button" class="v3d-chip ${used(k)?'used':''}" data-z="${k}" aria-pressed="false"><i aria-hidden="true"></i>${esc(zones[k].name)}${used(k)?' <small>ใช้ในงาน</small>':''}</button>`).join('')}</div>
  <div class="v3d-info" aria-live="polite"></div>`;
  const stage = el.querySelector('.v3d-stage');
  const labelsEl = el.querySelector('.v3d-labels');
  const infoEl = el.querySelector('.v3d-info');

  function renderInfo() {
    if (!sel) {
      const u = ZONE_ORDER.filter(used);
      infoEl.innerHTML = `<h3>${esc(opts.venueName || 'RARIN')}<span>${esc(opts.venueSub || 'ริมแม่น้ำเจ้าพระยา')}</span></h3><div class="v3d-facts"><span>ตึกโค้ง 3 ชั้น</span><span>เปิดรับวิวแม่น้ำ</span></div><p>${u.length ? `งานของเราใช้ ${u.map(k => esc(zones[k].name)).join(' · ')} แตะชื่อโซนเพื่อดูว่าแต่ละช่วงของงานอยู่ตรงไหน` : 'แตะชื่อโซนบนภาพหรือด้านบน เพื่อดูรายละเอียดของแต่ละพื้นที่'}</p>`;
      return;
    }
    const z = zones[sel];
    const items = sched.filter(x => x.zone === sel);
    infoEl.innerHTML = `<h3>${esc(z.name)}<span>${esc(z.th)}</span></h3><div class="v3d-facts">${(z.facts||[]).map(f => `<span>${esc(f)}</span>`).join('')}</div><p>${esc(z.desc)}</p>${usage[sel] || items.length ? `<div class="v3d-use"><b>ในงานของเรา</b>${usage[sel] ? `<p>${esc(usage[sel])}</p>` : ''}${items.length ? `<ul>${items.map(x => `<li><time>${esc(x.time||'')}</time><span>${esc(x.title||'')}</span></li>`).join('')}</ul>` : ''}</div>` : ''}`;
  }
  renderInfo();

  /* --- engine state (filled once three.js loads) --- */
  let E = null, destroyed = false, visible = false, raf = 0;
  const labelBtns = {};
  ZONE_ORDER.forEach(k => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'v3d-lab off' + (used(k) ? ' used' : ''); b.dataset.z = k; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<i aria-hidden="true"></i>${esc(zones[k].name)}`;
    labelsEl.appendChild(b); labelBtns[k] = b;
  });

  function select(k) {
    sel = (k && zones[k] && sel !== k) ? k : null;   // tapping the selected zone again goes back to the overview
    el.querySelectorAll('[data-z]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.z === sel)));
    Object.entries(labelBtns).forEach(([z, b]) => b.classList.toggle('dim', !!sel && z !== sel));
    renderInfo();
    if (E) E.flyTo(sel || 'overview');
    if (opts.onSelect) opts.onSelect(sel);
  }

  el.addEventListener('click', e => {
    const z = e.target.closest('[data-z]');
    if (z) { select(z.dataset.z); return; }
    const v = e.target.closest('[data-v]');
    if (!v) return;
    const a = v.dataset.v;
    if (a === 'day' || a === 'night') setMode(a);
    else if (E && a === 'in') E.zoom(0.8);
    else if (E && a === 'out') E.zoom(1.25);
    else if (a === 'reset') { sel = null; select(null); }
  });

  function setMode(m) {
    mode = m === 'night' ? 'night' : 'day';
    el.dataset.mode = mode;
    el.querySelectorAll('.v3d-seg [data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === mode)));
    if (E) E.setMode(mode);
  }

  /* --- lazy boot when near the viewport --- */
  const io = new IntersectionObserver(entries => {
    visible = entries.some(en => en.isIntersecting);
    if (visible && !E && !booting) boot();
    if (visible) loop(); else stop();
  }, {rootMargin: '200px'});
  // Observing a detached node never reports it later, so wait until the host page has inserted us.
  let observing = false;
  function watch() {
    if (destroyed) return;
    if (!el.isConnected) { observing = false; requestAnimationFrame(watch); return; }
    io.unobserve(stage); io.observe(stage); observing = true;
  }
  requestAnimationFrame(watch);
  let booting = false;
  async function boot() {
    booting = true;
    try {
      const T = await import(THREE_URL);
      if (destroyed) return;
      E = buildEngine(T, stage, labelBtns, {mode, reduce});
      stage.querySelector('.v3d-wait').remove();
      if (sel) E.flyTo(sel);
      if (visible) loop();
    } catch (err) {
      console.warn('venue3d:', err);
      const w = stage.querySelector('.v3d-wait');
      if (w) w.innerHTML = '<div><p>อุปกรณ์นี้แสดงภาพสามมิติไม่ได้</p><p style="font-size:.8rem">ดูรายละเอียดแต่ละโซนได้จากปุ่มด้านล่าง</p></div>';
      el.querySelectorAll('.v3d-tools,.v3d-zoom,.v3d-note').forEach(n => n.remove());
    }
  }
  const onVis = () => { if (document.hidden) stop(); else if (visible) loop(); };
  document.addEventListener('visibilitychange', onVis);
  function loop() {
    if (raf || !E || destroyed || document.hidden) return;
    const tick = t => { raf = 0; if (!visible || destroyed) return; E.frame(t); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  return {
    el,
    focus(k) { if (zones[k]) { sel = null; select(k); } },
    setMode,
    attached() { watch(); },   // call after moving v.el to a new parent
    paused() { visible = false; stop(); },   // call when the host has taken v.el off the page
    destroy() { destroyed = true; stop(); io.disconnect(); document.removeEventListener('visibilitychange', onVis); if (E) E.dispose(); el.remove(); }
  };
}

/* ---------------- the three.js scene ---------------- */
function buildEngine(T, stage, labelBtns, o) {
  const canvas = document.createElement('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'ภาพจำลองสามมิติของสถานที่จัดงาน ตึกโค้งสีขาวสามชั้นโอบสวนวงกลมริมแม่น้ำ ใช้ลูกศรเพื่อหมุนและปุ่มบวกลบเพื่อซูม');
  stage.prepend(canvas);
  const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene();
  scene.fog = new T.Fog(0xEEF0E8, 70, 190);
  const camera = new T.PerspectiveCamera(34, 1.6, 0.5, 600);

  /* materials */
  const M = {
    white: new T.MeshStandardMaterial({color: 0xF4F1EA, roughness: .62}),
    slab: new T.MeshStandardMaterial({color: 0xFBF9F4, roughness: .55}),
    glass: new T.MeshStandardMaterial({color: 0xB9D3D5, roughness: .08, metalness: .25, transparent: true, opacity: .42, side: T.DoubleSide, emissive: 0xFFC27A, emissiveIntensity: 0, depthWrite: false}),
    rail: new T.MeshStandardMaterial({color: 0xCFE0E0, roughness: .1, transparent: true, opacity: .35, side: T.DoubleSide, depthWrite: false}),
    ground: new T.MeshStandardMaterial({color: 0xD3D6BF, roughness: 1}),
    lawn: new T.MeshStandardMaterial({color: 0x8AA86F, roughness: .95}),
    path: new T.MeshStandardMaterial({color: 0xEAE3D4, roughness: .9}),
    deck: new T.MeshStandardMaterial({color: 0xC9A983, roughness: .85}),
    water: new T.MeshStandardMaterial({color: 0x86A9AB, roughness: .18, metalness: .35}),
    trunk: new T.MeshStandardMaterial({color: 0x7A6450, roughness: 1}),
    leaf: new T.MeshStandardMaterial({color: 0xffffff, roughness: .9, flatShading: true}),
    city: new T.MeshStandardMaterial({color: 0xC7CCD0, roughness: .9, emissive: 0xFFD8A0, emissiveIntensity: 0}),
    bridge: new T.MeshStandardMaterial({color: 0xD8B65E, roughness: .6}),
    chair: new T.MeshStandardMaterial({color: 0xF7F2E8, roughness: .7}),
    bulb: new T.MeshStandardMaterial({color: 0xFFF1D0, emissive: 0xFFC872, emissiveIntensity: .25}),
    flower: new T.MeshStandardMaterial({color: 0xffffff, roughness: .8}),
    cloth: new T.MeshStandardMaterial({color: 0xFFFDF7, roughness: .8}),
    boat: new T.MeshStandardMaterial({color: 0x8B5E3C, roughness: .8}),
    umbrella: new T.MeshStandardMaterial({color: 0xEFE6D4, roughness: .8, side: T.DoubleSide})
  };
  // per-zone highlight materials (clones, so a selected zone can glow on its own)
  const ZM = {};
  const zoneMat = (k, base) => { const m = base.clone(); (ZM[k] = ZM[k] || []).push({m, glass: base === M.glass, hex: m.emissive.getHex(), ei: m.emissiveIntensity || 0}); return m; };

  const R_IN = 11, R_OUT = 17, FL = 3.2, A0 = -30 * D, A1 = 210 * D;
  const P = (r, a, y = 0) => new T.Vector3(r * Math.cos(a), y, r * Math.sin(a));
  const root = new T.Group(); scene.add(root);
  const add = (m, cast = true, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; root.add(m); return m; };

  function sector(r0, r1, a0, a1, seg = 56) {
    const s = new T.Shape();
    for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; i ? s.lineTo(r1 * Math.cos(a), -r1 * Math.sin(a)) : s.moveTo(r1 * Math.cos(a), -r1 * Math.sin(a)); }
    for (let i = seg; i >= 0; i--) { const a = a0 + (a1 - a0) * i / seg; s.lineTo(r0 * Math.cos(a), -r0 * Math.sin(a)); }
    return s;
  }
  function slab(r0, r1, a0, a1, y, h, mat) {
    const g = new T.ExtrudeGeometry(sector(r0, r1, a0, a1), {depth: h, bevelEnabled: false, curveSegments: 56});
    g.rotateX(-Math.PI / 2);
    const m = new T.Mesh(g, mat); m.position.y = y; return m;
  }
  function wall(r, y, h, a0, a1, mat, seg = 48) {
    const g = new T.CylinderGeometry(r, r, h, seg, 1, true, Math.PI / 2 - a1, a1 - a0);
    const m = new T.Mesh(g, mat); m.position.y = y + h / 2; return m;
  }
  function inst(geo, mat, list, cast = true) {
    const im = new T.InstancedMesh(geo, mat, list.length);
    const d = new T.Object3D();
    list.forEach((it, i) => { d.position.copy(it.p); d.rotation.set(0, it.ry || 0, 0); d.scale.setScalar(it.s || 1); if (it.sv) d.scale.copy(it.sv); d.updateMatrix(); im.setMatrixAt(i, d.matrix); if (it.c) im.setColorAt(i, it.c); });
    im.castShadow = cast; im.receiveShadow = true; root.add(im); return im;
  }

  /* ground, river, far bank */
  const ground = new T.Mesh(new T.PlaneGeometry(320, 150), M.ground); ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, 61); add(ground, false);
  const water = new T.Mesh(new T.PlaneGeometry(320, 80), M.water); water.rotation.x = -Math.PI / 2; water.position.set(0, -.35, -54); add(water, false);
  add(new T.Mesh(new T.BoxGeometry(320, .9, .7), M.path), false).position.set(0, -.1, -14.2);
  const farBank = new T.Mesh(new T.BoxGeometry(320, .8, 40), M.ground); farBank.position.set(0, -.2, -114); add(farBank, false);
  { // skyline across the river
    const rnd = prng(7), list = [];
    for (let x = -150; x < 150; x += 4 + rnd() * 5) {
      const h = 3 + rnd() * rnd() * 26, w = 3 + rnd() * 4, dz = 3 + rnd() * 5;
      list.push({p: new T.Vector3(x, h / 2, -97 - rnd() * 14), sv: new T.Vector3(w, h, dz)});
    }
    inst(new T.BoxGeometry(1, 1, 1), M.city, list, false);
  }
  // bridges: a single-pylon cable-stayed span upstream, a twin-pylon span downstream
  function bridge(x, pylons) {
    const g = new T.Group();
    const deck = new T.Mesh(new T.BoxGeometry(3.2, .7, 86), M.bridge); deck.position.set(0, 7, -56); g.add(deck);
    const pts = [];
    pylons.forEach(pz => {
      const py = new T.Mesh(new T.BoxGeometry(1.1, 30, 1.1), M.bridge); py.position.set(0, 15, pz); g.add(py);
      for (let i = 1; i <= 7; i++) { pts.push(0, 28 - i * 1.5, pz, 0, 7.3, pz - i * 4.6, 0, 28 - i * 1.5, pz, 0, 7.3, pz + i * 4.6); }
    });
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
    g.add(new T.LineSegments(lg, new T.LineBasicMaterial({color: 0xC9A54E, transparent: true, opacity: .8})));
    [-16, -96].forEach(z => { const pier = new T.Mesh(new T.BoxGeometry(2.4, 7, 2.4), M.path); pier.position.set(0, 3.5, z); g.add(pier); });
    g.position.x = x; root.add(g);
  }
  bridge(-92, [-56]);
  bridge(104, [-40, -72]);

  /* lawn, path ring, deck */
  const lawn = new T.Mesh(new T.CircleGeometry(9, 72), zoneMat('garden', M.lawn)); lawn.rotation.x = -Math.PI / 2; lawn.position.y = .04; add(lawn, false);
  const ring = new T.Mesh(new T.RingGeometry(9, 10.7, 72), M.path); ring.rotation.x = -Math.PI / 2; ring.position.y = .03; add(ring, false);
  add(new T.Mesh(new T.BoxGeometry(48, .22, 3.4), M.deck), false).position.set(0, .05, -12.3);
  { // deck railing posts + rail along the river
    const posts = []; for (let x = -23; x <= 23; x += 2) posts.push({p: new T.Vector3(x, .6, -13.9)});
    inst(new T.BoxGeometry(.12, 1, .12), M.white, posts, false);
    add(new T.Mesh(new T.BoxGeometry(46.5, .08, .12), M.white), false).position.set(0, 1.1, -13.9);
  }

  /* the curved building: 3 storeys + roof */
  const glassHall = zoneMat('hall', M.glass), glassBallad = zoneMat('ballad', M.glass), glassMoon = zoneMat('moonlight', M.glass);
  const HALL_A1 = 80 * D, MOON_A0 = 178 * D;
  for (let f = 0; f < 3; f++) {
    const y = f * FL;
    add(slab(R_IN - .45, R_OUT + .35, A0, A1, y, .32, M.slab));
    // inner curved glass facing the garden, split so rooms can glow on their own
    const gh = FL - .32;
    if (f === 0) { add(wall(R_IN, y + .32, gh, A0, HALL_A1, glassHall), false, false); add(wall(R_IN, y + .32, gh, HALL_A1, A1, M.glass), false, false); }
    else if (f === 1) { add(wall(R_IN, y + .32, gh, A0, MOON_A0, M.glass), false, false); add(wall(R_IN, y + .32, gh, MOON_A0, A1, glassMoon), false, false); }
    else add(wall(R_IN, y + .32, gh, A0, A1, M.glass), false, false);
    // outer solid wall
    add(wall(R_OUT, y + .32, gh, A0, A1, M.white));
    // end walls
    [A0, A1].forEach(a => { const w = new T.Mesh(new T.BoxGeometry(R_OUT - R_IN, gh, .3), M.white); w.position.copy(P((R_IN + R_OUT) / 2, a, y + .32 + gh / 2)); w.rotation.y = -a; add(w); });
  }
  add(slab(R_IN - .45, R_OUT + .35, A0, A1, 3 * FL, .36, zoneMat('rooftop', M.slab)));
  add(wall(R_IN - .3, 3 * FL + .36, 1.05, A0, A1, M.rail), false, false);
  add(wall(R_OUT + .2, 3 * FL + .36, 1.05, A0, A1, M.rail), false, false);
  { // mullions on the garden side, slot windows on the outside
    const mull = [], win = [];
    for (let f = 0; f < 3; f++) for (let a = A0 + 4 * D; a < A1 - 2 * D; a += 6 * D) mull.push({p: P(R_IN + .05, a, f * FL + FL / 2 + .16), ry: -a - Math.PI / 2, sv: new T.Vector3(.12, FL - .32, .14)});
    inst(new T.BoxGeometry(1, 1, 1), M.white, mull);
    for (let f = 0; f < 3; f++) for (let a = A0 + 6 * D; a < A1 - 4 * D; a += 8 * D) win.push({p: P(R_OUT + .04, a, f * FL + 1.75), ry: -a - Math.PI / 2, sv: new T.Vector3(1.3, 1.6, .1)});
    inst(new T.BoxGeometry(1, 1, 1), M.glass, win, false);
  }
  // round glass drum at the east tip: ground floor = part of the hall, level 2 = Ballad Riverside
  const drumC = P(14, -37 * D);
  {
    const g0 = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, FL - .32, 48, 1, true), glassHall); g0.position.set(drumC.x, .32 + (FL - .32) / 2, drumC.z); add(g0, false, false);
    const g1 = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, FL - .32, 48, 1, true), glassBallad); g1.position.set(drumC.x, FL + .32 + (FL - .32) / 2, drumC.z); add(g1, false, false);
    for (let f = 0; f <= 2; f++) { const d = new T.Mesh(new T.CylinderGeometry(3.75, 3.75, .32, 48), M.slab); d.position.set(drumC.x, f * FL + .16, drumC.z); add(d); }
    const cols = []; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; cols.push({p: new T.Vector3(drumC.x + Math.cos(a) * 3.42, FL, drumC.z + Math.sin(a) * 3.42), sv: new T.Vector3(.1, FL * 2, .1)}); }
    inst(new T.BoxGeometry(1, 1, 1), M.white, cols);
  }
  // Ring Courtyard with spiral stair at the west tip, rising to Moonlight
  const yardC = P(14.2, 217 * D);
  {
    const yard = new T.Mesh(new T.CircleGeometry(3.6, 48), zoneMat('moonlight', M.path)); yard.rotation.x = -Math.PI / 2; yard.position.set(yardC.x, .06, yardC.z); add(yard, false);
    const low = new T.Mesh(new T.CylinderGeometry(3.7, 3.7, .9, 48, 1, true, 0, Math.PI * 1.6), M.white); low.position.set(yardC.x, .45, yardC.z); low.material = M.white; add(low);
    const col = new T.Mesh(new T.CylinderGeometry(.16, .16, 3.8, 12), M.white); col.position.set(yardC.x, 1.9, yardC.z); add(col);
    const steps = [], n = 20;
    for (let i = 0; i < n; i++) { const t = i / n * Math.PI * 1.75 + .4; steps.push({p: new T.Vector3(yardC.x + Math.cos(t) * .85, .2 + i * (FL / n), yardC.z + Math.sin(t) * .85), ry: -t, sv: new T.Vector3(1.5, .1, .5)}); }
    inst(new T.BoxGeometry(1, 1, 1), M.white, steps);
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 1.75 + .4; pts.push(new T.Vector3(yardC.x + Math.cos(t) * 1.55, 1.1 + i / 40 * FL, yardC.z + Math.sin(t) * 1.55)); }
    add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, .05, 6), M.white));
    const pot = []; for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 1.4 + 2; pot.push({p: new T.Vector3(yardC.x + Math.cos(a) * 2.8, .5, yardC.z + Math.sin(a) * 2.8), s: .55 + (i % 2) * .15, c: new T.Color(0x7E9C6A)}); }
    inst(new T.IcosahedronGeometry(1, 0), M.leaf, pot);
  }
  // hall furniture visible through the glass
  {
    const tb = [], rnd = prng(3);
    for (let a = -22 * D; a < 72 * D; a += 9 * D) for (const r of [12.6, 15]) tb.push({p: P(r + (rnd() - .5) * .4, a + (r > 13 ? 4 * D : 0), .7), s: 1});
    inst(new T.CylinderGeometry(.5, .5, .6, 18), M.cloth, tb);
  }

  /* ceremony arch and chairs on the lawn */
  {
    const arch = new T.Mesh(new T.TorusGeometry(1.7, .1, 10, 40, Math.PI), M.white); arch.position.set(0, 2.2, -6.2); add(arch);
    [-1.7, 1.7].forEach(x => { const p = new T.Mesh(new T.CylinderGeometry(.1, .1, 2.2, 10), M.white); p.position.set(x, 1.1, -6.2); add(p); });
    const fl = [], rnd = prng(11), palette = [0xF3E3DF, 0xFFFDF7, 0xE4C6C0, 0xA9BC97];
    for (let i = 0; i < 36; i++) { const t = rnd() * Math.PI; const side = i < 26; const x = side ? Math.cos(t) * 1.7 : (rnd() < .5 ? -1.7 : 1.7) + (rnd() - .5) * .3; const y = side ? 2.2 + Math.sin(t) * 1.7 : .2 + rnd() * .9; fl.push({p: new T.Vector3(x + (rnd() - .5) * .25, y + (rnd() - .5) * .25, -6.2 + (rnd() - .5) * .3), s: .16 + rnd() * .14, c: new T.Color(palette[i % 4])}); }
    inst(new T.IcosahedronGeometry(1, 1), M.flower, fl);
    const ch = [];
    for (let row = 0; row < 6; row++) for (const s of [-1, 1]) for (let c = 0; c < 4; c++) ch.push({p: new T.Vector3(s * (1.05 + c * .62), .3, -2.8 + row * 1.0), sv: new T.Vector3(.36, .6, .36)});
    inst(new T.BoxGeometry(1, 1, 1), M.chair, ch);
    const aisle = new T.Mesh(new T.PlaneGeometry(1.4, 9.5), M.path); aisle.rotation.x = -Math.PI / 2; aisle.position.set(0, .06, .3); add(aisle, false);
  }

  /* string lights: across the garden and over the roof */
  const bulbs = [], wires = [];
  function strand(a, b, sag, n) {
    for (let i = 1; i < n; i++) {
      const t = i / n; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag;
      bulbs.push({p, s: .09});
    }
    const pts = []; for (let i = 0; i <= 24; i++) { const t = i / 24; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p.x, p.y, p.z); if (i && i < 24) pts.push(p.x, p.y, p.z); }
    wires.push(...pts);
  }
  [-6.5, -3.2, 0, 3.2, 6.5].forEach(z => { const x = Math.sqrt(10.6 * 10.6 - z * z); strand(new T.Vector3(-x, 3.4, z), new T.Vector3(x, 3.4, z), .9, 18); });
  { // posts where a strand ends away from the building
    const posts = [];
    [-6.5, -3.2].forEach(z => { const x = Math.sqrt(10.6 * 10.6 - z * z); posts.push({p: new T.Vector3(-x, 1.7, z), sv: new T.Vector3(.1, 3.4, .1)}, {p: new T.Vector3(x, 1.7, z), sv: new T.Vector3(.1, 3.4, .1)}); });
    inst(new T.BoxGeometry(1, 1, 1), M.white, posts);
  }
  for (let a = A0 + 8 * D; a < A1 - 8 * D; a += 16 * D) strand(P(R_IN + .2, a, 3 * FL + 2.3), P(R_OUT - .2, a + 8 * D, 3 * FL + 2.3), .5, 8);
  const bulbMesh = inst(new T.SphereGeometry(1, 8, 6), M.bulb, bulbs, false);
  { const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(wires, 3)); root.add(new T.LineSegments(lg, new T.LineBasicMaterial({color: 0x5A5146, transparent: true, opacity: .45}))); }
  { // rooftop umbrellas
    [12, 40, 68, 96, 124].forEach(deg => {
      const c = P(14, deg * D, 3 * FL + .36);
      const pole = new T.Mesh(new T.CylinderGeometry(.05, .05, 2.2, 8), M.white); pole.position.set(c.x, c.y + 1.1, c.z); add(pole);
      const top = new T.Mesh(new T.ConeGeometry(1.25, .5, 16, 1, true), M.umbrella); top.position.set(c.x, c.y + 2.25, c.z); add(top);
    });
  }

  /* trees behind the building and along the bank */
  {
    const rnd = prng(19), tr = [], lf = [];
    const greens = [0x6F8D5E, 0x7D9A69, 0x5F7C52, 0x8BA673];
    const place = (x, z, s) => { tr.push({p: new T.Vector3(x, 1.1 * s, z), sv: new T.Vector3(.35 * s, 2.2 * s, .35 * s)}); lf.push({p: new T.Vector3(x, 2.9 * s, z), s: 1.6 * s * (0.8 + rnd() * .4), c: new T.Color(greens[Math.floor(rnd() * 4)])}); };
    for (let i = 0; i < 46; i++) { const a = (-25 + rnd() * 230) * D, r = 20 + rnd() * 16; place(r * Math.cos(a), r * Math.sin(a), .8 + rnd() * .7); }
    for (let x = -70; x <= 70; x += 6 + rnd() * 6) if (Math.abs(x) > 26) place(x, -11 - rnd() * 2, .7 + rnd() * .5);
    inst(new T.CylinderGeometry(1, 1, 1, 6), M.trunk, tr);
    inst(new T.IcosahedronGeometry(1, 0), M.leaf, lf);
  }

  /* a long-tail boat drifting by */
  const boat = new T.Group();
  { const hull = new T.Mesh(new T.BoxGeometry(5, .6, 1.2), M.boat); boat.add(hull); const roof = new T.Mesh(new T.BoxGeometry(2.6, .12, 1.3), M.umbrella); roof.position.y = 1.1; boat.add(roof); [-1.1, 1.1].forEach(x => { const p = new T.Mesh(new T.BoxGeometry(.08, .9, .08), M.white); p.position.set(x, .7, 0); boat.add(p); }); const lamp = new T.Mesh(new T.SphereGeometry(.14, 8, 6), M.bulb); lamp.position.set(2.3, .8, 0); boat.add(lamp); }
  boat.position.set(-60, -.1, -30); root.add(boat);

  /* lights */
  const hemi = new T.HemisphereLight(0xFFFFFF, 0xB6BFA2, 1.2); scene.add(hemi);
  const sun = new T.DirectionalLight(0xFFF2DE, 2.2); sun.position.set(-30, 46, 28); sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536); Object.assign(sun.shadow.camera, {left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 130}); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  scene.add(sun);
  const warm = [new T.Vector3(0, 3.2, 0), P(14, 20 * D, 1.8), P(14, 60 * D, 3 * FL + 1.4), new T.Vector3(drumC.x, FL + 1.6, drumC.z)].map(p => { const l = new T.PointLight(0xFFC27A, 0, 32, 1.4); l.position.copy(p); scene.add(l); return l; });

  /* labels, views */
  const anchors = {
    garden: new T.Vector3(0, .8, 3.5), hall: P(14, 22 * D, 2.6), ballad: new T.Vector3(drumC.x, FL + 2.8, drumC.z),
    rooftop: P(14, 70 * D, 3 * FL + 3), moonlight: new T.Vector3(yardC.x, FL + 1.4, yardC.z)
  };
  const VIEWS = {
    overview: {t: [0, 2, -3], th: Math.PI + .42, ph: 1.06, r: 80},
    garden: {t: [0, 1, 0], th: Math.PI + .12, ph: .9, r: 38},
    hall: {t: [10.5, 2, 3], th: Math.PI + .95, ph: .98, r: 46},
    ballad: {t: [drumC.x, FL + 1.5, drumC.z], th: Math.PI - .55, ph: 1.1, r: 28},
    rooftop: {t: [6, 3 * FL, 9], th: Math.PI + .25, ph: .78, r: 40},
    moonlight: {t: [yardC.x, 2, yardC.z], th: Math.PI + .7, ph: 1.08, r: 26}
  };
  const cur = {t: new T.Vector3(0, 3, 1), th: Math.PI + 1.1, ph: .55, r: 120};  // intro: high and far, then settles
  let fly = {from: null, to: VIEWS.overview, t0: performance.now(), dur: o.reduce ? 0 : 2200};
  fly.from = {t: cur.t.clone(), th: cur.th, ph: cur.ph, r: cur.r};

  function flyTo(k) {
    const v = VIEWS[k] || VIEWS.overview;
    fly = {from: {t: cur.t.clone(), th: cur.th, ph: cur.ph, r: cur.r}, to: v, t0: performance.now(), dur: o.reduce ? 0 : 1100};
    // unwrap azimuth so the camera takes the short way round
    while (v.th - fly.from.th > Math.PI) fly.from.th += Math.PI * 2;
    while (fly.from.th - v.th > Math.PI) fly.from.th -= Math.PI * 2;
    selected = VIEWS[k] && k !== 'overview' ? k : null;
    idleSince = performance.now();
  }
  let selected = null;

  /* controls: drag to orbit, pinch / ctrl+wheel / buttons to zoom, arrows on keyboard */
  const ptrs = new Map(); let pinch0 = 0, idleSince = performance.now(), dragged = false;
  const clampPh = v => Math.min(1.38, Math.max(.32, v));
  const clampR = v => Math.min(110, Math.max(12, v));
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY}); dragged = false; fly.dur = 0; if (ptrs.size === 2) pinch0 = dist(); if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1) { cur.th -= dx * .0075; if (e.pointerType === 'mouse') cur.ph = clampPh(cur.ph - dy * .006); if (Math.abs(dx) + Math.abs(dy) > 2) dragged = true; }
    else if (ptrs.size === 2) { const d = dist(); if (pinch0) cur.r = clampR(cur.r * pinch0 / d); pinch0 = d; dragged = true; }
    idleSince = performance.now();
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; };
  canvas.addEventListener('pointerup', e => { if (!dragged && e.pointerType !== 'touch') canvas.focus({preventScroll: true}); up(e); });
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey || document.activeElement === canvas)) return; e.preventDefault(); fly.dur = 0; cur.r = clampR(cur.r * (1 + Math.sign(e.deltaY) * .08)); idleSince = performance.now(); }, {passive: false});
  canvas.addEventListener('keydown', e => {
    const k = e.key; let used = true; fly.dur = 0;
    if (k === 'ArrowLeft') cur.th += .12; else if (k === 'ArrowRight') cur.th -= .12; else if (k === 'ArrowUp') cur.ph = clampPh(cur.ph - .08); else if (k === 'ArrowDown') cur.ph = clampPh(cur.ph + .08);
    else if (k === '+' || k === '=') cur.r = clampR(cur.r * .88); else if (k === '-') cur.r = clampR(cur.r * 1.12); else used = false;
    if (used) { e.preventDefault(); idleSince = performance.now(); }
  });
  function dist() { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }

  /* day / night */
  let modeT = o.mode === 'night' ? 1 : 0, modeGoal = modeT;
  const cDayFog = new T.Color(0xEEF0E8), cNightFog = new T.Color(0x262C3D);
  const cSun = new T.Color(0xFFF2DE), cMoon = new T.Color(0x9FB2D9);
  const hemiSkyD = new T.Color(0xFFFFFF), hemiSkyN = new T.Color(0x5B6A90), hemiGrD = new T.Color(0xB6BFA2), hemiGrN = new T.Color(0x2A2E26);
  const waterD = new T.Color(0x86A9AB), waterN = new T.Color(0x34465A);
  function applyMode(m) {
    hemi.intensity = lerp(1.2, .32, m); hemi.color.copy(hemiSkyD).lerp(hemiSkyN, m); hemi.groundColor.copy(hemiGrD).lerp(hemiGrN, m);
    sun.intensity = lerp(2.2, .35, m); sun.color.copy(cSun).lerp(cMoon, m);
    scene.fog.color.copy(cDayFog).lerp(cNightFog, m);
    M.glass.emissiveIntensity = lerp(0, .75, m);
    M.city.emissiveIntensity = lerp(0, .22, m); M.city.color.setHex(m > .5 ? 0x8A90A0 : 0xC7CCD0);
    M.bulb.emissiveIntensity = lerp(.25, 4.2, m);
    M.water.color.copy(waterD).lerp(waterN, m);
    warm.forEach((l, i) => l.intensity = lerp(0, i ? 9 : 16, m));
    renderer.toneMappingExposure = lerp(1, 1.12, m);
  }
  applyMode(modeT);

  /* resize */
  let W = 0, H = 0;
  const ro = new ResizeObserver(() => { const r = stage.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); });
  ro.observe(stage);

  /* per-frame */
  const v3 = new T.Vector3();
  const hl = new T.Color(0xE9C98B);
  let last = performance.now(), shown = false;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (fly.to) {
      const k = fly.dur ? Math.min(1, (now - fly.t0) / fly.dur) : 1;
      const e = k >= 1 ? 1 : 1 - Math.pow(2, -10 * k);   // exponential ease-out
      const f = fly.from, g = fly.to;
      cur.t.set(lerp(f.t.x, g.t[0], e), lerp(f.t.y, g.t[1], e), lerp(f.t.z, g.t[2], e));
      if (fly.dur || k >= 1) { cur.th = lerp(f.th, g.th, e); cur.ph = lerp(f.ph, g.ph, e); cur.r = lerp(f.r, g.r, e); }
      if (k >= 1 || !fly.dur) fly.to = null;
    } else if (!o.reduce && now - idleSince > 7000 && !ptrs.size) {
      cur.th += dt * .035;   // gentle drift while nobody is touching it
    }
    const rr = cur.r * (camera.aspect < 1 ? 1.3 : 1);   // portrait phones need a step back to fit the same view
    camera.position.set(cur.t.x + rr * Math.sin(cur.ph) * Math.sin(cur.th), cur.t.y + rr * Math.cos(cur.ph), cur.t.z + rr * Math.sin(cur.ph) * Math.cos(cur.th));
    camera.lookAt(cur.t);

    if (Math.abs(modeGoal - modeT) > .001) { modeT += (modeGoal - modeT) * Math.min(1, dt * 3.2); applyMode(modeT); }
    if (!o.reduce) { boat.position.x += dt * 3.2; if (boat.position.x > 95) boat.position.x = -95; boat.position.y = -.1 + Math.sin(now / 700) * .05; }

    // highlight the selected zone
    const pulse = .35 + .25 * Math.sin(now / 380);
    for (const k in ZM) for (const z of ZM[k]) {
      if (k === selected) { z.m.emissive.copy(hl); z.m.emissiveIntensity = pulse + (z.glass ? modeT * .5 : 0); }
      else { z.m.emissive.setHex(z.hex); z.m.emissiveIntensity = z.glass ? M.glass.emissiveIntensity : z.ei; }
    }

    renderer.render(scene, camera);
    if (!shown) { shown = true; canvas.classList.add('on'); }

    // labels follow their anchors
    for (const k in labelBtns) {
      const b = labelBtns[k]; v3.copy(anchors[k]).project(camera);
      const off = v3.z > 1 || v3.x < -1.05 || v3.x > 1.05 || v3.y < -1.05 || v3.y > 1.1;
      b.classList.toggle('off', off);
      if (!off) { b.style.left = ((v3.x + 1) / 2 * W).toFixed(1) + 'px'; b.style.top = ((1 - v3.y) / 2 * H - 6).toFixed(1) + 'px'; }
    }
  }

  return {
    frame, flyTo,
    zoom(f) { fly.dur = 0; fly.to = null; cur.r = clampR(cur.r * f); idleSince = performance.now(); },
    setMode(m) { modeGoal = m === 'night' ? 1 : 0; if (o.reduce) { modeT = modeGoal; applyMode(modeT); } },
    dispose() { ro.disconnect(); renderer.dispose(); scene.traverse(n => { if (n.geometry) n.geometry.dispose(); }); canvas.remove(); }
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
function prng(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
