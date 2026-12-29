import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ENCOUNTER_STATUSES,
  ENCOUNTER_TYPES,
  type Department,
  type Encounter,
  type MedicationHistoryItem,
  type Patient,
  type PublicUser,
} from "@med-recon/shared";
import {
  canWriteClinical,
  createEncounter,
  fetchDepartments,
  fetchEncounters,
  fetchMedicationHistory,
  fetchPatient,
} from "../api/client";

interface PatientProfilePageProps {
  user: PublicUser;
}

export function PatientProfilePage({ user }: PatientProfilePageProps) {
  const { id } = useParams();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [encounters, setEncounters] = useState<Encounter[]>([]);
  const [medications, setMedications] = useState<MedicationHistoryItem[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showEncounterForm, setShowEncounterForm] = useState(false);
  const [savingEncounter, setSavingEncounter] = useState(false);
  const [encounterError, setEncounterError] = useState("");
  const [encounterType, setEncounterType] = useState("OPD");
  const [admissionDate, setAdmissionDate] = useState("");
  const [dischargeDate, setDischargeDate] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [ward, setWard] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [encounterStatus, setEncounterStatus] = useState("Active");
  const [encounterNumber, setEncounterNumber] = useState("");

  async function load() {
    if (!id) return;
    setLoading(true);
    setError("");
    try {
      const [nextPatient, nextEncounters, history, nextDepartments] = await Promise.all([
        fetchPatient(id),
        fetchEncounters(id),
        fetchMedicationHistory(id),
        fetchDepartments(),
      ]);
      setPatient(nextPatient);
      setEncounters(nextEncounters);
      setMedications(history.items);
      setDepartments(nextDepartments);
      setDepartmentId((current) => current || nextDepartments[0]?.id || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "โหลดโปรไฟล์ผู้ป่วยไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function handleCreateEncounter(event: FormEvent) {
    event.preventDefault();
    if (!patient) return;
    setEncounterError("");
    const confirmed = window.confirm("ยืนยันการสร้าง encounter นี้หรือไม่");
    if (!confirmed) return;
    setSavingEncounter(true);
    try {
      await createEncounter(patient.id, {
        encounter_number: encounterNumber || undefined,
        encounter_type: encounterType,
        admission_date: admissionDate,
        discharge_date: dischargeDate || undefined,
        department_id: departmentId,
        ward,
        diagnosis,
        encounter_status: encounterStatus,
      });
      setShowEncounterForm(false);
      setEncounterNumber("");
      setDiagnosis("");
      setWard("");
      setDischargeDate("");
      await load();
    } catch (err) {
      setEncounterError(err instanceof Error ? err.message : "สร้าง encounter ไม่สำเร็จ");
    } finally {
      setSavingEncounter(false);
    }
  }

  if (loading) return <p className="text-sm text-slate-600">กำลังโหลด...</p>;
  if (error) return <p className="text-sm text-red-700">{error}</p>;
  if (!patient) return <p className="text-sm text-slate-600">ไม่พบผู้ป่วย</p>;

  const writable = canWriteClinical(user.role) && patient.is_active;

  return (
    <div className="space-y-6">
      <Link className="text-sm text-teal-800 hover:underline" to="/patients">
        กลับไปรายชื่อผู้ป่วย
      </Link>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-sm text-slate-500">HN {patient.hn}</p>
            <h2 className="text-xl font-semibold">
              {patient.first_name} {patient.last_name}
            </h2>
          </div>
          {writable ? (
            <Link
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm hover:bg-slate-50"
              to={`/patients/${patient.id}/edit`}
            >
              แก้ไขข้อมูลผู้ป่วย
            </Link>
          ) : null}
        </div>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-slate-500">วันเกิด</dt>
            <dd className="font-medium">{patient.date_of_birth}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Gender</dt>
            <dd className="font-medium">{patient.gender}</dd>
          </div>
          <div>
            <dt className="text-slate-500">โทรศัพท์</dt>
            <dd className="font-medium">{patient.phone || "-"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">สถานะ</dt>
            <dd className="font-medium">{patient.is_active ? "ใช้งาน" : "ปิดใช้งาน"}</dd>
          </div>
          <div>
            <dt className="text-slate-500">version</dt>
            <dd className="font-medium">{patient.version}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold">ประวัติ Encounter</h3>
            <p className="text-sm text-slate-600">ผู้ป่วยหนึ่งคนมี encounter ได้หลายรายการ</p>
          </div>
          {writable ? (
            <button
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
              type="button"
              onClick={() => setShowEncounterForm((value) => !value)}
            >
              {showEncounterForm ? "ปิดฟอร์ม" : "สร้าง Encounter"}
            </button>
          ) : null}
        </div>

        {showEncounterForm ? (
          <form className="mt-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2" onSubmit={handleCreateEncounter}>
            <label className="block text-sm font-medium text-slate-700">
              Encounter number
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                value={encounterNumber}
                onChange={(event) => setEncounterNumber(event.target.value)}
                placeholder="เว้นว่างเพื่อสร้างอัตโนมัติ"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Encounter type
              <select
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                value={encounterType}
                onChange={(event) => setEncounterType(event.target.value)}
              >
                {ENCOUNTER_TYPES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Admission date
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                type="date"
                value={admissionDate}
                onChange={(event) => setAdmissionDate(event.target.value)}
                required
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Discharge date
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                type="date"
                value={dischargeDate}
                onChange={(event) => setDischargeDate(event.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              แผนก
              <select
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                value={departmentId}
                onChange={(event) => setDepartmentId(event.target.value)}
                required
              >
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.department_name} ({department.department_code})
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Encounter status
              <select
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                value={encounterStatus}
                onChange={(event) => setEncounterStatus(event.target.value)}
              >
                {ENCOUNTER_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Ward
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                value={ward}
                onChange={(event) => setWard(event.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Diagnosis
              <input
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                value={diagnosis}
                onChange={(event) => setDiagnosis(event.target.value)}
                placeholder="English medical term"
              />
            </label>
            {encounterError ? (
              <p className="sm:col-span-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
                {encounterError}
              </p>
            ) : null}
            <div className="sm:col-span-2">
              <button
                className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-60"
                type="submit"
                disabled={savingEncounter}
              >
                {savingEncounter ? "กำลังบันทึก..." : "บันทึก Encounter"}
              </button>
            </div>
          </form>
        ) : null}

        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Encounter number</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Admission</th>
                <th className="px-3 py-2 font-medium">แผนก</th>
                <th className="px-3 py-2 font-medium">Diagnosis</th>
                <th className="px-3 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {encounters.map((encounter) => (
                <tr key={encounter.id} className="border-t border-slate-100">
                  <td className="px-3 py-2">{encounter.encounter_number}</td>
                  <td className="px-3 py-2">{encounter.encounter_type}</td>
                  <td className="px-3 py-2">{encounter.admission_date}</td>
                  <td className="px-3 py-2">{encounter.department_name || "-"}</td>
                  <td className="px-3 py-2">{encounter.diagnosis || "-"}</td>
                  <td className="px-3 py-2">{encounter.encounter_status}</td>
                </tr>
              ))}
              {encounters.length === 0 ? (
                <tr>
                  <td className="px-3 py-4 text-slate-500" colSpan={6}>
                    ยังไม่มี encounter ของผู้ป่วยรายนี้
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-lg font-semibold">Medication History</h3>
            <p className="text-sm text-slate-600">
              บันทึกได้หลายรายการต่อผู้ป่วย รายการใหม่เป็น Unverified และบันทึกข้อมูลไม่ครบได้
            </p>
          </div>
          {writable ? (
            <Link
              className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
              to={`/medication-history/new?patientId=${patient.id}`}
            >
              เพิ่มรายการยา
            </Link>
          ) : null}
        </div>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">Medication</th>
                <th className="px-3 py-2 font-medium">Dose</th>
                <th className="px-3 py-2 font-medium">Route</th>
                <th className="px-3 py-2 font-medium">Frequency</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Verification</th>
              </tr>
            </thead>
            <tbody>
              {medications.map((item) => (
                <tr key={item.id} className="border-t border-slate-100">
                  <td className="px-3 py-2">
                    <Link className="font-medium text-teal-800 hover:underline" to={`/medication-history/${item.id}`}>
                      {item.medication_name}
                    </Link>
                  </td>
                  <td className="px-3 py-2">
                    {item.dose} {item.dose_unit}
                  </td>
                  <td className="px-3 py-2">{item.route || "-"}</td>
                  <td className="px-3 py-2">{item.frequency || "-"}</td>
                  <td className="px-3 py-2">{item.medication_status || "-"}</td>
                  <td className="px-3 py-2">{item.verification_status}</td>
                </tr>
              ))}
              {medications.length === 0 ? (
                <tr>
                  <td className="px-3 py-4 text-slate-500" colSpan={6}>
                    ยังไม่มีรายการยาใน Medication History ของผู้ป่วยรายนี้
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
