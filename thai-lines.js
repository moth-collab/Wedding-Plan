/* Line breaks that read well, for the guest pages (rsvp, game, cam) and for the wishes on the app's big screen.

   Thai has no spaces between words, so a browser may end a line between any two dictionary words, which splits phrases:
   ที่ / นั่ง, คำ / อวยพร, เขต / ราษฎร์บูรณะ. Words that belong together are joined with an invisible WORD JOINER (U+2060)
   and wrap as one piece:
     · compounds this wedding uses a lot (COMP)
     · short words next to each other, up to about 12 letters
     · a word that leads the next one (คำ การ ที่ ใน เขต …) never ends a line, and one that leans on the word before it
       (ด้วย เลย แล้ว ไหม …) never starts one, up to about 18 letters
   Everything else still breaks freely, so nothing overflows. Dates and times stay in one piece too, in Thai and in English, and the
   number of a lane or a floor stays with its name (ซอยราษฎร์บูรณะ 11).

   Load it before the page's own script. Text that is added later is handled as it arrives. With data-only on the script tag (the app)
   the page is left alone and only thaiLines(text) is there to call. Nothing happens in a browser without Intl.Segmenter, and the page
   reads as it always did. */
(() => {
  const only = !!(document.currentScript && document.currentScript.hasAttribute('data-only'));
  const SEG = 'Segmenter' in Intl ? new Intl.Segmenter('th', { granularity: 'word' }) : null;
  const THAI = /[\u0E01-\u0E4E]/, ONLY = /^[\u0E01-\u0E4E\u2060]+$/, MARK = /[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E\u2060]/g, SKIP = 'script,style,svg,textarea,input,select,option,noscript,[data-raw]';
  const words = s => new Set(s.split(' '));
  const COMP = words('ล่วงหน้า บอกล่วงหน้า ลางาน คำเชิญ คำอวยพร คำตอบ คำถาม คำแนะนำ การ์ดเชิญ บ่าวสาว เจ้าบ่าว เจ้าสาว เจ้าของงาน เจ้าหน้าที่ ส่วนหนึ่ง วันงาน วันสำคัญ วันแต่งงาน งานแต่ง งานแต่งงาน งานมงคลสมรส มงคลสมรส ร่วมงาน ครอบครัว ความสุข ความรัก ความทรงจำ ผู้ติดตาม ด้วยกัน ทุกคน ทุกอย่าง ถูกต้อง จอดรถ ที่จอดรถ รถไฟฟ้า ที่นั่ง ที่พัก ตอบรับ สักครู่ อีกครั้ง ฉุกเฉิน แมวส้ม ชมพูอ่อน ชมพูหม่น สีชมพูอ่อน สีชมพูหม่น สีกลาง สีงาช้าง สีแชมเปญ กลางวัน ช่วงเช้า เวลาตอบรับ รายละเอียด ข้อมูล กำหนดการ ตัวอย่าง เรื่องราว เรียนเชิญ แต่งกาย ถ่ายรูป ถ่ายภาพ โทรศัพท์ หน้าปก สองคน ไม่ได้ เส้นชัย วันวิวาห์ ชีวิตคู่ ทั้งคู่ ให้อภัย เสียงหัวเราะ ตลอดไป ยอดทอง ยอดเพชร ไม้เท้า');
  const LEAD = words('คำ การ ความ ผู้ นัก ช่าง ที่ ใน ของ และ หรือ แต่ เพื่อ เพราะ ให้ จะ ไม่ กับ จาก โดย ถึง สู่ ทุก เป็น ว่า ถ้า เมื่อ วัน คืน เวลา เขต แขวง ซอย ถนน อำเภอ ตำบล จังหวัด คุณ มี ก็ ขอ ต้อง ช่วย กำลัง ยัง เคย อยาก ตาม ต่อ แก่ บน ใต้ หลัง ก่อน ตั้งแต่ ระหว่าง ภาย เครื่อง สี ไป มา ส่ง ร่วม เรื่อง');
  const TAIL = words('ด้วย เลย แล้ว ไหม นะ ครับ ค่ะ คะ กัน อยู่ ไว้ ได้ เอง นี้ นั้น แรก เท่านั้น');
  const M = 'มกราคม|กุมภาพันธ์|มีนาคม|เมษายน|พฤษภาคม|มิถุนายน|กรกฎาคม|สิงหาคม|กันยายน|ตุลาคม|พฤศจิกายน|ธันวาคม|January|February|March|April|May|June|July|August|September|October|November|December';
  const DATE = new RegExp(`(\\d{1,2}) (${M})( พ\\.ศ\\.)?( \\d{4})?`, 'g'), UNIT = /(\d) (น\.|คน|รูป|ข้อ|นาที|ชั่วโมง|วัน|กม\.|am\b|pm\b)/g;
  const ADDR = /((?:ซอย|ถนน|หมู่|ชั้น|ห้อง)[\u0E01-\u0E4E]*|\bSoi [A-Z][a-z]+(?: [A-Z][a-z]+)*) (\d)/g;
  const len = w => w.replace(MARK, '').length, size = p => p.reduce((n, w) => n + len(w), 0);
  const split = t => { // dictionary words, with the compounds put back together
    const s = [...SEG.segment(t)].map(x => x.segment), o = [];
    for (let i = 0; i < s.length;) { let n = 4; while (n > 1 && !COMP.has(s.slice(i, i + n).join(''))) n--; o.push(s.slice(i, i + n).join('\u2060')); i += n }
    return o;
  };
  const lines = src => {
    const t = src.replace(/\u2060/g, '').replace(DATE, m => m.replace(/ /g, '\u00a0')).replace(UNIT, '$1\u00a0$2').replace(ADDR, '$1\u00a0$2');
    if (!SEG || !THAI.test(t)) return t;
    let out = '', piece = [];
    const flush = () => { out += piece.join('\u2060'); piece = [] };
    for (const w of split(t)) {
      if (!ONLY.test(w)) { flush(); out += w; continue }
      const prev = piece[piece.length - 1];
      if (prev) {
        const n = size(piece) + len(w), lead = LEAD.has(prev), near = lead || TAIL.has(w);
        if (!(near ? n <= 18 : len(w) <= 5 && len(prev) <= 5 && n <= 12)) { // start a new piece, and take the words that lead into this one along
          const carry = []; while (lead && piece.length > 1 && LEAD.has(piece[piece.length - 1])) carry.unshift(piece.pop());
          flush(); piece = carry;
        }
      }
      piece.push(w);
    }
    flush();
    return out;
  };
  const fix = n => { const p = n.parentElement; if (!p || p.closest(SKIP) || !/[\u0E01-\u0E4E]|\d/.test(n.nodeValue)) return; const v = lines(n.nodeValue); if (v !== n.nodeValue) n.nodeValue = v };
  const glue = r => {
    if (r.nodeType === 3) return fix(r);
    if (r.nodeType !== 1 || r.closest(SKIP)) return;
    const w = document.createTreeWalker(r, NodeFilter.SHOW_TEXT), l = []; while (w.nextNode()) l.push(w.currentNode); l.forEach(fix);
  };
  window.thaiLines = lines; if (only) return;
  const go = () => { glue(document.body); new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(glue))).observe(document.body, { childList: true, subtree: true }) };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
})();
