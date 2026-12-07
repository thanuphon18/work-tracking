# ลงเวลาทำงาน (Work Tracking)

ระบบลงเวลาเข้า-ออกงานและลางานสำหรับพนักงาน ออกแบบให้ใช้บนมือถือเป็นหลัก
Next.js 16 (App Router, Server Actions) · Drizzle ORM · Neon Postgres · Tailwind CSS 4

## ฟีเจอร์

**พนักงาน**
- เข้างาน / พัก (กี่ครั้งก็ได้) / เริ่มงานต่อ / เลิกงาน พร้อมบันทึกตำแหน่ง GPS ทุกครั้ง (ไม่อนุญาต Location = ลงเวลาไม่ได้)
- ตัวจับเวลาทำงานและเวลาพักแบบ real-time (flexible hours: นับชั่วโมงทำงานจริงหักเวลาพัก)
- ประวัติการลงเวลารายเดือน
- ขอลา (เต็มวัน / ครึ่งเช้า / ครึ่งบ่าย) ดูวันลาคงเหลือ และยกเลิกคำขอที่ยังรออนุมัติ

**HR (role `admin`)**
- ภาพรวมวันนี้: ใครทำงาน / พัก / เลิกงาน / ลา / ลืมเลิกงาน พร้อมลิงก์แผนที่
- อนุมัติ / ไม่อนุมัติคำขอลา (เห็นวันลาคงเหลือของคนนั้นประกอบ)
- เพิ่มพนักงาน ตั้งรหัสผ่านใหม่ ปิดการใช้งานบัญชี
- ตั้งโควต้าวันลารายคนรายปี ดูประวัติลงเวลาและการลาของแต่ละคน

## หลักการออกแบบที่ควรรู้

- **เวลามาจาก server เสมอ** ไม่ใช้นาฬิกาในมือถือ เก็บเป็น UTC แสดงผลเป็น Asia/Bangkok
- **`time_events` เป็น log แบบ append-only** สถานะปัจจุบัน = ประเภทของ event ล่าสุด ทุกการกดคือ INSERT เดียว
  โดยมี `seq` ต่อคน + unique `(user_id, seq)` กันการกดซ้ำ/กดจากหลายแท็บพร้อมกัน (ไม่ต้องใช้ transaction ซึ่ง Neon HTTP driver ไม่รองรับ)
- กดเลิกงานระหว่างพักได้ ระบบนับว่าการพักจบตอนเลิกงาน
- ถ้าลืมเลิกงาน session จะค้างข้ามวัน หน้าหลักและหน้า HR จะแสดงคำเตือน
- วันลานับเฉพาะจันทร์-ศุกร์ ยังไม่หักวันหยุดนักขัตฤกษ์ โควต้านับตามปีของวันเริ่มลา (คำขอข้ามปีต้องแยก 2 รายการ)
- โควต้าเริ่มต้น (seed): ลาพักร้อน 6, ลาป่วย 30, ลากิจ 3 วัน/ปี

## เริ่มต้นใช้งาน (local)

```bash
npm install
cp .env.example .env.local   # ใส่ DATABASE_URL และบัญชี HR คนแรก
npm run db:migrate           # สร้างตาราง
npm run db:seed              # สร้างประเภทการลา + บัญชี HR คนแรก
npm run dev
```

ไม่มี Neon ก็พัฒนาได้: ตั้ง `DATABASE_URL=pglite:./.pglite` จะใช้ Postgres แบบ embedded เก็บในโฟลเดอร์ `.pglite`
(เปิดได้ทีละ process — ปิด dev server ก่อนรัน migrate/seed)

> GPS ในเบราว์เซอร์ใช้ได้เฉพาะ HTTPS หรือ `localhost` ถ้าจะทดสอบบนมือถือจริงให้ใช้ Vercel preview deployment

## Deploy บน Vercel + Neon

1. สร้าง Neon project (แนะนำ region Singapore `ap-southeast-1`) แล้วคัดลอก connection string
2. รัน migration และ seed ไปที่ Neon จากเครื่อง:
   ```bash
   DATABASE_URL="postgresql://..." ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run db:migrate
   DATABASE_URL="postgresql://..." ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run db:seed
   ```
3. Import repo เข้า Vercel ตั้ง Environment Variable `DATABASE_URL` แล้ว deploy

เมื่อแก้ `src/db/schema.ts` ให้รัน `npm run db:generate` เพื่อสร้างไฟล์ migration ใหม่ใน `drizzle/` แล้ว `npm run db:migrate`

## โครงสร้าง

```
src/db/schema.ts            ตารางทั้งหมด
src/lib/attendance.ts       state machine + คำนวณเวลาทำงาน/พัก (ใช้ทั้ง server และ client)
src/lib/auth.ts             session cookie + requireUser / requireAdmin
src/lib/queries.ts          query ที่ใช้ร่วมกัน รวมถึงคำนวณวันลาคงเหลือ
src/app/actions/            Server Actions (ทุกตัวตรวจสิทธิ์เอง)
src/app/(app)/              หน้าที่ต้องล็อกอิน; admin/ = หน้า HR
scripts/                    migrate / seed
```
