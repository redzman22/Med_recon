import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { HealthResponse, PublicUser } from "@med-recon/shared";
import { fetchHealth } from "../api/client";

interface HomePageProps {
  user: PublicUser;
}

export function HomePage({ user }: HomePageProps) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [healthError, setHealthError] = useState("");
  const [loadingHealth, setLoadingHealth] = useState(true);

  useEffect(() => {
    let cancelled = false;
    fetchHealth()
      .then((data) => {
        if (!cancelled) setHealth(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setHealthError(err instanceof Error ? err.message : "โหลดสถานะระบบไม่สำเร็จ");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingHealth(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold">ยินดีต้อนรับ, {user.full_name}</h2>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-slate-500">ชื่อผู้ใช้</dt>
            <dd className="font-medium">{user.username}</dd>
          </div>
          <div>
            <dt className="text-slate-500">บทบาท</dt>
            <dd className="font-medium">{user.role}</dd>
          </div>
        </dl>
        <Link
          className="mt-5 inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
          to="/patients"
        >
          ไปที่การจัดการผู้ป่วย
        </Link>
      </section>
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-lg font-semibold">สถานะระบบ</h2>
        {loadingHealth ? <p className="mt-3 text-sm text-slate-600">กำลังโหลด...</p> : null}
        {healthError ? <p className="mt-3 text-sm text-red-700">{healthError}</p> : null}
        {health ? (
          <ul className="mt-3 space-y-1 text-sm text-slate-700">
            <li>กระบวนการ API: พร้อมใช้งาน</li>
            <li>
              Google Sheets:{" "}
              {health.sheets.connected && health.sheets.headersOk
                ? "เชื่อมต่อแล้ว และส่วนหัวตารางครบ"
                : "ยังไม่พร้อม"}
            </li>
            {health.sheets.missingEnv.length > 0 ? (
              <li>ตัวแปรแวดล้อมที่ยังไม่มี: {health.sheets.missingEnv.join(", ")}</li>
            ) : null}
          </ul>
        ) : null}
      </section>
      <section className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">
        ระยะที่ 2 เปิดการลงทะเบียนผู้ป่วย การค้นหาด้วย HN และชื่อ การแก้ไขโปรไฟล์ การสร้าง
        encounter และประวัติ encounter ส่วน Medication History จะบันทึกได้ในระยะที่ 3
        ใช้ข้อมูลสังเคราะห์เท่านั้น
      </section>
    </div>
  );
}
