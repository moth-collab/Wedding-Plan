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
  // ชื่อเต็มพร้อมนามสกุล แสดงเป็นลายเซ็นใต้ข้อความต้อนรับ
  fullA: 'วชิรพงศ์ อาภรณ์พงษ์',
  fullB: 'มนชนก อภิชนพงศ์พันธ์',

  // วันและเวลา (รูปแบบ ปปปป-ดด-วว และ ชช:นน เวลาไทย)
  weddingDate: '2027-10-27',
  ceremonyTime: '09:09',   // เวลาฤกษ์พิธีช่วงเช้า (ยืนยันเวลาฤกษ์จริงอีกครั้ง)
  partyTime: '11:00',      // เวลาเริ่มเลี้ยงอาหารหลังพิธี
  endTime: '13:00',        // เวลาจบงานโดยประมาณ

  welcome: 'เราสองคนตั้งใจเชิญคุณมาร่วมเป็นส่วนหนึ่งของวันสำคัญ ขอบคุณที่สละเวลาตอบรับ เพื่อให้เราเตรียมที่นั่งและอาหารได้พอดีสำหรับทุกคน',
  rsvpBy: '2027-09-15',    // วันสุดท้ายที่ขอให้ตอบ

  // ---------- สถานที่ (Location) ----------
  venue: {
    name: 'RARIN',
    sub: 'ริมแม่น้ำเจ้าพระยา',
    address: '59 ซอยราษฎร์บูรณะ 11 แขวงบางปะกอก เขตราษฎร์บูรณะ กรุงเทพฯ 10140',
    mapUrl: '',            // ลิงก์ Google Maps เช่น 'https://maps.app.goo.gl/xxxx' (เว้นว่าง = ค้นจากชื่อและที่อยู่ให้)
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
    { time: '11:00', title: 'เลี้ยงอาหารกลางวัน', zone: 'hall', note: 'ถึงประมาณ 13:00 น.' },
  ],

  // ---------- ธีมงาน (Theme) ----------
  theme: {
    name: '',              // ชื่อธีม เช่น 'สวนริมน้ำยามค่ำ'
    mood: '',              // บรรยายบรรยากาศสั้นๆ
    palette: [
      { hex: '#F4EADF', name: 'ครีม' },
      { hex: '#EBC9C7', name: 'ชมพูบลัช' },
      { hex: '#C98F91', name: 'ชมพูหม่น' },
      { hex: '#C7A46A', name: 'แชมเปญโกลด์' },
      { hex: '#A8B5A0', name: 'เขียวเสจ' }
    ],
    dressCode: 'โทนชมพูอ่อน ครีม หรือพาสเทล',
    avoid: ''              // เช่น 'ขอเลี่ยงชุดสีขาวล้วนและสีดำล้วน'
  },

  // ---------- รูปในส่วน "เส้นทางของเรา" (Our Journey) ----------
  // ใส่ได้ 0–10 รูป ไม่มีรูปเลย = ซ่อนส่วนนี้ (หน้าแรกของการ์ดไม่ใช้รูป)
  // รูปแรกเป็นรูปใหญ่ รูปที่ 2–3 อยู่ข้างๆ ที่เหลือเลื่อนดูเป็นแถวด้านล่าง แตะรูปเพื่อดูภาพใหญ่
  // วางไฟล์ไว้ในโฟลเดอร์ rsvp/photos (.jpg กว้างราว 1200–1600px ไม่เกิน 500KB) แล้วแก้รายการนี้
  //   src     ไฟล์รูป
  //   alt     อธิบายรูปสั้นๆ สำหรับโปรแกรมอ่านหน้าจอ
  //   caption คำบรรยายใต้รูป (ไม่บังคับ)
  //   pos     จุดที่ให้อยู่กลางกรอบเมื่อรูปถูกครอป เช่น 'center 30%' (ตัวเลขน้อย = เลื่อนขึ้นไปทางด้านบนของรูป)
  // ภาษาอังกฤษ: ใส่แค่ alt/caption ใน en.photos ตามลำดับเดียวกัน
  photos: [
    { src: 'photos/01.jpg', alt: 'มอธกับมนถือเหรียญหลังวิ่ง 10 กม.', caption: 'วิ่ง 10 กม. ด้วยกัน', pos: 'center 34%' },
    { src: 'photos/02.jpg', alt: 'มอธกับมนหน้าป้ายเส้นชัยเทรล 11 กม.', caption: 'เส้นชัยเทรล 11 กม. ที่ระยอง', pos: 'center 42%' },
    { src: 'photos/03.jpg', alt: 'เซลฟี่ในกระจกโค้งหน้าร้านช็อกโกแลต', caption: 'แวะร้านช็อกโกแลตในย่านเก่า', pos: 'center 40%' },
    { src: 'photos/04.jpg', alt: 'เซลฟี่หลังเส้นชัยมาราธอนบางแสน', caption: 'หลังเส้นชัยที่บางแสน', pos: 'center 52%' },
    { src: 'photos/05.jpg', alt: 'แมวสีส้มหูพับนอนพิงผนัง', caption: 'สมาชิกอีกตัวของบ้าน', pos: 'center 30%' },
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
  // เรื่องการแต่งกายและเวลาที่ควรมาถึง การ์ดสร้างให้เองจากธีมและกำหนดการ
  // ใส่คำตอบ (a / aEn) เมื่อพร้อม คำถามที่ยังไม่มีคำตอบจะไม่แสดงให้แขกเห็น
  faq: [
    { q: 'มีที่จอดรถไหม', a: '', qEn: 'Is there parking?', aEn: '' },
    { q: 'พาลูกหลานมาด้วยได้ไหม', a: '', qEn: 'Can I bring my children?', aEn: '' },
    { q: 'เดินทางด้วยรถสาธารณะได้อย่างไร', a: '', qEn: 'How do I get there by public transport?', aEn: '' },
    { q: 'ถ้ามาร่วมงานไม่ได้ แต่อยากร่วมยินดี', a: '', qEn: 'I can’t come but would love to send my best', aEn: '' },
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
      { time: '11:00', title: 'Lunch reception', zone: 'hall', note: 'Until about 1 pm' },
    ],
    theme: {
      name: '',            // e.g. 'Riverside garden at dusk'
      mood: '',
      palette: [
        { hex: '#F4EADF', name: 'Cream' },
        { hex: '#EBC9C7', name: 'Blush' },
        { hex: '#C98F91', name: 'Dusty rose' },
        { hex: '#C7A46A', name: 'Champagne gold' },
        { hex: '#A8B5A0', name: 'Sage' }
      ],
      dressCode: 'Soft pink, cream or pastels',
      avoid: ''
    },
    photos: [
      // ลำดับเดียวกับด้านบน ใส่แค่ alt และ caption
      { alt: 'Moth and Mon holding their medals after a 10 km run', caption: 'Our 10 km run together' },
      { alt: 'Moth and Mon at the 11 km trail finish board', caption: 'Finishing an 11 km trail in Rayong' },
      { alt: 'A selfie in a round mirror outside a chocolate bar', caption: 'A chocolate stop in the old town' },
      { alt: 'A selfie after the Bangsaen marathon', caption: 'Past the finish line in Bangsaen' },
      { alt: 'An orange Scottish Fold cat leaning on the wall', caption: 'The other member of our family' },
    ]
  }
};
