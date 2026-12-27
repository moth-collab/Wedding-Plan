/*
 * venue3d.js — interactive 3D venue model shared by the app (vendors view) and the guest page (rsvp/).
 *
 * The model is an illustrative, not-to-scale interpretation of RARIN (riverside, Chao Phraya):
 * a curved white three-storey building wrapping the circular Ring Garden, a curved-glass riverside
 * room on level 2, a rooftop, and a private courtyard with a spiral stair. Positions of rooms are
 * approximations from the venue's public descriptions, so the UI always says "ภาพจำลอง".
 * Shapes, textures, people, sky and effects come from venue3d-kit.js.
 *
 * Usage (ES module, loaded with dynamic import from classic scripts):
 *   const {createVenue} = await import('./venue3d.js');
 *   const v = createVenue({usage:{garden:'…'}, schedule:[{time,title,zone}], mode:'day'|'dusk'|'night', names:['A','B'], date:'27 October 2027'});
 *   host.appendChild(v.el);          // v.el can be moved between parents without losing the WebGL context
 *   v.focus('garden'); v.setMode('dusk'); v.destroy();
 */
import {createKit, lerp, prng} from './venue3d-kit.js';
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';
// The couple's own finished pictures of the hall. Each one says where its camera stood, so the 3D view can line up with it and take over without a jump:
// at = [x, eye height, z], pitch, fov = the picture's upright angle, ar = its shape.
const STILL = {
  hall: {src: new URL('./assets/venue-hall.webp', import.meta.url).href, ar: 1344 / 756, at: [0, 1.67, 6.78], pitch: -.026, fov: 45.8, ms: 3800},
  stage: {src: new URL('./assets/venue-stage.webp', import.meta.url).href, ar: 1152 / 863, at: [0, 1.63, -2.41], pitch: .039, fov: 65.1, ms: 5200}
}, PUSH = .06, PUSH_MS = 9000;   // the picture comes closer by this much while it is on
const ART = n => new URL('./rsvp/img/deco/' + n, import.meta.url).href;
const D = Math.PI / 180, TAU = Math.PI * 2;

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
const MODES = ['day', 'dusk', 'night'];
const STR = {
  th: {wait:'กำลังจัดสถานที่ให้คุณ…', time:'ช่วงเวลา', day:'กลางวัน', dusk:'เย็น', night:'ค่ำ', zin:'ซูมเข้า', zout:'ซูมออก', reset:'กลับมุมมองเริ่มต้น',
    still:'ดูภาพบรรยากาศ', stillOff:'ปิดภาพบรรยากาศ', stillNote:'ภาพจำลองบรรยากาศงาน · แตะเพื่อเดินชม', note:'ลากเพื่อหมุน · แตะชื่อโซนเพื่อดูใกล้ๆ', noteSel:'กด “เข้าไปเดินชม” เพื่อดูข้างใน', noteIn:'แตะพื้นเพื่อเดิน · ลากเพื่อมองรอบ',
    zones:'โซนในสถานที่', used:'ใช้ในงาน', sub:'ริมแม่น้ำเจ้าพระยา', facts:['ตึกโค้ง 3 ชั้น','เปิดรับวิวแม่น้ำ'], sim:'ภาพจำลอง ไม่ใช่ผังหรือการตกแต่งจริง',
    usedIntro: u => `งานของเราใช้ ${u} เลือกโซนแล้วกด “เข้าไปเดินชม” เพื่อดูในมุมสายตาจริง`, noUse:'เลือกโซนบนภาพหรือด้านล่าง แล้วกด “เข้าไปเดินชม” เพื่อเดินดูในห้อง',
    ourDay:'ในงานของเรา', fail:'อุปกรณ์นี้แสดงภาพสามมิติไม่ได้', fail2:'ดูรายละเอียดแต่ละโซนได้จากปุ่มด้านล่าง',
    enter:'เข้าไปเดินชม', walk:'เดินชมสถานที่', exit:'กลับไปด้านนอก', full:'เต็มจอ', unfull:'ออกจากเต็มจอ', photo:'ถ่ายรูปมุมนี้', tour:'พาเดินชม', stop:'หยุดพาชม', snd:'เปิดเสียง', sndOff:'ปิดเสียง', sndOn:'เปิดเสียงแล้ว ลองกดปุ่มสีทองดู',
    magic:{out:'จุดพลุ', garden:'โปรยกุหลาบ', hall:'เพลงแรก', ballad:'ดูพลุริมน้ำ', rooftop:'ปล่อยโคมลอย', moonlight:'จุดเทียน'},
    cat: n => `ตามหาแมวส้ม เจอแล้ว ${n} จาก 5`, catHint:'แมวส้มแอบอยู่ห้องละที่ เจอแล้วแตะตัวแมวได้เลย', catGot: n => `เจอแมวส้มแล้ว ${n} จาก 5`, catAll:'เจอครบทุกห้องแล้ว เก่งมาก!', catOld:'ตัวนี้เจอแล้ว ลองหาห้องอื่นดู', coupleTap:'ขอบคุณที่มาร่วมงานของเรานะ',
    save:'บันทึกรูป', share:'แชร์รูป', again:'ถ่ายใหม่', close:'ปิด', shot:'รูปจากสถานที่จำลอง', at:'ที่', saved:'บันทึกรูปแล้ว', tourEnd:'ชมครบทุกโซนแล้ว',
    ariaOut:'ภาพจำลองสามมิติของสถานที่จัดงาน ตึกโค้งสีขาวสามชั้นโอบสวนวงกลมริมแม่น้ำ ใช้ลูกศรเพื่อหมุนและปุ่มบวกลบเพื่อซูม',
    ariaIn:'ภาพจำลองภายในห้อง แตะพื้นเพื่อเดิน ลากหรือใช้ลูกศรซ้ายขวาเพื่อหันมอง ลูกศรขึ้นลงเพื่อเดินหน้าถอยหลัง'},
  en: {wait:'Setting the scene for you…', time:'Time of day', day:'Day', dusk:'Dusk', night:'Night', zin:'Zoom in', zout:'Zoom out', reset:'Reset view',
    still:'See the finished look', stillOff:'Close the picture', stillNote:'An artist’s impression · tap to walk around', note:'Drag to turn · tap a space to look closer', noteSel:'Tap “Walk inside” to step in', noteIn:'Tap the floor to walk · drag to look around',
    zones:'Venue spaces', used:'our day', sub:'On the Chao Phraya', facts:['Curved 3-storey building','River views'], sim:'An illustration, not the real floor plan or decoration',
    usedIntro: u => `Our day uses ${u}. Pick a space, then “Walk inside” to see it at eye level.`, noUse:'Pick a space on the model or below, then “Walk inside” to look around.',
    ourDay:'On our day', fail:'This device can’t show the 3D view', fail2:'Tap the spaces below for details.',
    enter:'Walk inside', walk:'Step inside', exit:'Back outside', full:'Full screen', unfull:'Leave full screen', photo:'Take a photo here', tour:'Show me around', stop:'Stop the tour', snd:'Turn sound on', sndOff:'Turn sound off', sndOn:'Sound is on. Try the gold button',
    magic:{out:'Fireworks', garden:'Rose petals', hall:'First dance', ballad:'Fireworks', rooftop:'Sky lanterns', moonlight:'Candlelight'},
    cat: n => `Find the orange cat: ${n} of 5 found`, catHint:'The orange cat hides once in every space. Tap it when you spot it.', catGot: n => `You found the cat: ${n} of 5`, catAll:'You found it in every space. Well done!', catOld:'You already found this one. Try another space.', coupleTap:'Thank you for being part of our day',
    save:'Save photo', share:'Share photo', again:'Retake', close:'Close', shot:'A photo from the 3D venue', at:'at', saved:'Photo saved', tourEnd:'That’s every space',
    ariaOut:'3D illustration of the venue: a curved white three-storey building around a circular riverside garden. Use the arrow keys to turn and plus or minus to zoom.',
    ariaIn:'Inside view. Tap the floor to walk; drag or use left and right arrows to look around, up and down arrows to walk.'}
};

/* ---------------- styles (injected once, themed from the host page's tokens) ---------------- */
const CSS = `
.v3d{--v3d-acc:var(--burgundy,var(--sage,#7D2638));--v3d-gold:var(--champ,var(--gold,#C7A46A));--v3d-ink:var(--ink,#39252A);--v3d-ink2:var(--ink-2,#64504C);--v3d-ink3:var(--ink-3,#7A635E);--v3d-line:var(--hair,var(--line,#E4D3C5));--v3d-card:var(--surface,var(--card,#FFFDFC));--v3d-glass:rgba(255,251,247,.9);--v3d-ease:cubic-bezier(.22,1,.36,1);display:flex;flex-direction:column;gap:14px;min-width:0}
.v3d [hidden]{display:none!important}
.v3d-hold{min-width:0}
.v3d-stage{position:relative;aspect-ratio:16/10;min-height:300px;width:100%;border-radius:24px;overflow:hidden;isolation:isolate;background:linear-gradient(180deg,#A9CBDD 0%,#DCE7E6 48%,#F6EDE2 100%);box-shadow:0 1px 1px rgba(70,35,30,.05),0 22px 44px -26px rgba(80,25,35,.5);color:#39252A}
.v3d[data-mode="dusk"] .v3d-stage{background:linear-gradient(180deg,#6A6496 0%,#E59A8B 52%,#FBD3A8 100%)}
.v3d[data-mode="night"] .v3d-stage{background:linear-gradient(180deg,#0B1026 0%,#1B2447 50%,#3B3F63 100%)}
.v3d-stage::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px rgba(199,164,106,.4);pointer-events:none;z-index:4}
.v3d-stage canvas.v3d-gl{position:absolute;inset:0;width:100%!important;height:100%!important;display:block;touch-action:pan-y;cursor:grab;opacity:0;transition:opacity 1.1s ease;outline:none}
.v3d-stage canvas.v3d-gl.on{opacity:1}
.v3d-stage canvas.v3d-gl:active{cursor:grabbing}
.v3d-stage:has(canvas.v3d-gl:focus-visible){box-shadow:0 0 0 3px var(--v3d-acc),0 22px 44px -26px rgba(80,25,35,.5)}
.v3d-wait{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#4A343A;font-size:.92rem;padding:20px;z-index:1;transition:opacity .7s ease}
.v3d-wait.bye{opacity:0;pointer-events:none}
.v3d-wait svg{width:150px;height:88px;color:var(--v3d-acc);margin:0 auto 12px;display:block}
.v3d-wait path,.v3d-wait ellipse{stroke-dasharray:1;stroke-dashoffset:1;animation:v3dDraw 2.6s var(--v3d-ease) infinite alternate}
.v3d-wait path:nth-child(2){animation-delay:.15s}.v3d-wait path:nth-child(3){animation-delay:.3s}.v3d-wait ellipse{animation-delay:.45s}
@keyframes v3dDraw{to{stroke-dashoffset:0}}
.v3d-labels{position:absolute;inset:0;pointer-events:none;z-index:2;overflow:hidden}
.v3d-lab{position:absolute;left:0;top:0;pointer-events:auto;display:flex;align-items:center;gap:7px;transform:translate(-50%,-100%);font:inherit;font-size:.82rem;line-height:1.25;white-space:nowrap;padding:8px 13px 8px 11px;min-height:36px;border-radius:999px;border:1px solid rgba(199,164,106,.55);background:var(--v3d-glass);color:#39252A;cursor:pointer;box-shadow:0 8px 20px -10px rgba(60,20,28,.6);transition:opacity .3s,background .25s,color .25s;will-change:transform}
.v3d-lab::after{content:"";position:absolute;left:50%;bottom:-9px;width:1px;height:9px;background:linear-gradient(rgba(199,164,106,.95),rgba(199,164,106,0))}
.v3d-lab i{width:8px;height:8px;border-radius:50%;background:var(--v3d-gold);flex:none}
.v3d-lab.used i{background:var(--v3d-acc)}
.v3d-lab:hover{background:#FFFDFC}
.v3d-lab[aria-pressed="true"]{background:#7D2638;color:#FFF8F4;border-color:#7D2638}
.v3d-lab[aria-pressed="true"] i{background:#E3C68C}
.v3d-lab.dim{opacity:.62}
.v3d-lab.off,.v3d-lab.hid{opacity:0;pointer-events:none}
.v3d-lab:focus-visible{outline:2px solid var(--v3d-acc);outline-offset:2px}
.v3d-spot{font-size:.78rem;padding:7px 12px 7px 10px}
.v3d-spot i{background:var(--v3d-acc)}
.v3d-tools{position:absolute;top:12px;right:12px;z-index:3;display:flex;flex-direction:column;gap:8px;align-items:flex-end}
.v3d-seg,.v3d-col{display:inline-flex;padding:3px;border-radius:999px;background:var(--v3d-glass);box-shadow:0 6px 18px -8px rgba(60,20,28,.55)}
.v3d-col{flex-direction:column}
.v3d-seg{position:relative}
.v3d-seg::before{content:"";position:absolute;z-index:0;top:3px;bottom:3px;left:0;width:var(--w,0);transform:translateX(var(--x,0));border-radius:999px;background:#7D2638;transition:transform .5s var(--v3d-ease),width .5s var(--v3d-ease)}
.v3d-seg button,.v3d-col button{position:relative;z-index:1;font:inherit;font-size:.82rem;line-height:1.2;border:none;background:transparent;color:#4A343A;border-radius:999px;padding:6px 12px;min-height:40px;min-width:40px;justify-content:center;display:inline-flex;align-items:center;gap:6px;cursor:pointer;transition:color .3s,background .2s}
.v3d-col button{padding:6px}
.v3d-seg button[aria-pressed="true"]{color:#FFF8F4}
.v3d-col button:hover{background:rgba(125,38,56,.1)}
.v3d-stage svg.ic{width:17px;height:17px;flex:none}
.v3d-stage button:focus-visible{outline:2px solid #7D2638;outline-offset:2px}
.v3d-enter{position:absolute;top:12px;left:12px;z-index:3;font:inherit;font-size:.88rem;display:inline-flex;align-items:center;gap:8px;min-height:46px;padding:8px 17px 8px 14px;border:none;border-radius:999px;background:#7D2638;color:#FFF8F4;cursor:pointer;box-shadow:0 12px 24px -12px rgba(60,10,22,.85);transition:background .2s,transform .2s}
.v3d-enter:hover{background:#5B1725}
.v3d-enter:active,.v3d-act:active{transform:scale(.96)}
.v3d-enter[data-v="enter"]{animation:v3dIn .6s var(--v3d-ease)}
.v3d-enter[data-v="exit"]{background:var(--v3d-glass);color:#39252A}
@keyframes v3dIn{from{transform:translateY(-10px);opacity:0}}
.v3d-cat{position:absolute;top:66px;left:12px;z-index:3;font:inherit;font-size:.82rem;font-variant-numeric:lining-nums tabular-nums;display:inline-flex;align-items:center;gap:7px;min-height:40px;padding:6px 13px 6px 10px;border:none;border-radius:999px;background:var(--v3d-glass);color:#39252A;cursor:pointer;box-shadow:0 6px 18px -8px rgba(60,20,28,.55)}
.v3d-cat svg{width:20px;height:20px;color:#C46F1E}
.v3d-cat.got svg{animation:v3dHop .7s var(--v3d-ease) 2}
@keyframes v3dHop{40%{transform:translateY(-7px) rotate(-12deg)}}
.v3d-acts{position:absolute;left:12px;right:12px;bottom:12px;z-index:3;display:flex;gap:8px;align-items:center;pointer-events:none}
.v3d-act{pointer-events:auto;font:inherit;font-size:.86rem;line-height:1.2;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;min-width:46px;padding:8px 13px;border:none;border-radius:999px;background:var(--v3d-glass);color:#39252A;cursor:pointer;box-shadow:0 8px 20px -10px rgba(60,20,28,.6);transition:background .2s,color .2s,transform .2s}
.v3d-act:hover{background:#FFFDFC}
@media (max-width:360px){.v3d-acts{gap:6px}.v3d-act{min-width:44px;padding:8px 10px}.v3d-act.main{gap:5px;padding:8px 10px 8px 8px}}
.v3d-act.on{color:#7D2638;box-shadow:inset 0 0 0 1.5px #C7A46A,0 8px 18px -10px rgba(60,20,28,.55)}
.v3d-act.main{padding:8px 17px 8px 14px;border:1px solid rgba(199,164,106,.8)}
.v3d-act.main svg{color:#9A7434}
.v3d-act.main.go{background:#7D2638;color:#FFF8F4}
.v3d-act.main.go svg{color:#E3C68C;animation:v3dTw 1.3s ease-in-out infinite alternate}
@keyframes v3dTw{to{transform:rotate(24deg) scale(1.2)}}
.v3d-act[aria-pressed="true"]{background:#7D2638;color:#FFF8F4}
.v3d-note{position:absolute;left:50%;bottom:68px;z-index:3;margin:0;font-size:.82rem;line-height:1.4;color:#39252A;background:var(--v3d-glass);padding:6px 14px;border-radius:999px;max-width:calc(100% - 28px);width:max-content;text-align:center;transform:translateX(-50%);opacity:0;transition:opacity .5s ease;pointer-events:none}
.v3d-note.on{opacity:1}
.v3d-note.say{background:#7D2638;color:#FFF8F4}
.v3d-veil{position:absolute;inset:0;z-index:2;background:radial-gradient(circle at 50% 45%,#FFFDF9,#F2E0DA);opacity:0;pointer-events:none;transition:opacity .38s ease}
.v3d-veil.on{opacity:1}
.v3d-still{position:absolute;inset:0;z-index:2;overflow:hidden;opacity:0;pointer-events:none;cursor:pointer;touch-action:pan-y;transition:opacity 1.5s ease}
.v3d-labels{transition:opacity .6s ease 1.1s}
.v3d-labels.away{opacity:0;visibility:hidden;transition:opacity .3s ease,visibility 0s .3s}
.v3d-still.on{opacity:1;pointer-events:auto;transition-duration:.7s}
.v3d-still img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;-webkit-user-drag:none;user-select:none;transition:filter .8s ease}
.v3d[data-mode="dusk"] .v3d-still img{filter:brightness(.98) sepia(.1) saturate(1.1)}
.v3d[data-mode="night"] .v3d-still img{filter:brightness(.94) sepia(.18) saturate(1.2)}
.v3d-col button[aria-pressed="true"]{background:#7D2638;color:#FFF8F4}
.v3d-flash{position:absolute;inset:0;z-index:5;background:#fff;opacity:0;pointer-events:none}
.v3d-flash.on{animation:v3dFlash .6s ease-out}
@keyframes v3dFlash{0%{opacity:1}100%{opacity:0}}
.v3d-shot{position:absolute;inset:0;z-index:6;display:grid;place-items:center;align-content:center;gap:12px;padding:12px;background:rgba(40,12,20,.62);animation:v3dFade .35s ease}
.v3d-shot canvas{max-width:min(86%,420px);max-height:calc(100% - 66px);width:auto;height:auto;min-height:0;border-radius:3px;box-shadow:0 26px 50px -18px rgba(0,0,0,.7);transform:rotate(-2deg);animation:v3dPrint .9s var(--v3d-ease) backwards,v3dDev 2.6s ease-out}
.v3d-shot div{display:flex;gap:8px;flex-wrap:wrap;justify-content:center}
@keyframes v3dFade{from{opacity:0}}
@keyframes v3dPrint{from{transform:translateY(60%) rotate(5deg) scale(.7);opacity:0}}
@keyframes v3dDev{0%,20%{filter:brightness(1.7) saturate(.1) contrast(.6)}100%{filter:none}}
.v3d-zones{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;padding:2px}
.v3d-zones::-webkit-scrollbar{display:none}
.v3d-chip{flex:none;font:inherit;font-size:.88rem;display:inline-flex;align-items:center;gap:8px;padding:8px 15px;min-height:44px;border-radius:999px;border:1px solid var(--v3d-line);background:var(--v3d-card);color:var(--v3d-ink);cursor:pointer;transition:background .25s,border-color .25s,color .25s}
.v3d-chip i{width:8px;height:8px;border-radius:50%;background:var(--v3d-gold);flex:none}
.v3d-chip.used i{background:var(--v3d-acc)}
.v3d-chip small{color:var(--v3d-ink3);font-size:.78rem}
.v3d-chip:hover{border-color:var(--v3d-gold)}
.v3d-chip[aria-pressed="true"]{background:#7D2638;color:#FFF8F4;border-color:#7D2638}
.v3d-chip[aria-pressed="true"] small{color:inherit;opacity:.85}
.v3d-chip[aria-pressed="true"] i{background:#E3C68C}
.v3d-info{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 18px;align-items:start;padding:18px 20px;border-radius:18px;border:1px solid var(--v3d-line);background:var(--v3d-card)}
.v3d-info.swap>*{animation:v3dUp .5s var(--v3d-ease) backwards}
.v3d-info.swap>:nth-child(2){animation-delay:.05s}.v3d-info.swap>:nth-child(3){animation-delay:.1s}.v3d-info.swap>:nth-child(4){animation-delay:.15s}
@keyframes v3dUp{from{transform:translateY(10px);opacity:0}}
.v3d-info h3{font-family:var(--f-display,Georgia,serif);font-weight:500;font-size:1.45rem;margin:0;line-height:1.3;color:var(--v3d-ink)}
.v3d-info h3 span{font-family:var(--f-body,system-ui,sans-serif);font-weight:400;font-size:.88rem;color:var(--v3d-ink3);margin-left:8px}
.v3d-info p{margin:0;color:var(--v3d-ink2);font-size:.94rem;line-height:1.65;grid-column:1/-1}
.v3d-info p.v3d-sim{font-size:.8rem;color:var(--v3d-ink3)}
.v3d-facts{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
.v3d-facts span{font-size:.78rem;padding:4px 11px;border-radius:999px;background:color-mix(in srgb,var(--v3d-gold) 18%,transparent);color:var(--v3d-ink2);white-space:nowrap}
.v3d-use{grid-column:1/-1;display:flex;flex-direction:column;gap:6px;margin-top:6px;padding-top:12px;border-top:1px solid var(--v3d-line)}
.v3d-use b{color:var(--v3d-ink);font-size:.88rem}
.v3d-use ul{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:4px}
.v3d-use li{display:flex;gap:12px;font-size:.92rem;color:var(--v3d-ink2)}
.v3d-use li time{font-family:var(--f-display,Georgia,serif);color:var(--v3d-ink);min-width:3.2em;font-variant-numeric:lining-nums tabular-nums}
.v3d[data-inside="1"] .v3d-stage canvas.v3d-gl{cursor:pointer;touch-action:none}
dialog.v3d-full{position:fixed;inset:0;width:100vw;height:100vh;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:none;background:#2A1216;overflow:hidden}
dialog.v3d-full[open]{display:block}
dialog.v3d-full .v3d-stage{aspect-ratio:auto;width:100%;height:100%;min-height:0;border-radius:0;box-shadow:none}
dialog.v3d-full .v3d-stage::after{display:none}
dialog.v3d-full canvas.v3d-gl{touch-action:none}
dialog.v3d-full .v3d-zones{position:absolute;left:0;right:0;bottom:calc(8px + env(safe-area-inset-bottom,0px));z-index:3;padding:4px 12px}
dialog.v3d-full .v3d-zones::before,dialog.v3d-full .v3d-zones::after{content:"";margin:auto}
dialog.v3d-full .v3d-chip{background:var(--v3d-glass);color:#39252A;border-color:transparent}
dialog.v3d-full .v3d-chip[aria-pressed="true"]{background:#7D2638;color:#FFF8F4}
dialog.v3d-full .v3d-chip small{display:none}
dialog.v3d-full .v3d-acts{bottom:calc(66px + env(safe-area-inset-bottom,0px))}
dialog.v3d-full .v3d-note{bottom:calc(122px + env(safe-area-inset-bottom,0px))}
dialog.v3d-full .v3d-tools{top:calc(12px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px))}
dialog.v3d-full .v3d-enter{top:calc(12px + env(safe-area-inset-top,0px))}
dialog.v3d-full .v3d-cat{top:calc(66px + env(safe-area-inset-top,0px))}
@media (max-width:640px){
  .v3d-stage{aspect-ratio:4/5;min-height:400px;border-radius:20px}
  .v3d-info{grid-template-columns:minmax(0,1fr);padding:16px}
  .v3d-facts{justify-content:flex-start}
  .v3d-seg button span{display:none}.v3d-seg button{padding:6px 9px}
  .v3d-lab{font-size:.78rem;padding:7px 11px 7px 9px;gap:6px}
}
@media (prefers-reduced-motion: reduce){.v3d *,.v3d *::before,.v3d *::after{animation:none!important;transition:none!important}.v3d-wait path,.v3d-wait ellipse{stroke-dashoffset:0}}
`;
function injectCSS() {
  if (document.getElementById('v3d-css')) return;
  const s = document.createElement('style'); s.id = 'v3d-css'; s.textContent = CSS; document.head.appendChild(s);
}

