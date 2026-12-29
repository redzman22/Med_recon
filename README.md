# Med_recon

ระบบจัดการประวัติยาและการทบทวนรายการยา (Medication History & Reconciliation Management System) ใช้ Google Sheets เป็นฐานข้อมูลหลัก

ระยะที่ 2 ครอบคลุมการลงทะเบียนผู้ป่วย การค้นหาด้วย HN และชื่อ การแก้ไขข้อมูลผู้ป่วย โปรไฟล์ผู้ป่วย การสร้าง encounter ประวัติ encounter และหน้าดู Medication History แบบอ่านอย่างเดียว ยังไม่มีการบันทึก Medication History, Excel import, verification, reconciliation, transmission, dashboard หรือการ deploy จริง

## ข้อกำหนด

- Node.js 20 ขึ้นไป
- บัญชีบริการ Google (service account) สำหรับสเปรดชีตที่กำหนดเท่านั้น เมื่อต้องการเชื่อม Sheets จริง
- ใช้ข้อมูลสังเคราะห์เท่านั้น ห้ามใส่ข้อมูลผู้ป่วยจริง

Google Sheets อาจยังไม่ได้รับการอนุมัติจากโรงพยาบาลสำหรับข้อมูลสุขภาพที่ละเอียดอ่อน ระบบนี้ใช้สำหรับพัฒนาและทดสอบด้วยข้อมูลสังเคราะห์จนกว่าจะมีการอนุมัติ

## โครงสร้าง

```
frontend/     React + TypeScript + Vite + Tailwind CSS
backend/      Express + TypeScript API
shared/       ชนิดข้อมูลที่ใช้ร่วมกัน
```

ข้อมูลรับรอง Google อยู่ที่เซิร์ฟเวอร์เท่านั้น ห้ามใส่ใน frontend

## ติดตั้ง

```bash
cp .env.example .env
npm install
npm run build -w shared
```

บน Windows ใช้ `copy .env.example .env` แทน `cp`

กรอกค่าใน `.env` ห้าม commit ไฟล์ `.env`

ตัวแปรที่ต้องมี:

- `GOOGLE_SERVICE_ACCOUNT_EMAIL`
- `GOOGLE_PRIVATE_KEY` (ขึ้นบรรทัดใหม่เป็น `\n`)
- `GOOGLE_SPREADSHEET_ID`
- `GOOGLE_BACKUP_FOLDER_ID` (ใช้ในระยะสำรองข้อมูลภายหลัง)
- `SESSION_SECRET`
- `SESSION_TTL_MINUTES`
- `BOOTSTRAP_ADMIN_USERNAME`
- `BOOTSTRAP_ADMIN_PASSWORD`
- `CORS_ORIGIN`
- `NODE_ENV`

ถ้ายังไม่มีข้อมูลรับรอง Google ให้เว้นค่า Google ว่างไว้ ระบบจะไม่สร้างข้อมูลรับรองขึ้นเอง

## สร้างแผ่นงานและข้อมูลตั้งต้นสังเคราะห์

เมื่อมี service account และต้องการสร้างหรือตรวจสเปรดชีต:

```bash
npm run bootstrap:sheets
```

ถ้ามีอีเมลและคีย์ของ service account แต่ยังไม่มี `GOOGLE_SPREADSHEET_ID` สคริปต์จะพยายามสร้างสเปรดชีตใหม่ แล้วพิมพ์รหัสให้ใส่ใน `.env`

แผ่นงานที่สร้าง: 13 แผ่นตามข้อกำหนด รวม `Sessions` และ `Backup_History` คอลัมน์ `version` ถูกเพิ่มในระเบียนที่แก้ไขได้ โดยไม่ลบคอลัมน์บังคับ

ข้อมูลตั้งต้นสังเคราะห์เท่านั้น:

- ผู้ดูแลระบบ bootstrap หนึ่งบัญชี
- แผนกตัวอย่าง
- แหล่งข้อมูลยาเริ่มต้น

