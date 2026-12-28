import { useEffect, useState } from "react";
import type { PublicUser } from "@med-recon/shared";
import { fetchMe } from "./api/client";
import { LoginPage } from "./pages/LoginPage";
import { HomePage } from "./pages/HomePage";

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

  return <HomePage user={user} onLogout={() => setUser(null)} />;
}
