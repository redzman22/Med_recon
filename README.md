# Med_recon

ระบบจัดการประวัติยาและการทบทวนรายการยา (Medication History & Reconciliation Management System) ใช้ Google Sheets เป็นฐานข้อมูลหลัก

ระยะที่ 1 ครอบคลุมการตั้งโปรเจกต์ การเชื่อม Google Sheets API การยืนยันตัวตน และแผ่นงานฐานข้อมูล ยังไม่มีโมดูลทางคลินิก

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

## รันสำหรับพัฒนา

ตั้ง `SESSION_SECRET` ใน `.env` ก่อนเริ่ม API

```bash
npm run dev
```

- Frontend: http://localhost:5173
- API health: http://localhost:3001/api/health

หน้าเข้าสู่ระบบเป็นภาษาไทย หลังเข้าสู่ระบบจะเห็นหน้าสถานะชั่วคราว

## ทดสอบ

```bash
npm test
```

ชุดทดสอบระยะที่ 1 ใช้ที่เก็บในหน่วยความจำเมื่อยังไม่มี Google credentials และจะเรียก Sheets จริงเมื่อตั้งค่าครบแล้ว

ทดสอบด้วยมือ:

1. เปิดหน้าเข้าสู่ระบบ ตรวจว่าข้อความเป็นภาษาไทย
2. เข้าสู่ระบบด้วยบัญชี bootstrap สังเคราะห์
3. ตรวจว่าหน้าหลังเข้าสู่ระบบไม่แสดง `password_hash`
4. ออกจากระบบ แล้วเรียก `/api/auth/me` ต้องได้ 401
5. เรียก `/api/health` ต้องไม่มีแถวข้อมูลในชีต

## ความปลอดภัยระยะที่ 1

- รหัสผ่านเก็บเป็นแฮช
- เซสชันอยู่ในคุกกี้ HttpOnly และบันทึกที่แผ่นงาน `Sessions`
- สิทธิ์ตรวจที่ backend แบบปฏิเสธไว้ก่อน
- การเข้าสู่ระบบถูกจำกัดจำนวนครั้ง
- การเข้าสู่ระบบสำเร็จถูกบันทึกใน `Audit_Logs`
