import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { Patient, PublicUser } from "@med-recon/shared";
import { canWriteClinical, searchPatients } from "../api/client";

interface PatientListPageProps {
  user: PublicUser;
}

export function PatientListPage({ user }: PatientListPageProps) {
  const [hn, setHn] = useState("");
  const [name, setName] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<Patient[]>([]);
  const [total, setTotal] = useState(0);
  const [pageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(nextPage = page, nextHn = hn, nextName = name) {
    setLoading(true);
    setError("");
    try {
      const result = await searchPatients({
        hn: nextHn,
        name: nextName,
        page: nextPage,
        pageSize,
      });
      setItems(result.items);
      setTotal(result.total);
      setPage(result.page);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ค้นหาผู้ป่วยไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(1, "", "");
    // Initial list load only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    void load(1, hn, name);
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">จัดการผู้ป่วย</h2>
          <p className="text-sm text-slate-600">ค้นหาด้วย HN หรือชื่อ แล้วเปิดโปรไฟล์ผู้ป่วย</p>
        </div>
        {canWriteClinical(user.role) ? (
          <Link
            className="inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
            to="/patients/new"
          >
            ลงทะเบียนผู้ป่วย
          </Link>
        ) : null}
      </div>

      <form
        className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={handleSearch}
      >
        <label className="block text-sm font-medium text-slate-700">
          ค้นหาด้วย HN
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={hn}
            onChange={(event) => setHn(event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          ค้นหาด้วยชื่อ
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>
        <button
          className="self-end rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50"
          type="submit"
        >
          ค้นหา
        </button>
      </form>

      {loading ? <p className="text-sm text-slate-600">กำลังโหลด...</p> : null}
      {error ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <section className="overflow-x-auto rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <table className="min-w-[40rem] w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">HN</th>
              <th className="px-4 py-3 font-medium">ชื่อ-นามสกุล</th>
              <th className="px-4 py-3 font-medium">วันเกิด</th>
              <th className="px-4 py-3 font-medium">Gender</th>
              <th className="px-4 py-3 font-medium">โทรศัพท์</th>
            </tr>
          </thead>
          <tbody>
            {items.map((patient) => (
              <tr key={patient.id} className="border-t border-slate-100">
                <td className="px-4 py-3">
                  <Link className="font-medium text-teal-800 hover:underline" to={`/patients/${patient.id}`}>
                    {patient.hn}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {patient.first_name} {patient.last_name}
                </td>
                <td className="px-4 py-3">{patient.date_of_birth}</td>
                <td className="px-4 py-3">{patient.gender}</td>
                <td className="px-4 py-3">{patient.phone || "-"}</td>
              </tr>
            ))}
            {!loading && items.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-slate-500" colSpan={5}>
                  ไม่พบผู้ป่วยตามเงื่อนไขที่ค้นหา
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>

      <div className="flex items-center justify-between text-sm text-slate-600">
        <span>
          ทั้งหมด {total} รายการ · หน้า {page} / {totalPages}
        </span>
        <div className="flex gap-2">
          <button
            className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-50"
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => void load(page - 1, hn, name)}
          >
            ก่อนหน้า
          </button>
          <button
            className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-50"
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => void load(page + 1, hn, name)}
          >
            ถัดไป
          </button>
        </div>
      </div>
    </div>
  );
}