const ICO = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  dusk: '<path d="M7 16a5 5 0 0 1 10 0M2.5 16h19M6 19.5h12M12 4v3.5M4.9 8.4l1.8 1.8M19.1 8.4l-1.8 1.8"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>',
  door: '<path d="M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M3.5 21h17"/><circle cx="14.6" cy="12.4" r=".9"/>',
  back: '<path d="M14.5 6 8.5 12l6 6"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>',
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', unfull: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  cam: '<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.5-2.2h5.6L16.300 7h2.200A1.500 1.500 0 0 1 20 8.500v9A1.500 1.500 0 0 1 18.500 19h-13A1.500 1.500 0 0 1 4 17.500z"/><circle cx="12" cy="12.800" r="3.400"/>',
  mute: '<path d="M4.500 9.500v5h3l4 3.500v-12l-4 3.500z"/><path d="M15.500 9.500l5 5M20.500 9.500l-5 5"/>', snd: '<path d="M4.500 9.500v5h3l4 3.500v-12l-4 3.500z"/><path d="M15 9.300a4 4 0 0 1 0 5.400M17.600 6.800a7.500 7.500 0 0 1 0 10.400"/>',
  play: '<path d="M8 5.500v13l10.500-6.500z"/>', stop: '<path d="M7 7h10v10H7z"/>',
  spark: '<path d="M11 4c.8 4.700 2.300 6.200 7 7-4.700.8-6.200 2.300-7 7-.8-4.700-2.300-6.200-7-7 4.700-.8 6.200-2.300 7-7zM18.500 15.500c.3 1.800.9 2.400 2.500 2.700-1.600.3-2.200.9-2.500 2.700-.3-1.800-.9-2.400-2.500-2.700 1.600-.3 2.200-.9 2.500-2.700z"/>',
  pic: '<rect x="3.5" y="5" width="17" height="14" rx="1.8"/><circle cx="8.6" cy="9.800" r="1.500"/><path d="M4 17l4.800-4.300 3.200 2.800 3.700-3.900 4.500 4.600"/>',
  save: '<path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14"/>',
  paw: '<g fill="currentColor" stroke="none"><ellipse cx="6" cy="11" rx="1.900" ry="2.500"/><ellipse cx="10" cy="7" rx="1.900" ry="2.600"/><ellipse cx="14.500" cy="7" rx="1.900" ry="2.600"/><ellipse cx="18.300" cy="11" rx="1.900" ry="2.500"/><path d="M12.200 11.500c2.600 0 5 2.700 5 5.100 0 1.900-1.500 2.600-2.900 2.500-.8 0-1.300-.3-2.100-.3s-1.300.3-2.100.3c-1.400.1-2.900-.6-2.900-2.500 0-2.400 2.400-5.100 5-5.100z"/></g>'
};
const svg = n => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CATKEY = 'ourday-cat';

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
  let mode = MODES.includes(opts.mode) ? opts.mode : 'day';
  let sel = null;
  const names = (opts.names || []).filter(Boolean);

  const el = document.createElement('div');
  el.className = 'v3d'; el.dataset.mode = mode;
  el.innerHTML = `
  <div class="v3d-hold"><div class="v3d-stage">
    <div class="v3d-wait" aria-hidden="true"><div><svg viewBox="0 0 120 70" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"><path pathLength="1" d="M8 62h104"/><path pathLength="1" d="M22 62V34a38 26 0 0 1 76 0v28"/><path pathLength="1" d="M34 62V38a26 18 0 0 1 52 0v24" opacity=".7"/><ellipse pathLength="1" cx="60" cy="57" rx="16" ry="3" opacity=".7"/></svg><span>${L.wait}</span></div></div>
    <div class="v3d-labels"></div>
    <div class="v3d-tools"><span class="v3d-seg" role="group" aria-label="${L.time}">${[['day','sun'],['dusk','dusk'],['night','moon']].map(([m, i]) => `<button type="button" data-v="${m}" aria-label="${L[m]}" aria-pressed="${mode===m}">${svg(i)}<span>${L[m]}</span></button>`).join('')}</span>
      <span class="v3d-col"><button type="button" data-v="full" aria-label="${L.full}" title="${L.full}">${svg('full')}</button><button type="button" data-v="in" aria-label="${L.zin}" title="${L.zin}">${svg('plus')}</button><button type="button" data-v="out" aria-label="${L.zout}" title="${L.zout}">${svg('minus')}</button><button type="button" data-v="reset" aria-label="${L.reset}" title="${L.reset}">${svg('reset')}</button><button type="button" data-v="still" aria-label="${L.still}" title="${L.still}" aria-pressed="false" hidden>${svg('pic')}</button></span></div>
    <div class="v3d-acts" hidden><button type="button" class="v3d-act main" data-v="magic" ${reduce ? 'hidden' : ''}></button><button type="button" class="v3d-act" data-v="photo" aria-label="${L.photo}" title="${L.photo}">${svg('cam')}</button><button type="button" class="v3d-act" data-v="tour" aria-label="${L.tour}" title="${L.tour}" aria-pressed="false">${svg('play')}</button>${window.AudioContext || window.webkitAudioContext ? `<button type="button" class="v3d-act" data-v="sound" aria-label="${L.snd}" title="${L.snd}">${svg('mute')}</button>` : ''}</div>
    <p class="v3d-note" role="status"></p>
    <div class="v3d-veil" aria-hidden="true"></div>
    <div class="v3d-still" aria-hidden="true"></div>
    <button type="button" class="v3d-enter" data-v="enter" hidden></button>
    <button type="button" class="v3d-cat" data-v="cat" hidden></button>
    <div class="v3d-flash" aria-hidden="true"></div>
  </div></div>
  <div class="v3d-zones" role="group" aria-label="${L.zones}">${ZONE_ORDER.map(k => `<button type="button" class="v3d-chip ${used(k)?'used':''}" data-z="${k}" aria-pressed="false"><i aria-hidden="true"></i>${esc(zones[k].name)}${used(k)?` <small>${L.used}</small>`:''}</button>`).join('')}</div>
  <div class="v3d-info" aria-live="polite"></div>`;
  const $ = s => el.querySelector(s);
  const hold = $('.v3d-hold'), stage = $('.v3d-stage'), labelsEl = $('.v3d-labels'), infoEl = $('.v3d-info'), zonesEl = $('.v3d-zones'), acts = $('.v3d-acts'), noteEl = $('.v3d-note'), enterBtn = $('.v3d-enter'), catBtn = $('.v3d-cat'), magicBtn = $('[data-v="magic"]'), tourBtn = $('[data-v="tour"]'), segEl = $('.v3d-seg'), stillEl = $('.v3d-still'), stillBtn = $('[data-v="still"]');

  function renderInfo() {
    if (!sel) {
      const u = ZONE_ORDER.filter(used);
      infoEl.innerHTML = `<h3>${esc(opts.venueName || 'RARIN')}<span>${esc(opts.venueSub || L.sub)}</span></h3><div class="v3d-facts">${L.facts.map(f => `<span>${f}</span>`).join('')}</div><p>${u.length ? L.usedIntro(u.map(k => esc(zones[k].name)).join(' · ')) : L.noUse}</p><p class="v3d-sim">${L.sim}</p>`;
    } else {
      const z = zones[sel], items = sched.filter(x => x.zone === sel);
      infoEl.innerHTML = `<h3>${esc(z.name)}<span>${esc(z.th)}</span></h3><div class="v3d-facts">${(z.facts||[]).map(f => `<span>${esc(f)}</span>`).join('')}</div><p>${esc(z.desc)}</p>${usage[sel] || items.length ? `<div class="v3d-use"><b>${L.ourDay}</b>${usage[sel] ? `<p>${esc(usage[sel])}</p>` : ''}${items.length ? `<ul>${items.map(x => `<li><time>${esc(x.time||'')}</time><span>${esc(x.title||'')}</span></li>`).join('')}</ul>` : ''}</div>` : ''}<p class="v3d-sim">${L.sim}</p>`;
    }
    infoEl.classList.remove('swap'); if (E) { void infoEl.offsetWidth; infoEl.classList.add('swap'); }
  }

  /* --- engine state (filled once three.js loads) --- */
  let E = null, destroyed = false, visible = false, raf = 0, inside = null;
  renderInfo();
  const labelBtns = {};
  ZONE_ORDER.forEach(k => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'v3d-lab off' + (used(k) ? ' used' : ''); b.dataset.z = k; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `<i aria-hidden="true"></i>${esc(zones[k].name)}`;
    labelsEl.appendChild(b); labelBtns[k] = b;
  });

  /* --- the line of help that comes and goes above the buttons --- */
  let noteT = 0;
  function note(t, say, ms = say ? 3600 : 5200) { clearTimeout(noteT); noteEl.textContent = t; noteEl.classList.toggle('say', !!say); noteEl.classList.add('on'); noteT = setTimeout(() => noteEl.classList.remove('on'), ms); }

  /* --- the orange cat: one hides in every space --- */
  const found = new Set((() => { try { return JSON.parse(localStorage.getItem(CATKEY) || '[]').filter(k => ZONE_ORDER.includes(k)); } catch (e) { return []; } })());
  function catChip() { catBtn.hidden = !E || !(inside || found.size); catBtn.innerHTML = `${svg('paw')}<span aria-hidden="true">${found.size}/5</span>`; catBtn.setAttribute('aria-label', L.cat(found.size)); catBtn.title = L.cat(found.size); }
  function gotCat() {
    if (!inside) return; sfx('meow');
    if (found.has(inside)) { note(found.size === 5 ? L.catAll : L.catOld, 1); return; }
    found.add(inside); try { localStorage.setItem(CATKEY, JSON.stringify([...found])); } catch (e) {}
    catChip(); catBtn.classList.remove('got'); void catBtn.offsetWidth; catBtn.classList.add('got');
    note(found.size === 5 ? L.catAll : L.catGot(found.size), 1); if (E && found.size === 5) { E.petals(90); setTimeout(() => sfx('petals'), 500); }
  }

  function syncUI(quiet) {
    enterBtn.hidden = acts.hidden = !E;
    el.dataset.inside = inside ? '1' : '';
    if (!E) return;
    if (inside) { enterBtn.dataset.v = 'exit'; enterBtn.innerHTML = `${svg('back')}<span>${L.exit}</span>`; }
    else { enterBtn.dataset.v = 'enter'; enterBtn.innerHTML = `${svg('door')}<span>${sel ? L.enter : L.walk}</span>`; }
    magicBtn.innerHTML = `${svg('spark')}<span>${L.magic[inside || 'out']}</span>`; magicBtn.classList.remove('go');
    stillBtn.hidden = inside !== 'hall'; catChip(); if (!quiet) note(inside ? L.noteIn : sel ? L.noteSel : L.note);
  }
  function seg() { const b = segEl.querySelector(`[data-v="${mode}"]`); if (b && b.offsetWidth) { segEl.style.setProperty('--w', b.offsetWidth + 'px'); segEl.style.setProperty('--x', b.offsetLeft + 'px'); } }
  const segRO = new ResizeObserver(seg); segRO.observe(segEl);
  function mark() {
    if (sel === 'hall' && E) loadStill('hall');
    el.querySelectorAll('[data-z]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.z === sel)));
    Object.entries(labelBtns).forEach(([z, b]) => b.classList.toggle('dim', !!sel && z !== sel));
    const c = zonesEl.querySelector(`[data-z="${sel}"]`); if (c) zonesEl.scrollTo({left: c.offsetLeft - (zonesEl.clientWidth - c.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth'});
    renderInfo();
  }

  /* --- the finished look: the couple's own picture of the hall comes first (while the room gets ready behind it), then melts into the 3D room;
         walking up to the stage does the same with the picture of the stage. A tap, a drag or any other button ends it --- */
  let still = null, stillSeq = 0; const stillPic = {};
  const loadStill = k => stillPic[k] || (stillPic[k] = new Promise(r => { const i = new Image(); i.alt = ''; i.decoding = 'async'; i.onload = () => (i.decode ? i.decode() : Promise.resolve()).then(() => r(i), () => r(i)); i.onerror = () => { stillPic[k] = null; r(null); }; i.src = STILL[k].src; }));
  async function showStill(k, stay) {   // stay = the guest asked for it, so it waits for them
    const id = ++stillSeq, live = () => id === stillSeq && !destroyed && E && inside === 'hall', img = await Promise.race([loadStill(k), wait(stay ? 8000 : 1200).then(() => null)]);
    if (!img || !live() || (magicBtn.classList.contains('go') && !stay)) return;
    const s = STILL[k], push = !reduce && img.animate ? img.animate([{transform: 'scale(1)'}, {transform: `scale(${1 + PUSH})`}], {duration: PUSH_MS, easing: 'linear', fill: 'both'}) : null;
    stillEl.replaceChildren(img); void stillEl.offsetWidth; stillEl.classList.add('on'); still = {k, img}; stillMark();
    E.lineUp(s, () => push ? 1 + PUSH * Math.min(1, (push.currentTime || 0) / PUSH_MS) : 1);
    if (stay) { note(L.stillNote, 0, 6000); return; }
    note(L.stillNote, 0, s.ms); await wait(s.ms);
    for (let i = 0; i < 80 && live() && E.where() !== 'hall'; i++) await wait(100);   // the room is not ready yet: the picture waits for it
    if (live()) hideStill();
  }
  function hideStill() { stillSeq++; if (!still) return; still = null; stillEl.classList.remove('on'); if (E) E.lineUp(null); stillMark(); if (inside) note(L.noteIn); }
  function stillMark() { const b = stillBtn, on = !!still; labelsEl.classList.toggle('away', on); b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? L.stillOff : L.still); b.title = on ? L.stillOff : L.still; }
  { let x0 = null; stillEl.addEventListener('pointerdown', e => { x0 = e.clientX; }); stillEl.addEventListener('pointermove', e => { if (x0 != null && Math.abs(e.clientX - x0) > 10) { x0 = null; hideStill(); } }); for (const t of ['pointerup', 'pointercancel']) stillEl.addEventListener(t, () => { x0 = null; }); stillEl.addEventListener('click', () => { stopTour(); hideStill(); }); }

  function goIn(k) { if (!E || !zones[k]) return; hideStill(); inside = k; dance(false); if (sel !== k) { sel = k; mark(); } E.enterRoom(k); syncUI(); if (k === 'hall') { showStill('hall'); setTimeout(() => { if (!destroyed) loadStill('stage'); }, 2500); } if (opts.onSelect) opts.onSelect(sel); }
  function goOut(k) { if (!E || !inside) return; hideStill(); inside = null; dance(false); E.exitRoom(k || sel || 'overview'); syncUI(); }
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

  /* --- sound: off until the guest taps the button; the code for it loads then --- */
  let snd = null, sndCtx = null, dancing = false;
  const sfx = (n, arg) => { if (snd) snd.play(n, arg); };
  const dance = on => { dancing = on; if (snd) snd.dance(on); };
  function setSound(on) {
    const b = $f('[data-v="sound"]'); if (!b || on === !!sndCtx) return;
    if (on) {
      const ctx = sndCtx = new (window.AudioContext || window.webkitAudioContext)(); ctx.resume().catch(() => {});   // made inside the tap, or the browser keeps it silent
      import('./venue3d-sound.js').then(m => { if (sndCtx !== ctx) return; snd = m.createSound(ctx, {songOn: opts.songOn}); snd.play('chime'); if (dancing) snd.dance(true); if (!visible) snd.sleep(true); }).catch(e => { console.warn('venue3d sound:', e); if (sndCtx === ctx) setSound(false); });
      note(L.sndOn, 1);
    } else { const c = sndCtx; sndCtx = null; if (snd) snd.stop(); else c.close().catch(() => {}); snd = null; }
    b.innerHTML = svg(on ? 'snd' : 'mute'); b.classList.toggle('on', on); b.setAttribute('aria-label', on ? L.sndOff : L.snd); b.title = on ? L.sndOff : L.snd;
  }

  /* --- one bit of magic per space --- */
  function magic() {
    if (!E) return;
    if (inside === 'garden') { E.petals(130); sfx('petals'); }
    else if (inside === 'hall' || inside === 'moonlight') { const on = E.show(); if (inside === 'hall') dance(on); else if (on) sfx('candles'); if (on && inside === 'moonlight' && mode !== 'night') setMode('night'); magicBtn.classList.toggle('go', on); return; }
    else { if (mode !== 'night') setMode('night'); if (inside === 'rooftop') { E.lanterns(); sfx('lanterns'); } else E.fireworks(); }
    magicBtn.classList.add('go'); setTimeout(() => magicBtn.classList.remove('go'), inside === 'garden' ? 5000 : 12500);
  }

  /* --- guided walk through every space --- */
  let tourId = 0;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function stopTour() { if (!tourId) return; tourId = 0; tourBtn.setAttribute('aria-pressed', 'false'); tourBtn.innerHTML = svg('play'); tourBtn.setAttribute('aria-label', L.tour); tourBtn.title = L.tour; }
  async function startTour() {
    const id = tourId = Date.now(); tourBtn.setAttribute('aria-pressed', 'true'); tourBtn.innerHTML = svg('stop'); tourBtn.setAttribute('aria-label', L.stop); tourBtn.title = L.stop;
    const live = () => tourId === id && !destroyed && E, from = inside ? ZONE_ORDER.indexOf(inside) : 0;
    for (const z of [...ZONE_ORDER.slice(from), ...ZONE_ORDER.slice(0, from)]) {
      if (inside !== z) goIn(z);
      for (let i = 0; i < 60 && live() && E.where() !== z; i++) await wait(150);
      await wait(1900); while (live() && still) await wait(150);
      for (let i = 0; live() && i < E.spots().length; i++) { note(`${zones[z].name} · ${E.visit(i)}`, 1, 3800); await wait(4300); if (E.walkingUp()) { while (live() && E.walkingUp()) await wait(150); await wait(300); } while (live() && still) await wait(150); }
      if (!live()) return;
    }
    stopTour(); goOut('overview'); sel = null; mark(); syncUI(true); note(L.tourEnd, 1);
  }

  /* --- a photo to keep: the view as an instant print, signed with the couple's names --- */
  let shotEl = null;
  const pic = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
  async function photo() {
    if (!E || shotEl) return; stopTour();
    const view = still ? Object.assign(document.createElement('canvas'), {width: still.img.naturalWidth, height: still.img.naturalHeight}) : E.capture(), fl = $f('.v3d-flash'); fl.classList.remove('on'); void fl.offsetWidth; fl.classList.add('on'); sfx('shutter'); if (still) view.getContext('2d').drawImage(still.img, 0, 0);
    const W = 1080, H = 1350, m = 54, pw = W - m * 2, ph = 1010, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), [seal, br] = await Promise.all([pic(ART('seal-wm.webp')), pic(ART('roses-red-br-s.webp'))]);
    try { await Promise.all(['64px Allura', '64px Charm', '30px "Cormorant Garamond"', '30px Trirong'].map(f => document.fonts.load(f, 'Aก'))); } catch (e) {}
    g.fillStyle = '#FFFBF5'; g.fillRect(0, 0, W, H);
    const k = Math.max(pw / view.width, ph / view.height), sw = pw / k, sh = ph / k; g.drawImage(view, (view.width - sw) / 2, (view.height - sh) / 2, sw, sh, m, m, pw, ph);
    g.strokeStyle = '#C7A46A'; g.lineWidth = 2.5; g.strokeRect(m - 9, m - 9, pw + 18, ph + 18);
    if (br) { const s = 350, h = s * br.height / br.width; g.drawImage(br, W - s + 6, H - h + 6, s, h); }
    if (seal) g.drawImage(seal, m + 2, H - 214, 142, 142 * seal.height / seal.width);
    g.fillStyle = '#5B1725'; g.textBaseline = 'middle'; let fs = 84; const nm = names.length ? names.join(' & ') : (opts.venueName || 'RARIN'); do { g.font = `${fs}px Allura, Charm, cursive`; fs -= 4; } while (g.measureText(nm).width > 560 && fs > 40);
    g.fillText(nm, m + 172, H - 174); g.fillStyle = '#64504C'; g.font = '37px "Cormorant Garamond", Trirong, serif';
    g.fillText([opts.date, `${inside || sel ? zones[inside || sel].name + ', ' : ''}${opts.venueName || 'RARIN'}`].filter(Boolean).join('  ·  '), m + 176, H - 102, 540);
    if (destroyed) return;
    shotEl = document.createElement('div'); shotEl.className = 'v3d-shot'; shotEl.setAttribute('role', 'group'); shotEl.setAttribute('aria-label', L.shot);
    const file = () => new Promise(r => c.toBlob(b => r(b && new File([b], 'our-day-3d.jpg', {type: 'image/jpeg'})), 'image/jpeg', .92));
    let F = null; file().then(f => { F = f; });   // ready before the tap, so the phone still counts sharing as the guest's own action
    const canShare = matchMedia('(pointer:coarse)').matches && !!navigator.canShare;
    const bar = document.createElement('div'); bar.innerHTML = `<button type="button" class="v3d-act main go" data-v="keep">${svg('save')}<span>${canShare ? L.share : L.save}</span></button><button type="button" class="v3d-act" data-v="again">${svg('cam')}<span>${L.again}</span></button><button type="button" class="v3d-act" data-v="shut" aria-label="${L.close}">${svg('x')}</button>`;
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', L.shot); shotEl.append(c, bar); stage.appendChild(shotEl); bar.firstChild.focus({preventScroll: true});
    shotEl.keep = async () => {
      if (!F) F = await file(); if (!F) return;
      if (canShare && navigator.canShare({files: [F]})) { try { await navigator.share({files: [F]}); } catch (e) {} return; }
      const a = document.createElement('a'); a.href = URL.createObjectURL(F); a.download = F.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); shut(); note(L.saved, 1);
    };
  }
  const $f = s => stage.querySelector(s);
  function shut() { if (shotEl) { shotEl.remove(); shotEl = null; const b = $f('[data-v="photo"]'); if (b) b.focus({preventScroll: true}); } }

  /* --- full screen: the stage and the zone buttons move into a dialog (works on iPhone too) --- */
  let dlg = null, scrollWas = '';
  function setFull(on) {
    if (on === !!dlg) return;
    const b = $f('[data-v="full"]');
    if (on) {
      hold.style.height = hold.offsetHeight + 'px'; dlg = document.createElement('dialog'); dlg.className = 'v3d-full'; dlg.setAttribute('aria-label', opts.venueName || 'RARIN');
      el.appendChild(dlg); stage.appendChild(zonesEl); dlg.appendChild(stage); scrollWas = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden';
      dlg.addEventListener('cancel', e => { e.preventDefault(); if (shotEl) shut(); else setFull(false); });
      dlg.showModal(); b.focus({preventScroll: true});
    } else {
      const d = dlg; dlg = null; hold.appendChild(stage); el.insertBefore(zonesEl, infoEl); hold.style.height = ''; if (d.open) d.close(); d.remove(); document.documentElement.style.overflow = scrollWas; b.focus({preventScroll: true});
    }
    b.innerHTML = svg(on ? 'unfull' : 'full'); b.setAttribute('aria-label', on ? L.unfull : L.full); b.title = on ? L.unfull : L.full; watch();
  }

  el.addEventListener('click', e => {
    const spot = e.target.closest('[data-spot]');
    if (spot) { stopTour(); hideStill(); if (E) E.visit(+spot.dataset.spot); return; }
    const lab = e.target.closest('.v3d-lab[data-z]');
    if (lab && !inside && E && lab.dataset.z === sel) { goIn(sel); return; }   // tap the chosen label again to walk in
    const z = e.target.closest('[data-z]');
    if (z) { stopTour(); select(z.dataset.z); return; }
    const v = e.target.closest('[data-v]');
    if (!v) return;
    const a = v.dataset.v;
    if (a === 'keep') { if (shotEl) shotEl.keep(); return; }
    if (a === 'again') { shut(); photo(); return; }
    if (a === 'shut') { shut(); return; }
    if (a === 'still') { if (still) hideStill(); else { stopTour(); showStill(E && E.near(STILL.stage.at) < 4 ? 'stage' : 'hall', 1); } return; }
    if (['in', 'out', 'reset', 'magic'].includes(a)) hideStill();
    if (MODES.includes(a)) setMode(a);
    else if (a === 'enter') goIn(sel || 'garden');
    else if (a === 'exit') { stopTour(); goOut(); }
    else if (a === 'full') setFull(!dlg);
    else if (a === 'magic') magic();
    else if (a === 'sound') setSound(!sndCtx);
    else if (a === 'photo') photo();
    else if (a === 'cat') note(found.size === 5 ? L.catAll : L.catHint, 1);
    else if (a === 'tour') { if (tourId) stopTour(); else if (E) startTour(); }
    else if (E && a === 'in') E.zoom(0.8);
    else if (E && a === 'out') E.zoom(1.25);
    else if (a === 'reset') { stopTour(); if (inside && E) E.resetLook(); else { sel = null; select(null); } }
  });
  el.addEventListener('keydown', e => { if (e.key !== 'Escape' || dlg && !shotEl && !inside) return; if (shotEl) { e.preventDefault(); shut(); } else if (still) { e.preventDefault(); hideStill(); } else if (inside) { e.preventDefault(); stopTour(); goOut(); } });

  function setMode(m) {
    mode = MODES.includes(m) ? m : 'day';
    el.dataset.mode = mode;
    segEl.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === mode))); seg();
    if (E) E.setMode(mode);
  }

  /* --- lazy boot when near the viewport --- */
  const io = new IntersectionObserver(entries => {
    visible = entries.some(en => en.isIntersecting);
    if (visible && !E && !booting) boot();
    if (visible) loop(); else { stop(); if (el.isConnected && !dlg) stopTour(); }
  }, {rootMargin: '200px'});
  // Observing a detached node never reports it later, so wait until the host page has inserted us.
  function watch() {
    if (destroyed) return;
    if (!el.isConnected) { requestAnimationFrame(watch); return; }
    io.unobserve(stage); io.observe(stage);
  }
  requestAnimationFrame(watch);
  let booting = false;
  // The page must stay free to scroll while the model gets ready: build a piece, let the browser draw, build the next.
  const breath = () => new Promise(r => { let done = 0; const go = () => { if (!done) { done = 1; setTimeout(r); } }; requestAnimationFrame(go); setTimeout(go, 120); });
  async function boot() {
    booting = true;
    try {
      const T = await import(THREE_URL);
      await Promise.race([Promise.all(['62px Allura', '62px Charm', '30px "Cormorant Garamond"'].map(f => document.fonts.load(f, 'Aก'))).catch(() => {}), wait(1500)]);
      if (destroyed) return;
      const eng = await buildEngine(T, stage, labelBtns, {mode, reduce, en, L, names, onCat: gotCat, onCouple: () => { note(L.coupleTap, 1); sfx('hearts'); }, onTouch: () => { stopTour(); hideStill(); }, onStage: () => showStill('stage'), onShowEnd: () => { magicBtn.classList.remove('go'); dance(false); }, sfx, breath});
      if (destroyed) { eng.dispose(); return; }
      E = eng; E.setMode(mode, 1); E.start();
      const w = $f('.v3d-wait'); w.classList.add('bye'); setTimeout(() => w.remove(), 800);
      if (sel) E.flyTo(sel);
      syncUI(); seg();
      if (visible) loop();
    } catch (err) {
      console.warn('venue3d:', err);
      const w = $f('.v3d-wait');
      hideStill(); if (w) w.innerHTML = `<div><p>${L.fail}</p><p style="font-size:.8rem">${L.fail2}</p></div>`;
      stage.querySelectorAll('.v3d-tools,.v3d-acts,.v3d-note,.v3d-enter,.v3d-cat').forEach(n => n.remove());
    }
  }
  const onVis = () => { if (document.hidden) stop(); else if (visible) loop(); };
  document.addEventListener('visibilitychange', onVis);
  function loop() {
    if (raf || !E || destroyed || document.hidden) return; if (snd) snd.sleep(false);
    const tick = t => { raf = 0; if (!visible || destroyed) return; E.frame(t); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; if (snd) snd.sleep(true); }

  return {
    el,
    focus(k) { if (zones[k]) { stopTour(); hideStill(); if (inside) { inside = null; dance(false); if (E) E.exitRoom(k); syncUI(); } sel = null; select(k); } },
    enter(k) { if (zones[k]) goIn(k); },
    setMode,
    pose(yaw, x, z, pitch) { if (E) E.pose(yaw, x, z, pitch); },   // stand somewhere exactly (used by the screenshot tests)
    attached() { watch(); if (dlg && !dlg.matches(':modal')) { if (dlg.open) dlg.close(); dlg.showModal(); } },   // call after moving v.el to a new parent
    paused() { visible = false; stopTour(); hideStill(); if (dlg) setFull(false); stop(); },   // call when the host has taken v.el off the page
    destroy() { destroyed = true; stopTour(); setSound(false); if (dlg) setFull(false); stop(); io.disconnect(); segRO.disconnect(); clearTimeout(noteT); document.removeEventListener('visibilitychange', onVis); if (E) E.dispose(); el.remove(); }
  };
}

