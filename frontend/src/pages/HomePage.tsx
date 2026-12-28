import { useEffect, useState } from "react";
import type { HealthResponse, PublicUser } from "@med-recon/shared";
import { fetchHealth, logout } from "../api/client";

interface HomePageProps {
  user: PublicUser;
  onLogout: () => void;
}

export function HomePage({ user, onLogout }: HomePageProps) {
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

  async function handleLogout() {
    await logout();
    onLogout();
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <p className="text-sm text-teal-700">Medication History & Reconciliation</p>
            <h1 className="text-xl font-semibold">ระบบจัดการประวัติยา</h1>
          </div>
          <button
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
            onClick={handleLogout}
            type="button"
          >
            ออกจากระบบ
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8">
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
          โมดูลทางคลินิก เช่น การลงทะเบียนผู้ป่วย Medication History และ Medication
          Reconciliation จะเปิดในระยะถัดไป ขณะนี้ยังไม่มีข้อมูลผู้ป่วยในระบบ
        </section>
      </main>
    </div>
  );
}
