import { useEffect, useState, type FormEvent } from "react";
import {
  MEDICATION_STATUSES,
  type Encounter,
  type MedicationHistoryItem,
  type MedicationHistoryWriteInput,
  type MedicationMaster,
  type MedicationSource,
} from "@med-recon/shared";
import { searchMedicationMaster } from "../api/client";

interface MedicationHistoryFormProps {
  encounters: Encounter[];
  sources: MedicationSource[];
  initial?: MedicationHistoryItem;
  submitLabel: string;
  onSubmit: (input: MedicationHistoryWriteInput) => Promise<void>;
}

const emptyDraft = {
  medication_master_id: "",
  medication_name: "",
  generic_name: "",
  brand_name: "",
  strength: "",
  dosage_form: "",
  dose: "",
  dose_unit: "",
  route: "",
  frequency: "",
  frequency_details: "",
  start_date: "",
  stop_date: "",
  medication_status: "",
  indication: "",
  source_id: "",
  source_description: "",
  information_provider: "",
  information_date: "",
  encounter_id: "",
  remarks: "",
};

export function historyItemToDraft(item?: MedicationHistoryItem) {
  if (!item) return { ...emptyDraft };
  return {
    medication_master_id: item.medication_master_id,
    medication_name: item.medication_name,
    generic_name: item.generic_name,
    brand_name: item.brand_name,
    strength: item.strength,
    dosage_form: item.dosage_form,
    dose: item.dose,
    dose_unit: item.dose_unit,
    route: item.route,
    frequency: item.frequency,
    frequency_details: item.frequency_details,
    start_date: item.start_date,
    stop_date: item.stop_date,
    medication_status: item.medication_status,
    indication: item.indication,
    source_id: item.source_id,
    source_description: item.source_description,
    information_provider: item.information_provider,
    information_date: item.information_date,
    encounter_id: item.encounter_id,
    remarks: item.remarks,
  };
}

export function MedicationHistoryForm({
  encounters,
  sources,
  initial,
  submitLabel,
  onSubmit,
}: MedicationHistoryFormProps) {
  const [draft, setDraft] = useState(() => historyItemToDraft(initial));
  const [masters, setMasters] = useState<MedicationMaster[]>([]);
  const [masterQuery, setMasterQuery] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    searchMedicationMaster({ q: masterQuery, pageSize: 50 })
      .then((result) => setMasters(result.items))
      .catch(() => setMasters([]));
  }, [masterQuery]);

  function setField(name: keyof typeof emptyDraft, value: string) {
    setDraft((current) => ({ ...current, [name]: value }));
  }

  function applyMaster(masterId: string) {
    const master = masters.find((row) => row.id === masterId);
    setDraft((current) => ({
      ...current,
      medication_master_id: masterId,
      medication_name: current.medication_name || master?.generic_name || "",
      generic_name: master?.generic_name || current.generic_name,
      brand_name: master?.brand_name || current.brand_name,
      strength: master?.strength || current.strength,
      dosage_form: master?.dosage_form || current.dosage_form,
      route: master?.route || current.route,
      dose_unit: current.dose_unit || master?.unit || "",
    }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError("");
    const confirmed = window.confirm(
      "ยืนยันการบันทึกรายการยานี้หรือไม่ ระเบียนใหม่จะเป็น Unverified",
    );
    if (!confirmed) return;
    setSaving(true);
    try {
      await onSubmit({
        ...draft,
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
      <p className="text-sm text-slate-600">
        บันทึกได้แม้ข้อมูลยังไม่ครบ ต้องมีอย่างน้อยชื่อยา สถานะ verification จะเป็น Unverified
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-slate-700">
          ค้นหา Medication master
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={masterQuery}
            onChange={(event) => setMasterQuery(event.target.value)}
            placeholder="generic name หรือ medication code"
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Medication master
          <select
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.medication_master_id}
            onChange={(event) => applyMaster(event.target.value)}
          >
            <option value="">ไม่ระบุ (บันทึกชื่อยาเอง)</option>
            {masters.map((master) => (
              <option key={master.id} value={master.id}>
                {master.generic_name} {master.strength} ({master.medication_code})
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Medication name
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.medication_name}
            onChange={(event) => setField("medication_name", event.target.value)}
            required
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Encounter
          <select
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.encounter_id}
            onChange={(event) => setField("encounter_id", event.target.value)}
          >
            <option value="">ไม่ผูก encounter</option>
            {encounters.map((encounter) => (
              <option key={encounter.id} value={encounter.id}>
                {encounter.encounter_number} · {encounter.encounter_type}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Generic name
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.generic_name}
            onChange={(event) => setField("generic_name", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Brand name
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.brand_name}
            onChange={(event) => setField("brand_name", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Strength
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.strength}
            onChange={(event) => setField("strength", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Dosage form
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.dosage_form}
            onChange={(event) => setField("dosage_form", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Dose
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.dose}
            onChange={(event) => setField("dose", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Dose unit
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.dose_unit}
            onChange={(event) => setField("dose_unit", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Route
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.route}
            onChange={(event) => setField("route", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Frequency
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.frequency}
            onChange={(event) => setField("frequency", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          Frequency details
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.frequency_details}
            onChange={(event) => setField("frequency_details", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Start date
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            type="date"
            value={draft.start_date}
            onChange={(event) => setField("start_date", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Stop date
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            type="date"
            value={draft.stop_date}
            onChange={(event) => setField("stop_date", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Medication status
          <select
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.medication_status}
            onChange={(event) => setField("medication_status", event.target.value)}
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
          Indication
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.indication}
            onChange={(event) => setField("indication", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          แหล่งข้อมูล (Source)
          <select
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.source_id}
            onChange={(event) => setField("source_id", event.target.value)}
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
          Source description
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.source_description}
            onChange={(event) => setField("source_description", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Information provider
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={draft.information_provider}
            onChange={(event) => setField("information_provider", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Information date
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            type="date"
            value={draft.information_date}
            onChange={(event) => setField("information_date", event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
          Remarks
          <textarea
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            rows={3}
            value={draft.remarks}
            onChange={(event) => setField("remarks", event.target.value)}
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
