import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  MEDICATION_STATUSES,
  type Encounter,
  type MedicationSource,
  type Patient,
} from "@med-recon/shared";
import { MedicationHistoryForm } from "../components/MedicationHistoryForm";
import {
  createMedicationHistory,
  createMedicationHistoryBatch,
  fetchEncounters,
  fetchMedicationSources,
  fetchPatient,
  searchPatients,
} from "../api/client";

interface BatchRow {
  medication_name: string;
  medication_status: string;
  source_id: string;
  information_provider: string;
}

const emptyRow = (): BatchRow => ({
  medication_name: "",
  medication_status: "",
  source_id: "",
  information_provider: "",
});

export function MedicationHistoryCreatePage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const presetPatientId = params.get("patientId") ?? "";
  const [patientQuery, setPatientQuery] = useState("");
  const [patients, setPatients] = useState<Patient[]>([]);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [sources, setSources] = useState<MedicationSource[]>([]);
  const [mode, setMode] = useState<"single" | "batch">("single");
  const [rows, setRows] = useState<BatchRow[]>([emptyRow(), emptyRow()]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMedicationSources()
      .then(setSources)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "โหลดแหล่งข้อมูลไม่สำเร็จ"))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!presetPatientId) return;
    void selectPatient(presetPatientId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [presetPatientId]);

  async function selectPatient(id: string) {
    setError("");
    try {
      const [nextPatient, nextEncounters] = await Promise.all([fetchPatient(id), fetchEncounters(id)]);
      setPatient(nextPatient);
      setEncounters(nextEncounters);
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดผู้ป่วยไม่สำเร็จ");
    }
  }

  async function handlePatientSearch(event: FormEvent) {
    event.preventDefault();
    setError("");
    try {
      const [byHn, byName] = await Promise.all([
        searchPatients({ hn: patientQuery, pageSize: 10 }),
        searchPatients({ name: patientQuery, pageSize: 10 }),
      ]);
      const merged = new Map<string, Patient>();
      for (const item of [...byHn.items, ...byName.items]) merged.set(item.id, item);
      setPatients([...merged.values()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ค้นหาผู้ป่วยไม่สำเร็จ");
    }
  }

  async function handleBatch(event: FormEvent) {
    event.preventDefault();
    if (!patient) return;
    const items = rows.filter((row) => row.medication_name.trim());
    if (items.length === 0) {
      setError("กรุณากรอกชื่อยาอย่างน้อย 1 รายการ");
      return;
    }
    const confirmed = window.confirm("ยืนยันการบันทึกหลายรายการยาหรือไม่ ทุกรายการจะเป็น Unverified");
    if (!confirmed) return;
    setSaving(true);
    setError("");
    try {
      await createMedicationHistoryBatch(patient.id, items);
      navigate(`/patients/${patient.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="text-sm text-slate-600">กำลังโหลด...</p>;

  return (
    <div className="space-y-4">
      <Link className="text-sm text-teal-800 hover:underline" to="/medication-history">
        กลับไป Medication History
      </Link>
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-xl font-semibold">บันทึก Medication History</h2>
        <p className="mt-1 text-sm text-slate-600">
          เลือกผู้ป่วย แล้วบันทึกยาได้ทีละรายการหรือหลายรายการ ข้อมูลไม่ครบยังบันทึกได้
        </p>

        {!patient ? (
          <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]" onSubmit={handlePatientSearch}>
            <label className="block text-sm font-medium text-slate-700">
              ค้นหาผู้ป่วยด้วย HN หรือชื่อ
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                value={patientQuery}
                onChange={(event) => setPatientQuery(event.target.value)}
              />
            </label>
            <button className="self-end rounded-lg border border-slate-300 px-4 py-2 text-sm" type="submit">
              ค้นหา
            </button>
          </form>
        ) : (
          <p className="mt-4 text-sm">
            ผู้ป่วย: HN {patient.hn} · {patient.first_name} {patient.last_name}{" "}
            <button className="text-teal-800 underline" type="button" onClick={() => setPatient(null)}>
              เปลี่ยนผู้ป่วย
            </button>
          </p>
        )}

        {patients.length > 0 && !patient ? (
          <ul className="mt-3 divide-y divide-slate-100 rounded-lg border border-slate-200">
            {patients.map((item) => (
              <li key={item.id}>
                <button
                  className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50"
                  type="button"
                  onClick={() => void selectPatient(item.id)}
                >
                  HN {item.hn} · {item.first_name} {item.last_name}
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        {error ? (
          <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        ) : null}

        {patient ? (
          <div className="mt-6 space-y-4">
            <div className="flex gap-2">
              <button
                className={`rounded-full px-3 py-1.5 text-sm ${mode === "single" ? "bg-teal-700 text-white" : "bg-slate-100"}`}
                type="button"
                onClick={() => setMode("single")}
              >
                บันทึกทีละรายการ
              </button>
              <button
                className={`rounded-full px-3 py-1.5 text-sm ${mode === "batch" ? "bg-teal-700 text-white" : "bg-slate-100"}`}
                type="button"
                onClick={() => setMode("batch")}
              >
                บันทึกหลายรายการ
              </button>
            </div>

            {mode === "single" ? (
              <MedicationHistoryForm
                encounters={encounters}
                sources={sources}
                submitLabel="บันทึกรายการยา"
                onSubmit={async (input) => {
                  const created = await createMedicationHistory(patient.id, input);
                  navigate(`/medication-history/${created.id}`);
                }}
              />
            ) : (
              <form className="space-y-4" onSubmit={handleBatch}>
                {rows.map((row, index) => (
                  <div key={index} className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
                    <label className="block text-sm font-medium text-slate-700">
                      Medication name
                      <input
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                        value={row.medication_name}
                        onChange={(event) =>
                          setRows((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, medication_name: event.target.value } : item,
                            ),
                          )
                        }
                      />
                    </label>
                    <label className="block text-sm font-medium text-slate-700">
                      Medication status
                      <select
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                        value={row.medication_status}
                        onChange={(event) =>
                          setRows((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, medication_status: event.target.value } : item,
                            ),
                          )
                        }
                      >
                        <option value="">ยังไม่ระบุ</option>
                        {MEDICATION_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-slate-700">
                      Source
                      <select
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                        value={row.source_id}
                        onChange={(event) =>
                          setRows((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index ? { ...item, source_id: event.target.value } : item,
                            ),
                          )
                        }
                      >
                        <option value="">ไม่ระบุ</option>
                        {sources.map((source) => (
                          <option key={source.id} value={source.id}>
                            {source.source_name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block text-sm font-medium text-slate-700">
                      Information provider
                      <input
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                        value={row.information_provider}
                        onChange={(event) =>
                          setRows((current) =>
                            current.map((item, itemIndex) =>
                              itemIndex === index
                                ? { ...item, information_provider: event.target.value }
                                : item,
                            ),
                          )
                        }
                      />
                    </label>
                  </div>
                ))}
                <div className="flex flex-wrap gap-2">
                  <button
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    type="button"
                    onClick={() => setRows((current) => [...current, emptyRow()])}
                  >
                    เพิ่มแถว
                  </button>
                  <button
                    className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
                    type="submit"
                    disabled={saving}
                  >
                    {saving ? "กำลังบันทึก..." : "บันทึกหลายรายการยา"}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : null}
      </section>
    </div>
  );
}
