import { NavLink, Outlet } from "react-router-dom";
import type { PublicUser } from "@med-recon/shared";
import { logout } from "../api/client";

interface AppShellProps {
  user: PublicUser;
  onLogout: () => void;
}

const NAV = [
  { to: "/", label: "หน้าหลัก", enabled: true },
  { to: "/patients", label: "จัดการผู้ป่วย", enabled: true },
  { to: "/medication-master", label: "Medication Master", enabled: true },
  { to: "/medication-history", label: "Medication History", enabled: true },
  { to: "/import", label: "Excel Import", enabled: false },
  { to: "/verification", label: "Medication Verification", enabled: false },
  { to: "/reconciliation", label: "Medication Reconciliation", enabled: false },
  { to: "/transmission", label: "Medication Transmission", enabled: false },
];

export function AppShell({ user, onLogout }: AppShellProps) {
  async function handleLogout() {
    await logout();
    onLogout();
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-sm text-teal-700">Medication History & Reconciliation</p>
            <h1 className="text-xl font-semibold">ระบบจัดการประวัติยา</h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="text-slate-600">
              {user.full_name} · {user.role}
            </span>
            <button
              className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50"
              onClick={handleLogout}
              type="button"
            >
              ออกจากระบบ
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-3">
          {NAV.map((item) =>
            item.enabled ? (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${
                    isActive ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ) : (
              <span
                key={item.to}
                className="whitespace-nowrap rounded-full bg-slate-50 px-3 py-1.5 text-sm text-slate-400"
                title="เปิดในระยะถัดไป"
              >
                {item.label}
              </span>
            ),
          )}
        </nav>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
