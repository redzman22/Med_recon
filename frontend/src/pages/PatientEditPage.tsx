import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import type { Patient } from "@med-recon/shared";
import { PatientForm } from "../components/PatientForm";
import { ApiError, fetchPatient, updatePatient } from "../api/client";

export function PatientEditPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      setPatient(await fetchPatient(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดข้อมูลผู้ป่วยไม่สำเร็จ");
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
  if (!patient) return <p className="text-sm text-slate-600">ไม่พบผู้ป่วย</p>;

  return (
    <div className="space-y-4">
      <Link className="text-sm text-teal-800 hover:underline" to={`/patients/${patient.id}`}>
        กลับไปโปรไฟล์ผู้ป่วย
      </Link>
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-xl font-semibold">แก้ไขข้อมูลผู้ป่วย</h2>
        <p className="mt-1 text-sm text-slate-600">
          HN {patient.hn} · version {patient.version}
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
          <PatientForm
            key={patient.version}
            initial={patient}
            submitLabel="บันทึกการแก้ไข"
            onSubmit={async (input) => {
              try {
                const updated = await updatePatient(patient.id, input);
                navigate(`/patients/${updated.id}`);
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
