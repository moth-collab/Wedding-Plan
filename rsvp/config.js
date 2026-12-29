/*
 * ตั้งค่าหน้าการ์ดเชิญ (rsvp/) — แก้เฉพาะไฟล์นี้ก็พอ
 * ข้อความใส่ในเครื่องหมาย ' ' ได้เลย ส่วนไหนยังไม่มีข้อมูลให้เว้นว่างไว้ หน้าเชิญจะซ่อนส่วนนั้นให้เอง
 * เปิด rsvp/ (ไม่ต้องมี ?k=) เพื่อดูตัวอย่างการ์ดพร้อมคำแนะนำว่ายังขาดอะไร
 */
window.RSVP_CONFIG = {
  // ภาษาที่การ์ดเปิดขึ้นมาก่อน: 'en' อังกฤษ หรือ 'th' ไทย (แขกกดปุ่มมุมขวาบนเพื่อสลับได้เสมอ)
  lang: 'en',

  // ชื่อที่จะแสดงบนหน้าเชิญ
  nameA: 'วชิรพงศ์',
  nameB: 'มนชนก',
  // ใครเป็นเจ้าบ่าว/เจ้าสาว (ชื่อเล่นในแอปหรือชื่อบนการ์ด): เกมทายใจ (game/) ใช้ไอคอนหูกระต่าย/ชุดเจ้าสาวในคำถาม "ใคร"
  groom: ['มอธ', 'Moth', 'วชิรพงศ์'],
  bride: ['มน', 'Mon', 'มนชนก'],
  // ในแอป "คนที่หนึ่ง" (ตั้งค่า › ข้อมูลงาน) คือใคร: 'bride' เจ้าสาว หรือ 'groom' เจ้าบ่าว
  // คำตอบ "คุณเป็นแขกของ" บนการ์ดจะเข้าฝั่งที่ถูกในแอป ถ้าสลับชื่อในแอปให้แก้ตรงนี้ด้วย (หน้าการ์ดเชิญในแอปจะเตือน)
  appA: 'bride',
  // ชื่อเต็มพร้อมนามสกุล แสดงเป็นลายเซ็นใต้ข้อความต้อนรับ
  fullA: 'วชิรพงศ์ อาภรณ์พงษ์',
  fullB: 'มนชนก อภิชนพงศ์พันธ์',

  // วันและเวลา (รูปแบบ ปปปป-ดด-วว และ ชช:นน เวลาไทย)
  weddingDate: '2027-10-27',
  ceremonyTime: '09:09',   // เวลาฤกษ์พิธีช่วงเช้า (ยืนยันเวลาฤกษ์จริงอีกครั้ง)
  partyTime: '11:00',      // เวลาเริ่มเลี้ยงอาหารหลังพิธี
  endTime: '13:00',        // เวลาจบงานโดยประมาณ (ตั้งในแอปได้ที่ แผนวันงาน › เลิกงานโดยประมาณ ค่าในแอปมาก่อนค่านี้)
  // ถ้าแก้วัน เวลาเริ่ม เวลาจบ หรือสถานที่ ให้แก้ wedding.ics (ปุ่มปฏิทินบน iPhone) ให้ตรงกันด้วย  node tests/smoke.mjs จะเตือนถ้าไม่ตรง

  welcome: 'เราสองคนตั้งใจเชิญคุณมาร่วมเป็นส่วนหนึ่งของวันสำคัญ ขอบคุณที่สละเวลาตอบรับ เพื่อให้เราเตรียมที่นั่งและอาหารได้พอดีสำหรับทุกคน',
  // หลังวันงาน การ์ดจะเปลี่ยนเป็นหน้าขอบคุณเอง: thanks = จดหมายขอบคุณ (ว่าง = ใช้ข้อความมาตรฐาน), albumUrl = ลิงก์อัลบั้มรูป
  // แก้ในแอปได้ที่ การ์ดเชิญ › ข้อความบนการ์ด  ดูตัวอย่าง: ?pv=1&after=1
  thanks: '',
  albumUrl: '',
  rsvpBy: '2027-09-15',    // วันสุดท้ายที่ขอให้ตอบ

  // ---------- สถานที่ (Location) ----------
  venue: {
    name: 'RARIN',
    sub: 'ริมแม่น้ำเจ้าพระยา',
    address: '59 ซอยราษฎร์บูรณะ 11 แขวงบางปะกอก เขตราษฎร์บูรณะ กรุงเทพฯ 10140',
    mapUrl: '',            // ลิงก์ Google Maps เช่น 'https://maps.app.goo.gl/xxxx' (เว้นว่าง = ค้นจากชื่อและที่อยู่ให้)
    // แผนที่วาดในสีของการ์ด (วาดเฉพาะรอบ RARIN จากข้อมูล OpenStreetMap) ถ้าเปลี่ยนสถานที่ให้เว้นว่าง การ์ดจะกลับไปใช้แผนที่ Google
    mapArt: 'img/map-rarin.svg',
    tour3dUrl: 'https://rarin3d.com/',   // ทัวร์ 3 มิติเสมือนจริงของสถานที่ (เว้นว่างเพื่อซ่อน)
    model3d: true,         // แสดงภาพจำลอง 3 มิติของสถานที่ (false เพื่อปิด)
    travel: [
      // 'จอดรถได้ที่ลานจอดของสถานที่ แจ้งชื่องานที่ป้อมยาม',
      // 'ใกล้ที่สุด: แท็กซี่หรือแอปเรียกรถ ปักหมุด RARIN',
    ],
    // หน้า "การเดินทาง" บนการ์ด: เขียนเฉพาะข้อที่รู้แน่ ช่องที่เว้นว่างจะไม่แสดง
    // (ขับรถ / รถสาธารณะ / ที่พัก มีลิงก์ Google Maps ให้อยู่แล้วแม้ไม่ได้เขียน)
    getThere: {
      car: '',       // เช่น 'จากถนนสุขสวัสดิ์ เลี้ยวเข้าซอยราษฎร์บูรณะ 11'
      parking: '',   // เช่น 'จอดฟรีในสถานที่ประมาณ 50 คัน แจ้งชื่องานที่ป้อมยาม'
      transit: '',   // เช่น 'ลงสถานีรถไฟฟ้าที่ใกล้ที่สุด แล้วต่อแท็กซี่ประมาณ 10 นาที'
      boat: '',      // ถ้ามีเรือรับส่งหรือท่าเรือใกล้งาน
      taxi: '',      // เช่น 'ปักหมุด RARIN ในแอปเรียกรถ'
      stay: '',      // แนะนำที่พักสำหรับแขกต่างจังหวัด
      stayUrl: '',   // ลิงก์ที่พักที่แนะนำ (ไม่บังคับ)
    },
    // แต่ละโซนใช้ทำอะไรในงานของเรา (เว้นว่างถ้าไม่ได้ใช้) — โซน: garden, hall, ballad, rooftop, moonlight
    zones: {
      garden: 'มุมถ่ายรูป (ไม่มีโต๊ะนั่ง)',
      hall: 'พิธีมงคลสมรสช่วงเช้าและเลี้ยงอาหารกลางวัน',
      ballad: '',
      rooftop: '',         // เช่น 'After party ชมวิวสะพาน'
      moonlight: ''
    }
  },

  // ---------- กำหนดการ (Schedule) ----------
  // zone ใส่ชื่อโซนด้านบน เพื่อให้แขกกดดูตำแหน่งในภาพ 3 มิติได้
  // งานของเรา: พิธีช่วงเช้าที่ Rarin Hall (เวลาด้านล่างเป็นร่าง ปรับให้ตรงฤกษ์จริงได้เลย)
  schedule: [
    { time: '07:30', title: 'ลงทะเบียนและต้อนรับแขก', zone: 'hall', note: 'มีเครื่องดื่มและของว่างรอรับ' },
    { time: '08:09', title: 'พิธีแห่ขันหมาก', zone: 'hall' },
    { time: '09:09', title: 'พิธีหลั่งน้ำพระพุทธมนต์', zone: 'hall', main: true, note: 'ร่วมรดน้ำอวยพรบ่าวสาว' },
    { time: '10:30', title: 'ถ่ายภาพร่วมกับบ่าวสาว', zone: 'hall' },
    { time: '11:00', title: 'เลี้ยงอาหารกลางวัน', zone: 'hall' },   // “ถึงประมาณ … น.” การ์ดเติมให้เองจากเวลาจบงาน
  ],

  // ---------- ธีมงาน (Theme) ----------
  theme: {
    name: '',              // ชื่อธีม เช่น 'สวนริมน้ำยามค่ำ'
    mood: '',              // บรรยายบรรยากาศสั้นๆ
    palette: [
      { hex: '#E3CDB4', name: 'ครีม' },
      { hex: '#D99C98', name: 'ชมพูบลัช' },
      { hex: '#AC6468', name: 'ชมพูหม่น' },
      { hex: '#B08544', name: 'แชมเปญโกลด์' },
      { hex: '#83977A', name: 'เขียวเสจ' }
    ],
    dressCode: 'Smart chic โทนพาสเทลหรือสีกลางๆ เช่น ชมพูอ่อน ครีม แชมเปญ',
    avoid: '',             // เช่น 'ขอเลี่ยงชุดสีขาวล้วนและสีดำล้วน'
    // ภาพตัวอย่างการแต่งกาย (เว้นว่าง = ใช้ภาพวาดชุดแบบเดิม) imageNarrow = ภาพที่ครอปให้พอดีจอมือถือ
    image: 'img/dress-code.webp',
    imageNarrow: 'img/dress-code-m.webp',
    imageAlt: 'การแต่งกาย Smart chic โทนพาสเทลหรือสีกลางๆ: ชุดราตรีสีชมพูอ่อนและสีแชมเปญ สูทสีชมพูหม่นและสีงาช้าง'
  },

  // ---------- รูปในส่วน "เส้นทางของเรา" (Our Journey) ----------
  // ใส่ได้ 0–10 รูป ไม่มีรูปเลย = ซ่อนส่วนนี้ (หน้าแรกของการ์ดไม่ใช้รูป)
  // รูปจะวางกระจายแบบภาพพิมพ์เอียงซ้อนกันเล็กน้อย (จัดให้อัตโนมัติตามจำนวนรูป) แตะรูปเพื่อดูภาพใหญ่ ไม่มีคำบรรยาย
  // วางไฟล์ไว้ในโฟลเดอร์ rsvp/photos (.jpg กว้างราว 1200–1600px ไม่เกิน 500KB) แล้วแก้รายการนี้
  //   src     ไฟล์รูป
  //   alt     อธิบายรูปสั้นๆ สำหรับโปรแกรมอ่านหน้าจอ
  //   pos     จุดที่ให้อยู่กลางกรอบเมื่อรูปถูกครอป เช่น 'center 30%' (ตัวเลขน้อย = เลื่อนขึ้นไปทางด้านบนของรูป)
  // ภาษาอังกฤษ: ใส่แค่ alt ใน en.photos ตามลำดับเดียวกัน
  photos: [
    // thumb = ภาพย่อกว้าง 800px (WebP) สำหรับผนังรูป ภาพเต็ม (src, กว้าง 1200px) โหลดตอนแขกกดดูรูปใหญ่
    { src: 'photos/01.jpg', thumb: 'photos/w800/01.webp', alt: 'มอธกับมนถือเหรียญหลังวิ่ง 10 กม.', pos: 'center 34%' },
    { src: 'photos/02.jpg', thumb: 'photos/w800/02.webp', alt: 'มอธกับมนหน้าป้ายเส้นชัยเทรล 11 กม.', pos: 'center 42%' },
    { src: 'photos/03.jpg', thumb: 'photos/w800/03.webp', alt: 'เซลฟี่ในกระจกโค้งหน้าร้านช็อกโกแลต', pos: 'center 40%' },
    { src: 'photos/04.jpg', thumb: 'photos/w800/04.webp', alt: 'เซลฟี่หลังเส้นชัยมาราธอนบางแสน', pos: 'center 52%' },
    { src: 'photos/05.jpg', thumb: 'photos/w800/05.webp', alt: 'แมวสีส้มหูพับนอนพิงผนัง', pos: 'center 30%' },
  ],

  // ---------- เพลงประกอบ (แขกกดปุ่มโน้ตมุมซ้ายล่างเพื่อเปิดเอง ไม่เล่นอัตโนมัติ) ----------
  // ใส่ไฟล์เพลงที่มีสิทธิ์ใช้ เช่น 'music/our-song.mp3' (วางไว้ในโฟลเดอร์ rsvp/music)
  // เว้นว่าง = ใช้เพลงกล่องดนตรีเบาๆ ที่การ์ดเล่นเองโดยไม่ต้องมีไฟล์
  // เพลงจาก YouTube (แนะนำ): ใส่ลิงก์วิดีโอทางการ การ์ดจะฝังเครื่องเล่นของ YouTube ไว้ในหน้า "ถึงแขกคนสำคัญ"
  // ไม่ต้องเก็บไฟล์เพลงเอง จึงไม่มีปัญหาลิขสิทธิ์ · musicStart = เริ่มที่วินาทีไหน
  musicYouTube: 'https://youtu.be/-BjZmE2gtdo',   // Taylor Swift - Lover (Official Music Video)
  songTitle: 'Lover · Taylor Swift',   // ชื่อเพลงที่ขึ้นสั้นๆ ตอนเพลงเริ่ม
  musicStart: 0,
  music: '',

  // ---------- ส่วนที่แขกมีส่วนร่วม ----------
  wishes: true,            // เปิดให้แขกฝากคำอวยพรและรูปความทรงจำ
  // เกมทายใจไม่อยู่บนการ์ดแล้ว: เปิดลิงก์และ QR ให้แขกได้จากแอป › เมนู "เกมทายใจ"

  // ระบบรับคำตอบ (Supabase) — ตั้งไว้ให้แล้ว ไม่ต้องแก้
  supabaseUrl: 'https://izkgvtbqvokxksrppxlm.supabase.co',
  supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml6a2d2dGJxdm9reGtzcnBweGxtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMwNTY2NjAsImV4cCI6MjEwODYzMjY2MH0.2l1aIcbp_rfyUSUr7muQkx0fS0sQm7SzbrFIT1UqfvI',
  // ลิงก์ที่แขกเปิดต้องมี ?k=... ต่อท้าย คัดลอกลิงก์เต็มได้จากแอป OUR DAY › การ์ดเชิญ

  // Google Apps Script (Web app) ของ Google Sheet "RSVP": ทุกคำตอบของแขกจะถูกเขียนลงชีตทันที
  // และแขกที่ตอบรับพร้อมอีเมลจะได้คำเชิญ Google Calendar · เว้นว่าง = ไม่ส่งไปชีต
  calendarEndpoint: 'https://script.google.com/macros/s/AKfycbyKByERHMiJvF2kVytNibkoNh_E1LFDO5wfEOQI8D5lIlSFtJrWOMXSVLzANnWsdVl7/exec',

  // ถ้าตั้ง INVITE_CODE ใน Apps Script ให้เปลี่ยนเป็น true เพื่อแสดงช่องกรอกรหัสจากการ์ด
  askInviteCode: false,

  maxPlus: 1,              // จำนวนผู้ติดตามสูงสุดที่แขกเลือกได้ (กำหนดรายคนได้ในแอป › แขก › แก้ไขแขก › ผู้ติดตามได้สูงสุด)

  // ---------- คำถามที่แขกมักถาม ----------
  // เรื่องการแต่งกาย เวลาที่ควรมาถึง และเวลาเลิก การ์ดสร้างให้เองจากธีมและกำหนดการ
  // ใส่คำตอบ (a / aEn) เมื่อพร้อม คำถามที่ยังไม่มีคำตอบจะไม่แสดงให้แขกเห็น
  // (ข้อที่มีคำตอบแล้วเขียนจากข้อมูลในไฟล์นี้ ถ้าแก้วัน เวลา หรือสถานที่ อย่าลืมแก้คำตอบด้วย)
  faq: [
    { q: 'งานจัดในร่มหรือกลางแจ้ง', a: 'พิธีช่วงเช้าและเลี้ยงอาหารกลางวันจัดใน Rarin Hall ส่วนสวนเป็นมุมถ่ายรูป',
      qEn: 'Is it indoors or outdoors?', aEn: 'The morning ceremony and lunch are in Rarin Hall. The garden is our photo spot.' },
    { q: 'พาผู้ติดตามมาด้วยได้ไหม', a: 'ในฟอร์มตอบรับจะเลือกจำนวนผู้ติดตามได้ตามที่เราเตรียมที่นั่งไว้ให้ ถ้าอยากพามาเพิ่ม ทักเรามาก่อนได้เลย',
      qEn: 'Can I bring a guest?', aEn: 'The reply form lets you choose as many guests as we’ve saved seats for. If you’d like to bring more, just message us first.' },
    { q: 'แจ้งเรื่องอาหารที่ทานไม่ได้อย่างไร', a: 'เลือกในฟอร์มตอบรับ ข้อ “ข้อจำกัดด้านอาหาร” แพ้อาหารอะไรพิมพ์บอกเราได้เลย เราจะแจ้งทีมอาหารให้',
      qEn: 'How do I tell you about dietary needs?', aEn: 'Choose them under “Dietary requirements” in the reply form, and type in any allergies. We’ll pass them on to the caterers.' },
    { q: 'ตอบไปแล้ว เปลี่ยนคำตอบได้ไหม', a: 'ได้ เปิดลิงก์เดิมแล้วส่งคำตอบใหม่ได้เลย ระบบจะใช้คำตอบล่าสุด ขอให้แจ้งภายใน 15/09/2027',
      qEn: 'Can I change my reply?', aEn: 'Yes. Open the same link and send a new reply; we keep the latest one. Please do it by 15/09/2027.' },
    // ข้อด้านล่างรอคำตอบจากเรา (เว้นว่าง = ยังไม่แสดง)
    { q: 'มีที่จอดรถไหม', a: '', qEn: 'Is there parking?', aEn: '' },
    { q: 'พาลูกหลานมาด้วยได้ไหม', a: '', qEn: 'Can I bring my children?', aEn: '' },
    { q: 'เดินทางด้วยรถสาธารณะได้อย่างไร', a: '', qEn: 'How do I get there by public transport?', aEn: '' },
    { q: 'ถ่ายรูปและโพสต์ลงโซเชียลได้ไหม', a: '', qEn: 'Can I take photos and post them?', aEn: '' },
    { q: 'เรื่องของขวัญหรือซองช่วยงาน', a: '', qEn: 'What about gifts?', aEn: '' },
    { q: 'ถ้ามาร่วมงานไม่ได้ แต่อยากร่วมยินดี', a: '', qEn: 'I can’t come but would love to send my best', aEn: '' },
  ],

  // ---------- ติดต่อฉุกเฉินในวันงาน (Emergency contact) ----------
  // แสดงใต้คำถามที่แขกมักถาม ใส่เบอร์แล้วจึงจะแสดง (เว้นว่าง = ซ่อน) แขกกดโทรหรือเปิด LINE ได้ทันที
  //   name ชื่อที่แขกเรียก · role หน้าที่ (roleEn ภาษาอังกฤษ) · phone เบอร์โทร · line LINE ID (ไม่บังคับ)
  // แนะนำให้เป็นเพื่อนหรือญาติที่ไม่ใช่บ่าวสาว เพราะวันงานเราสองคนคงรับสายไม่ได้
  contacts: [
    { name: '', role: 'ฝั่งเจ้าบ่าว', roleEn: 'Groom’s side', phone: '', line: '' },
    { name: '', role: 'ฝั่งเจ้าสาว', roleEn: 'Bride’s side', phone: '', line: '' },
  ],

  // ---------- ข้อความภาษาอังกฤษ ----------
  // เวอร์ชันภาษาอังกฤษของข้อความด้านบน ใส่เฉพาะส่วนที่อยากแปล ช่องที่เว้นว่างจะใช้ข้อความภาษาไทยแทน
  // (ปุ่ม เมนู และคำอธิบายบนการ์ดแปลให้อัตโนมัติแล้ว ส่วนนี้คือข้อความที่คุณเขียนเอง)
  en: {
    nameA: 'Moth',
    nameB: 'Mon',
    // ชื่อเล่นที่ตั้งไว้ในแอป → ชื่อภาษาอังกฤษ ใช้ในเกมทายใจ (game/) เช่นคำถาม "ใครบอกรักก่อน"
    nicknames: { 'มอธ': 'Moth', 'มน': 'Mon' },
    fullA: 'Wachirapong Arpornpong',
    fullB: 'Monchanok Apichonpongpun',
    welcome: 'We would love you to be part of our big day. Thank you for taking a moment to reply, so we can save you a seat and plan the food just right.',
    venue: {
      sub: 'On the Chao Phraya River',
      address: '59 Soi Rat Burana 11, Bang Pakok, Rat Burana, Bangkok 10140',
      travel: [
        // 'Parking on site: give our names at the gate',
      ],
      getThere: { car: '', parking: '', transit: '', boat: '', taxi: '', stay: '' },
      zones: {
        garden: 'Our photo garden (no seating)',
        hall: 'Our morning ceremony and lunch reception',
      }
    },
    schedule: [
      { time: '07:30', title: 'Welcome & registration', zone: 'hall', note: 'Coffee and light bites waiting for you' },
      { time: '08:09', title: 'Khan Maak procession', zone: 'hall', note: 'The groom’s joyful parade of gifts' },
      { time: '09:09', title: 'Water blessing ceremony', zone: 'hall', main: true, note: 'Pour water over our hands and share your blessing' },
      { time: '10:30', title: 'Photos with the couple', zone: 'hall' },
      { time: '11:00', title: 'Lunch reception', zone: 'hall' },
    ],
    theme: {
      name: '',            // e.g. 'Riverside garden at dusk'
      mood: '',
      palette: [
        { hex: '#E3CDB4', name: 'Cream' },
        { hex: '#D99C98', name: 'Blush' },
        { hex: '#AC6468', name: 'Dusty rose' },
        { hex: '#B08544', name: 'Champagne gold' },
        { hex: '#83977A', name: 'Sage' }
      ],
      dressCode: 'Smart chic in pastel or neutral tones, such as soft pink, cream or champagne',
      avoid: '',
      imageAlt: 'Dress code: smart chic in pastel or neutral tones, shown as blush and champagne gowns with dusty-rose and ivory jackets'
    },
    photos: [
      // ลำดับเดียวกับด้านบน ใส่แค่ alt
      { alt: 'Moth and Mon holding their medals after a 10 km run' },
      { alt: 'Moth and Mon at the 11 km trail finish board' },
      { alt: 'A selfie in a round mirror outside a chocolate bar' },
      { alt: 'A selfie after the Bangsaen marathon' },
      { alt: 'An orange Scottish Fold cat leaning on the wall' },
    ]
  }
};

