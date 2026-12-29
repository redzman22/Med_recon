import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { MedicationHistoryItem, PublicUser } from "@med-recon/shared";
import {
  canWriteClinical,
  fetchMedicationHistoryItem,
  softDeleteMedicationHistory,
} from "../api/client";

interface MedicationHistoryDetailPageProps {
  user: PublicUser;
}

export function MedicationHistoryDetailPage({ user }: MedicationHistoryDetailPageProps) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState<MedicationHistoryItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    fetchMedicationHistoryItem(id)
      .then(setItem)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "โหลดรายการยาไม่สำเร็จ"))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleDelete() {
    if (!item) return;
    const confirmed = window.confirm("ยืนยันการลบรายการยานี้แบบ soft delete หรือไม่");
    if (!confirmed) return;
    setSaving(true);
    setError("");
    try {
      await softDeleteMedicationHistory(item.id, item.version);
      navigate(`/patients/${item.patient_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ลบรายการไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-sm text-slate-600">กำลังโหลด...</p>;
  if (error && !item) return <p className="text-sm text-red-700">{error}</p>;
  if (!item) return <p className="text-sm text-slate-600">ไม่พบรายการยา</p>;

  const writable = canWriteClinical(user.role);

  return (
    <div className="space-y-4">
      <Link className="text-sm text-teal-800 hover:underline" to={`/patients/${item.patient_id}`}>
        กลับไปโปรไฟล์ผู้ป่วย
      </Link>
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm text-slate-500">
              HN {item.patient_hn} · {item.patient_name}
            </p>
            <h2 className="text-xl font-semibold">{item.medication_name}</h2>
          </div>
          {writable ? (
            <div className="flex gap-2">
              <Link
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
                to={`/medication-history/${item.id}/edit`}
              >
                แก้ไข
              </Link>
              <button
                className="rounded-lg border border-red-200 px-3 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-60"
                type="button"
                disabled={saving}
                onClick={() => void handleDelete()}
              >
                Soft delete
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
            <dt className="text-slate-500">Generic name</dt>
            <dd className="font-medium">{item.generic_name || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Brand name</dt>
            <dd className="font-medium">{item.brand_name || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Strength</dt>
            <dd className="font-medium">{item.strength || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Dose</dt>
            <dd className="font-medium">
              {item.dose || "-"} {item.dose_unit}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Route</dt>
            <dd className="font-medium">{item.route || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Frequency</dt>
            <dd className="font-medium">{item.frequency || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Medication status</dt>
            <dd className="font-medium">{item.medication_status || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Start date</dt>
            <dd className="font-medium">{item.start_date || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Stop date</dt>
            <dd className="font-medium">{item.stop_date || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Source</dt>
            <dd className="font-medium">{item.source_name || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Information provider</dt>
            <dd className="font-medium">{item.information_provider || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Verification</dt>
            <dd className="font-medium">{item.verification_status}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Encounter</dt>
            <dd className="font-medium">{item.encounter_number || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">version</dt>
            <dd className="font-medium">{item.version}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-slate-500">Remarks</dt>
            <dd className="font-medium">{item.remarks || "-"}</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
