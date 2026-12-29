import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import type { PublicUser } from "@med-recon/shared";
import { canWriteClinical, fetchMe } from "./api/client";
import { AppShell } from "./components/AppShell";
import { LoginPage } from "./pages/LoginPage";
import { HomePage } from "./pages/HomePage";
import { PatientListPage } from "./pages/PatientListPage";
import { PatientRegisterPage } from "./pages/PatientRegisterPage";
import { PatientProfilePage } from "./pages/PatientProfilePage";
import { PatientEditPage } from "./pages/PatientEditPage";
import { MedicationMasterListPage } from "./pages/MedicationMasterListPage";
import { MedicationMasterCreatePage } from "./pages/MedicationMasterCreatePage";
import { MedicationMasterDetailPage } from "./pages/MedicationMasterDetailPage";
import { MedicationMasterEditPage } from "./pages/MedicationMasterEditPage";
import { MedicationHistoryListPage } from "./pages/MedicationHistoryListPage";
import { MedicationHistoryCreatePage } from "./pages/MedicationHistoryCreatePage";
import { MedicationHistoryDetailPage } from "./pages/MedicationHistoryDetailPage";
import { MedicationHistoryEditPage } from "./pages/MedicationHistoryEditPage";

export function App() {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    fetchMe()
      .then((current) => setUser(current))
      .catch(() => setUser(null))
      .finally(() => setBooting(false));
  }, []);

  if (booting) {
    return (
      <main className="flex min-h-screen items-center justify-center text-slate-600">
        กำลังโหลด...
      </main>
    );
  }

  if (!user) {
    return <LoginPage onSuccess={setUser} />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<AppShell user={user} onLogout={() => setUser(null)} />}>
          <Route path="/" element={<HomePage user={user} />} />
          <Route path="/patients" element={<PatientListPage user={user} />} />
          <Route
            path="/patients/new"
            element={
              canWriteClinical(user.role) ? <PatientRegisterPage /> : <Navigate to="/patients" replace />
            }
          />
          <Route path="/patients/:id" element={<PatientProfilePage user={user} />} />
          <Route
            path="/patients/:id/edit"
            element={
              canWriteClinical(user.role) ? <PatientEditPage /> : <Navigate to="/patients" replace />
            }
          />
          <Route path="/medication-master" element={<MedicationMasterListPage user={user} />} />
          <Route
            path="/medication-master/new"
            element={
              canWriteClinical(user.role) ? (
                <MedicationMasterCreatePage />
              ) : (
                <Navigate to="/medication-master" replace />
              )
            }
          />
          <Route path="/medication-master/:id" element={<MedicationMasterDetailPage user={user} />} />
          <Route
            path="/medication-master/:id/edit"
            element={
              canWriteClinical(user.role) ? (
                <MedicationMasterEditPage />
              ) : (
                <Navigate to="/medication-master" replace />
              )
            }
          />
          <Route path="/medication-history" element={<MedicationHistoryListPage user={user} />} />
          <Route
            path="/medication-history/new"
            element={
              canWriteClinical(user.role) ? (
                <MedicationHistoryCreatePage />
              ) : (
                <Navigate to="/medication-history" replace />
              )
            }
          />
          <Route path="/medication-history/:id" element={<MedicationHistoryDetailPage user={user} />} />
          <Route
            path="/medication-history/:id/edit"
            element={
              canWriteClinical(user.role) ? (
                <MedicationHistoryEditPage />
              ) : (
                <Navigate to="/medication-history" replace />
              )
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
