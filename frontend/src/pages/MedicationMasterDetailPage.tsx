import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { MedicationMaster, PublicUser } from "@med-recon/shared";
import { canWriteClinical, deactivateMedicationMaster, fetchMedicationMaster } from "../api/client";

interface MedicationMasterDetailPageProps {
  user: PublicUser;
}

export function MedicationMasterDetailPage({ user }: MedicationMasterDetailPageProps) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState<MedicationMaster | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      setItem(await fetchMedicationMaster(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดรายการยาไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleDeactivate() {
    if (!item) return;
    const confirmed = window.confirm("ยืนยันการปิดใช้งานรายการยานี้หรือไม่ ระบบจะไม่ลบแถวออกจากฐานข้อมูล");
    if (!confirmed) return;
    setSaving(true);
    setError("");
    try {
      const updated = await deactivateMedicationMaster(item.id, item.version);
      setItem(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ปิดใช้งานไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-sm text-slate-600">กำลังโหลด...</p>;
  if (error && !item) return <p className="text-sm text-red-700">{error}</p>;
  if (!item) return <p className="text-sm text-slate-600">ไม่พบรายการยา</p>;

  const writable = canWriteClinical(user.role) && item.is_active;

  return (
    <div className="space-y-4">
      <Link className="text-sm text-teal-800 hover:underline" to="/medication-master">
        กลับไป Medication Master
      </Link>
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm text-slate-500">{item.medication_code}</p>
            <h2 className="text-xl font-semibold">{item.generic_name}</h2>
          </div>
          {writable ? (
            <div className="flex gap-2">
              <Link
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
                to={`/medication-master/${item.id}/edit`}
              >
                แก้ไข
              </Link>
              <button
                className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
                type="button"
                disabled={saving}
                onClick={() => void handleDeactivate()}
              >
                ปิดใช้งาน
              </button>
            </div>
          ) : null}
        </div>
        {error ? (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-slate-500">Brand name</dt>
            <dd className="font-medium">{item.brand_name || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Strength</dt>
            <dd className="font-medium">{item.strength || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Dosage form</dt>
            <dd className="font-medium">{item.dosage_form || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Route</dt>
            <dd className="font-medium">{item.route || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Unit</dt>
            <dd className="font-medium">{item.unit || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">สถานะ</dt>
            <dd className="font-medium">{item.is_active ? "ใช้งาน" : "ปิดใช้งาน"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">version</dt>
            <dd className="font-medium">{item.version}</dd>
          </div>
        </dl>
        {!item.is_active ? (
          <button
            className="mt-4 text-sm text-teal-800 underline"
            type="button"
            onClick={() => navigate("/medication-master")}
          >
            กลับไปรายการที่ยังใช้งาน
          </button>
        ) : null}
      </section>
    </div>
  );
}
