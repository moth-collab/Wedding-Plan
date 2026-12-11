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
  garden:   {name:'Ring Garden', th:'สวนวงกลมริมน้ำ', desc:'สนามหญ้าวงกลมริมแม่น้ำ จัดเป็นมุมถ่ายรูป มีซุ้มห่วงดอกไม้ กำแพงดอกไม้ และกรอบรูปทอง ไม่มีโต๊ะนั่ง', facts:['กลางแจ้ง','บูธถ่ายรูป · ไม่มีที่นั่ง']},
  hall:     {name:'Rarin Hall', th:'ห้องจัดเลี้ยงริมน้ำ', desc:'ห้องจัดเลี้ยงหลักชั้นล่าง ประตูกระจกโค้งเปิดออกสู่สวน มองเห็นแม่น้ำเจ้าพระยา', facts:['ในร่ม · ชั้น 1','โต๊ะค็อกเทล 12 ตัว · มุมนั่ง 24 ที่']},
  ballad:   {name:'Ballad Riverside', th:'ห้องกระจกโค้งชั้น 2', desc:'ห้องกระจกโค้งบนชั้นสอง วิวแม่น้ำกว้าง 180 องศา', facts:['ในร่ม · ชั้น 2','ประมาณ 100 คน']},
  rooftop:  {name:'Rooftop', th:'ดาดฟ้า', desc:'ดาดฟ้าส่วนตัว มองเห็นสะพานพระราม 3 และพระราม 9 เหมาะกับช่วงหลังงาน', facts:['กลางแจ้ง · ดาดฟ้า','100–150 คน']},
  moonlight:{name:'Moonlight', th:'ห้องเล็กและคอร์ทบันไดเวียน', desc:'ห้องขนาดเล็กเปิดสู่คอร์ทส่วนตัว ขึ้นด้วยบันไดเวียนจาก Ring Courtyard', facts:['ในร่ม + คอร์ท','นั่ง 50 · แบบแถว 80']}
};
const ZONE_ORDER = ['garden','hall','ballad','rooftop','moonlight'];
const ZONES_EN = {
  garden:   {th:'Riverside lawn', desc:'The circular riverside lawn, set up as our photo garden: a floral hoop, a flower wall and a golden frame. No seating here.', facts:['Outdoor','Photo booths · no seating']},
  hall:     {th:'Riverside ballroom', desc:'The main ground-floor ballroom. Arched glass doors open onto the garden and the Chao Phraya.', facts:['Indoor · level 1','12 cocktail tables · 24 lounge seats']},
  ballad:   {th:'Curved glass room, level 2', desc:'A curved glass room on the second floor with a sweeping 180° river view.', facts:['Indoor · level 2','About 100 guests']},
  rooftop:  {th:'Rooftop', desc:'A private rooftop looking out to the Rama III and Rama IX bridges, made for the after-party.', facts:['Outdoor · rooftop','100–150 guests']},
  moonlight:{th:'Intimate room & spiral-stair courtyard', desc:'A small room opening onto a private courtyard, reached by a spiral stair from the Ring Courtyard.', facts:['Indoor + courtyard','50 seated · 80 theatre']}
};
const STR = {
  th: {wait:'กำลังสร้างภาพสามมิติของสถานที่…', time:'ช่วงเวลา', day:'กลางวัน', night:'ยามค่ำ', zin:'ซูมเข้า', zout:'ซูมออก', reset:'กลับมุมมองเริ่มต้น',
    note:'ภาพจำลอง ไม่ใช่ผังจริง · ลากเพื่อหมุน', noteSel:'ภาพจำลอง · กดเข้าไปเดินชมข้างในได้', noteIn:'แตะพื้นเพื่อเดิน · ลากเพื่อมองรอบ',
    zones:'โซนในสถานที่', used:'ใช้ในงาน', sub:'ริมแม่น้ำเจ้าพระยา', facts:['ตึกโค้ง 3 ชั้น','เปิดรับวิวแม่น้ำ'],
    usedIntro: u => `งานของเราใช้ ${u} เลือกโซนแล้วกด “เข้าไปเดินชม” เพื่อดูในมุมสายตาจริง`, noUse:'เลือกโซนบนภาพหรือด้านล่าง แล้วกด “เข้าไปเดินชม” เพื่อเดินดูในห้อง',
    ourDay:'ในงานของเรา', fail:'อุปกรณ์นี้แสดงภาพสามมิติไม่ได้', fail2:'ดูรายละเอียดแต่ละโซนได้จากปุ่มด้านล่าง',
    enter:'เข้าไปเดินชม', walk:'เริ่มเดินชมสถานที่', exit:'กลับไปด้านนอก',
    ariaOut:'ภาพจำลองสามมิติของสถานที่จัดงาน ตึกโค้งสีขาวสามชั้นโอบสวนวงกลมริมแม่น้ำ ใช้ลูกศรเพื่อหมุนและปุ่มบวกลบเพื่อซูม',
    ariaIn:'ภาพจำลองภายในห้อง แตะพื้นเพื่อเดิน ลากหรือใช้ลูกศรซ้ายขวาเพื่อหันมอง ลูกศรขึ้นลงเพื่อเดินหน้าถอยหลัง'},
  en: {wait:'Building the 3D venue…', time:'Time of day', day:'Day', night:'Night', zin:'Zoom in', zout:'Zoom out', reset:'Reset view',
    note:'Illustration, not to scale · drag to turn', noteSel:'Illustration · step inside to walk around', noteIn:'Tap the floor to walk · drag to look around',
    zones:'Venue spaces', used:'our day', sub:'On the Chao Phraya', facts:['Curved 3-storey building','River views'],
    usedIntro: u => `Our day uses ${u}. Pick a space, then “Walk inside” to see it at eye level.`, noUse:'Pick a space on the model or below, then “Walk inside” to look around.',
    ourDay:'On our day', fail:'This device can’t show the 3D view', fail2:'Tap the spaces below for details.',
    enter:'Walk inside', walk:'Start the walk-through', exit:'Back outside',
    ariaOut:'3D illustration of the venue: a curved white three-storey building around a circular riverside garden. Use the arrow keys to turn and plus or minus to zoom.',
    ariaIn:'Inside view. Tap the floor to walk; drag or use left and right arrows to look around, up and down arrows to walk.'}
};

/* ---------------- styles (injected once, themed from the host page's tokens) ---------------- */
const CSS = `
.v3d{--v3d-acc:var(--sage,#6C8466);--v3d-gold:var(--champ,var(--gold,#B4935A));--v3d-ink:var(--ink,#2C2823);--v3d-ink2:var(--ink-2,#6A6157);--v3d-ink3:var(--ink-3,#6E6559);--v3d-line:var(--hair,var(--line,#E3D9C8));--v3d-card:var(--surface,var(--card,#FFFDF8));display:flex;flex-direction:column;gap:14px;min-width:0}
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
.v3d-lab{position:absolute;left:0;top:0;pointer-events:auto;display:flex;align-items:center;gap:6px;transform:translate(-50%,-100%);font:inherit;font-size:.8rem;line-height:1.2;white-space:nowrap;padding:8px 13px 8px 10px;min-height:36px;border-radius:999px;border:1px solid rgba(255,255,255,.7);background:rgba(255,253,248,.86);color:#2C2823;cursor:pointer;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);box-shadow:0 6px 18px -8px rgba(40,30,15,.45);transition:opacity .25s,background .2s;will-change:transform}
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
.v3d-seg button,.v3d-btn{font:inherit;font-size:.8rem;border:none;background:transparent;color:#4A443C;border-radius:999px;padding:6px 11px;min-height:40px;min-width:40px;justify-content:center;display:inline-flex;align-items:center;gap:6px;cursor:pointer}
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
  .v3d-note{max-width:calc(100% - 162px);line-height:1.35}
}
@media (prefers-reduced-motion: reduce){.v3d-stage,.v3d-stage canvas,.v3d-lab{transition:none}}
.v3d-veil{position:absolute;inset:0;z-index:2;background:radial-gradient(circle at 50% 45%,#FFFDF9,#F2E6DE);opacity:0;pointer-events:none;transition:opacity .38s ease}
.v3d-veil.on{opacity:1}
.v3d-enter{position:absolute;top:12px;left:12px;z-index:3;font:inherit;font-size:.84rem;display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:7px 15px 7px 12px;border:none;border-radius:999px;background:var(--v3d-acc);color:#FFFFFF;cursor:pointer;box-shadow:0 10px 22px -10px rgba(60,30,30,.6)}
.v3d-enter svg{width:17px;height:17px}
.v3d-enter[data-v="enter"]{animation:v3dPop .55s cubic-bezier(.34,1.56,.64,1)}
.v3d-enter[data-v="exit"]{background:rgba(255,253,248,.92);color:#2C2823}
@keyframes v3dPop{from{transform:scale(.6);opacity:0}}
.v3d-spot{pointer-events:none;font-size:.76rem;background:rgba(255,253,248,.93)}
.v3d-spot i{background:var(--v3d-acc)}
.v3d[data-inside="1"] .v3d-stage canvas{cursor:crosshair;touch-action:none}
@media (max-width:440px){.v3d-seg button span{display:none}.v3d-seg button{padding:6px 9px}}
@media (prefers-reduced-motion: reduce){.v3d-veil{transition:none}.v3d-enter{animation:none}}
`;
function injectCSS() {
  if (document.getElementById('v3d-css')) return;
  const s = document.createElement('style'); s.id = 'v3d-css'; s.textContent = CSS; document.head.appendChild(s);
}

