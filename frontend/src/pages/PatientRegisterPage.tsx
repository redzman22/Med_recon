import { Link, useNavigate } from "react-router-dom";
import { PatientForm } from "../components/PatientForm";
import { createPatient } from "../api/client";

export function PatientRegisterPage() {
  const navigate = useNavigate();

  return (
    <div className="space-y-4">
      <Link className="text-sm text-teal-800 hover:underline" to="/patients">
        กลับไปรายชื่อผู้ป่วย
      </Link>
      <section className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <h2 className="text-xl font-semibold">ลงทะเบียนผู้ป่วย</h2>
        <p className="mt-1 text-sm text-slate-600">ใช้ข้อมูลสังเคราะห์เท่านั้น ห้ามกรอกข้อมูลผู้ป่วยจริง</p>
        <div className="mt-6">
          <PatientForm
            submitLabel="บันทึกผู้ป่วย"
            onSubmit={async (input) => {
              const patient = await createPatient(input);
              navigate(`/patients/${patient.id}`);
            }}
          />
        </div>
      </section>
    </div>
  );
}