/* ส่วนนี้ไม่ต้องแก้ ทุกหน้าใช้ร่วมกัน: ใครเป็นเจ้าบ่าวเจ้าสาวดูจากรายชื่อ groom / bride ด้านบน
   role(ชื่อ) = 'groom' | 'bride' | '' · letter(ชื่อ) = 'A' | 'B' ที่แอปใช้เก็บฝั่งของคนนั้น ('' = ไม่รู้จักชื่อ)
   pair(ก, ข) = ชื่อสองคนเรียงแบบบนการ์ด (nameA ก่อน) ไม่ว่าในแอปใครเป็นคนที่หนึ่ง ชื่อที่ไม่รู้จักคงลำดับเดิม */
window.RSVP_COUPLE = (function (R) {
  function has(list, n) { return (list || []).some(function (x) { return String(x).trim().toLowerCase() === n; }); }
  function role(n) { n = String(n || '').trim().toLowerCase(); return n && has(R.groom, n) ? 'groom' : n && has(R.bride, n) ? 'bride' : ''; }
  function letter(n) { var r = role(n); return r && R.appA ? (r === R.appA ? 'A' : 'B') : ''; }
  function pair(a, b) { var first = role(R.nameA); return first && role(b) === first && role(a) !== first ? [b, a] : [a, b]; }
  return { role: role, letter: letter, pair: pair };
})(window.RSVP_CONFIG);