/* ---------------- the three.js scene ---------------- */
async function buildEngine(T, stage, labelBtns, o) {
  const canvas = document.createElement('canvas');
  canvas.className = 'v3d-gl'; canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', o.L.ariaOut);
  stage.prepend(canvas);
  const renderer = new T.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  let dpr = Math.min(devicePixelRatio || 1, 2);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = T.NeutralToneMapping;   // keeps the burgundy, blush and gold as they are
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;   // almost nothing that casts a shadow moves, so shadows are drawn once per scene and light (and while the couple walk or dance)
  const reshade = () => { renderer.shadowMap.needsUpdate = true; };
  await o.breath();
  const K = createKit(T), X = K.geo, at = K.at;
  await o.breath();
  const scene = new T.Scene();
  scene.fog = new T.Fog(0xF3EBDD, 84, 290);
  const camera = new T.PerspectiveCamera(34, 1.6, 1, 700);
  const std = (color, roughness = .7, x = {}) => new T.MeshStandardMaterial(Object.assign({color, roughness}, x));
  const V3 = (x, y, z) => new T.Vector3(x, y, z), C = h => new T.Color(h);

  /* materials */
  const waves = K.tex('waves', 60, 16);
  const M = {
    white: std(0xF7F2EA, .6), slab: std(0xFFFCF7, .5), inner: std(0xF1E4D6, .9, {side: T.DoubleSide, emissive: 0xFFB872, emissiveIntensity: 0}),
    glass: std(0xC4DADD, .04, {metalness: .15, transparent: true, opacity: .3, side: T.DoubleSide, emissive: 0xFFC27A, emissiveIntensity: 0, depthWrite: false, envMapIntensity: 1.5}),
    rail: std(0xDCE9EA, .06, {transparent: true, opacity: .28, side: T.DoubleSide, depthWrite: false}),
    ground: std(0xC9CBA9, 1), lawn: std(0xFFFFFF, .95, {map: K.tex('grass', 5)}), path: std(0xFFFFFF, .85, {map: K.tex('paving', 6)}), stone: std(0xEADFCF, .85), deck: std(0xFFFFFF, .7, {map: K.tex('planks', 14, 1)}),
    water: std(0x5E8C93, .13, {metalness: .1, normalMap: waves, normalScale: new T.Vector2(.42, .42), envMapIntensity: 1.25}),
    trunk: std(0x7A5D48, 1), leaf: std(0xFFFFFF, .85), leafVC: std(0xFFFFFF, .85, {vertexColors: true}),
    city: std(0xFFFFFF, .85, {map: K.tex('facade'), emissiveMap: K.tex('facadeLit'), emissive: 0xFFFFFF, emissiveIntensity: 0, vertexColors: true}),
    bridge: std(0xE0B95C, .4, {metalness: .35}), bulb: std(0xFFF1D0, .5, {emissive: 0xFFCB7D, emissiveIntensity: .5}),
    flower: std(0xFFFFFF, .8), rose: std(0xFFFFFF, .62, {vertexColors: true, side: T.DoubleSide}), cloth: std(0xFFFCF6, .8), clothVC: std(0xFFFCF6, .82, {vertexColors: true, side: T.DoubleSide}),
    boat: std(0x8B4A32, .55, {side: T.DoubleSide}), umbrella: std(0xF3E8DA, .8, {side: T.DoubleSide}), wine: std(0x7D2638, .7, {side: T.DoubleSide})
  };
  {   // two layers of ripples crossing each other, so the river never looks like wallpaper
    const chunk = T.ShaderChunk.normal_fragment_maps.replace('texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0', '(texture2D(normalMap,vNormalMapUv).xyz+texture2D(normalMap,vNormalMapUv.yx*.37-vNormalMapUv*.19).xyz)-1.0');
    M.water.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', chunk); };
  }
  await o.breath();
  const IM = {
    wallC: std(0xF6EDE4, .9), wallIn: std(0xF6EDE4, .9, {side: T.DoubleSide}), ceil: std(0xFFFBF5, 1, {emissive: 0xFFE9D3, emissiveIntensity: .3}),
    gold: std(0xDDB366, .27, {metalness: 1}), blush: std(0xE9BDB8, .8), cocoa: std(0x5C3A33, .55), carpet: std(0xF3DAD5, 1), carpetEdge: std(0x6B1B2A, .9),
    dance: std(0xFFFFFF, .16, {map: K.tex('marble', 2), envMapIntensity: 1.2}), tint: std(0xFFFFFF, .75), vc: K.VC, set: std(0xFFFFFF, .35, {vertexColors: true}),
    candle: std(0xFFF3DF, .6, {emissive: 0xFFB866, emissiveIntensity: .35, vertexColors: true}), flame: new T.MeshBasicMaterial({color: 0xFFD48A, toneMapped: false}),
    crystal: std(0xFFFFFF, .02, {metalness: .35, emissive: 0xFFE9C9, emissiveIntensity: .3, envMapIntensity: 2.2}),
    glass: std(0xDDECEE, .03, {metalness: .1, transparent: true, opacity: .13, side: T.DoubleSide, depthWrite: false, envMapIntensity: 1.4}), goblet: std(0xFFFFFF, .03, {metalness: .1, transparent: true, opacity: .36, side: T.DoubleSide, depthWrite: false, envMapIntensity: 2}),
    drape: std(0xFBF1E8, .85, {side: T.DoubleSide}), petal: K.petalMat, skin: K.VC,
    blob: new T.MeshBasicMaterial({color: 0x3A1E18, map: K.tex('blob'), transparent: true, opacity: .42, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2}),
    streak: new T.MeshBasicMaterial({color: 0xFFFFFF, map: K.tex('streak'), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false, fog: false}),
    beam: new T.MeshBasicMaterial({color: 0xFFD9A8, map: K.tex('beam'), transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, fog: false})
  };
  IM.bulb1 = M.bulb.clone(); IM.candle0 = std(0xFFF8EA, .6); IM.set0 = std(0xFFFFFF, .15, {metalness: .1, envMapIntensity: 1.4}); IM.dance0 = std(0xF6EEE4, .18); IM.blushD = std(0xEBC2BC, .8, {side: T.DoubleSide}); M.clothD = std(0xFFFCF6, .82, {side: T.DoubleSide});
  const winMat = std(0x9DB6BD, .1, {metalness: .3, emissive: 0xFFBE76, emissiveIntensity: 0, envMapIntensity: 1.4}), birdMat = new T.MeshBasicMaterial({color: 0x6B5A5E, side: T.DoubleSide});
  const curtain = K.tied(.95, 4.7, 5, .06);
  const WIRE = new T.LineBasicMaterial({color: 0x5A4540, transparent: true, opacity: .5});
  const FLW = [0xF6DAD6, 0xFFFAF3, 0xE4A6A5, 0xA8344A, 0xF6E6CF, 0x7F2436, 0xF9E9E5], GREENS = [0x6F8D5E, 0x82A06C, 0x5F7C52, 0x93AD78], PASTEL = [0xE3CDB4, 0xD99C98, 0xAC6468, 0x9AAE90, 0xD8C3A0, 0xCDB6C4, 0xE8BFBA, 0xF0E2CF];
  const GB = new T.BoxGeometry(1, 1, 1), GC = new T.CylinderGeometry(1, 1, 1, 24), GS = new T.SphereGeometry(1, 14, 10), GI = new T.IcosahedronGeometry(1, 1), GK = new T.ConeGeometry(1, 1, 24, 1, true);
  const GR = new T.TorusGeometry(1, .04, 8, 56), GP = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const NOCAST = new Set([M.bulb, IM.bulb1, IM.flame, IM.blob, IM.streak, IM.beam, M.water, M.city, IM.petal]);

  await o.breath();

  /* ---------------- the time of day: three painted skies and everything in between ---------------- */
  const KF = {
    top: [0x5E9CCB, 0x58578F, 0x0A0F26], mid: [0xAFD3E6, 0xE8998F, 0x1A2348], hor: [0xF5ECDF, 0xFCD5AA, 0x454669], cloud: [0xFFFFFF, 0xF9B7A8, 0x2C3459], sunC: [0xFFF1D2, 0xFFAE62, 0xBFCBF2],
    light: [0xFFF1DE, 0xFFC596, 0xA9BAEC], hemiS: [0xEAF3FA, 0xCDC4E2, 0x7583BC], hemiG: [0xD6CDB2, 0xAEA595, 0x584A5C], water: [0x6B9793, 0x93A0B4, 0x2C4064], ground: [0xC3C9A2, 0xAFBC98, 0x767C80]
  };
  for (const k in KF) KF[k] = KF[k].map(C);
  const NF = {sun: [2.7, 1.9, .95], hemi: [.95, 1.05, 1.15], env: [.55, .55, .6], stars: [0, .15, 1], clouds: [.85, .75, .35], win: [0, .5, 1.15], bulb: [.45, 2, 3.4], halo: [.12, .75, 1], streak: [0, .22, .6], expo: [1, 1.02, 1.12]};
  const SUND = [V3(-.55, .74, -.4).normalize(), V3(-.34, .13, -.93).normalize(), V3(.3, .5, -.8).normalize()];
  const seg3 = m => m <= 1 ? [0, 1, m] : [1, 2, m - 1];
  const nf = (k, m) => { const [a, b, t] = seg3(m); return lerp(NF[k][a], NF[k][b], t); };
  const cf = (out, k, m) => { const [a, b, t] = seg3(m); return out.copy(KF[k][a]).lerp(KF[k][b], t); };
  const sd = (out, m) => { const [a, b, t] = seg3(m); return out.copy(SUND[a]).lerp(SUND[b], t).normalize(); };
  const setSky = (u, m) => { cf(u.top.value, 'top', m); cf(u.mid.value, 'mid', m); cf(u.hor.value, 'hor', m); cf(u.cloudC.value, 'cloud', m); cf(u.sunC.value, 'sunC', m); sd(u.sunD.value, m); u.stars.value = nf('stars', m); u.clouds.value = nf('clouds', m); };

  /* what shiny things reflect: the sky of the hour outside, a warm lit room inside */
  const pmrem = new T.PMREMGenerator(renderer), ENV = [];
  function skyBox(i) {
    const s = new T.Scene(), k = K.sky(); setSky(k.u, i); s.add(k.mesh);
    const g = new T.Mesh(new T.CylinderGeometry(60, 60, 1, 32), new T.MeshBasicMaterial({color: [0xBDB79C, 0x968C86, 0x1D2136][i]})); g.position.y = -9; s.add(g);
    if (i === 2) for (let j = 0; j < 16; j++) { const b = new T.Mesh(GB, new T.MeshBasicMaterial({color: C(0xFFC27A).multiplyScalar(3)})); b.position.set(Math.cos(j * .4) * 40, 1 + j % 3, Math.sin(j * .4) * 40); b.scale.set(3, 2, 3); s.add(b); }
    return s;
  }
  const envSky = i => ENV[i] || (ENV[i] = pmrem.fromScene(skyBox(i), .02, .1, 200).texture);
  async function warmSky(i) {   // link the sky's shader ahead of the reflections, with the settings they are drawn with
    const rt = new T.WebGLRenderTarget(4, 4, {type: T.HalfFloatType}), tone = renderer.toneMapping; renderer.toneMapping = T.NoToneMapping; renderer.setRenderTarget(rt);
    const p = compile(skyBox(i), new T.PerspectiveCamera(90, 1, .1, 200)); renderer.setRenderTarget(null); renderer.toneMapping = tone; await p; rt.dispose();
  }
  let envRoomT = null;
  function envRoom() {
    if (envRoomT) return envRoomT;
    const s = new T.Scene(), box = (c, k, x, y, z, a, b, d, side) => { const m = new T.Mesh(GB, new T.MeshBasicMaterial({color: C(c).multiplyScalar(k), side: side || T.FrontSide})); m.position.set(x, y, z); m.scale.set(a, b, d); s.add(m); };
    box(0xE9D5C3, .75, 0, 0, 0, 24, 12, 24, T.BackSide); box(0xC9A98B, .5, 0, -5.9, 0, 23, .1, 23); box(0xFFF2DE, 6, 0, 5.8, 0, 7, .2, 7); box(0xFFE2B8, 7, -8, 4.5, -7, 2, .3, 2); box(0xFFE2B8, 7, 8, 4.5, -7, 2, .3, 2); box(0xEAF3FF, 3.2, 11.8, 1, 0, .1, 7, 15); box(0x7D2638, .7, -11.8, 0, 0, .1, 8, 9);
    return envRoomT = pmrem.fromScene(s, .03, .1, 100).texture;
  }

  const P = (r, a, y = 0) => V3(r * Math.cos(a), y, r * Math.sin(a)), P3 = P;
  const root = new T.Group(); scene.add(root);
  const add = (m, cast = true, recv = true) => { m.castShadow = cast; m.receiveShadow = recv; root.add(m); return m; };
  const flat = (g, mat, x, y, z) => { const m = new T.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; return m; };

  /* ---------------- batching: every repeated piece becomes one instanced mesh; lights and soft shadows collect on the way ---------------- */
  function kit(g) {
    const L = new Map(), d = new T.Object3D(), H = [], B = []; d.rotation.order = 'YXZ';
    const k = {
      halo: (x, y, z, s, c = 0xFFB968, f = 0) => H.push([x, y, z, s, c, f]),
      blob: (x, z, rx, rz = rx, y = 0, a = 1) => B.push([x, y + .013, z, rx * 2 * a, 1, rz * 2 * a]),
      put(geo, mat, x, y, z, sx, sy = sx, sz = sx, ry = 0, col = null, rx = 0, rz = 0) { const key = geo.uuid + mat.uuid; let e = L.get(key); if (!e) L.set(key, e = {geo, mat, a: []}); e.a.push([x, y, z, sx, sy, sz, ry, col, rx, rz]); if (mat === M.bulb) k.halo(x, y, z, Math.max(.35, Math.min(1.5, sx * 9))); },
      done(shadow = true) {
        B.forEach(b => k.put(GP, IM.blob, ...b));
        for (const e of L.values()) {
          const im = new T.InstancedMesh(e.geo, e.mat, e.a.length);
          e.a.forEach((v, i) => { d.position.set(v[0], v[1], v[2]); d.rotation.set(v[8], v[6], v[9]); d.scale.set(v[3], v[4], v[5]); d.updateMatrix(); im.setMatrixAt(i, d.matrix); if (v[7] != null) im.setColorAt(i, C(v[7])); });
          im.castShadow = shadow && !e.mat.transparent && !NOCAST.has(e.mat); im.receiveShadow = !e.mat.transparent; if (e.mat === IM.blob) im.renderOrder = 1; g.add(im);
        }
        L.clear(); let h = null; if (H.length) { h = K.halos(H); g.add(h.mesh); allHalos.push(h.u); } return h;
      }
    };
    return k;
  }
  const allHalos = [];

  /* ---------------- pieces shared by the outside and the rooms ---------------- */
  // roses on a dome (default), or facing `dir` on something upright
  function roses(k, x, y, z, n, rad, rnd, up) {
    const s0 = rad * Math.min(.62, Math.max(.24, 1.45 / Math.sqrt(n)));
    for (let i = 0; i < n; i++) {
      const az = i * 2.39996 + rnd() * .3, q = Math.acos(1 - (i + .5) / n * 1.12), s = s0 * (.85 + rnd() * .35), dx = Math.sin(q) * Math.cos(az), dy = Math.cos(q), dz = Math.sin(q) * Math.sin(az), c = FLW[Math.floor(rnd() * FLW.length)];
      if (up == null) k.put(X.rose, M.rose, x + dx * rad * .74, y + dy * rad * .5, z + dz * rad * .74, s, s, s, Math.atan2(dx, dz), c, q * .92);
      else { const a = Math.sin(q) * Math.cos(az), b = Math.sin(q) * Math.sin(az); k.put(X.rose, M.rose, x + Math.cos(up) * a * rad + Math.sin(up) * dy * rad * .4, y + b * rad, z - Math.sin(up) * a * rad + Math.cos(up) * dy * rad * .4, s, s, s, up + a * .9, c, Math.PI / 2 - b * .9); }
    }
    for (let i = 0; i < Math.max(4, n * .7); i++) { const a = rnd() * TAU, s = s0 * (1.3 + rnd() * .7); if (up == null) k.put(X.leaf, M.leafVC, x + Math.cos(a) * rad * .62, y - rad * .02, z + Math.sin(a) * rad * .62, s, s, s, Math.PI / 2 - a, GREENS[i % 4], .25 - rnd() * .5); else k.put(X.leaf, M.leafVC, x + Math.cos(up) * Math.cos(a) * rad * .8, y + Math.sin(a) * rad * .8, z - Math.sin(up) * Math.cos(a) * rad * .8, s, s, s, up + (Math.cos(a) > 0 ? 1.1 : -1.1), GREENS[i % 4], -Math.sin(a)); }
  }
  function petals(k, x0, x1, z0, z1, n, rnd, y = .03) { for (let i = 0; i < n; i++) { const s = .05 + rnd() * .04; k.put(X.petal, IM.petal, lerp(x0, x1, rnd()), y, lerp(z0, z1, rnd()), s, s, s, rnd() * TAU, FLW[Math.floor(rnd() * 6)]); } }
  function candle(k, x, y, z, r = .028, h = .12) { k.put(X.candle, IM.candle, x, y, z, r, h, r); k.put(X.flame, IM.flame, x, y + h, z, r * 1.1, r * 2.6, r * 1.1); k.halo(x, y + h + r * 1.4, z, .55, 0xFFA850, 1); }
  function chair(k, x, z, face, y0 = 0) { k.put(X.chairFrame, IM.gold, x, y0, z, 1, 1, 1, face); k.put(X.cushion, IM.tint, x, y0, z, 1, 1, 1, face, 0xF8E8E3); if (y0 < .1) k.blob(x, z, .34); }
  function strand(g, k, a, b, sag, n, s = .05) {
    const pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(a[0], b[0], t), y = lerp(a[1], b[1], t) - Math.sin(t * Math.PI) * sag, z = lerp(a[2], b[2], t); pts.push(x, y, z); if (i && i < n) { pts.push(x, y, z); k.put(GS, M.bulb, x, y - s, z, s, s * 1.2, s); } }
    const lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.add(new T.LineSegments(lg, WIRE));
  }
  function tree(k, x, z, s, rnd, bloom) { k.put(GC, M.trunk, x, 1.1 * s, z, .13 * s, 2.3 * s, .13 * s); const q = 1.75 * s * (.85 + rnd() * .3), r = rnd() * 6; k.put(X.foliage, M.leafVC, x, 2.95 * s, z, q, q, q, r, bloom ? 0xE9B9B4 : GREENS[Math.floor(rnd() * 4)]); k.blob(x, z, 1.7 * s, 1.7 * s, .03); }
  const orb = (x, y, z, r, m) => { const q = new T.Mesh(GS, m); q.position.set(x, y, z); q.scale.setScalar(r); return q; };
  function bridge(parent, x, pylons, y0, z0, len, hh) {
    const parts = [{g: GB, m: at(0, 7.4, 0, 3.4, .7, len)}, {g: GB, m: at(0, 8, 0, 3.6, .25, len)}], pts = [], H = [];
    pylons.forEach(pz => { for (const s of [-1, 1]) parts.push({g: GB, m: at(s * .9, hh / 2, pz, .55, hh, .9, 0, 0, s * .045)}); parts.push({g: GB, m: at(0, hh, pz, 1.2, 1.6, 1.2)}, {g: GB, m: at(0, 3.5, pz, 3, 7, 3)}); H.push([0, hh + 1.4, pz, 5, 0xFF7A6A]);
      for (let i = 1; i <= 11; i++) for (const s of [-1, 1]) pts.push(0, hh - i * .55, pz, 0, 7.8, pz + s * i * hh * .115); });
    for (let z = -len / 2; z < len / 2; z += 5) H.push([0, 9.4, z, 3.2, 0xFFC27A]);
    const g = new T.Group(), lg = new T.BufferGeometry(), h = K.halos(H); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); allHalos.push(h.u);
    const mb = M.bridge; g.add(new T.Mesh(K.merge(parts), mb), new T.LineSegments(lg, new T.LineBasicMaterial({color: 0xE2BC62, transparent: true, opacity: .85})), h.mesh); g.position.set(x, y0, z0); parent.add(g);
  }
  function skyline(g, k, y, z, rnd, span) {   // the far bank: lit windows, and their light lying on the river
    const list = [], hues = [0xFFFFFF, 0xF6E9DF, 0xDFE7EE, 0xEFE0DC];
    for (let x = -span; x < span; x += 5 + rnd() * 7) { const h = 5 + rnd() * rnd() * 46, w = 5 + rnd() * 7, zz = z - rnd() * 26; list.push({x, y, z: zz, w, d: 5 + rnd() * 6, h, c: hues[Math.floor(rnd() * 4)]}); if (rnd() < .8) k.put(GP, IM.streak, x, y + .12, z + 26 + h * .5, w * .8, 1, 44 + h, 0, [0xFFC27A, 0xFFD9A0, 0xF7A9A0, 0xBFD2FF][Math.floor(rnd() * 4)]); }
    const m = new T.Mesh(K.city(list), M.city); g.add(m);
  }
  function river(g, k, y, nearZ, rnd) {
    const w = new T.Mesh(new T.PlaneGeometry(800, 400), M.water); w.rotation.x = -Math.PI / 2; w.position.set(0, y, nearZ - 200); g.add(w);
    const bank = flat(new T.PlaneGeometry(800, 220), M.ground, 0, y + .3, nearZ - 225); g.add(bank);
    skyline(g, k, y, nearZ - 122, rnd, 300);
    for (let x = -240; x < 240; x += 9 + rnd() * 9) k.put(X.foliage, M.leafVC, x, y + 1.6, nearZ - 116, 4 + rnd() * 2, 2.6, 3, rnd() * 6, GREENS[Math.floor(rnd() * 4)]);
    bridge(g, -96, [-8], y, nearZ - 58, 124, 40); bridge(g, 118, [-30, 26], y, nearZ - 58, 124, 34);
    const b1 = cruise(), b2 = longtail(); b1.position.set(-40, y, nearZ - 46); b2.position.set(30, y, nearZ - 24); g.add(b1, b2); return [[b1, 1.5, 120], [b2, -3.4, 90]];
  }
  function cruise() {   // the dinner boat that goes by all evening
    const g = new T.Group(), k = kit(g), hull = new T.Mesh(K.boatHull(20, 4.4, 1.5), M.boat); hull.position.y = -.35; g.add(hull);
    k.put(GB, M.white, -.6, 1.75, 0, 14, 1.5, 3.4); k.put(GB, M.slab, -.6, 2.6, 0, 15.4, .16, 4); k.put(GB, M.white, -1.6, 3.35, 0, 9, 1.4, 3); k.put(GB, M.wine, -1.6, 4.15, 0, 10.4, .16, 3.8);
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.put(GB, IM.flame, -6.4 + i * 1.45, 1.85, s * 1.72, .8, .7, .04); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.put(GB, IM.flame, -5.2 + i * 1.45, 3.4, s * 1.52, .8, .65, .04);
    for (let i = 0; i <= 12; i++) for (const s of [-1, 1]) k.put(GS, M.bulb, -8.2 + i * 1.25, 2.95, s * 1.95, .09); k.put(GP, IM.streak, 0, .13, 5.5, 12, 1, 9, 0, 0xFFC27A); k.done(false); return g;
  }
  function longtail() {
    const g = new T.Group(), k = kit(g), hull = new T.Mesh(K.boatHull(9, 1.5, .7), M.boat); hull.position.y = -.2; g.add(hull); k.put(GB, M.umbrella, -.4, 1.75, 0, 4, .1, 1.5); for (const x of [-2.2, 1.4]) for (const s of [-.6, .6]) k.put(GC, M.white, x, 1.1, s, .04, 1.3, .04);
    [0xD93B57, 0xF6C95C, 0xF9E9E5].forEach((c, i) => k.put(GR, M.flower, 4.05 - i * .16, 1.25 - i * .12, 0, .2, .2, .6, Math.PI / 2, c)); k.put(GS, M.bulb, 2.6, 1.3, 0, .12); k.done(false); return g;
  }

  /* the couple, their guests and their cat. The people are 3D figures from venue3d-people.js, fetched once the venue is on screen;
     only when they cannot be had do the kit's little dolls stand in for them */
  const people = [], easeIO = t => t * t * (3 - 2 * t);
  function doll(k, [who, x, z, ry, c, y = 0], i) { const f = who[0] === 'f', s = 1.04 + (i % 4) * .03; k.put(f ? X.dress : X.suit, IM.vc, x, y, z, s, s, s, ry, c); k.put(X.head, IM.vc, x, y, z, s, s, s, ry); k.put(f ? X.bun : X.short, IM.vc, x, y, z, s, s, s, ry, [0x3B2620, 0x4A2F26, 0x2B2020, 0x6B4230][i % 4]); k.blob(x, z, .5, .5, y); }
  function dolls(S, p, s = 1.12) {
    const g = new T.Group(), gm = K.groom(), br = K.bride(), h = p.at, f = p.floor ? [p.floor[0], .03, p.floor[1]] : h; let d0 = 0, hop0 = 0, ph = 0, on = false; gm.position.x = -.37; br.position.x = .39; gm.rotation.y = .16; br.rotation.y = -.16; g.add(gm, br, shade()); g.position.set(h[0], h[1], h[2]); g.rotation.y = h[3]; g.scale.setScalar(s); S.add(g);
    return {g, cheer() { hop0 = 1; }, show(v) { on = v; }, step(now, dt) {
      d0 += ((on ? 1 : 0) - d0) * Math.min(1, dt * 1.6); if (Math.abs(d0) < .002) d0 = 0; const d = easeIO(Math.min(1, Math.max(0, d0))), t = now / 1000, hop = Math.abs(Math.sin(hop0 * TAU)) * .16 * Math.min(1, hop0 * 2), a = ph * .55, w = Math.sin(t * 2.1), step = Math.abs(Math.sin(t * 3.4)) * .035 * d; hop0 = Math.max(0, hop0 - dt * 1.5); ph += dt * d;
      g.position.set(lerp(h[0], f[0] + Math.cos(a) * 1.15, d), lerp(h[1], f[1], d) + hop, lerp(h[2], f[2] + Math.sin(a) * .95, d)); g.rotation.y = h[3] - ph * 1.05; gm.rotation.y = lerp(.16, Math.PI / 2, d); br.rotation.y = lerp(-.16, -Math.PI / 2, d); gm.position.x = lerp(-.37, -.4, d); gm.rotation.z = br.rotation.z = w * (.012 + d * .05); gm.position.y = br.position.y = step;
    }};
  }
  const blob1 = IM.blob.clone(), shade = (x = 2.3, z = 1.5) => { const m = new T.Mesh(GP, blob1); m.position.y = .02; m.scale.set(x, 1, z); m.renderOrder = 1; return m; };
  function kitty(S, x, y, z, ry, s = 1.1) { const g = new T.Group(), c = K.cat(), sh = new T.Mesh(GP, IM.blob); sh.position.y = .015; sh.scale.set(.75, 1, .75); sh.renderOrder = 1; g.add(c, sh); g.position.set(x, y, z); g.rotation.y = ry; g.scale.setScalar(s); S.add(g); return {g, c, hop: 0, y: 0}; }
  function kittyStep(k, now, dt) { const t = now / 1000; k.hop = Math.max(0, k.hop - dt * .8); k.c.position.y = Math.abs(Math.sin(k.hop * Math.PI * 3)) * .4 * Math.min(1, k.hop * 1.6); k.c.rotation.y = k.hop > 0 ? (1 - easeIO(k.hop)) * TAU : Math.sin(t * .7) * .18; k.c.rotation.z = Math.sin(t * 1.6) * .03; k.c.scale.y = 1 + Math.sin(t * 2.4) * .012; }

  /* ---------------- outside ---------------- */
  const ZM = {};   // per-zone highlight materials (clones, so a selected zone can glow on its own)
  const zoneMat = (k, base) => { const m = base.clone(); (ZM[k] = ZM[k] || []).push({m, glass: base === M.glass, hex: m.emissive.getHex(), ei: m.emissiveIntensity || 0}); return m; };
  const R_IN = 11, R_OUT = 17, FL = 3.2, A0 = -30 * D, A1 = 210 * D;
  function sector(r0, r1, a0, a1, seg = 56) {
    const s = new T.Shape();
    for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg; i ? s.lineTo(r1 * Math.cos(a), -r1 * Math.sin(a)) : s.moveTo(r1 * Math.cos(a), -r1 * Math.sin(a)); }
    for (let i = seg; i >= 0; i--) { const a = a0 + (a1 - a0) * i / seg; s.lineTo(r0 * Math.cos(a), -r0 * Math.sin(a)); }
    return s;
  }
  function slab(r0, r1, a0, a1, y, h, mat) { const g = new T.ExtrudeGeometry(sector(r0, r1, a0, a1), {depth: h, bevelEnabled: false, curveSegments: 56}); g.rotateX(-Math.PI / 2); const m = new T.Mesh(g, mat); m.position.y = y; return m; }
  function wall(r, y, h, a0, a1, mat, seg = 64) { const m = new T.Mesh(new T.CylinderGeometry(r, r, h, seg, 1, true, Math.PI / 2 - a1, a1 - a0), mat); m.position.y = y + h / 2; return m; }
  const O = kit(root), sky0 = K.sky(); scene.add(sky0.mesh);
  const yardC = P(14.2, 217 * D), drumC = P(14, -37 * D);
  let boats;
  {
    const rnd = prng(19);
    root.add(flat(new T.PlaneGeometry(900, 330), M.ground, 0, -.02, 150.6));
    const w = new T.Mesh(new T.PlaneGeometry(900, 210), M.water); w.rotation.x = -Math.PI / 2; w.position.set(0, -.55, -119); root.add(w);
    root.add(flat(new T.PlaneGeometry(900, 120), M.ground, 0, -.2, -190));
    add(new T.Mesh(new T.BoxGeometry(320, 1.3, .7), M.stone), false).position.set(0, -.6, -14.2);
    skyline(root, O, -.4, -134, prng(7), 260);
    { const l = [], r2 = prng(41); for (let x = -260; x < 260; x += 9 + r2() * 10) l.push({x, y: 0, z: 118 + r2() * 40, w: 8 + r2() * 9, d: 8, h: 5 + r2() * r2() * 34, c: [0xFFFFFF, 0xF6E9DF, 0xDFE7EE][Math.floor(r2() * 3)]}); root.add(new T.Mesh(K.city(l), M.city)); }
    bridge(root, -92, [-6], -.4, -76, 124, 34); bridge(root, 104, [-28, 24], -.4, -76, 124, 30);
    const b1 = cruise(), b2 = longtail(); b1.position.set(-30, -.45, -44); b2.position.set(34, -.45, -24); root.add(b1, b2); boats = [[b1, 1.7, 110], [b2, -3.6, 90]];
    await o.breath();
    // lawn, path, deck
    root.add(flat(new T.CircleGeometry(9, 72), zoneMat('garden', M.lawn), 0, .04, 0));
    const pg = new T.RingGeometry(9, 10.7, 72); root.add(flat(pg, M.path, 0, .03, 0));
    root.add(flat(new T.PlaneGeometry(26, 9), M.path, 0, .005, -9));
    const dk = new T.Mesh(new T.BoxGeometry(48, .22, 3.4), M.deck); add(dk, false).position.set(0, .05, -12.3);
    for (let x = -23; x <= 23; x += 2) O.put(GB, M.white, x, .62, -13.9, .1, 1, .1); O.put(GB, IM.gold, 0, 1.14, -13.9, 46.5, .06, .12); O.put(GB, M.white, 0, .72, -13.9, 46.5, .04, .05);
    for (let x = -22; x <= 22; x += 5.5) { O.put(GC, IM.cocoa, x, 1.25, -13.4, .05, 2.4, .05); O.put(GS, M.bulb, x, 2.6, -13.4, .17); O.halo(x, 2.6, -13.4, 2.4, 0xFFB968); }
    for (let i = 0; i < 74; i++) { const a = i / 74 * TAU, r = 8.75 + rnd() * .3; O.put(X.bush, M.leafVC, Math.cos(a) * r, .12, Math.sin(a) * r, .3, .22, .3, a, GREENS[i % 4]); if (i % 2) O.put(GI, M.flower, Math.cos(a) * r, .33, Math.sin(a) * r, .13, .1, .13, 0, FLW[i % 6]); }
    // photo garden, the same set-up you find when you walk in: hoop, flower wall, golden frame
    O.put(GR, IM.gold, 0, 2.05, -5.2, 1.75, 1.75, 3); for (let i = 0; i < 46; i++) { const t = Math.PI * (.82 + i / 45 * 1.45); O.put(GI, M.flower, Math.cos(t) * 1.75, 2.05 + Math.sin(t) * 1.75, -5.2 + (rnd() - .5) * .25, .2 + rnd() * .12, .2, .2, 0, i % 5 ? FLW[i % 6] : 0x7E9C6A); }
    O.put(GB, IM.tint, -5.4, 1.35, -1.6, 3.2, 2.7, .12, .75, 0xF3E6DF); for (let i = 0; i < 60; i++) { const u = (i % 10) / 9 - .5, v = Math.floor(i / 10) / 5; for (const s of [-1, 1]) O.put(GI, M.flower, -5.4 + Math.cos(.75) * u * 3 + s * Math.sin(.75) * .1, .25 + v * 2.2, -1.6 - Math.sin(.75) * u * 3 + s * Math.cos(.75) * .1, .15 + rnd() * .06, .15, .15, 0, FLW[Math.floor(rnd() * 6)]); }
    O.put(GB, IM.blush, 5.4, 1.4, -1.6, 2.6, 2.8, .05, -.75); for (const [u, y, a, h] of [[0, 2.8, 2.6, .14], [0, .08, 2.6, .14], [-1.25, 1.44, .14, 2.8], [1.25, 1.44, .14, 2.8]]) O.put(GB, IM.gold, 5.4 + Math.cos(-.75) * u, y, -1.6 + Math.sin(.75) * u, a, h, .16, -.75);
    O.put(GB, IM.carpet, 0, .05, 1.8, 1.7, .03, 12);
    await o.breath();
    // the curved building: three storeys and a roof
    const glassHall = zoneMat('hall', M.glass), glassBallad = zoneMat('ballad', M.glass), glassMoon = zoneMat('moonlight', M.glass), HALL_A1 = 80 * D, MOON_A0 = 178 * D;
    for (let f = 0; f < 3; f++) {
      const y = f * FL, gh = FL - .32;
      add(slab(R_IN - .45, R_OUT + .35, A0, A1, y, .32, M.slab)); add(wall(R_IN - .46, y + .02, .07, A0, A1, IM.gold), false, false);
      if (f === 0) { add(wall(R_IN, y + .32, gh, A0, HALL_A1, glassHall), false, false); add(wall(R_IN, y + .32, gh, HALL_A1, A1, M.glass), false, false); }
      else if (f === 1) { add(wall(R_IN, y + .32, gh, A0, MOON_A0, M.glass), false, false); add(wall(R_IN, y + .32, gh, MOON_A0, A1, glassMoon), false, false); }
      else add(wall(R_IN, y + .32, gh, A0, A1, M.glass), false, false);
      add(wall(R_OUT, y + .32, gh, A0, A1, M.white)); add(wall(R_OUT - .12, y + .32, gh, A0, A1, M.inner), false);
      for (const a of [A0, A1]) { const e = new T.Mesh(new T.BoxGeometry(R_OUT - R_IN, gh, .3), M.white); e.position.copy(P((R_IN + R_OUT) / 2, a, y + .32 + gh / 2)); e.rotation.y = -a; add(e); }
      for (let a = A0 + 4 * D; a < A1 - 2 * D; a += 6 * D) { const p = P(R_IN + .05, a, y + FL / 2 + .16); O.put(GB, M.white, p.x, p.y, p.z, .1, gh, .14, -a - Math.PI / 2); }
      for (let a = A0 + 6 * D; a < A1 - 4 * D; a += 8 * D) { const p = P(R_OUT + .02, a, y + 1.75); O.put(GB, M.slab, p.x, p.y, p.z, 1.55, 1.85, .08, -a - Math.PI / 2); const q = P(R_OUT + .07, a, y + 1.75); O.put(GB, winMat, q.x, q.y, q.z, 1.3, 1.6, .08, -a - Math.PI / 2); }
      for (let a = A0 + 8 * D; a < A1 - 4 * D; a += 12 * D) { const p = P(13.4, a, y + FL - .1); O.put(GS, M.bulb, p.x, p.y, p.z, .13); O.halo(p.x, p.y, p.z, 1.9, 0xFFB968); }
      if (f) for (let a = A0 + 9 * D; a < A1 - 8 * D; a += 13 * D) { const p = P(12.4 + rnd(), a, y + .32); O.put(X.tableCloth, M.clothVC, p.x, p.y, p.z, .55, .74, .55); O.put(GI, M.flower, p.x, p.y + .95, p.z, .2, .2, .2, 0, FLW[Math.floor(rnd() * 6)]); }
    }
    for (let a = -22 * D; a < 72 * D; a += 9 * D) for (const r of [12.6, 15]) { const p = P(r + (rnd() - .5) * .4, a + (r > 13 ? 4 * D : 0), .32); O.put(X.cocktailCloth, M.clothVC, p.x, p.y, p.z, 1.25, .9, 1.25); O.put(GI, M.flower, p.x, p.y + 1.15, p.z, .19, .17, .19, 0, FLW[Math.floor(rnd() * 6)]); }
    add(slab(R_IN - .45, R_OUT + .35, A0, A1, 3 * FL, .36, zoneMat('rooftop', M.slab))); { const rf = new T.Mesh(new T.ShapeGeometry(sector(R_IN, R_OUT, A0 + .02, A1 - .02)), std(0xD9C2A3, .85)); rf.rotation.x = -Math.PI / 2; rf.position.y = 3 * FL + .37; rf.receiveShadow = true; root.add(rf); }
    for (const r of [R_IN - .3, R_OUT + .2]) { add(wall(r, 3 * FL + .36, 1.05, A0, A1, M.rail), false, false); const t = new T.Mesh(new T.TorusGeometry(r, .045, 6, 90, A1 - A0), IM.gold); t.rotation.x = Math.PI / 2; t.rotation.z = 0; t.position.y = 3 * FL + 1.42; t.rotation.order = 'YXZ'; t.rotation.y = -A0; add(t, false, false); }
    await o.breath();
    // glass drum: ground floor belongs to the hall, level two is Ballad Riverside
    for (const [f, m] of [[0, glassHall], [1, glassBallad]]) { const g = new T.Mesh(new T.CylinderGeometry(3.4, 3.4, FL - .32, 48, 1, true), m); g.position.set(drumC.x, f * FL + .32 + (FL - .32) / 2, drumC.z); add(g, false, false); }
    for (let f = 0; f <= 2; f++) { const d = new T.Mesh(new T.CylinderGeometry(3.75, 3.75, .32, 48), M.slab); d.position.set(drumC.x, f * FL + .16, drumC.z); add(d); O.put(GR, IM.gold, drumC.x, f * FL + .06, drumC.z, 3.76, 3.76, 1.2, 0, null, Math.PI / 2); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; O.put(GB, M.white, drumC.x + Math.cos(a) * 3.42, FL, drumC.z + Math.sin(a) * 3.42, .09, FL * 2, .09); if (i % 3 === 0) for (const y of [FL - .15, FL * 2 - .15]) { O.put(GS, M.bulb, drumC.x + Math.cos(a) * 2, y, drumC.z + Math.sin(a) * 2, .12); O.halo(drumC.x + Math.cos(a) * 2, y, drumC.z + Math.sin(a) * 2, 1.8, 0xFFB968); } }
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; O.put(X.tableCloth, M.clothVC, drumC.x + Math.cos(a) * 1.9, FL + .32, drumC.z + Math.sin(a) * 1.9, .55, .74, .55); O.put(GI, M.flower, drumC.x + Math.cos(a) * 1.9, FL + 1.28, drumC.z + Math.sin(a) * 1.9, .2, .2, .2, 0, FLW[i]); }
    // courtyard and spiral stair up to Moonlight
    root.add(flat(new T.CircleGeometry(3.6, 48), zoneMat('moonlight', M.stone), yardC.x, .06, yardC.z));
    const low = new T.Mesh(new T.CylinderGeometry(3.7, 3.7, .9, 48, 1, true, 0, Math.PI * 1.6), M.inner); low.position.set(yardC.x, .45, yardC.z); add(low);
    O.put(GC, M.white, yardC.x, 1.9, yardC.z, .15, 3.8, .15);
    for (let i = 0; i < 20; i++) { const t = i / 20 * Math.PI * 1.75 + .4; O.put(GB, M.white, yardC.x + Math.cos(t) * .85, .2 + i * (FL / 20), yardC.z + Math.sin(t) * .85, 1.5, .1, .5, -t); }
    { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 1.75 + .4; pts.push(V3(yardC.x + Math.cos(t) * 1.55, 1.1 + i / 40 * FL, yardC.z + Math.sin(t) * 1.55)); } add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, .05, 6), IM.gold)); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 1.5 + 2; O.put(GC, M.white, yardC.x + Math.cos(a) * 2.8, .25, yardC.z + Math.sin(a) * 2.8, .32, .5, .32); O.put(X.bush, M.leafVC, yardC.x + Math.cos(a) * 2.8, .5, yardC.z + Math.sin(a) * 2.8, .6, .7, .6, a, GREENS[i % 4]); O.put(GS, M.bulb, yardC.x + Math.cos(a + .4) * 2.9, .3, yardC.z + Math.sin(a + .4) * 2.9, .1); }
    // festoon lights over the garden and the roof
    for (const z of [-6.5, -3.2, 0, 3.2, 6.5]) { const x = Math.sqrt(10.6 * 10.6 - z * z); strand(root, O, [-x, 3.9, z], [x, 3.9, z], .9, 18, .075); if (z < 0) for (const s of [-x, x]) O.put(GC, M.white, s, 1.95, z, .05, 3.9, .05); }
    for (let a = A0 + 8 * D; a < A1 - 8 * D; a += 16 * D) { const p = P(R_IN + .2, a, 3 * FL + 2.5), q = P(R_OUT - .2, a + 8 * D, 3 * FL + 2.5); strand(root, O, p.toArray(), q.toArray(), .5, 8, .07); O.put(GC, M.white, p.x, 3 * FL + 1.4, p.z, .04, 2.2, .04); O.put(GC, M.white, q.x, 3 * FL + 1.4, q.z, .04, 2.2, .04); }
    [12, 40, 68, 96, 124, 152].forEach((deg, i) => { const c = P(14, deg * D, 3 * FL + .37); O.put(GC, M.white, c.x, c.y + 1.1, c.z, .05, 2.2, .05); O.put(GK, i % 2 ? M.wine : M.umbrella, c.x, c.y + 2.3, c.z, 1.35, .55, 1.35); O.put(GC, IM.cocoa, c.x, c.y + .22, c.z, .4, .44, .4); for (const s of [-1, 1]) O.put(GB, IM.tint, c.x + Math.cos(deg * D + 1.57) * s, c.y + .24, c.z + Math.sin(deg * D + 1.57) * s, 1.3, .46, .6, -deg * D, 0xF0D6D0); });
    for (let a = 5 * D; a < 170 * D; a += 9 * D) { const p = P(R_OUT - .35, a, 3 * FL + .37); O.put(X.bush, M.leafVC, p.x, p.y + .15, p.z, .5, .6, .5, a, GREENS[Math.floor(rnd() * 4)]); }
    await o.breath();
    // trees around the building and along the bank
    for (let i = 0; i < 48; i++) { const a = (-25 + rnd() * 230) * D, r = 21 + rnd() * 20; tree(O, r * Math.cos(a), r * Math.sin(a), .9 + rnd() * .75, rnd, i % 9 === 4); }
    for (let i = 0; i < 70; i++) { const a = (-8 + rnd() * 196) * D, r = 46 + rnd() * 62; tree(O, r * Math.cos(a) * 1.25, r * Math.sin(a), .9 + rnd() * .8, rnd, i % 11 === 5); }
    for (let x = -100; x <= 100; x += 6 + rnd() * 6) if (Math.abs(x) > 26) tree(O, x, -10 + rnd() * 5, .8 + rnd() * .5, rnd, rnd() < .15);
    for (let i = 0; i < 26; i++) { const a = (-20 + i * 8.8) * D, p = P(18.6, a); O.put(X.bush, M.leafVC, p.x, .15, p.z, .75, .7, .75, a, GREENS[i % 4]); }
    people.cat = kitty(root, 1.75, .06, -3.3, Math.PI, 1.35);
  }
  await o.breath();
  O.done();
  await o.breath();
  const birds = [];
  if (!o.reduce) for (let i = 0; i < 7; i++) { const g = new T.Group(), w = [-1, 1].map(s => { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute([0, 0, -.16, 0, 0, .2, s * .85, 0, .12], 3)); b.computeVertexNormals(); const m = new T.Mesh(b, birdMat); g.add(m); return m; }); root.add(g); birds.push({g, w, a: i * .16 + (i % 2) * .05, r: 34 + (i % 3) * 1.6, h: 20 + (i % 4) * .8}); }

  /* lights */
  const hemi = new T.HemisphereLight(0xFFFFFF, 0xB6BFA2, 1); scene.add(hemi);
  const sun = new T.DirectionalLight(0xFFF2DE, 2.2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 150}); sun.shadow.bias = -.0005; sun.shadow.normalBias = .05; sun.shadow.radius = 4;
  scene.add(sun);
  const warm = [[V3(0, 3.6, 0), 34], [P(9, 30 * D, 2.6), 16], [P(14, 60 * D, 3 * FL + 1.9), 14], [V3(drumC.x, FL + 1.6, drumC.z), 14], [V3(yardC.x, 2.2, yardC.z), 14]].map(([p, i]) => { const l = new T.PointLight(0xFFB56B, 0, 30, 1.5); l.position.copy(p); l.userData.i = i; scene.add(l); return l; });

  /* labels, views */
  const anchors = {garden: V3(0, .3, -9.4), hall: P(12.4, 22 * D, 2.9), ballad: V3(drumC.x, FL + 3.2, drumC.z), rooftop: P(14, 80 * D, 3 * FL + 3.2), moonlight: V3(yardC.x, FL + 1.6, yardC.z)};
  const VIEWS = {
    overview: {t: [0, 6.2, -1], th: Math.PI + .42, ph: 1.31, r: 66}, garden: {t: [0, 1.4, -1], th: Math.PI + .14, ph: 1.13, r: 33}, hall: {t: [10.5, 2, 3], th: Math.PI + .95, ph: 1.08, r: 42},
    ballad: {t: [drumC.x, FL + 1.2, drumC.z], th: Math.PI - .5, ph: 1.24, r: 27}, rooftop: {t: [3, 3 * FL, 9], th: Math.PI + .25, ph: 1.0, r: 38}, moonlight: {t: [yardC.x, 2.2, yardC.z], th: Math.PI + .62, ph: 1.2, r: 25},
    show: {t: [0, 16, 0], th: Math.PI + .2, ph: 1.47, r: 74}
  };
  const cur = {t: V3(0, 5, 1), th: Math.PI + 1.5, ph: .8, r: 125};  // opens high and far over the river, then settles
  let fly = {from: null, to: VIEWS.overview, t0: performance.now(), dur: o.reduce ? 0 : 3200, slow: 1};
  fly.from = {t: cur.t.clone(), th: cur.th, ph: cur.ph, r: cur.r};
  let selected = null;
  function flyTo(k) {
    const v = VIEWS[k] || VIEWS.overview; cur.th = ((cur.th % TAU) + TAU) % TAU;
    fly = {from: {t: cur.t.clone(), th: cur.th, ph: cur.ph, r: cur.r}, to: v, t0: performance.now(), dur: o.reduce ? 0 : 1700, slow: 1};
    // unwrap azimuth so the camera takes the short way round
    while (v.th - fly.from.th > Math.PI) fly.from.th += TAU;
    while (fly.from.th - v.th > Math.PI) fly.from.th -= TAU;
    if (k !== 'show') selected = VIEWS[k] && k !== 'overview' ? k : null;
    if (selected) prep(selected);   // build that room quietly so walking in is instant
    idleSince = performance.now();
  }

  /* controls: drag to orbit, pinch / ctrl+wheel / buttons to zoom, arrows on keyboard */
  const ptrs = new Map(); let pinch0 = 0, idleSince = performance.now(), dragged = false, dragSum = 0, spin = 0;
  const clampPh = v => Math.min(1.46, Math.max(.32, v)), clampR = v => Math.min(110, Math.max(12, v)), full = () => !!stage.closest('dialog');
  canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, {x: e.clientX, y: e.clientY}); dragged = false; dragSum = 0; spin = 0; fly.dur = 0; look.aim = null; o.onTouch(); if (ptrs.size === 2) pinch0 = dist(); if (e.pointerType === 'mouse') canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; dragSum += Math.abs(dx) + Math.abs(dy); if (dragSum > 7) dragged = true;
    if (room) {
      if (ptrs.size === 1) { look.yaw += dx * .0052; look.pitch = clampP(look.pitch + dy * .0042); }
      else if (ptrs.size === 2) { const d = dist(); if (pinch0) look.fov = clampF(look.fov * pinch0 / d); pinch0 = d; dragged = true; }
      look.idle = performance.now(); return;
    }
    if (ptrs.size === 1) { cur.th -= dx * .0075; spin = -dx * .0075; if (e.pointerType === 'mouse' || full()) cur.ph = clampPh(cur.ph - dy * .006); }
    else if (ptrs.size === 2) { const d = dist(); if (pinch0) cur.r = clampR(cur.r * pinch0 / d); pinch0 = d; dragged = true; }
    idleSince = performance.now();
  });
  const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = 0; };
  canvas.addEventListener('pointerup', e => { if (!dragged && ptrs.size === 1 && !tapFriends(e) && room) walkTap(e); if (!dragged && e.pointerType !== 'touch') canvas.focus({preventScroll: true}); up(e); });
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { if (!(e.ctrlKey || e.metaKey || full() || document.activeElement === canvas)) return; e.preventDefault(); fly.dur = 0; if (room) { look.fov = clampF(look.fov * (1 + Math.sign(e.deltaY) * .06)); look.idle = performance.now(); return; } cur.r = clampR(cur.r * (1 + Math.sign(e.deltaY) * .08)); idleSince = performance.now(); }, {passive: false});
  canvas.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key; let used = true;
    if (room) {
      if (k === 'ArrowLeft') look.yaw += .14; else if (k === 'ArrowRight') look.yaw -= .14;
      else if (k === 'ArrowUp' || k === 'w') step(1.3); else if (k === 'ArrowDown' || k === 's') step(-1.3); else if (k === 'a') side(-1); else if (k === 'd') side(1);
      else if (k === '+' || k === '=') look.fov = clampF(look.fov * .9); else if (k === '-') look.fov = clampF(look.fov * 1.1); else used = false;
      if (used) { e.preventDefault(); look.aim = null; look.idle = performance.now(); o.onTouch(); }
      return;
    }
    if (k === 'ArrowLeft') cur.th += .12; else if (k === 'ArrowRight') cur.th -= .12; else if (k === 'ArrowUp') cur.ph = clampPh(cur.ph - .08); else if (k === 'ArrowDown') cur.ph = clampPh(cur.ph + .08);
    else if (k === '+' || k === '=') cur.r = clampR(cur.r * .88); else if (k === '-') cur.r = clampR(cur.r * 1.12); else used = false;
    if (used) { e.preventDefault(); fly.dur = 0; idleSince = performance.now(); }
  });
  function dist() { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; }

  /* tapping the couple or the cat */
  function near(e, g, h, r) { const c = room ? rcam : camera, b = canvas.getBoundingClientRect(); g.getWorldPosition(v3); v3.y += h; if (v3.distanceTo(c.position) > (room ? 16 : 200)) return false; const d = v3.distanceTo(c.position); v3.project(c); if (v3.z > 1) return false; const px = r / d / Math.tan(c.fov * D / 2) * H / 2; return Math.hypot((v3.x + 1) / 2 * W - (e.clientX - b.left), (1 - v3.y) / 2 * H - (e.clientY - b.top)) < Math.max(26, px); }
  function tapFriends(e) {
    const c = room ? room.couple : people[0], k = room ? room.cat : people.cat;
    if (k && near(e, k.g, .35, .42)) { if (!o.reduce) k.hop = 1; hearts(k.g, 6, .6); if (room) o.onCat(); return true; }
    if (c && near(e, c.g, .9, .9)) { if (!o.reduce) c.cheer(); hearts(c.g, 12, 1.7); o.onCouple(); return true; }
    return false;
  }

  /* day, dusk, night */
  let modeT = MODES.indexOf(o.mode), modeGoal = modeT;
  const tmpD = V3(0, 1, 0);
  function shared(m) {   // materials used outside and in every room
    M.city.emissiveIntensity = nf('win', m); M.bulb.emissiveIntensity = nf('bulb', m); IM.bulb1.emissiveIntensity = Math.min(1.3, M.bulb.emissiveIntensity); M.inner.emissiveIntensity = lerp(0, .5, Math.min(1, m)) * (m > 1 ? lerp(1, .9, m - 1) : 1); M.glass.emissiveIntensity = lerp(0, .16, Math.min(1, m)); winMat.emissiveIntensity = nf('win', m) * .75;
    cf(M.water.color, 'water', m); cf(M.ground.color, 'ground', m); IM.streak.opacity = nf('streak', m); const h = nf('halo', m); allHalos.forEach(u => { u.k.value = h; }); renderer.toneMappingExposure = nf('expo', m);
  }
  function applyMode(m) {
    shared(m); setSky(sky0.u, m); cf(scene.fog.color, 'hor', m);
    hemi.userData.b = nf('hemi', m); cf(hemi.color, 'hemiS', m); cf(hemi.groundColor, 'hemiG', m); cf(sun.color, 'light', m); sun.intensity = nf('sun', m); sd(tmpD, m); tmpD.y = Math.max(.34, tmpD.y); sun.position.copy(tmpD.normalize()).multiplyScalar(70);
    warm.forEach(l => { l.intensity = l.userData.i * Math.min(1, m * .8); });
    scene.environment = envSky(Math.round(m)); scene.environmentIntensity = nf('env', m); reshade();
  }

  /* resize */
  let W = 0, H = 0;
  function size() { const r = stage.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); renderer.setPixelRatio(room ? Math.min(dpr, 1.6) : dpr); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); }
  const ro = new ResizeObserver(size); ro.observe(stage);
  // if the phone cannot keep up, draw fewer pixels rather than fewer frames
  let slow = 0, seen = 0;
  function governor(ms) { if (ms > 200) return; seen++; slow += ms > 26 ? 1 : 0; if (seen >= 90) { if (slow > 45 && dpr > 1) { dpr = Math.max(1, dpr - .35); size(); } seen = slow = 0; } }

  /* ---------------- effects: they live in whichever scene is on screen ---------------- */
  const fw = K.fireworks(), pet = K.drift(X.petal, IM.petal, 150), hrt = K.drift(X.heart, std(0xFFFFFF, .4, {emissive: 0x7D2638, emissiveIntensity: .25}), 24), lan = K.drift(X.lantern, new T.MeshBasicMaterial({color: 0xFFFFFF, side: T.DoubleSide, toneMapped: false}), 30);
  const lanH = K.halos(Array.from({length: 30}, () => [0, -99, 0, 3.4, 0xFFA24D, .25])); lanH.mesh.visible = false;
  const FXG = new T.Group(); FXG.add(fw.mesh, pet.mesh, hrt.mesh, lan.mesh, lanH.mesh); scene.add(FXG);
  let queue = [], flash = 0, showUntil = 0; const flashC = C(0xFFC9A0);
  const clearFX = () => { queue = []; flash = 0; fw.mesh.geometry.attributes.born.array.fill(-99); fw.mesh.geometry.attributes.born.needsUpdate = true; pet.clear(); hrt.clear(); lan.clear(); lanH.mesh.visible = false; showUntil = 0; };
  const later = (ms, f) => queue.push({t: performance.now() + ms, f});
  function fireworks() {
    if (o.reduce) return; const now = performance.now(); if (queue.length > 12) return; if (!room) flyTo('show');
    const r = room && room.fw; for (let i = 0; i < 13; i++) later((room ? 300 : 1300) + i * 850 + Math.random() * 300, () => {
      const p = r ? V3((Math.random() - .5) * r.w, lerp(r.y[0], r.y[1], Math.random()), r.z) : V3((Math.random() - .5) * (W < H ? 34 : 70), 30 + Math.random() * 14, 40 + Math.random() * 14), c = room ? rcam : camera, d = c.position.clone().sub(p); d.y = 0; d.normalize();
      const rise = fw.burst(performance.now() / 1000, p, d, r ? r.R : 13 + Math.random() * 4); o.sfx('rise', rise); later(rise * 1000, () => { flash = 1; o.sfx('boom'); }); });
    if (!room) later(15500, () => { if (!room && !ptrs.size) flyTo(selected || 'overview'); });
  }
  function showerAt() { if (room) return {x: look.x - Math.sin(look.yaw) * 2.6, z: look.z - Math.cos(look.yaw) * 2.6, y: room.inside ? 3.4 : 4.6, r: 4}; return {x: 0, z: 0, y: 12, r: 10}; }
  function shower(n) { if (o.reduce) return; const a = showerAt(); for (let w = 0; w < 5; w++) later(w * 700, () => pet.spawn(() => ({x: a.x + (Math.random() - .5) * a.r * 2, z: a.z + (Math.random() - .5) * a.r * 2, y: a.y + Math.random() * 1.6, v: .55 + Math.random() * .5, s: .075 + Math.random() * .05}), Math.round(n / 5), FLW)); }
  function hearts(g, n, h) { if (o.reduce) return; g.getWorldPosition(v3); const p = v3.clone(), k = room ? 1 : 2.4; hrt.spawn(() => ({x: p.x + (Math.random() - .5) * .9 * k, z: p.z + (Math.random() - .5) * .5, y: p.y + h * (.6 + Math.random() * .5), v: (.55 + Math.random() * .5) * k, s: (.05 + Math.random() * .04) * k, max: 1.6 + Math.random() * .7}), n, [0xA8344A, 0xE4A6A5, 0xF6DAD6, 0x7F2436]); }
  function lanterns() { if (o.reduce) return; for (let w = 0; w < 10; w++) later(w * 750, () => lan.spawn(() => ({x: (Math.random() - .5) * 24, z: -9.5 - Math.random() * 12, y: -1.5 - Math.random() * 2, v: .9 + Math.random() * .7, s: .3 + Math.random() * .16, max: 26 + Math.random() * 8}), 3, [0xFFB868, 0xFFA955, 0xFFC78A])); }
  function stepFX(now, dt) {
    const t = now / 1000; if (queue.length) { const due = queue.filter(q => q.t <= now); if (due.length) { queue = queue.filter(q => q.t > now); due.forEach(q => q.f()); } }
    fw.u.t.value = t; flash = Math.max(0, flash - dt * 1.7);
    pet.step(dt, (p, d) => { const floor = .035; if (p.y > floor) { p.y -= p.v * dt; p.x += Math.sin(t * 1.3 + p.r * 5) * .45 * dt; p.z += Math.cos(t * 1.1 + p.r * 3) * .3 * dt; } else p.rest = (p.rest || 0) + dt; const k = p.rest > 6 ? 1 - (p.rest - 6) / 1.5 : 1; if (k <= 0) return false; const f = p.rest ? 0 : 1; d.position.set(p.x, Math.max(floor, p.y), p.z); d.rotation.set(f * (t * p.w * 1.6 + p.r), p.r + t * p.w * f, f * Math.sin(t * 2 + p.r) * .8); d.scale.setScalar(p.s * k * (room ? 1 : 3)); });
    hrt.step(dt, (p, d) => { if (p.age > p.max) return false; const q = p.age / p.max; p.y += p.v * dt; d.position.set(p.x + Math.sin(p.age * 3 + p.r) * .12, p.y, p.z); const c = room ? rcam : camera; d.rotation.set(0, Math.atan2(c.position.x - p.x, c.position.z - p.z) + Math.sin(p.age * 3 + p.r) * .4, Math.sin(p.age * 4 + p.r) * .18); d.scale.setScalar(p.s * Math.min(1, q * 6) * Math.min(1, (1 - q) * 3)); });
    if (lan.mesh.visible) { const a = lanH.mesh.geometry.attributes.position; lan.step(dt, (p, d) => { if (p.age > p.max) return false; p.y += p.v * dt; p.z -= .55 * dt; p.x += Math.sin(t * .4 + p.r) * .22 * dt; const k = Math.min(1, p.age) * Math.min(1, (p.max - p.age) / 4); d.position.set(p.x, p.y, p.z); d.rotation.set(Math.sin(t + p.r) * .06, p.r, Math.cos(t * .8 + p.r) * .06); d.scale.setScalar(p.s * k); }); lan.P.forEach((p, i) => a.setXYZ(i, p.on ? p.x : 0, p.on ? p.y + p.s * .7 : -99, p.on ? p.z : 0)); a.needsUpdate = true; lanH.mesh.visible = lan.mesh.visible; lanH.u.k.value = 1; }
  }
  const waterStep = now => { if (!o.reduce) waves.offset.set(now * .0000105, now * .000006); };
  const halosAt = (px, now) => { const s = H * px / 1; allHalos.forEach(u => { u.scale.value = s; u.t.value = o.reduce ? 0 : now / 1000; }); lanH.u.scale.value = fw.u.scale.value = s; lanH.u.t.value = now / 1000; };
  const boatStep = (list, now, dt) => { if (o.reduce || !list) return; list.forEach(([b, v, lim], i) => { if (b.userData.y == null) { b.userData.y = b.position.y; b.rotation.y = v < 0 ? Math.PI : 0; } b.position.x += v * dt; if (b.position.x * Math.sign(v) > lim) b.position.x = -lim * Math.sign(v); b.position.y = b.userData.y + Math.sin(now / 900 + i) * .06; b.rotation.z = Math.sin(now / 1300 + i) * .012; }); };

  /* labels: nearest first; one that would sit on another steps aside */
  function place(list) {
    const taken = []; list.sort((a, b) => a.d - b.d);
    for (const l of list) {
      const w = l.el.w || (l.el.w = l.el.offsetWidth || 120), h = 40; let y = l.y, hid = false;
      if (y < 100 && l.spot) y = 100; if (y < 148 && l.x - w / 2 < 100) y = 148; l.x = Math.max(w / 2 + 6, Math.min(W - w / 2 - (y < (room && room.zone === 'hall' ? 322 : 282) ? 66 : 6), l.x)); if (y > H - 74) hid = true;
      for (let g = 0; g < 4; g++) { const c = taken.find(r => Math.abs(r.x - l.x) < (r.w + w) / 2 + 4 && Math.abs(r.y - y) < h); if (!c) break; if (l.spot) { hid = true; break; } y = c.y - h - 1; }
      if (W < 560 && y < 98 && !hid) y = 98;
      l.el.classList.toggle('hid', hid); if (!hid) taken.push({x: l.x, y, w}); l.el.style.transform = `translate3d(${l.x.toFixed(1)}px,${y.toFixed(1)}px,0) translate(-50%,-100%)`;
    }
  }

  /* per-frame */
  const v3 = V3(), hl = C(0xE9B98B);
  let last = performance.now(), shown = false;
  function frame(now) {
    const raw = now - last, dt = Math.min(.05, raw / 1000); last = now; governor(raw);
    if (Math.abs(modeGoal - modeT) > .002) { modeT += Math.sign(modeGoal - modeT) * Math.min(Math.abs(modeGoal - modeT), dt * (.25 + Math.abs(modeGoal - modeT) * 1.3)); if (room) room.applyMode(modeT); else applyMode(modeT); }
    stepFX(now, dt); waterStep(now);
    if (room) { roomFrame(now, dt); return; }
    if (fly.to) {
      const k = fly.dur ? Math.min(1, (now - fly.t0) / fly.dur) : 1, e = k >= 1 ? 1 : fly.slow ? 1 - Math.pow(1 - k, 4) : k, f = fly.from, g = fly.to;
      if (fly.dur || k >= 1 && o.reduce) { cur.t.set(lerp(f.t.x, g.t[0], e), lerp(f.t.y, g.t[1], e), lerp(f.t.z, g.t[2], e)); cur.th = lerp(f.th, g.th, e); cur.ph = lerp(f.ph, g.ph, e); cur.r = lerp(f.r, g.r, e); }
      if (k >= 1 || !fly.dur) fly.to = null;
    } else if (!ptrs.size && Math.abs(spin) > .0004) { cur.th += spin; spin *= Math.exp(-dt * 4); }   // let go of a drag and it glides to a stop
    else if (!o.reduce && now - idleSince > 6000 && !ptrs.size) cur.th += dt * .035;   // gentle drift while nobody is touching it
    const rr = cur.r * (camera.aspect < 1 ? 1.32 : 1);   // portrait phones need a step back to fit the same view
    camera.position.set(cur.t.x + rr * Math.sin(cur.ph) * Math.sin(cur.th), Math.max(1.5, cur.t.y + rr * Math.cos(cur.ph)), cur.t.z + rr * Math.sin(cur.ph) * Math.cos(cur.th));
    camera.lookAt(cur.t); if (camera.aspect < 1) { const lift = rr * .055; camera.position.y += lift; } camera.updateMatrixWorld();   // on a phone the building sits lower, clear of the buttons
    hemi.intensity = hemi.userData.b + flash * .9; sky0.u.t.value = now / 1000; boatStep(boats, now, dt);
    if (!o.reduce) { if (people[0]) people[0].step(now, dt, camera.position); if (people.crowd) people.crowd.step(now, dt, camera.position); kittyStep(people.cat, now, dt); const day = modeT < 1.5; birds.forEach((b, i) => { b.g.visible = day; b.a += dt * .11; b.g.position.set(Math.cos(b.a) * b.r, b.h + Math.sin(now / 1500 + i) * .7, Math.sin(b.a) * b.r); b.g.rotation.y = -b.a + Math.PI; const f = Math.sin(now / 130 + i * 1.7) * .55 * (Math.sin(now / 2100 + i) > -.3 ? 1 : .15); b.w[0].rotation.z = -f; b.w[1].rotation.z = f; }); }
    // highlight the selected zone
    const pulse = .16 + .1 * Math.sin(now / 520);
    for (const k in ZM) for (const z of ZM[k]) { if (k === selected && !queue.length) { z.m.emissive.copy(hl); z.m.emissiveIntensity = pulse * (z.glass ? 2 : 1); } else { z.m.emissive.setHex(z.hex); z.m.emissiveIntensity = z.glass ? M.glass.emissiveIntensity : z.ei; } }
    halosAt(dprNow() / Math.tan(camera.fov * D / 2) / 2, now); renderer.render(scene, camera);
    if (!shown) { shown = true; canvas.classList.add('on'); }
    const list = [];
    for (const k in labelBtns) {
      const b = labelBtns[k], d = v3.copy(anchors[k]).distanceTo(camera.position); v3.project(camera);
      const off = v3.z > 1 || Math.abs(v3.x) > 1.02 || v3.y < -1.05 || v3.y > 1.02 || queue.length > 0;
      b.classList.toggle('off', off); if (!off) { list.push({el: b, x: (v3.x + 1) / 2 * W, y: (1 - v3.y) / 2 * H - 8, d}); }
    }
    place(list);
  }
  const dprNow = () => renderer.getPixelRatio();

  /* ---------------- interiors: walk inside each room, first person ---------------- */
  // Each zone gets its own small scene, built the first time someone walks in. Same illustrative spirit as the
  // exterior: furniture and proportions are a plausible wedding setup, not the venue's real floor plan.
  const floor = (S, w, d, name, tile, x, z, rough = .5, y = 0) => { const m = flat(new T.PlaneGeometry(w, d), std(name === 'herring' ? 0xE4D6CB : 0xFFFFFF, rough, {map: K.tex(name, w / tile, d / tile)}), x, y, z); S.add(m); return m; };
  const mesh = (S, g, m, x, y, z, ry = 0, cast = false) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.rotation.y = ry; q.castShadow = cast; q.receiveShadow = !m.transparent; S.add(q); return q; };
  function panels(k, x0, x1, z, H, side, n, along) { const w = (x1 - x0) / n, t = .035; for (let i = 0; i < n; i++) { const c = x0 + w * (i + .5), W2 = w - .5; for (const [cy, h] of [[.62, .8], [H / 2 + .55, H - 1.75]]) for (const [u, v, a, b] of [[0, h / 2, W2, t], [0, -h / 2, W2, t], [-W2 / 2, 0, t, h], [W2 / 2, 0, t, h]]) along === 'z' ? k.put(GB, IM.ceil, z + side * .02, cy + v, c + u, .035, b, a) : k.put(GB, IM.ceil, c + u, cy + v, z + side * .02, a, b, .035); } along === 'z' ? k.put(GB, IM.ceil, z + side * .03, .07, (x0 + x1) / 2, .06, .14, x1 - x0) : k.put(GB, IM.ceil, (x0 + x1) / 2, .07, z + side * .03, x1 - x0, .14, .06); }
  function roundTable(k, x, z, r, seats, rnd) {
    k.put(X.tableCloth, M.clothVC, x, 0, z, r, .76, r, rnd() * 6); k.blob(x, z, r * 1.5); k.put(GC, IM.gold, x, .77, z, .19, .02, .19); k.put(GC, IM.gold, x, .95, z, .022, .36, .022); k.put(GC, IM.gold, x, 1.13, z, .1, .025, .1);
    roses(k, x, 1.2, z, 15, .24, rnd); for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; candle(k, x + Math.cos(a) * .29, .765, z + Math.sin(a) * .29, .024, .1); }
    for (let i = 0; i < seats; i++) { const a = i / seats * TAU + .2, dx = Math.cos(a), dz = Math.sin(a), ry = Math.atan2(dx, dz); k.put(X.setting, IM.set, x + dx * (r - .17), .762, z + dz * (r - .17), .82, .82, .82, ry); k.put(X.goblet, IM.goblet, x + Math.cos(a + .3) * (r - .3), .765, z + Math.sin(a + .3) * (r - .3), .85); chair(k, x + dx * (r + .42), z + dz * (r + .42), ry); }
  }
  function cocktail(k, x, z, rnd, stools) {   // high-top table with a tied-waist cloth
    k.put(X.cocktailCloth, M.clothVC, x, 0, z, 1, 1, 1, rnd() * 6); k.blob(x, z, .55); k.put(GR, IM.carpetEdge, x, .56, z, .135, .135, .9, 0, null, Math.PI / 2);
    k.put(GC, IM.gold, x, 1.16, z, .04, .12, .04); roses(k, x, 1.22, z, 7, .13, rnd); candle(k, x + .22, 1.1, z + .1, .022, .08); k.put(X.goblet, IM.goblet, x - .2, 1.1, z + .14, .9); k.put(X.goblet, IM.goblet, x + .05, 1.1, z - .24, .9);
    for (let i = 0; i < stools; i++) { const a = i * 2.4 + rnd(), sx = x + Math.cos(a) * .74, sz = z + Math.sin(a) * .74; k.put(GC, IM.gold, sx, .38, sz, .022, .76, .022); k.put(GR, IM.gold, sx, .28, sz, .15, .15, .15, 0, null, Math.PI / 2); k.put(GC, IM.gold, sx, .015, sz, .19, .03, .19); k.put(X.cushion, IM.tint, sx, .3, sz, .95, 1, .95, 0, 0xF6E1DC); k.blob(sx, sz, .3); }
  }
  function chandelier(k, x, y, z, r) {
    k.put(GC, IM.gold, x, y + .7, z, .014, 1.4, .014); k.put(GS, IM.gold, x, y + .12, z, .09, .16, .09);
    [[1, 0, 16], [.66, .3, 11], [.34, .56, 6]].forEach(([q, dy, n]) => { k.put(GR, IM.gold, x, y + dy, z, r * q, r * q, r * .5, 0, null, Math.PI / 2); for (let i = 0; i < n; i++) { const a = i / n * TAU + dy; k.put(GC, IM.candle0, x + Math.cos(a) * r * q, y + dy + .07, z + Math.sin(a) * r * q, .016, .11, .016); k.put(GS, IM.bulb1, x + Math.cos(a) * r * q, y + dy + .16, z + Math.sin(a) * r * q, .028, .045, .028); for (let j = 0; j < 3; j++) k.put(GI, IM.crystal, x + Math.cos(a + .2) * r * q * (1 - j * .06), y + dy - .09 - j * .1, z + Math.sin(a + .2) * r * q * (1 - j * .06), .024, .045, .024); } });
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU; k.put(GI, IM.crystal, x + Math.cos(a) * r * .3, y - .2 - (i % 3) * .1, z + Math.sin(a) * r * .3, .03, .055, .03); } k.halo(x, y + .2, z, 2.6 + r * 1.4, 0xFFB35F);
  }
  function lounge(k, x, z, rnd) {
    k.put(GC, IM.cocoa, x, .2, z, .4, .4, .4); k.put(GC, IM.gold, x, .41, z, .42, .02, .42); roses(k, x, .48, z, 8, .15, rnd); candle(k, x + .24, .42, z + .12, .024, .09); k.blob(x, z, .7);
    for (const s of [-1, 1]) { k.put(GB, IM.tint, x + s * 1.08, .2, z, .74, .24, 1.56, 0, 0xF7ECE2); for (const q of [-.38, .38]) k.put(X.cushion, IM.tint, x + s * 1.05, -.6, z + q, 1.75, 2, 1.8, 0, 0xFBF3EA); k.put(GB, IM.tint, x + s * 1.42, .52, z, .16, .66, 1.56, 0, 0xEBC5BF); k.put(GS, IM.tint, x + s * 1.26, .62, z - .45, .09, .19, .2, 0, 0x8E2C3E, 0, s * .3); for (const q of [-.7, .7]) for (const p of [.78, 1.38]) k.put(GC, IM.gold, x + s * p, .05, z + q, .02, .1, .02); k.blob(x + s * 1.1, z, .7, 1.1); }
  }
  const signTex = () => K.paint(384, 512, (g, w, h) => { g.fillStyle = '#FFFBF5'; g.fillRect(0, 0, w, h); g.strokeStyle = '#C7A46A'; g.lineWidth = 3; g.strokeRect(18, 18, w - 36, h - 36); g.textAlign = 'center'; g.fillStyle = '#7D2638'; g.font = '62px Allura, Charm, cursive'; g.fillText('Welcome', w / 2, 170); g.fillStyle = '#64504C'; g.font = '25px "Cormorant Garamond", Georgia, serif'; g.fillText('to the wedding of', w / 2, 226); g.fillStyle = '#5B1725'; g.font = '48px Allura, Charm, cursive'; const n = o.names.length ? o.names : ['W', 'M']; g.fillText(n[0], w / 2, 306, w - 70); g.font = '34px Allura, cursive'; g.fillText('&', w / 2, 350); g.font = '48px Allura, Charm, cursive'; if (n[1]) g.fillText(n[1], w / 2, 408, w - 70); });
  let sealT = null; const seal = () => { if (!sealT) { sealT = new T.TextureLoader().load(ART('seal-wm.webp')); sealT.colorSpace = T.SRGBColorSpace; } return new T.MeshStandardMaterial({map: sealT, transparent: true, roughness: .45, alphaTest: .05}); };
  const gobo = () => { const m = new T.MeshBasicMaterial({map: K.paint(512, 512, (g) => { g.strokeStyle = g.fillStyle = '#FFD9A0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 5; for (const r of [236, 218]) { g.beginPath(); g.arc(256, 256, r, 0, TAU); g.stroke(); } for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; g.beginPath(); g.ellipse(256 + Math.cos(a) * 196, 256 + Math.sin(a) * 196, 15, 6, a + .8, 0, TAU); g.fill(); } g.font = '190px "Cormorant Garamond", Georgia, serif'; g.fillText('W', 190, 262); g.fillText('M', 334, 262); g.font = '70px Allura, cursive'; g.fillText('&', 262, 344); }), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false}); return m; };

  // where the guests stand: [who, x, z, facing, colour, height]. Who they are and how they move: venue3d-people.js (f women, m men)
  const G = {blush: 0xE8BFBA, champ: 0xE6D0B4, sage: 0x9FB294, rose: 0xD99C98, cream: 0xF0E2CF, mauve: 0xCDB2C2, wood: 0xB8737A, grey: 0xC4BEB8, sand: 0xD3C2A8, taupe: 0xAA9A8A, steel: 0x93A0AE, moss: 0x95A08E, navy: 0x4A5468, coal: 0x4E4A4E, lilac: 0xC3ADD3, dusty: 0xD08F90};
  const at2 = (cx, cz, l, r = .92) => l.map(([w, a, c]) => [w, cx + Math.cos(a * D) * r, cz + Math.sin(a * D) * r, Math.atan2(-Math.cos(a * D), -Math.sin(a * D)), c]);   // round a high table, angles in degrees

  function buildHall(S, k, rnd) {
    const W = 24, D = 18, H = 4.9, B = -D / 2;
    floor(S, W, D, 'marble', 3, 0, 0, .22); k.put(GB, IM.ceil, 0, H + .05, 0, W, .1, D);
    k.put(GB, IM.wallC, -W / 2 - .05, H / 2, 0, .1, H, D); k.put(GB, IM.wallC, 0, H / 2, B - .05, W, H, .1); k.put(GB, IM.wallC, 0, H / 2, D / 2 + .05, W, H, .1);
    panels(k, -9, 9, -W / 2, H, 1, 6, 'z'); panels(k, -12, 12, D / 2, H, -1, 8); panels(k, -12, -5, B, H, 1, 2); panels(k, 5, 12, B, H, 1, 2);
    mesh(S, new T.PlaneGeometry(D, H), IM.glass, W / 2, H / 2, 0, -Math.PI / 2);
    for (let z = B; z <= D / 2; z += 3) { k.put(GB, M.white, W / 2, H / 2, z, .16, H, .16); if (z < D / 2) { k.put(GB, M.white, W / 2, H / 2 - .4, z + 1.5, .08, H - .8, .06); k.put(GB, M.white, W / 2, 2.95, z + 1.5, .08, .08, 3); mesh(S, K.arch(1.42, .05), M.white, W / 2, 3, z + 1.5, Math.PI / 2, true); mesh(S, curtain, IM.drape, W / 2 - .28, 0, z + .32, -Math.PI / 2); mesh(S, curtain, IM.drape, W / 2 - .28, 0, z + 2.68, -Math.PI / 2); } }
    k.put(GB, IM.gold, W / 2 - .28, H - .16, 0, .05, .05, D);
    S.add(flat(new T.PlaneGeometry(60, 90), M.lawn, W / 2 + 30, -.04, 0)); for (let i = 0; i < 16; i++) tree(k, W / 2 + 8 + rnd() * 24, -30 + rnd() * 60, 1 + rnd() * .6, rnd, i % 5 === 1); for (let i = 0; i < 22; i++) k.put(X.bush, M.leafVC, W / 2 + 1.4, .12, -10 + i, .7, .6, .7, i, GREENS[i % 4]);
    strand(S, k, [W / 2 + 2.5, 3.4, -8], [W / 2 + 2.5, 3.4, 8], .6, 16);
    for (const x of [-7.5, 7.5]) k.put(GB, IM.gold, x, H - .01, 0, .05, .03, D - 1); for (const z of [-6, 0, 6]) k.put(GB, IM.gold, 0, H - .01, z, 15, .03, .05);
    // stage: pleated ivory, wine velvet swags, the big ring of roses with the couple's seal
    k.put(GB, IM.ceil, 0, .2, B + 1.9, 10.4, .4, 3.8); k.put(GB, IM.gold, 0, .4, B + 3.8, 10.42, .035, .035); k.put(GB, IM.ceil, 0, .1, B + 4.1, 3.4, .2, .6);
    mesh(S, K.drape(10.6, H - .1, 26, .075), IM.drape, 0, 0, B + .2); for (const s of [-1, 1]) mesh(S, K.tied(2.6, H - .2, 9, .1), M.wine, s * 4.7, .1, B + .42); for (let i = 0; i < 4; i++) { const q = mesh(S, X.swag, M.wine, -3.98 + i * 2.65, H - .15, B + .5); q.scale.set(2.7, 1, 1); }
    k.put(GR, IM.gold, 0, 2.55, B + .85, 1.95, 1.95, 1.6); k.put(GR, IM.gold, 0, 2.55, B + .8, 1.72, 1.72, 1); mesh(S, new T.PlaneGeometry(1.5, 1.5), seal(), 0, 2.72, B + .62);
    for (let i = 0; i < 26; i++) { const t = Math.PI * (.62 + i / 25 * 1.32), w = 1 - Math.abs(i / 25 - .42) * .9; roses(k, Math.cos(t) * 1.93, 2.55 + Math.sin(t) * 1.93, B + .9, 7, .17 + w * .19, rnd, 0); }
    for (const s of [-1, 1]) { k.put(GC, IM.gold, s * 3.2, .85, B + 1.3, .2, .9, .2); roses(k, s * 3.2, 1.36, B + 1.3, 26, .46, rnd); k.put(GC, IM.gold, s * 4.3, .65, B + 2.1, .18, .5, .18); roses(k, s * 4.3, .94, B + 2.1, 20, .38, rnd); roses(k, s * 1.4, .46, B + .9, 18, .42, rnd); for (let i = 0; i < 4; i++) { const x = s * (2.1 + i * .75), h = .22 + (i * 7 % 3) * .14; k.put(GC, IM.goblet, x, .4 + h / 2 + .06, B + 3.4, .075, h + .12, .075); candle(k, x, .4, B + 3.4, .045, h); } }
    // the water-blessing set: two low benches, gold bowls and the conch stand
    for (const s of [-1, 1]) { k.put(GB, IM.gold, 1.9 + s * .5, .5, B + 2.7, .74, .2, .56); k.put(X.cushion, IM.tint, 1.9 + s * .5, .02, B + 2.7, 1.75, 1.25, 1.3, 0, 0xF6E1DC); } k.put(GB, IM.gold, 1.9, .54, B + 3.25, 1.7, .28, .34); for (const x of [-.55, 0, .55]) { k.put(X.goblet, IM.gold, 1.9 + x, .68, B + 3.25, 2.6, 1.1, 2.6); roses(k, 1.9 + x, .9, B + 3.25, 5, .1, rnd); }
    // dance floor, aisle
    k.put(GB, IM.gold, 0, .006, -2.6, 7, .014, 6); mesh(S, new T.PlaneGeometry(6.8, 5.8).rotateX(-Math.PI / 2), IM.dance, 0, .02, -2.6); const gb = mesh(S, new T.PlaneGeometry(4.6, 4.6).rotateX(-Math.PI / 2), gobo(), 0, .035, -2.6);
    k.put(GB, IM.carpetEdge, 0, .006, 4.7, 2.1, .012, 7.8); k.put(GB, IM.carpet, 0, .01, 4.7, 1.8, .014, 7.8); petals(k, -1.3, 1.3, .9, 8.6, 110, rnd, .03); for (let z = 1.6; z < 8.6; z += 1.7) for (const s of [-1, 1]) { k.put(GC, IM.gold, s * 1.42, .2, z, .1, .4, .1); roses(k, s * 1.42, .46, z, 9, .19, rnd); k.blob(s * 1.42, z, .3); }
    // friends round the high tables, and the ones who have come up to the dance floor to see: clapping, raising a glass, taking pictures
    const HALL_AT = {'-8.4,0.3': [['m5', 215, G.coal], ['f3', 310, G.sage]], '-8.4,4.4': [['f6', 330, G.cream]], '-5.3,0.3': [['m1', 212, G.navy], ['f8', 302, G.dusty]], '-5.3,4.4': [['f7', 222, G.champ], ['m4', 138, G.coal]], '5.3,0.3': [['f8', 322, G.lilac], ['m1', 228, G.sand]], '5.3,4.4': [['f3', 285, G.navy], ['m5', 20, G.sand]], '8.4,0.3': [['m4', 330, G.navy], ['f7', 232, G.dusty]]};
    const folk = [['f1', -1.95, 2.9, 2.98, G.lilac], ['m2', -3.0, 2.1, 2.5, G.coal], ['f2', -2.15, .35, 2.5, G.dusty], ['f5', 2.05, 2.9, -2.4, G.coal], ['f7', 3.2, 2.0, -2.5, G.champ], ['f4', 2.1, .3, -2.9, G.sage], ['m3', 3.4, .45, -2.8, G.sand], ['m6', -4.35, -2.2, 2.0, G.navy], ['f6', 4.15, -2.6, -2.0, G.blush]];
    // about 100 guests: 12 high-top tables (one per 8-10 people) and lounge corners seating ~24 elders
    let ci = 0; for (const x of [-8.4, -5.3, 5.3, 8.4]) for (const z of [-3.9, .3, 4.4]) { const cx = x + (rnd() - .5) * .4, cz = z + (rnd() - .5) * .4; cocktail(k, cx, cz, rnd, ci % 3 === 0 ? 2 : 0); if (ci % 3 !== 0) { for (let i = 0; i < 10; i++) rnd(); folk.push(...at2(cx, cz, HALL_AT[x + ',' + z] || [])); } ci++; }
    for (const [x, z] of [[-4.6, 7.2], [4.6, 7.2], [9.4, 7.2], [-9.6, -6.8]]) lounge(k, x, z, rnd);
    // cake
    k.put(X.tableCloth, M.clothVC, 6.4, 0, -6.4, .68, .8, .68); k.blob(6.4, -6.4, 1.1); [[.4, .3], [.31, .28], [.22, .26], [.13, .2]].reduce((y, [r, h], i) => { k.put(GC, IM.tint, 6.4, y + h / 2, -6.4, r, h, r, 0, i % 2 ? 0xF8E3DF : 0xFFFCF7); k.put(GR, IM.gold, 6.4, y + .015, -6.4, r, r, r * .9, 0, null, Math.PI / 2); for (let j = 0; j < 4; j++) { const a = j * .5 + i * 1.9 + .3; roses(k, 6.4 + Math.cos(a) * r, y + h * .3, -6.4 + Math.sin(a) * r, 3, .07, rnd); } return y + h; }, .82); k.put(X.heart, IM.gold, 6.4, 2.0, -6.4, .085, .085, .085);
    // bar along the solid wall
    k.put(GB, IM.cocoa, -10.9, .55, 4.8, .9, 1.1, 4.4); for (let i = 0; i < 5; i++) k.put(GB, IM.gold, -10.43, .55, 3.1 + i * .86, .02, .7, .04); k.put(GB, IM.gold, -10.9, 1.13, 4.8, 1.05, .05, 4.5); k.put(GB, IM.cocoa, -11.85, 1.9, 4.8, .25, 2.4, 4.4); for (const y of [1.28, 2.05]) k.put(GB, IM.gold, -11.68, y, 4.8, .3, .03, 4.3);
    for (let i = 0; i < 26; i++) { const y = 1.3 + (i % 2) * .77, z = 2.9 + (i >> 1) * .31, c = [0x7E9C6A, 0xB4505E, 0xE8D3B0, 0x8F7038][i % 4]; k.put(GC, IM.set0, -11.65, y + .14, z, .045, .28, .045, 0, c); k.put(GC, IM.set0, -11.65, y + .34, z, .018, .12, .018, 0, c); } for (let i = 0; i < 9; i++) k.put(X.goblet, IM.goblet, -10.75, 1.155, 3.2 + i * .4, 1); k.halo(-11.2, 2.4, 3.6, 2.6); k.halo(-11.2, 2.4, 6, 2.6);
    for (const z of [-6, -3, 0]) { k.put(GC, IM.gold, -W / 2 + .1, 2.7, z, .04, .4, .04); k.put(GS, M.bulb, -W / 2 + .16, 2.98, z, .07, .11, .07); k.halo(-W / 2 + .25, 2.98, z, 2.2); }
    for (const [x, z, y, r] of [[0, -2.6, H - 1.75, 1.15], [-6.8, -2.2, H - 1.5, .8], [6.8, -2.2, H - 1.5, .8], [-6.8, 4.2, H - 1.5, .8], [6.8, 4.2, H - 1.5, .8]]) chandelier(k, x, y, z, r);
    const beams = [[-2.6, 0xFFC9A0], [2.6, 0xFFC9A0], [0, 0xF7A9B4]].map(([x, c], i) => { const g = new T.Group(), m = IM.beam.clone(), b = mesh(g, new T.CylinderGeometry(.06, 1.25, 5, 28, 1, true).translate(0, -2.5, 0), m, 0, 0, 0); m.color.setHex(c); b.renderOrder = 4; g.position.set(x, H - .1, i === 2 ? -5.4 : .6); g.userData.i = i; S.add(g); return g; });
    const ct = kitty(S, 7.25, 0, -5.55, -.5), pair = {at: [-.35, .4, B + 2.75, 0], floor: [0, -2.6], walk: [[-.12, -5], [0, -2.6]], ground: (x, z) => z < -5.2 && Math.abs(x) < 5.2 ? .4 : z < -4.6 && Math.abs(x) < 1.7 ? .2 : Math.abs(x) < 3.4 && z < .3 ? .021 : 0};
    return {view: {pos: [0, 1.6, 6.2], from: [0, 2.2, 8.4], yaw: 0, pitch: .02}, box: [-10.4, 11, -5.4, 8.3], warm: [[0, 2.75, -3.9], [-6.7, 3.3, 1], [6.7, 3.3, 1], [0, 3.6, 3.5]], inside: true, sun: [30, 17, 5, 15], pair, folk, cat: ct, showMs: 40000, key: [3, .4, 3, -.2],
      show(v, now) { gb.material.opacity = v * .7; gb.rotation.y = Math.sin(now / 5200) * .3; beams.forEach((g, i) => { g.children[0].material.opacity = v * .36; g.rotation.z = Math.sin(now / 1500 + i * 2) * .22 * v - (i === 0 ? -.3 : i === 1 ? .3 : 0); g.rotation.x = Math.cos(now / 1800 + i) * .14 * v + (i === 2 ? -.4 : .42); }); }, dim: .7, stand: [0, 1.35, 0],
      spots: [{t: 'เวทีและซุ้มดอกไม้', e: 'Stage & floral ring', p: [0, 4.0, -7.6], s: [0, -2.3]}, {t: 'ตั่งหลั่งน้ำสังข์', e: 'Water blessing', p: [1.9, 1.25, -6]}, {t: 'ฟลอร์เต้นรำ', e: 'Dance floor', p: [2.7, .25, -1.2]}, {t: 'โต๊ะเค้ก', e: 'Cake table', p: [6.4, 2.2, -6.4]}, {t: 'โต๊ะค็อกเทล', e: 'Cocktail tables', p: [-5.3, 1.75, .3]}, {t: 'บาร์เครื่องดื่ม', e: 'Bar', p: [-10.9, 2.0, 4.8]}, {t: 'มุมนั่งผู้ใหญ่', e: 'Lounge seating', p: [4.6, 1.3, 7.2]}, {t: 'วิวสวน', e: 'Garden view', p: [11.6, 2.6, 1.5]}]};
  }
  function buildBallad(S, k, rnd) {
    const R = 7.5, H = 3.9, g0 = Math.PI - 1.95, gl = 3.9;
    S.add(flat(new T.CircleGeometry(R, 64), std(0xE4D6CB, .4, {map: K.tex('herring', 7)}), 0, 0, 0)); k.put(GC, IM.ceil, 0, H + .05, 0, R, .1, R); k.put(GC, M.slab, 0, -.25, 0, R + .3, .4, R + .3);
    const wl = (r, h, a, l, m) => mesh(S, new T.CylinderGeometry(r, r, h, 64, 1, true, a, l), m, 0, h / 2, 0); wl(R, H, g0, gl, IM.glass); wl(R, H, g0 + gl, TAU - gl, IM.wallIn);
    for (let i = 0; i <= 18; i++) { const a = g0 + gl * i / 18; k.put(GB, M.white, Math.sin(a) * R, H / 2, Math.cos(a) * R, .08, H, .12, a); if (i % 3 === 0) { const c = mesh(S, curtain, IM.drape, Math.sin(a) * (R - .22), 0, Math.cos(a) * (R - .22), a + Math.PI); c.scale.set(1, H / 4.7, 1); } }
    k.put(GR, IM.gold, 0, H - .04, 0, 4, 4, 2, 0, null, Math.PI / 2); k.put(GR, IM.gold, 0, .02, 0, R - .1, R - .1, .6, 0, null, Math.PI / 2); for (let i = 0; i < 40; i++) { const a = g0 + gl * i / 39; if (i % 2) k.put(X.bush, M.leafVC, Math.sin(a) * (R - .3), .05, Math.cos(a) * (R - .3), .28, .3, .28, a, GREENS[i % 4]); else roses(k, Math.sin(a) * (R - .3), .12, Math.cos(a) * (R - .3), 4, .16, rnd); }
    const boats2 = river(S, k, -4.4, -R - 2, rnd);
    for (const [x, z] of [[-3.4, -2.6], [0, -4.4], [3.4, -2.6], [-3.1, 1.1], [3.1, 1.1]]) roundTable(k, x, z, .74, 6, rnd);
    k.put(GB, IM.cocoa, 0, .18, 5.75, 3.7, .3, .95); for (const x of [-1.15, 0, 1.15]) k.put(X.cushion, IM.tint, x, -.75, 5.65, 2.75, 2.4, 2.1, 0, 0xEFCFC9); k.put(GB, IM.tint, 0, .75, 6.2, 3.7, .85, .22, 0, 0xE3B4AD); for (const x of [-1.4, 1.4]) k.put(GS, IM.tint, x, .72, 5.95, .22, .21, .1, 0, 0x8E2C3E, -.3); k.blob(0, 5.7, 2.4, .9);
    k.put(GC, IM.gold, 0, .22, 4.55, .42, .44, .42); roses(k, 0, .5, 4.55, 12, .2, rnd); k.blob(0, 4.55, .7);
    for (let i = 0; i < 13; i++) { const a = i / 13 * TAU, r = 1.6 + (i % 3) * 1.25, y = H - .75 - (i % 4) * .28; k.put(GC, IM.gold, Math.cos(a) * r, (y + H) / 2, Math.sin(a) * r, .006, H - y, .006); k.put(GS, M.bulb, Math.cos(a) * r, y, Math.sin(a) * r, .11); k.put(GR, IM.gold, Math.cos(a) * r, y, Math.sin(a) * r, .13, .13, .5, 0, null, Math.PI / 2); }
    const folk = [['f3', -5.8, -.65, 1.2, G.sage], ['m5', -4.8, -.45, -1.2, G.coal], ['m1', 4.75, -.5, 1.15, G.navy], ['f8', 5.75, -.65, -1.15, G.lilac], ['f5', -1.95, -.8, .55, G.navy], ['m4', 1.65, -1, -.6, G.sand], ['f4', 1.4, 1.75, -2.6, G.champ], ['f6', -1.65, 2.1, .8, G.dusty]];
    const ct = kitty(S, .55, .5, 5.62, Math.PI - .2, .95);
    return {view: {pos: [0, 1.6, 3.6], from: [0, 1.9, 5.4], yaw: 0, pitch: .01}, ring: [0, 0, 6.3], warm: [[0, 3, -2.5], [0, 3, 3]], inside: true, sun: [-16, 14, -24, 11], pair: {at: [-.2, 0, -1.1, 0]}, folk, cat: ct, boats: boats2, fw: {w: 84, y: [12, 28], z: -84, R: 14},
      spots: [{t: 'วิวแม่น้ำ 180°', e: '180° river view', p: [0, 2.9, -7.2]}, {t: 'โต๊ะแขก', e: 'Guest tables', p: [3.4, 1.65, -2.6]}, {t: 'มุมโซฟา', e: 'Lounge corner', p: [0, 1.55, 5.9]}]};
  }
  function buildRooftop(S, k, rnd) {
    const W = 26, D = 16; floor(S, W, D, 'planks', 3.2, 0, 0, .75); k.put(GB, M.slab, 0, -.3, 0, W + .4, .5, D + .4);
    for (const [x, z, a, d] of [[0, -D / 2, W, .04], [-W / 2, 0, .04, D], [W / 2, 0, .04, D]]) { k.put(GB, IM.glass, x, .55, z, a, 1.1, d); k.put(GB, IM.gold, x, 1.12, z, a === W ? W : .07, .05, d === D ? D : .07); }
    k.put(GB, M.white, 0, 1.5, D / 2, W, 3, .2); for (let i = 0; i < 26; i++) k.put(X.bush, M.leafVC, -12.5 + i, 2.95, D / 2 - .05, .7, .45, .5, i, GREENS[i % 4]);
    k.put(GB, IM.cocoa, 0, .55, D / 2 - 1.3, 5, 1.1, .8); for (let i = 0; i < 7; i++) k.put(GB, IM.gold, -2.2 + i * .73, .55, D / 2 - 1.71, .035, .75, .02); k.put(GB, IM.gold, 0, 1.12, D / 2 - 1.3, 5.1, .05, .9); k.put(GB, IM.cocoa, 0, 1.78, D / 2 - .25, 5, .05, .3);
    for (let i = 0; i < 18; i++) { const c = [0x7E9C6A, 0xB4505E, 0xE8D3B0, 0x8F7038][i % 4], x = -2.3 + i * .27; k.put(GC, IM.set0, x, 1.94, D / 2 - .27, .045, .28, .045, 0, c); k.put(GC, IM.set0, x, 2.13, D / 2 - .27, .018, .12, .018, 0, c); } for (let i = 0; i < 8; i++) k.put(X.goblet, IM.goblet, -2 + i * .3, 1.145, D / 2 - 1.45, 1); k.halo(-1.5, 2.6, D / 2 - .6, 2.4); k.halo(1.5, 2.6, D / 2 - .6, 2.4); mesh(S, new T.PlaneGeometry(1.1, 1.1), seal(), 0, 2.62, D / 2 - .13, Math.PI);
    [[-8.2, -3.4], [-3, -4.9], [3.6, -4.9], [9, -4.2], [-9.4, 2.4], [8.8, 2.3]].forEach(([x, z], i) => { k.put(GC, M.white, x, 1.35, z, .04, 2.7, .04); k.put(GK, i % 2 ? M.wine : M.umbrella, x, 2.75, z, 1.75, .6, 1.75); k.put(GS, IM.gold, x, 3.06, z, .06); lounge(k, x, z, rnd); k.halo(x, 2.4, z, 1.6); });
    for (const [x, z] of [[-4.9, .8], [3.9, .4], [6, -1.4], [-6.3, -6.4], [.4, -6.6], [-3.4, 3.7]]) { k.put(GC, IM.gold, x, .55, z, .03, 1.1, .03); k.put(GC, IM.gold, x, .015, z, .22, .03, .22); k.put(GC, IM.dance0, x, 1.11, z, .36, .035, .36); candle(k, x + .1, 1.13, z, .026, .1); k.put(X.goblet, IM.goblet, x - .12, 1.13, z + .08, 1); roses(k, x - .04, 1.17, z - .14, 4, .08, rnd); k.blob(x, z, .42); }
    const folk = [...at2(3.9, .4, [['f8', 325, G.blush], ['m1', 215, G.sand]]), ...at2(-4.9, .8, [['f3', 222, G.sage], ['m5', 325, G.navy]]), ['f2', -1.75, -2.35, 1.3, G.champ], ['m6', -2.4, -1.5, 1.65, G.coal], ['f5', 2.1, -2.45, -1.05, G.dusty], ['m4', 2.75, -1.75, -1.2, G.grey], ['f1', -2.3, 1.3, 2.48, G.lilac], ['m3', 6.9, -2.35, 2.9, G.navy], ['f6', 1.75, 4.95, -2.06, G.cream]];
    for (const x of [-W / 2 + .3, W / 2 - .3]) for (const z of [-D / 2 + .3, -1, D / 2 - 1.5]) k.put(GC, M.white, x, 1.9, z, .05, 3.8, .05);
    const l = W / 2 - .3, f = -D / 2 + .3, b = D / 2 - 1.5; [[[-l, 3.7, f], [l, 3.7, -1]], [[l, 3.7, -1], [-l, 3.7, b]], [[-l, 3.7, -1], [l, 3.7, f]], [[-l, 3.7, -1], [l, 3.7, b]]].forEach(([p, q]) => strand(S, k, p, q, .6, 26));
    for (let x = -11; x <= 11; x += 2.75) { k.put(GB, M.white, x, .28, f + .15, 1.7, .56, .5); for (let j = 0; j < 3; j++) k.put(X.bush, M.leafVC, x - .55 + j * .55, .62, f + .15, .42, .42, .36, j, GREENS[(j + Math.abs(x | 0)) & 3]); roses(k, x, .85, f + .2, 6, .2, rnd); }
    const boats2 = river(S, k, -11, -D / 2 - 4, rnd), ct = kitty(S, 1.9, 1.145, D / 2 - 1.3, Math.PI + .2, .95);
    return {view: {pos: [0, 1.6, 4], from: [0, 2.6, 6.4], yaw: 0, pitch: .05}, box: [-12, 12, -6.6, 6.1], warm: [[0, 3, -3.4], [-7, 3, 2], [7, 3, 2]], inside: false, sun: [-22, 30, -16, 16], pair: {at: [.3, 0, -1.9, .1]}, folk, cat: ct, boats: boats2, fw: {w: 110, y: [24, 44], z: -96, R: 17},
      spots: [{t: 'วิวแม่น้ำและสะพาน', e: 'River & bridges', p: [0, 2.9, -40]}, {t: 'โซนเลานจ์ใต้ร่ม', e: 'Umbrella lounges', p: [-3, 1.4, -4.9]}, {t: 'บาร์ดาดฟ้า', e: 'Rooftop bar', p: [0, 1.6, D / 2 - 1.3]}]};
  }
  function buildGarden(S, k, rnd) {
    S.add(flat(new T.CircleGeometry(9, 72), M.lawn, 0, 0, 0), flat(new T.RingGeometry(9, 10.7, 72), M.path, 0, .01, 0), flat(new T.PlaneGeometry(200, 90), M.ground, 0, -.03, 31.7), flat(new T.PlaneGeometry(30, 6), M.path, 0, -.01, -10));
    const t0 = -2.09, tl = 4.19, cyl = (r, h, y, m) => mesh(S, new T.CylinderGeometry(r, r, h, 90, 1, true, t0, tl), m, 0, y, 0);
    cyl(12.4, 10, 5, M.inner); for (let f = 0; f < 3; f++) { cyl(11.15, 2.7, f * 3.2 + 1.7, M.glass); cyl(11.1, .3, f * 3.2 + 3.2, IM.wallIn); cyl(11.08, .05, f * 3.2 + 3.05, IM.gold); for (let i = 0; i <= 40; i++) { const a = t0 + tl * i / 40; k.put(GB, M.white, Math.sin(a) * 11.1, f * 3.2 + 1.7, Math.cos(a) * 11.1, .1, 2.8, .12, a); if (i % 4 === 2) { k.put(GS, M.bulb, Math.sin(a) * 11.9, f * 3.2 + 2.8, Math.cos(a) * 11.9, .12); k.halo(Math.sin(a) * 11.6, f * 3.2 + 2.8, Math.cos(a) * 11.6, 2, 0xFFB968); } } }
    const dk = mesh(S, new T.BoxGeometry(48, .2, 3.4), M.deck, 0, .05, -12.3); dk.receiveShadow = true; for (let x = -23; x <= 23; x += 2) k.put(GB, M.white, x, .62, -13.9, .09, 1, .09); k.put(GB, IM.gold, 0, 1.13, -13.9, 46.5, .06, .11); k.put(GB, M.white, 0, .7, -13.9, 46.5, .04, .05); for (let x = -16.5; x <= 17; x += 5.5) { k.put(GC, IM.cocoa, x, 1.25, -13.4, .05, 2.4, .05); k.put(GS, M.bulb, x, 2.6, -13.4, .15); k.halo(x, 2.6, -13.4, 2.2); }
    const boats2 = river(S, k, -.6, -14.2, rnd);
    for (let i = 0; i < 96; i++) { const a = i / 96 * TAU, r = 8.8 + rnd() * .35; if (Math.abs(Math.sin(a)) < .16 && Math.cos(a) > 0) continue; k.put(X.bush, M.leafVC, Math.sin(a) * r, .1, Math.cos(a) * r, .33, .3, .33, a, GREENS[i % 4]); if (i % 3 === 0) roses(k, Math.sin(a) * r, .3, Math.cos(a) * r, 5, .19, rnd); }
    // photo garden: no seating, just places to stand and smile
    // 1 · giant floral ring (the "ring" of Ring Garden) with a rug to stand on
    const hz = -5.2; k.put(GR, IM.gold, 0, 2.05, hz, 1.8, 1.8, 2.2); k.put(GB, IM.gold, 0, .05, hz, 1.8, .1, .6);
    for (let i = 0; i < 40; i++) { const q = i / 39, t = Math.PI * (.72 + q * 1.5), w = 1 - Math.abs(q - .42) * 1.1; roses(k, Math.cos(t) * 1.8, 2.05 + Math.sin(t) * 1.8, hz + .04, 7, .15 + w * .22, rnd, 0); }
    for (const s of [-1, 1]) { roses(k, s * 1.15, .22, hz + .35, 22, .5, rnd); roses(k, s * 1.95, .12, hz + .5, 14, .36, rnd); for (let i = 0; i < 3; i++) { const h = .3 + i * .16; candle(k, s * (2.5 + i * .26), .02, hz + .75 - i * .2, .05, h); } }
    k.put(GC, IM.carpetEdge, 0, .012, hz + 1.7, 1.55, .02, 1.1); k.put(GC, IM.carpet, 0, .016, hz + 1.7, 1.47, .024, 1.03); petals(k, -2.4, 2.4, hz + .4, hz + 4.6, 90, rnd, .035);
    // 2 · flower wall, left
    const fw2 = [-5.4, -1.6], fa = .75, onW = (u, d) => [fw2[0] + Math.cos(fa) * u + Math.sin(fa) * d, fw2[1] - Math.sin(fa) * u + Math.cos(fa) * d]; k.put(GB, IM.tint, fw2[0], 1.4, fw2[1], 3.4, 2.8, .14, fa, 0x7E9C6A);
    for (let i = 0; i < 260; i++) { const u = (i % 20) / 19 - .5 + (Math.floor(i / 20) % 2) * .025, v = Math.floor(i / 20) / 12, [px, pz] = onW(u * 3.25, .08), s = .105 + rnd() * .05, q = Math.sin(u * 5 + v * 4) + rnd() * .9 - .3; k.put(X.rose, M.rose, px, .1 + v * 2.6, pz, s, s, s, fa + (rnd() - .5) * .7, q > .75 ? FLW[3] : q > .2 ? FLW[2] : q > -.5 ? FLW[0] : FLW[1], Math.PI / 2 + (rnd() - .5) * .6); if (i % 3 === 0) k.put(X.leaf, M.leafVC, px, .1 + v * 2.6, pz + .03, .2, .2, .2, fa + rnd() * 3 - 1.5, GREENS[i % 4], -.4); }
    // 3 · golden frame with a blush drape, right
    const gf = [5.4, -1.6], ga = -.75, onF = (u, d) => [gf[0] + Math.cos(ga) * u + Math.sin(ga) * d, gf[1] - Math.sin(ga) * u + Math.cos(ga) * d]; mesh(S, K.drape(2.7, 2.8, 9, .055), IM.blushD, gf[0], .02, gf[1], ga); { const [x, z] = onF(0, .1); mesh(S, new T.PlaneGeometry(1.05, 1.05), seal(), x, 1.72, z, ga); }
    for (const [u, y, w, h] of [[0, 2.86, 2.95, .16], [0, .08, 2.95, .16], [-1.4, 1.47, .16, 2.94], [1.4, 1.47, .16, 2.94]]) { const [x, z] = onF(u, .1); k.put(GB, IM.gold, x, y, z, w, h, .16, ga); } { const [a, b] = onF(-1.3, .22), [c, d] = onF(1.3, .22); roses(k, a, 2.75, b, 24, .46, rnd, ga); roses(k, c, .4, d, 22, .44, rnd, ga); }
    // camera on a tripod and a ring light facing the hoop
    const cz = -.7, cx = .95; for (let i = 0; i < 3; i++) k.put(GC, IM.cocoa, cx + Math.sin(i * 2.09) * .16, .62, cz + Math.cos(i * 2.09) * .16, .016, 1.3, .016, i * 2.09, null, .14); k.put(GB, IM.cocoa, cx, 1.33, cz, .22, .15, .13); k.put(GC, IM.cocoa, cx, 1.33, cz - .1, .05, .1, .05, 0, null, Math.PI / 2);
    k.put(GC, IM.cocoa, 1.9, .8, cz + .1, .016, 1.6, .016); k.put(GR, M.bulb, 1.9, 1.75, cz + .1, .3, .3, .6);
    // a welcome sign on an easel, lanterns along the path
    mesh(S, new T.PlaneGeometry(.78, 1.04), std(0xFFFFFF, .7, {map: signTex()}), -3.2, 1.32, -3.1, .36); k.put(GB, IM.gold, -3.212, 1.32, -3.13, .84, 1.1, .02, .36); for (const s of [-1, 1]) k.put(GC, IM.gold, -3.2 + s * .26, .62, -3.16 - s * .09, .015, 1.24, .015, .36, null, 0, s * .1); roses(k, -3.54, 1.8, -2.93, 9, .2, rnd, .36); k.blob(-3.2, -3.16, .55);
    for (let i = 0; i < 12; i++) { const a = -2.75 + i * .5, r = 7.9; k.put(GB, IM.gold, Math.sin(a) * r, .02, Math.cos(a) * r, .24, .03, .24, a); k.put(GB, IM.gold, Math.sin(a) * r, .42, Math.cos(a) * r, .24, .03, .24, a); k.put(GB, IM.goblet, Math.sin(a) * r, .22, Math.cos(a) * r, .2, .38, .2, a); candle(k, Math.sin(a) * r, .035, Math.cos(a) * r, .05, .16); }
    for (const z of [-6.5, -3.2, 0, 3.2, 6.5]) { const x = Math.sqrt(10.6 * 10.6 - z * z); strand(S, k, [-x, 4.2, z], [x, 4.2, z], .9, 18); if (z < 0) for (const s of [-x, x]) k.put(GC, M.white, s, 2.1, z, .05, 4.2, .05); }
    for (const [x, b] of [[-21, 0], [-16, 1], [16, 0], [21, 1]]) tree(k, x, -9.4, 1.25, rnd, b);
    const folk = [['m3', -1.15, -.5, 2.82, G.sand], ['f1', -1.95, -1.1, 2.53, G.lilac], ['f2', 3.05, -2.75, -1.75, G.champ], ['m2', 3.55, -1.9, -1.95, G.coal], ['f3', ...onW(-.42, .72), fa + .25, G.blush], ['f6', ...onW(.42, .72), fa - .1, G.sage], ['m4', ...onF(-.42, .85), ga + .12, G.grey], ['f5', ...onF(.36, .85), ga - .12, G.rose], ['m1', 6.2, 2.1, .75, G.navy], ['f8', 6.95, 1.35, -1.2, G.dusty]];
    const ff = K.halos(Array.from({length: 46}, () => [(rnd() - .5) * 17, .4 + rnd() * 2.6, (rnd() - .5) * 15, .22 + rnd() * .2, 0xFFE08A, 1])); S.add(ff.mesh); allHalos.push(Object.assign(ff.u, {fire: 1}));
    const ct = kitty(S, -4.05, 0, -2.75, .75);
    return {view: {pos: [0, 1.6, 4.2], from: [0, 3, 7.6], yaw: 0, pitch: .05}, ring: [0, 0, 10.2], warm: [[0, 3.4, -2.6], [-5, 3, 1.5], [5, 3, 1.5]], inside: false, sun: [-20, 27, 12, 14], pair: {at: [-.05, .03, hz + 1.6, 0]}, folk, cat: ct, boats: boats2, step(now) { ff.mesh.position.set(Math.sin(now / 2600) * .35, Math.sin(now / 1900) * .22, Math.cos(now / 3100) * .35); },
      spots: [{t: 'ซุ้มห่วงดอกไม้', e: 'Floral ring', p: [0, 4.25, -5.2], s: [-.3, .5]}, {t: 'กำแพงดอกไม้', e: 'Flower wall', p: [-5.4, 3.15, -1.6], s: [-2.7, 1.3]}, {t: 'กรอบรูปทอง', e: 'Golden frame', p: [5.4, 3.35, -1.6], s: [2.7, 1.3]}, {t: 'ริมแม่น้ำ', e: 'Riverside', p: [6, 1.7, -13], s: [3.4, -7]}]};
  }
  function buildMoon(S, k, rnd) {
    const W = 10, D = 7, H = 3.4, cx = -W / 2 - 4.2;
    floor(S, W, D, 'herring', 2.4, 0, 0, .42); k.put(GB, IM.ceil, 0, H + .05, 0, W, .1, D); k.put(GB, IM.wallC, 0, H / 2, D / 2 + .05, W, H, .1); k.put(GB, IM.wallC, 0, H / 2, -D / 2 - .05, W, H, .1); k.put(GB, IM.wallC, W / 2 + .05, H / 2, 0, .1, H, D);
    panels(k, -5, 5, D / 2, H, -1, 4); panels(k, -5, 5, -D / 2, H, 1, 4); panels(k, -3.5, 3.5, W / 2, H, -1, 3, 'z'); mesh(S, new T.PlaneGeometry(D, H), IM.glass, -W / 2, H / 2, 0, Math.PI / 2); for (let z = -D / 2; z <= D / 2 + .01; z += 1.4) k.put(GB, M.white, -W / 2, H / 2, z, .1, H, .1); for (const z of [-3.1, 3.1]) { const c = mesh(S, curtain, IM.drape, -W / 2 + .22, 0, z, Math.PI / 2); c.scale.y = H / 4.7; }
    k.put(GB, IM.gold, 0, 1.8, D / 2 - .02, 1.6, 2.2, .04); k.put(GB, IM.crystal, 0, 1.8, D / 2 - .045, 1.46, 2.06, .03); mesh(S, new T.PlaneGeometry(1.2, 1.2), seal(), W / 2 - .06, 1.95, 0, -Math.PI / 2);
    // courtyard with the spiral stair
    S.add(flat(new T.PlaneGeometry(14, 14), M.path, cx - 1.8, -.02, 0)); mesh(S, new T.CylinderGeometry(4.1, 4.1, .5, 48, 1, true, 2.2, 5), IM.wallIn, cx, .25, 0);
    k.put(GB, M.white, cx - 4.6, 3.2, 0, .3, 6.4, 11); k.put(GB, M.white, cx, 3.2, -5.4, 9.5, 6.4, .3); k.put(GB, M.white, cx, 3.2, 5.4, 9.5, 6.4, .3); for (let i = 0; i < 60; i++) k.put(X.bush, M.leafVC, cx - 4.4, .3 + rnd() * 5.6, -5 + rnd() * 10, .3, .5, .5, rnd() * 6, GREENS[i % 4]); for (let i = 0; i < 16; i++) roses(k, cx - 4.1, .6 + rnd() * 4.4, -4.6 + rnd() * 9.2, 4, .17, rnd, Math.PI / 2);
    k.put(GC, M.white, cx, 2.2, 0, .14, 4.4, .14); for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 1.8 + .4; k.put(GB, M.slab, cx + Math.cos(t) * .85, .18 + i * .17, Math.sin(t) * .85, 1.5, .07, .46, -t); k.put(GC, IM.gold, cx + Math.cos(t) * 1.55, .68 + i * .17, Math.sin(t) * 1.55, .012, .95, .012); if (i % 3 === 1) candle(k, cx + Math.cos(t) * 1.35, .215 + i * .17, Math.sin(t) * 1.35, .035, .13); }
    { const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 1.8 + .4; pts.push(V3(cx + Math.cos(t) * 1.55, 1.15 + i / 40 * 4.1, Math.sin(t) * 1.55)); } mesh(S, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 80, .035, 6), IM.gold, 0, 0, 0); }
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3; if (Math.cos(a) > .75) continue; k.put(GC, M.white, cx + Math.cos(a) * 3.3, .35, Math.sin(a) * 3.3, .33, .7, .33); k.put(X.bush, M.leafVC, cx + Math.cos(a) * 3.3, .75, Math.sin(a) * 3.3, .7, .85, .7, a, GREENS[i % 4]); roses(k, cx + Math.cos(a) * 3.3, 1.22, Math.sin(a) * 3.3, 6, .26, rnd); k.blob(cx + Math.cos(a) * 3.3, Math.sin(a) * 3.3, .6); }
    strand(S, k, [cx - 4.4, 4.2, -5.2], [cx + 3.6, 3.5, 5.2], .6, 16); strand(S, k, [cx - 4.4, 4.2, 5.2], [cx + 3.6, 3.5, -5.2], .6, 16);
    // long dinner table
    const cloth = K.grid(170, 4, (u, v) => { const L2 = 6.4, D2 = 1.2, p = (L2 + D2) * 2, s = u * p, f = .03 * v * Math.cos(s * 9), e = v * .05 + f; let x, z; if (s < L2) { x = s - L2 / 2; z = D2 / 2 + e; } else if (s < L2 + D2) { x = L2 / 2 + e; z = D2 / 2 - (s - L2); } else if (s < L2 * 2 + D2) { x = L2 / 2 - (s - L2 - D2); z = -D2 / 2 - e; } else { x = -L2 / 2 - e; z = -D2 / 2 + (s - L2 * 2 - D2); } return [x, .76 * (1 - v), z]; }); const cm = mesh(S, cloth, M.clothD, 0, 0, 0); cm.castShadow = true;
    k.put(GB, M.cloth, 0, .755, 0, 6.4, .012, 1.2); k.put(GB, IM.carpetEdge, 0, .764, 0, 6.42, .008, .34); k.blob(0, 0, 3.9, 1.15);
    for (let i = 0; i < 9; i++) roses(k, -2.8 + i * .7, .82, 0, 9, .2, rnd); for (let i = 0; i < 16; i++) candle(k, -2.98 + i * .4, .77, (i % 2 ? .21 : -.21), .02, .14 + (i % 3) * .05);
    for (let i = 0; i < 7; i++) { const x = -2.7 + i * .9; for (const s of [-1, 1]) { chair(k, x, s * .98, s < 0 ? Math.PI : 0); k.put(X.setting, IM.set, x, .762, s * .42, .85, .85, .85, s < 0 ? Math.PI : 0); k.put(X.goblet, IM.goblet, x + .2, .765, s * .3, .9); } }
    for (const x of [-2, 0, 2]) { k.put(GC, IM.gold, x, H - .4, 0, .008, .8, .008); chandelier(k, x, H - 1.0, 0, .42); }
    for (const z of [-2.3, 0, 2.3]) { k.put(GC, IM.gold, W / 2 - .08, 2.5, z ? z : 9, .03, .3, .03); if (z) { k.put(GS, M.bulb, W / 2 - .14, 2.72, z, .06, .09, .06); k.halo(W / 2 - .2, 2.72, z, 1.7); } }
    const fa = K.halos(Array.from({length: 90}, (_, i) => i < 55 ? [(rnd() - .5) * 9, 1.3 + rnd() * 1.9, (rnd() - .5) * 6, .16 + rnd() * .16, 0xFFD58A, 1] : [cx + (rnd() - .5) * 7, .6 + rnd() * 4, (rnd() - .5) * 8, .2 + rnd() * .22, 0xFFD58A, 1])); fa.u.k.value = 0; fa.mesh.renderOrder = 6; S.add(fa.mesh);
    const fc = []; for (let i = 0; i < 22; i++) { const s = i < 11 ? -1 : 1, x = -4.4 + (i % 11) * .88; k.put(GC, IM.goblet, x, .11, s * 3.15, .07, .22, .07); candle(k, x, .01, s * 3.15, .035, .12 + (i % 3) * .04); fc.push(x); }
    const folk = [['f8', -2.35, -2.2, 1.0, G.lilac], ['m1', -1.35, -2.25, -.55, G.navy], ['f2', cx + 1.85, 1.05, 1.1, G.champ], ['m2', cx + 1.7, 2.2, 1.85, G.sand], ['f7', cx + 3.2, -.65, -.05, G.dusty], ['m4', cx + 2.3, -.95, .3, G.grey]], ct = kitty(S, cx + Math.cos(1.35 + .4) * .95, .18 + 4 * .17 + .035, Math.sin(1.35 + .4) * .95, .9, .85);
    return {view: {pos: [3.9, 1.55, 2.3], from: [4.4, 1.8, 2.6], yaw: 1.02, pitch: -.1}, box: [cx - 3, 4.5, -2.9, 2.9], solid: [-3.5, 3.5, -1.35, 1.35], warm: [[-1.8, 2.5, 0], [2, 2.5, 0], [cx, 2.8, 1]], inside: true, sun: [-22, 20, 9, 12], pair: {at: [cx + 3.05, 0, 1.7, 1.15]}, folk, cat: ct, showMs: 60000, dim: .82, fairy: 1,
      show(v, now) { fa.u.k.value = v; fa.mesh.position.set(Math.sin(now / 2300) * .1, Math.sin(now / 1700) * .1, 0); }, extra: fa.u,
      spots: [{t: 'โต๊ะยาวแบบดินเนอร์', e: 'Long dinner table', p: [-.6, 1.5, 0]}, {t: 'คอร์ทบันไดเวียน', e: 'Spiral-stair courtyard', p: [cx, 3.5, 0]}]};
  }
  const EVE = C(0xC9B4C4), LAMP = C(0xFFC08A), NOON = C(0xFFE6CE);   // lamps are whiter by day, so the gown is white and faces are clear; golden in the evening and during the show
  function roomLights(S, spec) {
    const inside = spec.inside, h = new T.HemisphereLight(0xFFFFFF, 0xD8C6B6, 1), s = new T.DirectionalLight(0xFFF2DE, 1.5), sk = K.sky(), q = spec.sun, d0 = V3(q[0], q[1], q[2]); s.position.copy(d0);
    s.castShadow = true; s.shadow.mapSize.set(1536, 1536); Object.assign(s.shadow.camera, {left: -q[3], right: q[3], top: q[3], bottom: -q[3], near: 1, far: 90}); s.shadow.bias = -.0006; s.shadow.normalBias = .03; s.shadow.radius = 3; S.add(h, s, sk.mesh);
    const pts = spec.warm.map(p => { const l = new T.PointLight(0xFFC08A, 0, 18, 1.6); l.position.set(p[0], p[1], p[2]); S.add(l); return l; }); S.fog = new T.Fog(0xF3EBDD, 90, 420);
    return {hemi: h, sky: sk.u, apply(m) {
      shared(m); setSky(sk.u, m); cf(S.fog.color, 'hor', m); const v = spec.v || 0, dm = 1 - v * (spec.dim || 0); S.environment = inside ? envRoom() : envSky(Math.round(m));
      S.environmentIntensity = (inside ? lerp(.62, .26, m / 2) : nf('env', m)) * dm; h.userData.b = (inside ? lerp(.72, .3, m / 2) : nf('hemi', m) * .9) * dm;
      if (inside) { h.color.setHex(0xFFF8F1).lerp(EVE, Math.min(1, m / 2)); h.groundColor.setHex(0xE2CDBD); } else { cf(h.color, 'hemiS', m); cf(h.groundColor, 'hemiG', m); }
      cf(s.color, 'light', m); s.intensity = nf('sun', m) * (inside ? .95 : 1) * dm; pts.forEach((l, i) => { l.color.copy(inside ? NOON : LAMP).lerp(LAMP, Math.min(1, Math.max(m, v))); const p = spec.warm[i], k = spec.key && i === spec.key[0] ? v : 0, q = spec.key || p; l.intensity = (inside ? lerp(2.6, 7.5, Math.min(1, Math.max(m, v))) * (1 - v * .35) : lerp(0, 13, Math.min(1, m * .8))) * (1 + k * 1.6); if (k || l.userData.k) l.position.set(lerp(p[0], q[1], k), lerp(p[1], q[2], k), lerp(p[2], q[3], k)); l.userData.k = k; }); reshade();
    }};
  }
  const walkMark = new T.Mesh(new T.RingGeometry(.2, .27, 40), new T.MeshBasicMaterial({color: 0xFFF3DC, transparent: true, opacity: 0, depthWrite: false, toneMapped: false})); walkMark.rotation.x = -Math.PI / 2; walkMark.renderOrder = 3;
  function buildRoom(zone) {
    const S = new T.Scene(), k = kit(S), rnd = prng(zone.length * 13 + 5);
    const spec = ({hall: buildHall, ballad: buildBallad, rooftop: buildRooftop, moonlight: buildMoon}[zone] || buildGarden)(S, k, rnd); k.done();
    spec.v = 0; const li = roomLights(S, spec); return Object.assign(spec, {scene: S, zone, li, applyMode: li.apply});
  }

  /* bringing the people in: fetched once for all rooms, made ready out of sight, and never waited for */
  let company = null, star = null;   // star = the one bride and groom who are in whichever room the visitor is
  const cast = () => company || (company = (navigator.connection && navigator.connection.saveData ? Promise.reject('data saver') : import('./venue3d-people.js').then(m => m.loadPeople(T, {aniso: Math.min(8, renderer.capabilities.getMaxAnisotropy()), breath: o.breath, init: t => renderer.initTexture(t)}))).catch(e => { console.warn('venue3d people:', e); return null; }));
  canvas.addEventListener('webglcontextrestored', () => { ENV.length = 0; envRoomT = null; room ? room.applyMode(modeT) : applyMode(modeT); if (company) company.then(P => P && P.again()); });   // a phone may drop the graphics of a page left in the background: reflections, shadows and faces have to be made again
  const troupe = (P, list, far, s) => { const c = P.crowd(list.map(([k, x, z, ry, color, y]) => ({k, x, z, ry, color, y, s})), {far}), b = kit(c.g); list.forEach(f => b.blob(f[1], f[2], .42, .42, f[5] || 0, s || 1)); b.done(); return c; };
  const fill = r => r.fill || (r.fill = (async () => {
    const P = await cast(); if (gone) return;
    if (P) { if (!star) { star = P.couple(); star.blob = shade(2.1, 1.35); star.g.add(star.blob); } r.crowd = troupe(P, r.folk, false); r.applyMode(modeT); await ease(r.crowd.g, rcam, r.scene); await ease(star.g, rcam, r.scene); if (gone) return; r.scene.add(r.crowd.g); }
    else { const k = kit(r.scene); r.folk.forEach((f, i) => doll(k, f, i)); k.done(); r.couple = dolls(r.scene, r.pair); }
    r.full = true; if (room === r) greet(r);
  })());
  function greet(r) { if (!r.full) return; if (star) { r.scene.add(star.g); star.home(r.pair); r.couple = star; } reshade(); }
  async function fillOutside() {   // the wedding seen from the river: the couple under the flower ring, friends on the lawn, by the doors and on the roof
    const P = await cast(), pair = {at: [0, .06, -3.1, Math.PI]}, y = 3 * FL + .37, on = (r, a, ry, k, c, h) => { const p = P3(r, a * D); return [k, p.x, p.z, ry, c, h]; }; if (gone) return;
    const list = [['m3', 1.35, -7.2, -.3, G.sand, .06], ['f4', -1.5, -7, .36, G.mauve, .06], ['f8', 4.4, 1.5, .5, G.blush, .06], ['m1', 5, 2.5, -2.5, G.navy, .06], ['f3', -4.6, 2.2, 1.1, G.sage, .06], ['m5', -3.5, 2.6, -1.4, G.sand, .06], ['f2', -4.1, 3.4, 3, G.champ, .06], ['f6', 3.1, 5.4, 2.6, G.cream, .06], ['m2', 2.1, 5.2, 1.9, G.taupe, .06], ['f5', -2.7, 6.2, 2.9, G.navy, .06], ['m4', -1.7, 6.3, -2.9, G.grey, .06],
      on(9.9, 14, -1.7, 'f1', G.champ, .03), on(9.8, 21, -1.2, 'm1', G.navy, .03), on(9.9, 160, 1.4, 'f3', G.rose, .03), on(9.8, 167, 1.8, 'm5', G.grey, .03), ['f6', -6.4, -12.2, 2.9, G.blush, .16], ['m1', -5.3, -12.4, -2.8, G.sand, .16], ['f2', 7.2, -12.3, 3.3, G.mauve, .16],
      on(12.2, 74, 3, 'f1', G.cream, y), on(12.3, 79, -2.9, 'm1', G.steel, y), on(12.2, 104, 3.1, 'f6', G.rose, y), on(12.4, 109, 2.9, 'm2', G.sand, y), on(12.2, 128, 2.6, 'f3', G.sage, y)];
    if (!P) { const k = kit(root); list.forEach((f, i) => doll(k, f, i)); k.done(); people[0] = dolls(root, pair, 1.3); reshade(); return; }
    const c = P.couple({far: true}), b = troupe(P, list, true, 1.12); c.home(pair, 1.15); c.g.add(shade(2.1, 1.35)); await ease(c.g, camera, scene); await ease(b.g, camera, scene);
    for (const g of [c.g, ...b.g.children.slice()]) { if (gone) return; root.add(g); reshade(); await o.breath(); }   // one at a time, so no single picture has to carry them all
    people[0] = c; people.crowd = b;
  }

  const rooms = {}, rcam = new T.PerspectiveCamera(62, 1.6, .08, 900);
  const look = {yaw: 0, pitch: 0, cy: 0, cp: 0, fov: 62, t0: 0, idle: 0, x: 0, z: 0, gx: 0, gz: 0, vx: 0, vz: 0, bob: 0, aim: null, up: null, zoom: null, w: 0, want: 0, call: false, f: 62, hold: 0};   // up … = lined up with a picture (w: 0 the visitor's own view … 1 the picture's); call = tell the page when the stage is reached
  const clampP = v => Math.min(.75, Math.max(-.65, v)), clampF = v => Math.min(78, Math.max(28, v));
  const labelsEl = stage.querySelector('.v3d-labels'), veil = stage.querySelector('.v3d-veil');
  const floorPlane = new T.Plane(V3(0, 1, 0), 0), ray = new T.Raycaster(), hit = V3(), ndc = new T.Vector2();
  let gone = false, room = null, swapT = 0, swapSeq = 0, spotEls = [], tick = 0;
  const idle = window.requestIdleCallback ? f => requestIdleCallback(f, {timeout: 1500}) : f => setTimeout(f, 400);
  const introduce = async () => { for (const p of renderer.info.programs.slice()) { if (p.met) continue; p.met = 1; for (let i = 0; i < 40 && !p.isReady(); i++) await new Promise(r => setTimeout(r, 12)); if (gone) return; p.getUniforms(); await new Promise(r => setTimeout(r)); } };   // a shader's first use makes the page wait a moment: one at a time, not a dozen in one picture
  // shadows are drawn with shaders of their own, which three.js would only link in the middle of a picture: dress everything that throws a shadow in them for a moment and link those ahead too
  const inShade = {}, nook = new T.WebGLRenderTarget(1, 1), turned = {[T.FrontSide]: T.BackSide, [T.BackSide]: T.FrontSide, [T.DoubleSide]: T.DoubleSide};
  function linkShadows(S, c, to) {
    const was = [], sc = to || S, fog = sc.fog; S.traverse(m => { const a = m.material; if (!a) return; was.push([m, a]); m.material = !m.isMesh || !m.castShadow || Array.isArray(a) ? null : Object.assign(m.customDepthMaterial || (inShade[[a.side, !!a.map, a.alphaTest]] ??= new T.MeshDepthMaterial({depthPacking: T.RGBADepthPacking})), {map: a.map, alphaTest: a.alphaTest, side: a.shadowSide ?? turned[a.side]}); });
    sc.fog = null; renderer.setRenderTarget(nook); try { return renderer.compileAsync(S, c, to); } finally { renderer.setRenderTarget(null); sc.fog = fog; was.forEach(([m, a]) => { m.material = a; }); }
  }
  const compile = (S, c, to = null) => { S.traverse(m => { if (m.material && m.material.transparent) m.material.forceSinglePass = true; }); return Promise.race([Promise.all([renderer.compileAsync(S, c, to), linkShadows(S, c, to)]).then(introduce).catch(e => { console.warn('venue3d shaders:', e); }), new Promise(r => setTimeout(r, 9000))]); };   // the graphics card links the shaders on its own time; the page never waits for it
  const ease = async (g, c, to) => { const M = new Map(); g.traverse(m => { if (m.material) M.set(m.material, m); }); const L = [...M.values()]; for (let i = 0; i < L.length && !gone; i += 3) await Promise.all(L.slice(i, i + 3).map(m => compile(m, c, to))); };   // the same for people who join a scene that is already on show: three shaders at a time, so the picture keeps moving
  let prepT = 0;
  function prep(zone) {   // once the camera has landed, build that room and warm its shaders, so walking in is instant
    if (!ZONE_ORDER.includes(zone) || rooms[zone]) return; clearTimeout(prepT);
    prepT = setTimeout(() => idle(async () => { if (gone || rooms[zone] || selected !== zone || room) return; const r = rooms[zone] = buildRoom(zone); await o.breath(); if (room || gone) return; r.applyMode(modeT); await compile(r.scene, rcam); r.ready = true; fill(r); }), 1900);
  }
  function fence(x, z) {   // keep the walker inside the room, and out of the dinner table
    if (room.ring) { const [rx, rz, rr] = room.ring, dx = x - rx, dz = z - rz, d = Math.hypot(dx, dz); if (d > rr) { x = rx + dx / d * rr; z = rz + dz / d * rr; } }
    if (room.box) { const b = room.box; x = Math.min(b[1], Math.max(b[0], x)); z = Math.min(b[3], Math.max(b[2], z)); }
    if (room.solid) { const b = room.solid; if (x > b[0] && x < b[1] && z > b[2] && z < b[3]) z = look.z < 0 ? b[2] : b[3]; }
    return [x, z];
  }
  function aside(x, z) {   // round people, never through them
    if (!room.full) return [x, z]; const c = room.couple && room.couple.g.position, out = (px, pz, r) => { const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); if (d < r) { const k = d > .01 ? r / d : 0, s = dx * (look.gz - pz) - dz * (look.gx - px) < 0 ? -.03 : .03; x = px + dx * k - dz * s; z = k ? pz + dz * k + dx * s : pz + r; } };   // s: a step to the side, or walking straight at somebody would end there
    for (const f of room.folk) out(f[1], f[2], .62); if (c) out(c.x, c.z, 1.15); return [x, z];
  }
  function goal(x, z) { look.call = false; [look.gx, look.gz] = fence(...aside(...fence(x, z))); walkMark.position.set(look.gx, .05, look.gz); walkMark.material.opacity = .95; walkMark.scale.setScalar(1.6); look.idle = performance.now(); }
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
  function side(n) { goal(look.gx + Math.cos(look.yaw) * n, look.gz - Math.sin(look.yaw) * n); }
  function visit(i) {   // walk up to a labelled spot and turn to face it
    const s = room && room.spots[i]; if (!s) return ''; const [px, py, pz] = s.p, dx = look.x - px, dz = look.z - pz, d = Math.hypot(dx, dz) || 1, keep = Math.min(d, 3.7); s.s ? goal(s.s[0], s.s[1]) : goal(px + dx / d * keep, pz + dz / d * keep); look.aim = [px, Math.min(py, 2.4) - .35, pz]; look.call = room.zone === 'hall' && !i; if (o.reduce) { look.x = look.gx; look.z = look.gz; } return o.en ? s.e : s.t;
  }
  function setSpots(list) {
    spotEls.forEach(s => s.el.remove());
    spotEls = list.map((s, i) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.spot = i; b.className = 'v3d-lab v3d-spot off'; b.innerHTML = `<i aria-hidden="true"></i>${esc(o.en ? s.e : s.t)}`; labelsEl.appendChild(b); return {el: b, off: true, p: V3(s.p[0], s.p[1], s.p[2])}; });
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
  function endShow() { if (room) room.dancing = false; if (room && room.v) { room.v = 0; if (room.show) room.show(0, performance.now()); } showUntil = 0; o.onShowEnd(); }
  function enterRoom(zone) {
    veilSwap(async seq => {
      const r = rooms[zone] || (rooms[zone] = buildRoom(zone)); endShow(); clearFX();
      r.v = 0; r.applyMode(modeT); r.scene.add(walkMark, FXG);
      if (!r.ready) { await compile(r.scene, rcam); r.ready = true; }
      await Promise.race([fill(r), new Promise(q => setTimeout(q, 2200))]);   // a slow line: the room opens anyway and they walk in later
      if (seq !== swapSeq) return;
      room = r; greet(r); walkMark.material.opacity = 0; reshade(); size();   // interiors are fill-heavy, so they draw at a slightly lower density
      const v = room.view;
      look.yaw = look.cy = v.yaw; look.pitch = look.cp = v.pitch; look.fov = 62; look.t0 = performance.now(); look.idle = look.t0; look.aim = null;
      look.x = look.gx = v.pos[0]; look.z = look.gz = v.pos[2]; look.vx = look.vz = 0; look.bob = 0; look.call = false; look.f = 62; look.w = look.want; if (look.w) look.t0 = -1e5;   // a picture is on: the room starts from exactly there
      setSpots(room.spots);
      for (const z in labelBtns) labelBtns[z].classList.add('off');
      canvas.setAttribute('aria-label', o.L.ariaIn);
    });
  }
  function exitRoom(zone) {
    veilSwap(() => {
      endShow(); clearFX(); room = null; look.up = null; look.w = look.want = 0; setSpots([]); scene.add(FXG); applyMode(modeT); size();
      const v = VIEWS[zone] || VIEWS.overview;
      cur.t.set(v.t[0], v.t[1], v.t[2]); cur.th = v.th; cur.ph = v.ph; cur.r = Math.max(14, v.r * .5);   // start close, then pull back out
      flyTo(zone);
      canvas.setAttribute('aria-label', o.L.ariaOut);
    });
  }
  function show() {   // the hall's first dance, Moonlight by candlelight; the same button ends it
    if (!room || !room.show) return false; const now = performance.now(); if (showUntil > now) { showUntil = now; return false; }
    showUntil = now + room.showMs; if (room.stand) { goal(room.stand[0], room.stand[2] + 2.6); look.aim = [0, 1.2, -2.6]; } return true;
  }
  function roomFrame(now, dt) {
    const v = room.view, k = o.reduce ? 1 : Math.min(1, (now - look.t0) / 2000), e = .5 - .5 * Math.cos(Math.PI * k);   // gentle in and out
    // walking: steer toward the tapped spot, ease into a stroll and slow down on arrival
    if (room.solid) { const b = room.solid; if (look.x > b[0] && look.x < b[1] && (look.z - 0) * look.gz < 0 && Math.abs(look.gz) >= b[3] - .01) look.gz = Math.sign(look.z) * Math.max(b[3], Math.abs(look.z)); }
    const wx = look.gx - look.x, wz = look.gz - look.z, wd = Math.hypot(wx, wz);
    const vmax = Math.min(2.3, wd * 1.7), tvx = wd > .004 ? wx / wd * vmax : 0, tvz = wd > .004 ? wz / wd * vmax : 0;
    const acc = o.reduce ? 1 : 1 - Math.exp(-dt * 4.5);
    look.vx += (tvx - look.vx) * acc; look.vz += (tvz - look.vz) * acc;
    look.x += look.vx * dt; look.z += look.vz * dt; [look.x, look.z] = aside(look.x, look.z);
    const speed = Math.hypot(look.vx, look.vz);
    if (!o.reduce) look.bob += speed * dt * 6.2;
    const turn = d => { while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
    if (look.aim && !ptrs.size) { const ax = look.aim[0] - look.x, az = look.aim[2] - look.z, q = o.reduce ? 1 : Math.min(1, dt * 1.9); look.yaw += turn(Math.atan2(-ax, -az) - look.yaw) * q; look.pitch += (clampP(Math.atan2(look.aim[1] - v.pos[1], Math.max(1, Math.hypot(ax, az)))) - look.pitch) * q; }
    else if (speed > .5 && wd > .8 && !ptrs.size) { const d = turn(Math.atan2(-look.vx, -look.vz) - look.yaw); if (Math.abs(d) < 1.2) look.yaw += d * Math.min(1, dt * 1.1); }   // turn softly toward where you're heading
    else if (!o.reduce && k >= 1 && speed < .05 && now - look.idle > 9000 && !ptrs.size && showUntil < now) look.yaw += Math.sin((now - look.idle - 9000) / 5200) * dt * .05;   // look around a little when idle
    // the view glides after the finger instead of snapping to every pointer event
    const g = o.reduce ? 1 : 1 - Math.exp(-dt * 11);
    look.cy += (look.yaw - look.cy) * g; look.cp += (look.pitch - look.cp) * g;
    walkMark.material.opacity = Math.max(0, walkMark.material.opacity - dt * (wd > .05 ? .3 : 1.8)); walkMark.scale.setScalar(Math.max(1, walkMark.scale.x - dt * 2.4));
    const bob = Math.sin(look.bob) * .014 * Math.min(1, speed / 1.2);
    rcam.position.set(lerp(v.from[0], look.x, e), lerp(v.from[1], v.pos[1], e) + bob, lerp(v.from[2], look.z, e));
    rcam.rotation.set(look.cp, look.cy + (1 - e) * .3, 0, 'YXZ');
    const want = Math.min(88, look.fov * (W / H < 1 ? 1.24 : 1));
    rcam.aspect = W / H; rcam.fov = look.f += (want - look.f) * Math.min(1, dt * 8);
    if (look.call && wd < .12 && speed < .25) { look.call = false; if (showUntil < now) o.onStage(); }
    if (look.up) {   // the picture fills the stage like background-size: cover, so a wide stage sees less of its height
      const u = look.up, w = look.w = o.reduce ? look.want : Math.min(1, Math.max(0, look.w + (look.want ? dt / .6 : ptrs.size ? -dt / .6 : now < look.hold ? 0 : -dt / 2.2))), q = w * w * (3 - 2 * w), th = Math.tan(u.fov * D / 2) * Math.min(1, u.ar / rcam.aspect) / look.zoom();
      rcam.position.lerp(v3.set(u.at[0], u.at[1], u.at[2]), q); rcam.rotation.set(lerp(look.cp, u.pitch, q), (() => { let a = rcam.rotation.y % TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a * (1 - q); })(), 0, 'YXZ'); rcam.fov = lerp(rcam.fov, 2 * Math.atan(th) / D, q); if (!w && !look.want) look.up = null;
    }
    rcam.updateProjectionMatrix(); rcam.updateMatrixWorld();
    // the room's own life
    if (room.show) { const on = showUntil > now, was = room.v; if (!on && showUntil) { showUntil = 0; o.onShowEnd(); } room.v = o.reduce ? +on : was + ((on ? 1 : 0) - was) * Math.min(1, dt * 1.5); if (Math.abs(room.v - (on ? 1 : 0)) < .003) room.v = +on; if (room.v !== was) room.applyMode(modeT); if (room.v || was) room.show(room.v, now); }
    if (!o.reduce) {
      const dance = !!room.show && !room.fairy && showUntil > now, c = room.couple; kittyStep(room.cat, now, dt); if (c) { if (dance !== !!room.dancing) c.show(room.dancing = dance); c.step(now, dt, rcam.position); if (c.moving && !(tick = (tick + 1) % 3)) reshade(); } if (room.crowd) room.crowd.step(now, dt, rcam.position, dance); if (room.step) room.step(now); boatStep(room.boats, now, dt);
      if (dance && Math.random() < dt * 5) pet.spawn(() => ({x: (Math.random() - .5) * 6, z: -2.6 + (Math.random() - .5) * 5, y: 4.4, v: .6 + Math.random() * .4, s: .06 + Math.random() * .04}), 1, [FLW[Math.floor(Math.random() * 6)]]);
    }
    room.li.hemi.intensity = room.li.hemi.userData.b + flash * (room.inside ? .22 : .8); room.li.sky.t.value = now / 1000; if (room.extra) { room.extra.t.value = now / 1000; }
    halosAt(dprNow() / Math.tan(rcam.fov * D / 2) / 2, now); if (room.extra) room.extra.scale.value = H * dprNow() / Math.tan(rcam.fov * D / 2) / 2; renderer.render(room.scene, rcam);
    const list = [];
    for (const sp of spotEls) {
      const d = v3.copy(sp.p).distanceTo(rcam.position); v3.project(rcam);
      const off = v3.z > 1 || Math.abs(v3.x) > .98 || v3.y < -.9 || v3.y > 1.02 || (dprNow() && showUntil > now && !room.fairy);
      if (off !== sp.off) { sp.off = off; sp.el.classList.toggle('off', off); }
      if (!off) list.push({el: sp.el, spot: 1, x: (v3.x + 1) / 2 * W, y: Math.max(48, (1 - v3.y) / 2 * H - 6), d});
    }
    place(list);
  }

  await warmSky(modeT);
  await o.breath();
  applyMode(modeT);
  await o.breath();
  await compile(scene, camera);
  {   // hand the shapes to the graphics card a few at a time, unseen, instead of all in the first picture
    const kids = root.children.filter(c => c.visible), n = 6; kids.forEach(c => { c.visible = false; }); camera.position.set(0, 60, -90); camera.lookAt(0, 0, 0); camera.updateMatrixWorld();
    for (let i = 0; i < n; i++) { kids.forEach((c, j) => { c.visible = j % n === i; }); reshade(); renderer.render(scene, camera); await o.breath(); if (gone) break; }
    kids.forEach(c => { c.visible = true; }); reshade();
  }
  return {
    start() { last = fly.t0 = idleSince = performance.now(); setTimeout(() => { if (!gone) fillOutside(); }, 250); },   // the opening flight begins when there is something to see
    frame, flyTo, fireworks, lanterns, show, visit, enterRoom, exitRoom, petals: shower,
    where: () => room && room.zone, walkingUp: () => !!room && look.call, near: p => Math.hypot(look.x - p[0], look.z - p[2]),
    lineUp(s, zoom) { if (s) { look.up = s; look.zoom = zoom; look.want = 1; } else { if (look.zoom) { const z = look.zoom(); look.zoom = () => z; } look.want = 0; look.hold = performance.now() + 1000; if (!room) look.up = null; } },   // stand where a picture was taken from, and let go again
 spots: () => room ? room.spots : [],
    zoom(f) { if (room) { look.fov = clampF(look.fov * f); look.idle = performance.now(); return; } fly.dur = 0; fly.to = null; cur.r = clampR(cur.r * f); idleSince = performance.now(); },
    setMode(m, now) { modeGoal = Math.max(0, MODES.indexOf(m)); envSky(modeGoal); if (o.reduce || now) { modeT = modeGoal; if (room) room.applyMode(modeT); else applyMode(modeT); } },
    resetLook() { if (!room) return; look.yaw = room.view.yaw; look.pitch = room.view.pitch; look.fov = 62; look.gx = room.view.pos[0]; look.gz = room.view.pos[2]; look.aim = null; look.idle = performance.now(); },
    pose(yaw, x, z, pitch) { if (room) { look.w = look.want = 0; look.up = null; look.yaw = look.cy = yaw; if (x != null) look.x = look.gx = x; if (z != null) look.z = look.gz = z; look.pitch = look.cp = pitch || 0; look.t0 = -9999; look.aim = null; look.idle = performance.now() + 1e5; } else { fly.dur = 0; fly.to = null; cur.th = yaw; if (x != null) cur.r = x; if (z != null) cur.ph = z; idleSince = performance.now() + 1e5; } },
    capture() {   // draw once more and copy it at once: the drawing buffer is cleared after the browser paints
      const c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; renderer.render(room ? room.scene : scene, room ? rcam : camera); c.getContext('2d').drawImage(canvas, 0, 0); return c;
    },
    dispose() { gone = true; ro.disconnect(); clearTimeout(swapT); clearTimeout(prepT); pmrem.dispose(); [scene, ...Object.values(rooms).map(r => r.scene)].forEach(sc => sc.traverse(n => { if (n.geometry) n.geometry.dispose(); })); renderer.dispose(); canvas.remove(); }
  };
}
