import { useState, type FormEvent } from "react";
import type { MedicationMaster, MedicationMasterWriteInput } from "@med-recon/shared";

interface MedicationMasterFormProps {
  initial?: MedicationMaster;
  submitLabel: string;
  onSubmit: (input: MedicationMasterWriteInput) => Promise<void>;
}

export function MedicationMasterForm({ initial, submitLabel, onSubmit }: MedicationMasterFormProps) {
  const [medicationCode, setMedicationCode] = useState(initial?.medication_code ?? "");
  const [genericName, setGenericName] = useState(initial?.generic_name ?? "");
  const [brandName, setBrandName] = useState(initial?.brand_name ?? "");
  const [strength, setStrength] = useState(initial?.strength ?? "");
  const [dosageForm, setDosageForm] = useState(initial?.dosage_form ?? "");
  const [route, setRoute] = useState(initial?.route ?? "");
  const [unit, setUnit] = useState(initial?.unit ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const confirmed = window.confirm("ยืนยันการบันทึก medication master สังเคราะห์นี้หรือไม่");
    if (!confirmed) return;
    setSaving(true);
    try {
      await onSubmit({
        medication_code: medicationCode,
        generic_name: genericName,
        brand_name: brandName,
        strength,
        dosage_form: dosageForm,
        route,
        unit,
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
          Medication code
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={medicationCode}
            onChange={(event) => setMedicationCode(event.target.value)}
            required
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Generic name
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={genericName}
            onChange={(event) => setGenericName(event.target.value)}
            required
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Brand name
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={brandName}
            onChange={(event) => setBrandName(event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Strength
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={strength}
            onChange={(event) => setStrength(event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Dosage form
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={dosageForm}
            onChange={(event) => setDosageForm(event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Route
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={route}
            onChange={(event) => setRoute(event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Unit
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={unit}
            onChange={(event) => setUnit(event.target.value)}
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