const ICO = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  door: '<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M3.5 21h17"/><circle cx="14.6" cy="12.4" r=".9"/>',
  back: '<path d="M14.5 6 8.5 12l6 6"/>'
};
const svg = n => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* ---------------- public factory ---------------- */
export function createVenue(opts = {}) {
  injectCSS();
  const usage = opts.usage || {};
  const sched = (opts.schedule || []).filter(x => x && x.zone);
  const zones = {};
  const en = opts.lang === 'en', L = STR[en ? 'en' : 'th'];
  ZONE_ORDER.forEach(k => { zones[k] = Object.assign({}, ZONES[k], en ? ZONES_EN[k] : {}, (opts.zones || {})[k] || {}); });
  const used = k => !!(usage[k] || sched.some(x => x.zone === k));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let mode = opts.mode === 'night' ? 'night' : 'day';
  let sel = null;

  const el = document.createElement('div');
  el.className = 'v3d'; el.dataset.mode = mode;
  el.innerHTML = `
  <div class="v3d-stage">
    <div class="v3d-wait" aria-hidden="true"><div><svg viewBox="0 0 120 70" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M8 62h104"/><path d="M22 62V34a38 26 0 0 1 76 0v28" /><path d="M34 62V38a26 18 0 0 1 52 0v24" opacity=".6"/><ellipse cx="60" cy="58" rx="16" ry="3" opacity=".5"/></svg><span>${L.wait}</span></div></div>
    <div class="v3d-labels"></div>
    <div class="v3d-tools"><span class="v3d-seg" role="group" aria-label="${L.time}"><button type="button" data-v="day" aria-label="${L.day}" aria-pressed="${mode==='day'}">${svg('sun')}<span>${L.day}</span></button><button type="button" data-v="night" aria-label="${L.night}" aria-pressed="${mode==='night'}">${svg('moon')}<span>${L.night}</span></button></span></div>
    <div class="v3d-zoom"><button type="button" class="v3d-btn" data-v="in" aria-label="${L.zin}">${svg('plus')}</button><button type="button" class="v3d-btn" data-v="out" aria-label="${L.zout}">${svg('minus')}</button><button type="button" class="v3d-btn" data-v="reset" aria-label="${L.reset}">${svg('reset')}</button></div>
    <p class="v3d-note">${L.note}</p>
    <div class="v3d-veil" aria-hidden="true"></div>
    <button type="button" class="v3d-enter" data-v="enter" hidden></button>
  </div>
  <div class="v3d-zones" role="group" aria-label="${L.zones}">${ZONE_ORDER.map(k => `<button type="button" class="v3d-chip ${used(k)?'used':''}" data-z="${k}" aria-pressed="false"><i aria-hidden="true"></i>${esc(zones[k].name)}${used(k)?` <small>${L.used}</small>`:''}</button>`).join('')}</div>
  <div class="v3d-info" aria-live="polite"></div>`;
  const stage = el.querySelector('.v3d-stage');
  const labelsEl = el.querySelector('.v3d-labels');
  const infoEl = el.querySelector('.v3d-info');

  function renderInfo() {
    if (!sel) {
      const u = ZONE_ORDER.filter(used);
      infoEl.innerHTML = `<h3>${esc(opts.venueName || 'RARIN')}<span>${esc(opts.venueSub || L.sub)}</span></h3><div class="v3d-facts">${L.facts.map(f => `<span>${f}</span>`).join('')}</div><p>${u.length ? L.usedIntro(u.map(k => esc(zones[k].name)).join(' · ')) : L.noUse}</p>`;
      return;
    }
    const z = zones[sel];
    const items = sched.filter(x => x.zone === sel);
    infoEl.innerHTML = `<h3>${esc(z.name)}<span>${esc(z.th)}</span></h3><div class="v3d-facts">${(z.facts||[]).map(f => `<span>${esc(f)}</span>`).join('')}</div><p>${esc(z.desc)}</p>${usage[sel] || items.length ? `<div class="v3d-use"><b>${L.ourDay}</b>${usage[sel] ? `<p>${esc(usage[sel])}</p>` : ''}${items.length ? `<ul>${items.map(x => `<li><time>${esc(x.time||'')}</time><span>${esc(x.title||'')}</span></li>`).join('')}</ul>` : ''}</div>` : ''}`;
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

  // First-person walk-through: each zone has an interior you can step into, tap the floor to walk, drag to look.
  let inside = null;
  const enterBtn = el.querySelector('.v3d-enter'), noteEl = el.querySelector('.v3d-note');
  function syncUI() {
    enterBtn.hidden = !E;
    el.dataset.inside = inside ? '1' : '';
    if (!E) return;
    if (inside) { enterBtn.dataset.v = 'exit'; enterBtn.innerHTML = `${svg('back')}<span>${L.exit}</span>`; noteEl.textContent = L.noteIn; }
    else { enterBtn.dataset.v = 'enter'; enterBtn.innerHTML = `${svg('door')}<span>${sel ? L.enter : L.walk}</span>`; noteEl.textContent = sel ? L.noteSel : L.note; }
  }
  function mark() {
    el.querySelectorAll('[data-z]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.z === sel)));
    Object.entries(labelBtns).forEach(([z, b]) => b.classList.toggle('dim', !!sel && z !== sel));
    renderInfo();
  }
  function goIn(k) { if (!E || !zones[k]) return; inside = k; if (sel !== k) { sel = k; mark(); } E.enterRoom(k); syncUI(); if (opts.onSelect) opts.onSelect(sel); }
  function goOut(k) { if (!E || !inside) return; inside = null; E.exitRoom(k || sel || 'overview'); syncUI(); }
  function select(k) {
    if (inside) {   // inside a room: another zone walks you there, the same one takes you back out
      if (k && zones[k] && k !== inside) goIn(k);
      else goOut(inside);
      return;
    }
    sel = (k && zones[k] && sel !== k) ? k : null;   // tapping the selected zone again goes back to the overview
    mark();
    if (E) E.flyTo(sel || 'overview');
    syncUI();
    if (opts.onSelect) opts.onSelect(sel);
  }

  el.addEventListener('click', e => {
    const lab = e.target.closest('.v3d-lab[data-z]');
    if (lab && !inside && E && lab.dataset.z === sel) { goIn(sel); return; }   // tap the chosen label again to walk in
    const z = e.target.closest('[data-z]');
    if (z) { select(z.dataset.z); return; }
    const v = e.target.closest('[data-v]');
    if (!v) return;
    const a = v.dataset.v;
    if (a === 'day' || a === 'night') setMode(a);
    else if (a === 'enter') goIn(sel || 'garden');
    else if (a === 'exit') goOut();
    else if (E && a === 'in') E.zoom(0.8);
    else if (E && a === 'out') E.zoom(1.25);
    else if (a === 'reset') { if (inside && E) E.resetLook(); else { sel = null; select(null); } }
  });
  el.addEventListener('keydown', e => { if (e.key === 'Escape' && inside) { e.preventDefault(); goOut(); } });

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
      E = buildEngine(T, stage, labelBtns, {mode, reduce, en, L});
      stage.querySelector('.v3d-wait').remove();
      if (sel) E.flyTo(sel);
      syncUI();
      if (visible) loop();
    } catch (err) {
      console.warn('venue3d:', err);
      const w = stage.querySelector('.v3d-wait');
      if (w) w.innerHTML = `<div><p>${L.fail}</p><p style="font-size:.8rem">${L.fail2}</p></div>`;
      el.querySelectorAll('.v3d-tools,.v3d-zoom,.v3d-note,.v3d-enter').forEach(n => n.remove());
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
    focus(k) { if (zones[k]) { if (inside) { inside = null; if (E) E.exitRoom(k); syncUI(); } sel = null; select(k); } },
    enter(k) { if (zones[k]) goIn(k); },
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
  canvas.setAttribute('aria-label', o.L.ariaOut);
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
    if (selected) prep(selected);   // build that room quietly so walking in is instant
    idleSince = performance.now();
  }
  let selected = null;

  /* controls: drag to orbit, pinch / ctrl+wheel / buttons to zoom, arrows on keyboard */
  const ptrs = new Map(); let pinch0 = 0, idleSince = performance.now(), dragged = false, dragSum = 0;
  const clampPh = v => Math.min(1.38, Math.max(.32, v));
  const clampR = v => Math.min(110, Math.max(12, v));
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY}); dragged = false; dragSum = 0; fly.dur = 0; if (ptrs.size === 2) pinch0 = dist(); if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (room) {
      if (ptrs.size === 1) { look.yaw += dx * .0052; look.pitch = clampP(look.pitch + dy * .0042); dragSum += Math.abs(dx) + Math.abs(dy); if (dragSum > 6) dragged = true; }
      else if (ptrs.size === 2) { const d = dist(); if (pinch0) look.fov = clampF(look.fov * pinch0 / d); pinch0 = d; dragged = true; }
      look.idle = performance.now(); return;
    }
    if (ptrs.size === 1) { cur.th -= dx * .0075; if (e.pointerType === 'mouse') cur.ph = clampPh(cur.ph - dy * .006); if (Math.abs(dx) + Math.abs(dy) > 2) dragged = true; }
    else if (ptrs.size === 2) { const d = dist(); if (pinch0) cur.r = clampR(cur.r * pinch0 / d); pinch0 = d; dragged = true; }
    idleSince = performance.now();
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; };
  canvas.addEventListener('pointerup', e => { if (room && !dragged && ptrs.size === 1) walkTap(e); if (!dragged && e.pointerType !== 'touch') canvas.focus({preventScroll: true}); up(e); });
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey || document.activeElement === canvas)) return; e.preventDefault(); fly.dur = 0; if (room) { look.fov = clampF(look.fov * (1 + Math.sign(e.deltaY) * .06)); look.idle = performance.now(); return; } cur.r = clampR(cur.r * (1 + Math.sign(e.deltaY) * .08)); idleSince = performance.now(); }, {passive: false});
  canvas.addEventListener('keydown', e => {
    const k = e.key; let used = true; fly.dur = 0;
    if (room) {
      if (k === 'ArrowLeft') look.yaw += .14; else if (k === 'ArrowRight') look.yaw -= .14;
      else if (k === 'ArrowUp' || k === 'w') step(1.3); else if (k === 'ArrowDown' || k === 's') step(-1.3);
      else if (k === '+' || k === '=') look.fov = clampF(look.fov * .9); else if (k === '-') look.fov = clampF(look.fov * 1.1); else used = false;
      if (used) { e.preventDefault(); look.idle = performance.now(); }
      return;
    }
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

    if (Math.abs(modeGoal - modeT) > .001) { modeT += (modeGoal - modeT) * Math.min(1, dt * 3.2); applyMode(modeT); if (room) room.applyMode(modeT); }
    if (room) { roomFrame(now, dt); return; }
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
      if (!off) b.style.transform = `translate3d(${((v3.x + 1) / 2 * W).toFixed(1)}px,${((1 - v3.y) / 2 * H - 6).toFixed(1)}px,0) translate(-50%,-100%)`;
    }
  }


  /* ---------------- interiors: walk inside each room, first person ---------------- */
  // Each zone gets its own small scene, built the first time someone walks in. Same illustrative spirit as the
  // exterior: furniture and proportions are a plausible wedding setup, not the venue's real floor plan.
  const GB = new T.BoxGeometry(1, 1, 1), GC = new T.CylinderGeometry(1, 1, 1, 28), GS = new T.SphereGeometry(1, 14, 10);
  const GI = new T.IcosahedronGeometry(1, 1), GK = new T.ConeGeometry(1, 1, 24, 1, true);
  const GT = new T.TorusGeometry(1, .05, 8, 56, Math.PI), GR = new T.TorusGeometry(1, .04, 8, 48);
  const IM = {
    floorWood: new T.MeshStandardMaterial({color: 0xCDB59A, roughness: .55}),
    floorStone: new T.MeshStandardMaterial({color: 0xEFE8DF, roughness: .35}),
    wallC: new T.MeshStandardMaterial({color: 0xF6EFE8, roughness: .9}),
    wallIn: new T.MeshStandardMaterial({color: 0xF4EEE6, roughness: .9, side: T.DoubleSide}),
    ceil: new T.MeshStandardMaterial({color: 0xFBF8F3, roughness: 1}),
    gold: new T.MeshStandardMaterial({color: 0xC7A46A, roughness: .35, metalness: .7}),
    blush: new T.MeshStandardMaterial({color: 0xEBC9C7, roughness: .85}),
    cocoa: new T.MeshStandardMaterial({color: 0x6E5852, roughness: .7}),
    dance: new T.MeshStandardMaterial({color: 0xEDE2D5, roughness: .2, metalness: .15}),
    carpet: new T.MeshStandardMaterial({color: 0xF1DDD8, roughness: 1}),
    tint: new T.MeshStandardMaterial({color: 0xFFFFFF, roughness: .8}),
    candle: new T.MeshStandardMaterial({color: 0xFFF4DE, emissive: 0xFFB866, emissiveIntensity: .7}),
    crystal: new T.MeshStandardMaterial({color: 0xFFFFFF, roughness: .05, metalness: .3, emissive: 0xFFE9C9, emissiveIntensity: .2}),
    glass: new T.MeshStandardMaterial({color: 0xCFE3E6, roughness: .05, metalness: .1, transparent: true, opacity: .16, side: T.DoubleSide, depthWrite: false})
  };
  const WIRE = new T.LineBasicMaterial({color: 0x5A5146, transparent: true, opacity: .5});
  const FLW = [0xF3D9D6, 0xFFFDF7, 0xE7BDBA, 0xC98F91, 0xF0E2C8], GREENS = [0x6F8D5E, 0x7D9A69, 0x5F7C52, 0x8BA673];
  const three = v => [v, v, v];

  function kit(g) {   // batches every repeated piece into one InstancedMesh per geometry + material
    const L = new Map(), d = new T.Object3D();
    return {
      put(geo, mat, x, y, z, sx, sy, sz, ry = 0, col = null, rx = 0) { const key = geo.uuid + mat.uuid; let e = L.get(key); if (!e) L.set(key, e = {geo, mat, a: []}); e.a.push([x, y, z, sx, sy, sz, ry, col, rx]); },
      done() {
        for (const e of L.values()) {
          const im = new T.InstancedMesh(e.geo, e.mat, e.a.length);
          e.a.forEach((v, i) => { d.position.set(v[0], v[1], v[2]); d.rotation.set(v[8], v[6], 0, 'YXZ'); d.scale.set(v[3], v[4], v[5]); d.updateMatrix(); im.setMatrixAt(i, d.matrix); if (v[7] != null) im.setColorAt(i, new T.Color(v[7])); });
          g.add(im);
        }
        L.clear();
      }
    };
  }
  function flowers(k, x, y, z, n, rad, rnd) {
    for (let i = 0; i < n; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * rad; k.put(GI, M.flower, x + Math.cos(a) * r, y + (rnd() - .3) * rad * .7, z + Math.sin(a) * r, ...three(.055 + rnd() * .05), 0, FLW[i % FLW.length]); }
    for (let i = 0; i < n / 3; i++) { const a = rnd() * Math.PI * 2; k.put(GI, M.leaf, x + Math.cos(a) * rad * .9, y - .05, z + Math.sin(a) * rad * .9, .07, .03, .12, a, GREENS[i % 4]); }
  }
  function chair(k, x, z, face, y0 = 0) {   // face = direction the seated guest looks
    const s = Math.sin(face), c = Math.cos(face);
    k.put(GB, IM.tint, x, y0 + .47, z, .44, .07, .44, face, 0xF6E4E2);
    k.put(GB, IM.gold, x + s * .2, y0 + .82, z + c * .2, .42, .62, .035, face);
    for (const [lx, lz] of [[-.18, -.18], [.18, -.18], [-.18, .18], [.18, .18]]) k.put(GB, IM.gold, x + lx * c + lz * s, y0 + .22, z - lx * s + lz * c, .035, .44, .035, face);
  }
  function roundTable(k, x, z, r, seats, rnd) {
    k.put(GC, M.cloth, x, .38, z, r, .76, r);
    k.put(GC, IM.tint, x, .765, z, r * .55, .012, r * .55, 0, 0xEBC9C7);
    k.put(GC, IM.gold, x, .98, z, .025, .42, .025);
    flowers(k, x, 1.2, z, 16, .22, rnd);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .5; k.put(GC, IM.candle, x + Math.cos(a) * .32, .83, z + Math.sin(a) * .32, .03, .1, .03); }
    for (let i = 0; i < seats; i++) { const a = i / seats * Math.PI * 2 + .2; const cx = x + Math.cos(a) * (r + .45), cz = z + Math.sin(a) * (r + .45); chair(k, cx, cz, Math.atan2(cx - x, cz - z)); }
  }
  function cocktail(k, x, z, rnd, stools) {   // high-top table with a tied-waist cloth
    k.put(GC, M.cloth, x, 1.08, z, .4, .05, .4);
    k.put(GK, M.cloth, x, .79, z, .4, .58, .4, 0, null, Math.PI);
    k.put(GC, M.cloth, x, .36, z, .17, .72, .17);
    k.put(GK, M.cloth, x, .06, z, .3, .12, .3);
    k.put(GR, IM.blush, x, .5, z, .19, .19, .5, 0, null, Math.PI / 2);
    k.put(GC, IM.gold, x, 1.19, z, .045, .14, .045); flowers(k, x, 1.3, z, 7, .09, rnd);
    k.put(GC, IM.candle, x + .2, 1.15, z + .08, .025, .08, .025);
    for (let i = 0; i < stools; i++) { const a = i * 2.4 + rnd(), sx = x + Math.cos(a) * .72, sz = z + Math.sin(a) * .72;
      k.put(GC, IM.gold, sx, .38, sz, .025, .76, .025); k.put(GR, IM.gold, sx, .28, sz, .15, .15, .15, 0, null, Math.PI / 2);
      k.put(GC, IM.tint, sx, .79, sz, .19, .06, .19, 0, 0xF6E4E2); }
  }
  function chandelier(k, x, y, z, r) {
    k.put(GC, IM.gold, x, y + .6, z, .012, 1.2, .012);
    k.put(GR, IM.gold, x, y, z, r, r, r, 0, null, Math.PI / 2);
    k.put(GR, IM.gold, x, y - .28, z, r * .6, r * .6, r * .6, 0, null, Math.PI / 2);
    for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; k.put(GS, M.bulb, x + Math.cos(a) * r, y + .05, z + Math.sin(a) * r, .05, .05, .05); k.put(GI, IM.crystal, x + Math.cos(a + .2) * r * .8, y - .2, z + Math.sin(a + .2) * r * .8, .03, .07, .03); }
  }
  function rstrand(g, k, a, b, sag, n) {   // festoon lights for interiors
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, z = lerp(a[2], b[2], t);
      pts.push(x, y, z); if (i && i < n) { pts.push(x, y, z); k.put(GS, M.bulb, x, y - .05, z, .045, .045, .045); }
    }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.add(new T.LineSegments(lg, WIRE));
  }
  function tree(k, x, z, s, rnd) {
    k.put(GC, M.trunk, x, 1.1 * s, z, .16 * s, 2.2 * s, .16 * s);
    k.put(GI, M.leaf, x, 2.9 * s, z, ...three(1.5 * s * (.8 + rnd() * .4)), rnd() * 3, GREENS[Math.floor(rnd() * 4)]);
  }
  function river(g, k, y, nearZ, rnd) {   // the Chao Phraya, the far bank's skyline and two bridges
    const w = new T.Mesh(new T.PlaneGeometry(700, 360), M.water); w.rotation.x = -Math.PI / 2; w.position.set(0, y, nearZ - 180); g.add(w);
    const bank = new T.Mesh(new T.PlaneGeometry(700, 200), M.ground); bank.rotation.x = -Math.PI / 2; bank.position.set(0, y + .4, nearZ - 270); g.add(bank);
    for (let x = -260; x < 260; x += 5 + rnd() * 7) { const h = 4 + rnd() * rnd() * 40; k.put(GB, M.city, x, y + h / 2, nearZ - 178 - rnd() * 24, 4 + rnd() * 6, h, 4 + rnd() * 6); }
    for (const bx of [-90, 110]) { k.put(GB, M.bridge, bx, y + 9, nearZ - 85, 4, .8, 170); k.put(GB, M.bridge, bx, y + 22, nearZ - 85, 1.4, 44, 1.4); }
  }
  function lounge(k, x, z, rnd) {
    k.put(GC, IM.cocoa, x, .2, z, .38, .4, .38); flowers(k, x, .5, z, 6, .1, rnd);
    for (const s of [-1, 1]) { k.put(GB, IM.tint, x + s * 1.05, .22, z, .7, .44, 1.5, 0, 0xF4EADF); k.put(GB, IM.tint, x + s * 1.35, .55, z, .15, .5, 1.5, 0, 0xEBC9C7); }
  }

  function buildHall(S, k, rnd) {
    const W = 24, D = 18, H = 4.4;
    k.put(GB, IM.floorStone, 0, -.05, 0, W, .1, D); k.put(GB, IM.ceil, 0, H + .05, 0, W, .1, D);
    k.put(GB, IM.wallC, -W / 2 - .05, H / 2, 0, .1, H, D); k.put(GB, IM.wallC, 0, H / 2, -D / 2 - .05, W, H, .1); k.put(GB, IM.wallC, 0, H / 2, D / 2 + .05, W, H, .1);
    const glass = new T.Mesh(new T.PlaneGeometry(D, H), IM.glass); glass.rotation.y = -Math.PI / 2; glass.position.set(W / 2, H / 2, 0); S.add(glass);
    for (let z = -D / 2; z <= D / 2; z += 2) k.put(GB, M.white, W / 2, H / 2, z, .12, H, .12);
    const lawn = new T.Mesh(new T.PlaneGeometry(44, 70), M.lawn); lawn.rotation.x = -Math.PI / 2; lawn.position.set(W / 2 + 22, -.02, 0); S.add(lawn);
    for (let i = 0; i < 14; i++) tree(k, W / 2 + 8 + rnd() * 24, -26 + rnd() * 52, .9 + rnd() * .6, rnd);
    rstrand(S, k, [W / 2 + 2.5, 3.2, -8], [W / 2 + 2.5, 3.2, 8], .6, 16);
    for (const x of [-6.5, 0, 6.5]) k.put(GB, IM.gold, x, H - .01, 0, .05, .02, D - 1);
    // stage, drape and floral arch
    k.put(GB, IM.floorWood, 0, .2, -D / 2 + 1.7, 8, .4, 3.4); k.put(GB, IM.floorWood, 0, .1, -D / 2 + 3.65, 3, .2, .5);
    k.put(GB, IM.blush, 0, 2.2, -D / 2 + .06, 9, 4.4, .05);
    for (let i = 0; i < 18; i++) k.put(GB, IM.tint, -4.25 + i * .5, 2.2, -D / 2 + .11, .07, 4.4, .04, 0, i % 2 ? 0xF2D8D4 : 0xE6C3BE);
    k.put(GT, IM.gold, 0, 2.2, -D / 2 + .45, 1.8, 1.8, 1.8);
    for (const x of [-1.8, 1.8]) k.put(GC, IM.gold, x, 1.3, -D / 2 + .45, .05, 1.8, .05);
    for (let i = 0; i < 22; i++) { const t = i / 21 * Math.PI; flowers(k, Math.cos(t) * 1.8, 2.2 + Math.sin(t) * 1.8, -D / 2 + .5, 5, .26, rnd); }
    flowers(k, -2, .75, -D / 2 + .6, 18, .45, rnd); flowers(k, 2, .75, -D / 2 + .6, 18, .45, rnd);
    k.put(GB, M.cloth, 0, .78, -D / 2 + 2.3, 2.4, .76, .8); flowers(k, 0, 1.25, -D / 2 + 2.55, 18, .32, rnd);
    chair(k, -.55, -D / 2 + 1.55, Math.PI, .4); chair(k, .55, -D / 2 + 1.55, Math.PI, .4);
    // dance floor, aisle, cocktail tables
    k.put(GB, IM.gold, 0, .006, -3.4, 6.7, .012, 5.7); k.put(GB, IM.dance, 0, .012, -3.4, 6.5, .024, 5.5);
    k.put(GB, IM.carpet, 0, .006, 3.4, 1.8, .012, 9.2);
    // about 100 guests: 12 high-top tables (one per 8-10 people) and lounge corners seating ~24 elders
    let ci = 0;
    for (const x of [-8.2, -5.2, 5.2, 8.2]) for (const z of [-4.2, .2, 4.4]) cocktail(k, x + (rnd() - .5) * .4, z + (rnd() - .5) * .4, rnd, ci++ % 3 === 0 ? 2 : 0);
    for (const [x, z] of [[-4.6, 7.1], [4.6, 7.1], [9.6, 7.3], [-9.4, -6.7]]) lounge(k, x, z, rnd);
    // cake table
    k.put(GC, M.cloth, 5.6, .4, -6.7, .55, .8, .55);
    [[.38, .3], [.29, .28], [.2, .26]].reduce((y, [r, h]) => { k.put(GC, M.cloth, 5.6, y + h / 2, -6.7, r, h, r); return y + h; }, .8);
    flowers(k, 5.6, 1.7, -6.7, 9, .14, rnd);
    // bar along the solid wall
    k.put(GB, IM.cocoa, -10.9, .55, 4.8, .9, 1.1, 4.4); k.put(GB, IM.gold, -10.9, 1.13, 4.8, 1.05, .05, 4.5);
    k.put(GB, IM.cocoa, -11.85, 1.9, 4.8, .25, 2.4, 4.4);
    for (let i = 0; i < 20; i++) k.put(GC, IM.tint, -11.65, 1.45 + (i % 2) * .75, 3 + (i >> 1) * .38, .05, .3, .05, 0, [0x7E9C6A, 0xC98F91, 0xE8D3B0, 0x8F7038][i % 4]);
    for (const z of [-6, -2, 1.6]) k.put(GS, M.bulb, -W / 2 + .1, 2.6, z, .09, .14, .09);
    for (const [x, z] of [[0, -3.4], [-6.7, -2.7], [6.7, -2.7], [-6.7, 4.5], [6.7, 4.5]]) chandelier(k, x, H - 1.1, z, .85);
    return {view: {pos: [0, 1.65, 7.7], from: [0, 1.9, 10.4], yaw: 0, pitch: -.04}, box: [-10.6, 11.2, -6.3, 8.4], warm: [[0, 3.2, -3.4], [-6.7, 3.2, 1], [6.7, 3.2, 1]], inside: true,
      spots: [{t: 'เวทีและซุ้มดอกไม้', e: 'Stage & floral arch', p: [0, 1.1, -7.2]}, {t: 'ฟลอร์เต้นรำ', e: 'Dance floor', p: [0, .35, -3.4]}, {t: 'โต๊ะค็อกเทล', e: 'Cocktail tables', p: [-5.2, 1.75, .2]}, {t: 'มุมนั่งผู้ใหญ่', e: 'Lounge seating', p: [4.6, 1.3, 7.1]}, {t: 'บาร์เครื่องดื่ม', e: 'Bar', p: [-10.9, 1.5, 4.8]}, {t: 'โต๊ะเค้ก', e: 'Cake table', p: [5.6, 1.95, -6.7]}, {t: 'วิวสวน', e: 'Garden view', p: [11.6, 2.6, 1.5]}]};
  }
  function buildBallad(S, k, rnd) {
    const R = 7.5, H = 3.8, g0 = Math.PI - 1.95, gl = 3.9;
    k.put(GC, IM.floorWood, 0, -.05, 0, R, .1, R); k.put(GC, IM.ceil, 0, H + .05, 0, R, .1, R);
    const glass = new T.Mesh(new T.CylinderGeometry(R, R, H, 64, 1, true, g0, gl), IM.glass); glass.position.y = H / 2; S.add(glass);
    const wall = new T.Mesh(new T.CylinderGeometry(R, R, H, 48, 1, true, g0 + gl, Math.PI * 2 - gl), IM.wallIn); wall.position.y = H / 2; S.add(wall);
    for (let i = 0; i <= 18; i++) { const a = g0 + gl * i / 18; k.put(GB, M.white, Math.sin(a) * R, H / 2, Math.cos(a) * R, .1, H, .1, a); }
    k.put(GR, IM.gold, 0, H - .04, 0, 4, 4, 4, 0, null, Math.PI / 2);
    river(S, k, -4, -R - 2, rnd);
    for (const [x, z] of [[-3.2, -2.5], [0, -4.2], [3.2, -2.5], [-2.5, .9], [2.5, .9]]) roundTable(k, x, z, .72, 6, rnd);
    k.put(GB, IM.cocoa, 0, .22, 5.7, 3.6, .44, .9); k.put(GB, IM.blush, 0, .52, 5.7, 3.5, .18, .85); k.put(GB, IM.blush, 0, .85, 6.1, 3.5, .6, .2);
    k.put(GC, IM.gold, 0, .22, 4.6, .45, .44, .45); flowers(k, 0, .55, 4.6, 10, .18, rnd);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = 2 + (i % 3) * 1.2, y = H - .9 - (i % 2) * .45; k.put(GC, IM.cocoa, Math.cos(a) * r, (y + H) / 2, Math.sin(a) * r, .006, H - y, .006); k.put(GS, M.bulb, Math.cos(a) * r, y, Math.sin(a) * r, .12, .12, .12); }
    return {view: {pos: [0, 1.65, 4.3], from: [0, 1.85, 6.2], yaw: 0, pitch: -.02}, ring: [0, 0, 6.6], warm: [[0, 3, -2], [0, 3, 3]], inside: true,
      spots: [{t: 'วิวแม่น้ำ 180°', e: '180° river view', p: [0, 2.8, -7.2]}, {t: 'โต๊ะแขก', e: 'Guest tables', p: [0, 1.5, -4.2]}, {t: 'มุมโซฟา', e: 'Lounge corner', p: [0, 1.3, 5.7]}]};
  }
  function buildRooftop(S, k, rnd) {
    const W = 26, D = 16;
    k.put(GB, IM.floorWood, 0, -.1, 0, W, .2, D);
    k.put(GB, IM.glass, 0, .55, -D / 2, W, 1.1, .04); k.put(GB, IM.glass, -W / 2, .55, 0, .04, 1.1, D); k.put(GB, IM.glass, W / 2, .55, 0, .04, 1.1, D);
    k.put(GB, IM.gold, 0, 1.1, -D / 2, W, .04, .06); k.put(GB, IM.gold, -W / 2, 1.1, 0, .06, .04, D); k.put(GB, IM.gold, W / 2, 1.1, 0, .06, .04, D);
    k.put(GB, M.white, 0, 1.4, D / 2, W, 2.8, .2);
    k.put(GB, IM.cocoa, 0, .55, D / 2 - 1.3, 5, 1.1, .8); k.put(GB, IM.gold, 0, 1.12, D / 2 - 1.3, 5.1, .05, .9);
    for (let i = 0; i < 16; i++) k.put(GC, IM.tint, -2.2 + i * .3, 1.95, D / 2 - .25, .05, .3, .05, 0, [0x7E9C6A, 0xC98F91, 0xE8D3B0, 0x8F7038][i % 4]);
    k.put(GB, IM.cocoa, 0, 1.78, D / 2 - .2, 5, .04, .25);
    for (const [x, z] of [[-8, -3.2], [-2.5, -4.7], [3.5, -3.6], [9, -4.6], [-9.3, 2.6], [8.6, 2.3]]) { k.put(GC, M.white, x, 1.25, z, .04, 2.5, .04); k.put(GK, M.umbrella, x, 2.55, z, 1.6, .55, 1.6); lounge(k, x, z, rnd); }
    for (const [x, z] of [[-4.6, .8], [-.6, 1.4], [3.2, .4], [5.2, -1.2], [-6, -6.2], [1, -6.4]]) { k.put(GC, IM.gold, x, .55, z, .035, 1.1, .035); k.put(GC, M.cloth, x, 1.12, z, .34, .04, .34); k.put(GC, IM.candle, x, 1.2, z, .03, .1, .03); }
    for (const x of [-W / 2 + .3, W / 2 - .3]) for (const z of [-D / 2 + .3, -1, D / 2 - 1.5]) k.put(GC, M.white, x, 1.75, z, .05, 3.5, .05);
    rstrand(S, k, [-W / 2 + .3, 3.4, -D / 2 + .3], [W / 2 - .3, 3.4, -1], .55, 24);
    rstrand(S, k, [W / 2 - .3, 3.4, -1], [-W / 2 + .3, 3.4, D / 2 - 1.5], .55, 24);
    rstrand(S, k, [-W / 2 + .3, 3.4, -1], [W / 2 - .3, 3.4, -D / 2 + .3], .55, 24);
    for (let x = -11; x <= 11; x += 2.75) { k.put(GB, M.white, x, .3, -D / 2 + .45, 1.6, .6, .55); for (let j = 0; j < 3; j++) k.put(GI, M.leaf, x - .5 + j * .5, .75, -D / 2 + .45, .32, .3, .3, j, GREENS[(j + (x | 0)) & 3]); }
    river(S, k, -10.5, -D / 2 - 4, rnd);
    return {view: {pos: [0, 1.65, 5.2], from: [0, 1.95, 7.2], yaw: 0, pitch: -.05}, box: [-12.2, 12.2, -7, 6.6], warm: [[0, 2.6, -3], [0, 2.6, 4]], inside: false,
      spots: [{t: 'โซนเลานจ์ใต้ร่ม', e: 'Umbrella lounges', p: [-2.5, 1.3, -4.7]}, {t: 'บาร์ดาดฟ้า', e: 'Rooftop bar', p: [0, 1.6, D / 2 - 1.3]}, {t: 'วิวแม่น้ำและสะพาน', e: 'River & bridges', p: [0, 2.2, -40]}]};
  }
  function buildGarden(S, k, rnd) {
    const lawn = new T.Mesh(new T.CircleGeometry(9, 72), M.lawn); lawn.rotation.x = -Math.PI / 2; S.add(lawn);
    const ring = new T.Mesh(new T.RingGeometry(9, 10.7, 72), M.path); ring.rotation.x = -Math.PI / 2; ring.position.y = .01; S.add(ring);
    const land = new T.Mesh(new T.PlaneGeometry(140, 70), M.ground); land.rotation.x = -Math.PI / 2; land.position.set(0, -.03, 22); S.add(land);
    const t0 = -2.09, tl = 4.19;
    const bw = new T.Mesh(new T.CylinderGeometry(11.2, 11.2, 10, 72, 1, true, t0, tl), IM.wallIn); bw.position.y = 5; S.add(bw);
    for (let f = 0; f < 3; f++) { const gb = new T.Mesh(new T.CylinderGeometry(11.15, 11.15, 2.4, 72, 1, true, t0, tl), M.glass); gb.position.y = f * 3.2 + 1.75; S.add(gb); }
    k.put(GB, M.deck, 0, .05, -12.3, 48, .2, 3.4);
    for (let x = -23; x <= 23; x += 2) k.put(GB, M.white, x, .6, -13.9, .1, 1, .1);
    k.put(GB, M.white, 0, 1.1, -13.9, 46.5, .08, .1);
    river(S, k, -.4, -14.2, rnd);
    // photo garden: no seating, just places to stand and smile
    // 1 · giant floral hoop (the "ring" of Ring Garden) with a rug to stand on
    const hz = -5.2;
    k.put(GR, IM.gold, 0, 2.05, hz, 1.75, 1.75, 3);
    k.put(GB, IM.gold, 0, .04, hz, 1.6, .08, .5);
    for (let i = 0; i < 44; i++) { const t = Math.PI * (.9 + i / 43 * 1.2), w = 1 - Math.abs(i / 43 - .5) * 1.1; flowers(k, Math.cos(t) * 1.75, 2.05 + Math.sin(t) * 1.75, hz, 7, .2 + w * .2, rnd); }
    for (let i = 0; i < 12; i++) { const t = Math.PI * (.12 + i / 11 * .34); flowers(k, Math.cos(t) * 1.75, 2.05 + Math.sin(t) * 1.75, hz, 5, .2, rnd); }
    k.put(GC, IM.tint, 0, .015, hz + 1.6, 1.1, .02, .75, 0, 0xF1DDD8);
    // 2 · flower wall, left
    const fw = [-5.4, -1.6], fa = .75;
    k.put(GB, IM.tint, fw[0], 1.35, fw[1], 3.2, 2.7, .12, fa, 0xF3E6DF);
    for (let i = 0; i < 70; i++) { const u = (i % 10) / 9 - .5, v = Math.floor(i / 10) / 6; const px = fw[0] + Math.cos(fa) * u * 3, pz = fw[1] - Math.sin(fa) * u * 3; k.put(GI, M.flower, px + Math.sin(fa) * .1, .2 + v * 2.4 + (rnd() - .5) * .15, pz + Math.cos(fa) * .1, ...three(.11 + rnd() * .07), 0, FLW[i % FLW.length]); }
    for (const s of [-1, 1]) k.put(GC, IM.gold, fw[0] + Math.cos(fa) * s * 1.6, 1.35, fw[1] - Math.sin(fa) * s * 1.6, .035, 2.7, .035);
    // 3 · golden frame with a blush drape, right
    const gf = [5.4, -1.6], ga = -.75;
    k.put(GB, IM.blush, gf[0], 1.4, gf[1], 2.6, 2.8, .05, ga);
    for (const [u, y, w, h] of [[0, 2.8, 2.5, .12], [0, .08, 2.5, .12], [-1.2, 1.44, .12, 2.8], [1.2, 1.44, .12, 2.8]]) k.put(GB, IM.gold, gf[0] + Math.cos(ga) * u + Math.sin(ga) * .08, y, gf[1] - Math.sin(ga) * u + Math.cos(ga) * .08, w, h, .1, ga);
    flowers(k, gf[0] + Math.cos(ga) * -1.2, 2.75, gf[1] - Math.sin(ga) * -1.2 + .1, 14, .32, rnd);
    flowers(k, gf[0] + Math.cos(ga) * 1.2, .3, gf[1] - Math.sin(ga) * 1.2 + .1, 12, .3, rnd);
    // camera on a tripod and a ring light facing the hoop
    const cz = -1.4;
    for (let i = 0; i < 3; i++) k.put(GC, IM.cocoa, Math.sin(i * 2.09) * .16, .62, cz + Math.cos(i * 2.09) * .16, .016, 1.3, .016, i * 2.09, null, .14);
    k.put(GB, IM.cocoa, 0, 1.33, cz, .22, .15, .13); k.put(GC, IM.cocoa, 0, 1.33, cz - .1, .05, .1, .05, 0, null, Math.PI / 2);
    k.put(GC, IM.cocoa, 1.1, .8, cz + .2, .016, 1.6, .016); k.put(GR, M.bulb, 1.1, 1.65, cz + .2, .3, .3, .6);
    // a little sign easel and lanterns along the path
    k.put(GB, IM.tint, -1.6, 1.1, -.16, .6, .8, .03, .35, 0xFBF7F1); k.put(GB, IM.gold, -1.6, 1.1, -.24, .66, .86, .02, .35); flowers(k, -1.85, 1.45, -.12, 6, .1, rnd);
    for (const s of [-1, 1]) k.put(GC, IM.gold, -1.6 + s * .22, .55, -.1, .015, 1.1, .015, .35, null, s * .12);
    for (let i = 0; i < 8; i++) { const a = -2.6 + i * .74, r = 8.3; k.put(GB, IM.gold, Math.sin(a) * r, .2, Math.cos(a) * r, .2, .4, .2, a); k.put(GC, IM.candle, Math.sin(a) * r, .22, Math.cos(a) * r, .05, .16, .05); }
    for (const z of [-6.5, -3.2, 0, 3.2, 6.5]) { const x = Math.sqrt(10.6 * 10.6 - z * z); rstrand(S, k, [-x, 3.6, z], [x, 3.6, z], .9, 18); }
    for (const x of [-21, -16, 16, 21]) tree(k, x, -10.4, 1, rnd);
    return {view: {pos: [0, 1.65, 6.4], from: [0, 2.3, 9.4], yaw: 0, pitch: .02}, ring: [0, 0, 10.4], warm: [[0, 3.4, -3], [0, 3.4, 3]], inside: false,
      spots: [{t: 'ซุ้มห่วงดอกไม้', e: 'Floral hoop', p: [0, 4.15, -5.2]}, {t: 'กำแพงดอกไม้', e: 'Flower wall', p: [-5.4, 3, -1.6]}, {t: 'กรอบรูปทอง', e: 'Golden frame', p: [5.4, 3.1, -1.6]}, {t: 'ริมแม่น้ำ', e: 'Riverside', p: [6, 1.6, -13]}]};
  }
  function buildMoon(S, k, rnd) {
    const W = 10, D = 7, H = 3.3, cx = -W / 2 - 4.2;
    k.put(GB, IM.floorWood, 0, -.05, 0, W, .1, D); k.put(GB, IM.ceil, 0, H + .05, 0, W, .1, D);
    k.put(GB, IM.wallC, 0, H / 2, D / 2 + .05, W, H, .1); k.put(GB, IM.wallC, 0, H / 2, -D / 2 - .05, W, H, .1); k.put(GB, IM.wallC, W / 2 + .05, H / 2, 0, .1, H, D);
    const glass = new T.Mesh(new T.PlaneGeometry(D, H), IM.glass); glass.rotation.y = Math.PI / 2; glass.position.set(-W / 2, H / 2, 0); S.add(glass);
    for (let z = -D / 2; z <= D / 2 + .01; z += 1.4) k.put(GB, M.white, -W / 2, H / 2, z, .1, H, .1);
    k.put(GB, IM.gold, 0, 1.75, D / 2 - .02, 1.5, 2.1, .03);
    // courtyard with the spiral stair
    const yard = new T.Mesh(new T.CircleGeometry(4, 48), M.path); yard.rotation.x = -Math.PI / 2; yard.position.set(cx, .01, 0); S.add(yard);
    const low = new T.Mesh(new T.CylinderGeometry(4.1, 4.1, 1.1, 48, 1, true), IM.wallIn); low.position.set(cx, .55, 0); S.add(low);
    k.put(GB, M.white, cx - 4.6, 3.2, 0, .3, 6.4, 11); k.put(GB, M.white, cx, 3.2, -5.4, 9.5, 6.4, .3); k.put(GB, M.white, cx, 3.2, 5.4, 9.5, 6.4, .3);
    k.put(GC, M.white, cx, 2.2, 0, .16, 4.4, .16);
    for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 1.8 + .4; k.put(GB, M.white, cx + Math.cos(t) * .85, .18 + i * .17, Math.sin(t) * .85, 1.5, .08, .45, -t); }
    { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 1.8 + .4; pts.push(new T.Vector3(cx + Math.cos(t) * 1.55, 1.1 + i / 40 * 4.1, Math.sin(t) * 1.55)); } S.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, .04, 6), IM.gold)); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2; k.put(GC, M.white, cx + Math.cos(a) * 3.3, .35, Math.sin(a) * 3.3, .35, .7, .35); k.put(GI, M.leaf, cx + Math.cos(a) * 3.3, 1, Math.sin(a) * 3.3, ...three(.55), a, GREENS[i % 4]); }
    rstrand(S, k, [cx - 4.4, 3.6, -5.2], [cx + 3.6, 3.4, 5.2], .6, 14);
    // long dinner table
    k.put(GB, M.cloth, 0, .38, 0, 6.4, .76, 1.2); k.put(GB, IM.tint, 0, .765, 0, 6.2, .01, .4, 0, 0xEBC9C7);
    for (let i = 0; i < 9; i++) flowers(k, -2.8 + i * .7, .9, 0, 7, .16, rnd);
    for (let i = 0; i < 12; i++) k.put(GC, IM.candle, -3 + i * .55, .86, i % 2 ? .27 : -.27, .025, .16, .025);
    for (let i = 0; i < 7; i++) { const x = -2.7 + i * .9; chair(k, x, -1, Math.PI); chair(k, x, 1, 0); }
    for (const x of [-2, 0, 2]) { k.put(GC, IM.cocoa, x, H - .45, 0, .006, .9, .006); k.put(GK, IM.gold, x, H - .95, 0, .32, .26, .32); k.put(GS, M.bulb, x, H - 1.05, 0, .09, .09, .09); }
    return {view: {pos: [3.9, 1.6, 2.5], from: [4.5, 1.8, 3.3], yaw: .95, pitch: -.1}, box: [cx - 3.4, 4.6, -3.1, 3.1], warm: [[0, 2.4, 0], [cx, 2.6, 0]], inside: true,
      spots: [{t: 'โต๊ะยาวแบบดินเนอร์', e: 'Long dinner table', p: [0, 1.4, 0]}, {t: 'คอร์ทบันไดเวียน', e: 'Spiral-stair courtyard', p: [cx, 4.6, 0]}]};
  }
  function roomLights(S, warm, inside) {
    const hemi = new T.HemisphereLight(0xFFFFFF, 0xD8C6B6, 1), sun = new T.DirectionalLight(0xFFF2DE, 1.5); sun.position.set(-20, 30, 12); S.add(hemi, sun);
    const pts = warm.map(p => { const l = new T.PointLight(0xFFC98A, 0, 18, 1.5); l.position.set(p[0], p[1], p[2]); S.add(l); return l; });
    const skyD = new T.Color(0xDCE7E6), skyN = new T.Color(0x1F2436), bg = new T.Color();
    S.background = bg; S.fog = new T.Fog(0xDCE7E6, 80, 430);
    return m => {
      bg.copy(skyD).lerp(skyN, m); S.fog.color.copy(bg);
      hemi.intensity = lerp(inside ? 1.15 : 1.3, inside ? .45 : .3, m); hemi.groundColor.setHex(m > .5 ? 0x3A302C : 0xD8C6B6);
      sun.intensity = lerp(1.7, .12, m); pts.forEach(l => l.intensity = lerp(inside ? 3.5 : 0, inside ? 11 : 14, m));
    };
  }
  const walkMark = new T.Mesh(new T.RingGeometry(.2, .3, 40), new T.MeshBasicMaterial({color: 0xFFFFFF, transparent: true, opacity: 0, depthWrite: false}));
  walkMark.rotation.x = -Math.PI / 2;
  function buildRoom(zone) {
    const S = new T.Scene(), K = kit(S), rnd = prng(zone.length * 13 + 5);
    const make = {hall: buildHall, ballad: buildBallad, rooftop: buildRooftop, moonlight: buildMoon}[zone] || buildGarden;
    const spec = make(S, K, rnd); K.done();
    return {scene: S, view: spec.view, box: spec.box, ring: spec.ring, spots: spec.spots, applyMode: roomLights(S, spec.warm, spec.inside)};
  }

  const rooms = {}, rcam = new T.PerspectiveCamera(62, 1.6, .1, 900);
  const look = {yaw: 0, pitch: 0, cy: 0, cp: 0, fov: 62, t0: 0, idle: 0, x: 0, z: 0, gx: 0, gz: 0, vx: 0, vz: 0, bob: 0};
  const clampP = v => Math.min(.5, Math.max(-.6, v)), clampF = v => Math.min(78, Math.max(28, v));
  const labelsEl = stage.querySelector('.v3d-labels'), veil = stage.querySelector('.v3d-veil');
  const floorPlane = new T.Plane(new T.Vector3(0, 1, 0), 0), ray = new T.Raycaster(), hit = new T.Vector3(), ndc = new T.Vector2();
  let room = null, swapT = 0, swapSeq = 0, spotEls = [];
  const idle = window.requestIdleCallback ? f => requestIdleCallback(f, {timeout: 1500}) : f => setTimeout(f, 400);
  function prep(zone) { if (!ZONE_ORDER.includes(zone) || rooms[zone]) return; idle(() => { if (!rooms[zone]) rooms[zone] = buildRoom(zone); }); }
  function fence(x, z) {   // keep the walker inside the room
    if (room.ring) {
      const [rx, rz, rr] = room.ring, dx = x - rx, dz = z - rz, d = Math.hypot(dx, dz);
      if (d > rr) { x = rx + dx / d * rr; z = rz + dz / d * rr; }
    }
    if (room.box) { const b = room.box; x = Math.min(b[1], Math.max(b[0], x)); z = Math.min(b[3], Math.max(b[2], z)); }
    return [x, z];
  }
  function goal(x, z) { [look.gx, look.gz] = fence(x, z); walkMark.position.set(look.gx, .035, look.gz); walkMark.material.opacity = .95; look.idle = performance.now(); }
  function walkTap(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, rcam);
    if (!ray.ray.intersectPlane(floorPlane, hit)) return;
    const dx = hit.x - look.x, dz = hit.z - look.z, d = Math.hypot(dx, dz);
    if (d < .3) return;
    const max = 9, f = d > max ? max / d : 1;   // a tap on the horizon walks you a good way, not into the river
    goal(look.x + dx * f, look.z + dz * f);
  }
  function step(n) { goal(look.gx - Math.sin(look.yaw) * n, look.gz - Math.cos(look.yaw) * n); }
  function setSpots(list) {
    spotEls.forEach(s => s.el.remove());
    spotEls = list.map(s => { const b = document.createElement('span'); b.className = 'v3d-lab v3d-spot off'; b.innerHTML = `<i aria-hidden="true"></i>${esc(o.en ? s.e : s.t)}`; labelsEl.appendChild(b); return {el: b, off: true, p: new T.Vector3(s.p[0], s.p[1], s.p[2])}; });
  }
  // Fade to a veil, swap scenes behind it, and only lift it once the new room's shaders are compiled (no first-frame hitch).
  function veilSwap(fn) {
    clearTimeout(swapT); const seq = ++swapSeq;
    if (o.reduce || !veil) { Promise.resolve(fn(seq)).catch(() => {}); return; }
    veil.classList.add('on');
    swapT = setTimeout(async () => {
      try { await fn(seq); } catch (e) { console.warn('venue3d:', e); }
      if (seq === swapSeq) requestAnimationFrame(() => requestAnimationFrame(() => veil.classList.remove('on')));
    }, 380);
  }
  function enterRoom(zone) {
    veilSwap(async seq => {
      const r = rooms[zone] || (rooms[zone] = buildRoom(zone));
      r.applyMode(modeT); r.scene.add(walkMark);
      if (!r.ready) { try { if (renderer.compileAsync) await renderer.compileAsync(r.scene, rcam); } catch (e) {} r.ready = true; }
      if (seq !== swapSeq) return;
      room = r; walkMark.material.opacity = 0;
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); renderer.setSize(W, H, false);   // interiors are fill-heavy; keep phones at 60fps
      const v = room.view;
      look.yaw = look.cy = v.yaw; look.pitch = look.cp = v.pitch; look.fov = 62; look.t0 = performance.now(); look.idle = look.t0;
      look.x = look.gx = v.pos[0]; look.z = look.gz = v.pos[2]; look.vx = look.vz = 0; look.bob = 0;
      setSpots(room.spots);
      for (const z in labelBtns) labelBtns[z].classList.add('off');
      canvas.setAttribute('aria-label', o.L.ariaIn);
    });
  }
  function exitRoom(zone) {
    veilSwap(() => {
      room = null; setSpots([]);
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
      const v = VIEWS[zone] || VIEWS.overview;
      cur.t.set(v.t[0], v.t[1], v.t[2]); cur.th = v.th; cur.ph = v.ph; cur.r = v.r * .45;   // start close, then pull back out
      flyTo(zone);
      canvas.setAttribute('aria-label', o.L.ariaOut);
    });
  }
  function roomFrame(now, dt) {
    const v = room.view, k = o.reduce ? 1 : Math.min(1, (now - look.t0) / 1700), e = .5 - .5 * Math.cos(Math.PI * k);   // gentle in and out
    // walking: steer toward the tapped spot, ease into a stroll and slow down on arrival
    const wx = look.gx - look.x, wz = look.gz - look.z, wd = Math.hypot(wx, wz);
    const vmax = Math.min(2.2, wd * 1.7), tvx = wd > .004 ? wx / wd * vmax : 0, tvz = wd > .004 ? wz / wd * vmax : 0;
    const acc = o.reduce ? 1 : 1 - Math.exp(-dt * 4.5);
    look.vx += (tvx - look.vx) * acc; look.vz += (tvz - look.vz) * acc;
    look.x += look.vx * dt; look.z += look.vz * dt;
    const speed = Math.hypot(look.vx, look.vz);
    if (!o.reduce) look.bob += speed * dt * 6.2;
    if (speed > .5 && wd > .8 && !ptrs.size) {   // turn softly toward where you're heading
      let d = Math.atan2(-look.vx, -look.vz) - look.yaw;
      while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2;
      if (Math.abs(d) < 1.2) look.yaw += d * Math.min(1, dt * 1.1);
    } else if (!o.reduce && k >= 1 && speed < .05 && now - look.idle > 6000 && !ptrs.size) look.yaw += dt * .035;   // slow look-around when idle
    // the view glides after the finger instead of snapping to every pointer event
    const g = o.reduce ? 1 : 1 - Math.exp(-dt * 11);
    look.cy += (look.yaw - look.cy) * g; look.cp += (look.pitch - look.cp) * g;
    walkMark.material.opacity = Math.max(0, walkMark.material.opacity - dt * (wd > .05 ? .3 : 1.8));
    const bob = Math.sin(look.bob) * .014 * Math.min(1, speed / 1.2);
    rcam.position.set(lerp(v.from[0], look.x, e), lerp(v.from[1], v.pos[1], e) + bob, lerp(v.from[2], look.z, e));
    rcam.rotation.set(look.cp, look.cy + (1 - e) * .35, 0, 'YXZ');
    const want = Math.min(88, look.fov * (W / H < 1 ? 1.28 : 1));
    rcam.aspect = W / H; rcam.fov += (want - rcam.fov) * Math.min(1, dt * 8); rcam.updateProjectionMatrix();
    renderer.render(room.scene, rcam);
    for (const sp of spotEls) {
      v3.copy(sp.p).project(rcam);
      const off = v3.z > 1 || v3.x < -1.02 || v3.x > 1.02 || v3.y < -1.05 || v3.y > 1.08;
      if (off !== sp.off) { sp.off = off; sp.el.classList.toggle('off', off); }
      if (!off) sp.el.style.transform = `translate3d(${((v3.x + 1) / 2 * W).toFixed(1)}px,${((1 - v3.y) / 2 * H - 6).toFixed(1)}px,0) translate(-50%,-100%)`;
    }
  }

  return {
    frame, flyTo,
    zoom(f) { if (room) { look.fov = clampF(look.fov * f); look.idle = performance.now(); return; } fly.dur = 0; fly.to = null; cur.r = clampR(cur.r * f); idleSince = performance.now(); },
    setMode(m) { modeGoal = m === 'night' ? 1 : 0; if (o.reduce) { modeT = modeGoal; applyMode(modeT); if (room) room.applyMode(modeT); } },
    enterRoom, exitRoom,
    resetLook() { if (!room) return; look.yaw = room.view.yaw; look.pitch = room.view.pitch; look.fov = 62; look.gx = room.view.pos[0]; look.gz = room.view.pos[2]; look.idle = performance.now(); },
    dispose() { ro.disconnect(); clearTimeout(swapT); renderer.dispose(); [scene, ...Object.values(rooms).map(r => r.scene)].forEach(sc => sc.traverse(n => { if (n.geometry) n.geometry.dispose(); })); canvas.remove(); }
  };
}
const lerp = (a, b, t) => a + (b - a) * t;
function prng(seed) { let s = seed * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
