import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { Encounter, MedicationHistoryItem, MedicationSource } from "@med-recon/shared";
import { MedicationHistoryForm } from "../components/MedicationHistoryForm";
import {
  ApiError,
  fetchEncounters,
  fetchMedicationHistoryItem,
  fetchMedicationSources,
  updateMedicationHistory,
} from "../api/client";

export function MedicationHistoryEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [item, setItem] = useState<MedicationHistoryItem | null>(null);
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [sources, setSources] = useState<MedicationSource[]>([]);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const nextItem = await fetchMedicationHistoryItem(id);
      const [nextEncounters, nextSources] = await Promise.all([
        fetchEncounters(nextItem.patient_id),
        fetchMedicationSources(),
      ]);
      setItem(nextItem);
      setEncounters(nextEncounters);
      setSources(nextSources);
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

  if (loading) return <p className="text-sm text-slate-600">กำลังโหลด...</p>;
  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!item) return <p className="text-sm text-slate-600">ไม่พบรายการยา</p>;

  return (
    <div className="space-y-4">
      <Link className="text-sm text-teal-800 hover:underline" to={`/medication-history/${item.id}`}>
        กลับไปรายละเอียดรายการยา
      </Link>
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-xl font-semibold">แก้ไข Medication History</h2>
        <p className="mt-1 text-sm text-slate-600">
          {item.medication_name} · version {item.version} · {item.verification_status}
        </p>
        {conflict ? (
          <div className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" role="alert">
            {conflict}
            <button
              className="ml-3 underline"
              type="button"
              onClick={() => {
                setConflict("");
                void load();
              }}
            >
              โหลดข้อมูลล่าสุด
            </button>
          </div>
        ) : null}
        <div className="mt-6">
          <MedicationHistoryForm
            key={item.version}
            initial={item}
            encounters={encounters}
            sources={sources}
            submitLabel="บันทึกการแก้ไข"
            onSubmit={async (input) => {
              try {
                const updated = await updateMedicationHistory(item.id, input);
                navigate(`/medication-history/${updated.id}`);
              } catch (err) {
                if (err instanceof ApiError && err.code === "VERSION_CONFLICT") {
                  setConflict(err.message);
                  return;
                }
                throw err;
              }
            }}
          />
        </div>
      </section>
    </div>
  );
}