ระยะที่ 2 ไม่เพิ่มแผ่นงานใหม่ ผู้ป่วยและ encounter ถูกบันทึกลงแผ่น `Patients` และ `Encounters`

## รันสำหรับพัฒนา

ตั้ง `SESSION_SECRET` ใน `.env` ก่อนเริ่ม API

```bash
npm run dev
```

- Frontend: http://localhost:5173
- API health: http://localhost:3001/api/health

หน้าเข้าสู่ระบบเป็นภาษาไทย หลังเข้าสู่ระบบเปิดเมนูจัดการผู้ป่วยได้

## API ระยะที่ 2

ทุกเส้นทางด้านล่างต้องเข้าสู่ระบบ สิทธิ์ตรวจที่ backend

- `GET /api/patients?hn=&name=&page=&pageSize=` ค้นหาผู้ป่วยที่ยังใช้งาน
- `POST /api/patients` ลงทะเบียนผู้ป่วย ห้าม HN ซ้ำ
- `GET /api/patients/:id` โปรไฟล์ผู้ป่วย
- `PATCH /api/patients/:id` แก้ไขผู้ป่วย ต้องส่ง `version` ล่าสุด
- `GET /api/patients/:id/encounters` ประวัติ encounter
- `POST /api/patients/:id/encounters` สร้าง encounter ผู้ป่วยหนึ่งคนมีได้หลายรายการ
- `GET /api/encounters/:id` รายละเอียด encounter
- `GET /api/patients/:id/medication-history` อ่านรายการยาที่มีอยู่ ยังเขียนไม่ได้
- `GET /api/departments` รายชื่อแผนกสำหรับสร้าง encounter

บทบาท Viewer อ่านได้อย่างเดียว Pharmacist, Physician, Nurse และ Administrator เขียนข้อมูลผู้ป่วยและ encounter ได้

## ทดสอบ

```bash
npm test
```

ชุดทดสอบใช้ที่เก็บในหน่วยความจำเมื่อยังไม่มี Google credentials และจะเรียก Sheets จริงเมื่อตั้งค่าครบแล้ว

ทดสอบด้วยมือบน Windows:

1. เปิด PowerShell ในโฟลเดอร์โปรเจกต์
2. `copy .env.example .env` แล้วกรอกค่าฝั่งเซิร์ฟเวอร์
3. `npm install`
4. `npm run build -w shared`
5. `npm run bootstrap:sheets` เมื่อมี Google credentials
6. `npm run dev`
7. เปิด http://localhost:5173 แล้วเข้าสู่ระบบด้วยบัญชี bootstrap สังเคราะห์
8. ไปที่จัดการผู้ป่วย ลงทะเบียนผู้ป่วยสังเคราะห์ เช่น HN `SYN-HN-0001`
9. ลองลงทะเบียน HN เดิมอีกครั้ง ระบบต้องปฏิเสธ
10. ค้นหาด้วย HN และด้วยชื่อ แล้วเปิดโปรไฟล์
11. แก้ไขเบอร์โทร แล้วสร้าง encounter อย่างน้อย 2 รายการ
12. ตรวจว่าหน้า Medication History แสดงรายการว่าง และยังไม่มีปุ่มเพิ่มยา
13. ออกจากระบบ แล้วเรียก `/api/patients` ต้องได้ 401

## ความปลอดภัยระยะที่ 2

- รหัสผ่านเก็บเป็นแฮช
- เซสชันอยู่ในคุกกี้ HttpOnly และบันทึกที่แผ่นงาน `Sessions`
- สิทธิ์ตรวจที่ backend แบบปฏิเสธไว้ก่อน
- การสร้างและแก้ไขผู้ป่วย รวมถึงการสร้าง encounter ถูกบันทึกใน `Audit_Logs`
- อ้างอิงระเบียนด้วย UUID และปฏิเสธ encounter ที่ไม่มีผู้ป่วยหรือแผนก
- การแก้ไขผู้ป่วยใช้ optimistic concurrency จากคอลัมน์ `version`
