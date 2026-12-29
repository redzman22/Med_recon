import { Link, useNavigate } from "react-router-dom";
import { MedicationMasterForm } from "../components/MedicationMasterForm";
import { createMedicationMaster } from "../api/client";

export function MedicationMasterCreatePage() {
  const navigate = useNavigate();
  return (
    <div className="space-y-4">
      <Link className="text-sm text-teal-800 hover:underline" to="/medication-master">
        กลับไป Medication Master
      </Link>
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-xl font-semibold">เพิ่ม Medication Master</h2>
        <p className="mt-1 text-sm text-slate-600">ใช้ข้อมูลสังเคราะห์เท่านั้น ห้ามใส่ข้อมูลผู้ป่วยจริง</p>
        <div className="mt-6">
          <MedicationMasterForm
            submitLabel="บันทึกรายการยา"
            onSubmit={async (input) => {
              const created = await createMedicationMaster(input);
              navigate(`/medication-master/${created.id}`);
            }}
          />
        </div>
      </section>
    </div>
  );
}
