import { useState, type FormEvent } from "react";
import { GENDERS, type Patient, type PatientWriteInput } from "@med-recon/shared";

interface PatientFormProps {
  initial?: Patient;
  submitLabel: string;
  onSubmit: (input: PatientWriteInput) => Promise<void>;
}

export function PatientForm({ initial, submitLabel, onSubmit }: PatientFormProps) {
  const [hn, setHn] = useState(initial?.hn ?? "");
  const [firstName, setFirstName] = useState(initial?.first_name ?? "");
  const [lastName, setLastName] = useState(initial?.last_name ?? "");
  const [dateOfBirth, setDateOfBirth] = useState(initial?.date_of_birth ?? "");
  const [gender, setGender] = useState(initial?.gender ?? "Unknown");
  const [phone, setPhone] = useState(initial?.phone ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const confirmed = window.confirm("ยืนยันการบันทึกข้อมูลผู้ป่วยสังเคราะห์นี้หรือไม่");
    if (!confirmed) return;
    setSaving(true);
    try {
      await onSubmit({
        hn,
        first_name: firstName,
        last_name: lastName,
        date_of_birth: dateOfBirth,
        gender,
        phone,
        version: initial?.version,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกไม่สำเร็จ");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          HN
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={hn}
            onChange={(event) => setHn(event.target.value)}
            required
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          เพศ (Gender)
          <select
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={gender}
            onChange={(event) => setGender(event.target.value)}
          >
            {GENDERS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          ชื่อ
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            required
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          นามสกุล
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={lastName}
            onChange={(event) => setLastName(event.target.value)}
            required
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          วันเกิด
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            type="date"
            value={dateOfBirth}
            onChange={(event) => setDateOfBirth(event.target.value)}
            required
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          โทรศัพท์
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
          />
        </label>
      </div>
      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}
      <button
        className="rounded-lg bg-teal-700 px-4 py-2.5 font-medium text-white hover:bg-teal-800 disabled:opacity-60"
        type="submit"
        disabled={saving}
      >
        {saving ? "กำลังบันทึก..." : submitLabel}
      </button>
    </form>
  );
}
