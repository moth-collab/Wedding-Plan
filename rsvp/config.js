/*
 * ตั้งค่าหน้าการ์ดเชิญ (rsvp/) — แก้เฉพาะไฟล์นี้ก็พอ
 * ข้อความใส่ในเครื่องหมาย ' ' ได้เลย ส่วนไหนยังไม่มีข้อมูลให้เว้นว่างไว้ หน้าเชิญจะซ่อนส่วนนั้นให้เอง
 * เปิด rsvp/ (ไม่ต้องมี ?k=) เพื่อดูตัวอย่างการ์ดพร้อมคำแนะนำว่ายังขาดอะไร
 */
window.RSVP_CONFIG = {
  // ภาษาที่การ์ดเปิดขึ้นมาก่อน: 'en' อังกฤษ หรือ 'th' ไทย (แขกกดปุ่มมุมขวาบนเพื่อสลับได้เสมอ)
  lang: 'en',

  // ชื่อที่จะแสดงบนหน้าเชิญ
  nameA: 'ชื่อของคุณ',
  nameB: 'ชื่อคู่ของคุณ',

  // วันและเวลา (รูปแบบ ปปปป-ดด-วว และ ชช:นน เวลาไทย)
  weddingDate: '2027-10-27',
  ceremonyTime: '',        // เวลาพิธีช่วงเช้า เช่น '07:09' (เว้นว่างถ้าไม่เชิญแขกช่วงเช้า)
  partyTime: '18:00',      // เวลาเริ่มงานเลี้ยง
  endTime: '21:30',        // เวลาจบงานโดยประมาณ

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
    // แต่ละโซนใช้ทำอะไรในงานของเรา (เว้นว่างถ้าไม่ได้ใช้) — โซน: garden, hall, ballad, rooftop, moonlight
    zones: {
      garden: '',          // เช่น 'ค็อกเทลต้อนรับและพิธีแลกแหวน'
      hall: '',            // เช่น 'งานเลี้ยงฉลอง'
      ballad: '',
      rooftop: '',         // เช่น 'After party ชมวิวสะพาน'
      moonlight: ''
    }
  },

  // ---------- กำหนดการ (Schedule) ----------
  // zone ใส่ชื่อโซนด้านบน เพื่อให้แขกกดดูตำแหน่งในภาพ 3 มิติได้
  schedule: [
    // { time: '17:30', title: 'ลงทะเบียนและค็อกเทลต้อนรับ', zone: 'garden', note: 'มีเครื่องดื่มและของว่าง' },
    // { time: '18:30', title: 'พิธีแลกแหวน', zone: 'garden' },
    // { time: '19:00', title: 'งานเลี้ยงฉลอง', zone: 'hall' },
    // { time: '20:30', title: 'ตัดเค้กและเต้นรำ', zone: 'hall' },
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

  // ---------- รูปพรีเวดดิ้ง ----------
  // วางไฟล์ไว้ในโฟลเดอร์ photos แล้วเพิ่มรายการตามตัวอย่าง รูปแรกใช้เป็นภาพหน้าปก
  // แนะนำไฟล์ .jpg กว้างไม่เกิน 1600px ขนาดไม่เกิน 500KB ต่อรูป
  photos: [
    // { src: 'photos/01.jpg', alt: 'เราสองคนที่ทะเล' },
    // { src: 'photos/02.jpg', alt: 'วันที่ขอแต่งงาน' },
  ],

  // ---------- ส่วนที่แขกมีส่วนร่วม ----------
  wishes: true,            // เปิดให้แขกฝากคำอวยพรและรูปความทรงจำ
  // เกมทายใจไม่อยู่บนการ์ดแล้ว: เปิดลิงก์และ QR ให้แขกได้จากแอป › เมนู "เกมทายใจ"

  // ระบบรับคำตอบ (Supabase) — ตั้งไว้ให้แล้ว ไม่ต้องแก้
  supabaseUrl: 'https://izkgvtbqvokxksrppxlm.supabase.co',
  supabaseKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Iml6a2d2dGJxdm9reGtzcnBweGxtIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTMwNTY2NjAsImV4cCI6MjEwODYzMjY2MH0.2l1aIcbp_rfyUSUr7muQkx0fS0sQm7SzbrFIT1UqfvI',
  // ลิงก์ที่แขกเปิดต้องมี ?k=... ต่อท้าย คัดลอกลิงก์เต็มได้จากแอป OUR DAY › การ์ดเชิญ

  // (ไม่บังคับ) URL ของ Google Apps Script สำหรับส่งคำเชิญ Google Calendar ให้แขกที่ตอบรับ
  calendarEndpoint: '',

  // ถ้าตั้ง INVITE_CODE ใน Apps Script ให้เปลี่ยนเป็น true เพื่อแสดงช่องกรอกรหัสจากการ์ด
  askInviteCode: false,

  maxPlus: 3,              // จำนวนผู้ติดตามสูงสุดที่แขกเลือกได้

  // ---------- ข้อความภาษาอังกฤษ ----------
  // เวอร์ชันภาษาอังกฤษของข้อความด้านบน ใส่เฉพาะส่วนที่อยากแปล ช่องที่เว้นว่างจะใช้ข้อความภาษาไทยแทน
  // (ปุ่ม เมนู และคำอธิบายบนการ์ดแปลให้อัตโนมัติแล้ว ส่วนนี้คือข้อความที่คุณเขียนเอง)
  en: {
    nameA: 'Your name',
    nameB: 'Your partner’s name',
    welcome: 'We would love you to be part of our big day. Thank you for taking a moment to reply, so we can save you a seat and plan the food just right.',
    venue: {
      sub: 'On the Chao Phraya River',
      address: '59 Soi Rat Burana 11, Bang Pakok, Rat Burana, Bangkok 10140',
      travel: [
        // 'Parking on site: give our names at the gate',
      ],
      zones: {
        // garden: 'Welcome drinks and the ring exchange',
        // hall: 'Dinner reception',
        // rooftop: 'After-party with a bridge view',
      }
    },
    schedule: [
      // { time: '17:30', title: 'Welcome drinks', zone: 'garden', note: 'Drinks and bites by the river' },
      // { time: '18:30', title: 'Ring exchange & vows', zone: 'garden' },
      // { time: '19:00', title: 'Dinner reception', zone: 'hall' },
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
      // เหมือนด้านบน แต่ใส่คำบรรยายภาษาอังกฤษ { src: 'photos/01.jpg', alt: 'Us by the sea' },
    ]
  }
};
