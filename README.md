# Med_recon

ระบบจัดการประวัติยาและการทบทวนรายการยา (Medication History & Reconciliation Management System) ใช้ Google Sheets เป็นฐานข้อมูลหลัก

ระยะที่ 3 ครอบคลุม Medication Master และ Medication History ได้แก่ การเพิ่ม แก้ไข ดู และค้นหารายการยา การบันทึกหลายรายการต่อผู้ป่วย แหล่งข้อมูล ผู้ให้ข้อมูล สถานะยา วันเริ่มและวันหยุดยา และบันทึกระเบียนที่ยังไม่ครบ รายการใหม่เป็น Unverified ยังไม่มี Excel import, verification workflow, reconciliation, transmission, dashboard หรือการ deploy จริง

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
- รายการ Medication Master สังเคราะห์ เช่น Amlodipine, Metformin, Paracetamol

ระยะที่ 3 ไม่เพิ่มแผ่นงานใหม่ รายการยาถูกบันทึกลงแผ่น `Medication_Master` และ `Medication_History`

## รันสำหรับพัฒนา

ตั้ง `SESSION_SECRET` ใน `.env` ก่อนเริ่ม API

```bash
npm run dev
```

- Frontend: http://localhost:5173
- API health: http://localhost:3001/api/health

หน้าเข้าสู่ระบบเป็นภาษาไทย หลังเข้าสู่ระบบเปิดเมนูจัดการผู้ป่วย Medication Master และ Medication History ได้

## API ระยะที่ 3

ทุกเส้นทางด้านล่างต้องเข้าสู่ระบบ สิทธิ์ตรวจที่ backend

ผู้ป่วยและ encounter จากระยะที่ 2 ยังใช้ได้:

- `GET /api/patients?hn=&name=&page=&pageSize=`
- `POST /api/patients`
- `GET /api/patients/:id`
- `PATCH /api/patients/:id`
- `GET /api/patients/:id/encounters`
- `POST /api/patients/:id/encounters`
- `GET /api/encounters/:id`
- `GET /api/departments`

Medication Master และ Medication History:

- `GET /api/medication-master?q=&page=&pageSize=` ค้นหารายการยาที่ยังใช้งาน
- `POST /api/medication-master` เพิ่มรายการยา ห้าม medication code ซ้ำในรายการที่ยังใช้งาน
- `GET /api/medication-master/:id` ดูรายละเอียด
- `PATCH /api/medication-master/:id` แก้ไข ต้องส่ง `version` ล่าสุด
- `POST /api/medication-master/:id/deactivate` ปิดใช้งานแบบ soft delete
- `GET /api/medication-sources` แหล่งข้อมูลยา
- `GET /api/medication-history?q=&patientId=&medicationStatus=&page=&pageSize=` ค้นหารายการยา
- `POST /api/medication-history` บันทึกรายการยา ต้องส่ง `patient_id`
- `GET /api/patients/:id/medication-history` รายการยาของผู้ป่วย
- `POST /api/patients/:id/medication-history` เพิ่มยา 1 รายการ สถานะ verification เป็น Unverified
- `POST /api/patients/:id/medication-history/batch` เพิ่มหลายรายการในครั้งเดียว
- `GET /api/medication-history/:id` ดูรายละเอียด
- `PATCH /api/medication-history/:id` แก้ไข ต้องส่ง `version` ล่าสุด และไม่เปลี่ยนเป็น Verified
- `POST /api/medication-history/:id/soft-delete` ลบแบบ soft delete

สถานะยา: `Currently Taking`, `Discontinued`, `Not Taking`, `Unknown`

บันทึกระเบียนไม่ครบได้ถ้ามีชื่อยา ระบบปฏิเสธการตั้ง Verified อัตโนมัติ และปฏิเสธการอ้างอิงผู้ป่วย encounter master หรือ source ที่ไม่มีอยู่

บทบาท Viewer อ่านได้อย่างเดียว Pharmacist, Physician, Nurse และ Administrator เขียนข้อมูลผู้ป่วย encounter และรายการยาได้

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
8. ไปที่ Medication Master ค้นหา Amlodipine แล้วเพิ่มรายการสังเคราะห์ เช่น medication code `SYN-MED-101`
9. แก้ไข strength แล้วตรวจว่า version เพิ่มขึ้น
10. ลงทะเบียนผู้ป่วยสังเคราะห์ HN `SYN-HN-0301` แล้วสร้าง encounter
11. จากโปรไฟล์ผู้ป่วย กดเพิ่มรายการยา บันทึก Amlodipine แบบครบ และบันทึกอีกรายการโดยใส่แค่ชื่อยา
12. ใช้โหมดบันทึกหลายรายการ เพิ่มยาอย่างน้อย 2 รายการในครั้งเดียว
13. ค้นหาในหน้า Medication History ด้วยชื่อยา และกรองด้วย medication status
14. แก้ไขรายการหนึ่งเป็น Discontinued พร้อม stop date แล้ว soft delete อีกรายการ
15. ตรวจว่ารายการใหม่เป็น Unverified และยังไม่มีหน้า verification
16. ออกจากระบบ แล้วเรียก `/api/medication-history` ต้องได้ 401

## ความปลอดภัยระยะที่ 3

- รหัสผ่านเก็บเป็นแฮช
- เซสชันอยู่ในคุกกี้ HttpOnly และบันทึกที่แผ่นงาน `Sessions`
- สิทธิ์ตรวจที่ backend แบบปฏิเสธไว้ก่อน
- การสร้าง แก้ไข และ soft delete ของ Medication Master และ Medication History ถูกบันทึกใน `Audit_Logs`
- อ้างอิงระเบียนด้วย UUID และปฏิเสธรายการยาที่ไม่มีผู้ป่วย encounter master หรือ source
- encounter ต้องเป็นของผู้ป่วยรายเดียวกัน
- การแก้ไขใช้ optimistic concurrency จากคอลัมน์ `version`
- รายการยาใหม่เริ่มที่ Unverified และ API ปฏิเสธการตั้ง Verified ในระยะนี้
