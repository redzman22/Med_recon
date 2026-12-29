import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { MEDICATION_STATUSES, type MedicationHistoryItem, type PublicUser } from "@med-recon/shared";
import { canWriteClinical, searchMedicationHistory } from "../api/client";

interface MedicationHistoryListPageProps {
  user: PublicUser;
}

export function MedicationHistoryListPage({ user }: MedicationHistoryListPageProps) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<MedicationHistoryItem[]>([]);
  const [total, setTotal] = useState(0);
  const [pageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(nextPage = page, nextQ = q, nextStatus = status) {
    setLoading(true);
    setError("");
    try {
      const result = await searchMedicationHistory({
        q: nextQ,
        medicationStatus: nextStatus,
        page: nextPage,
        pageSize,
      });
      setItems(result.items);
      setTotal(result.total);
      setPage(result.page);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ค้นหา Medication History ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(1, "", "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    void load(1, q, status);
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Medication History</h2>
          <p className="text-sm text-slate-600">ค้นหาชื่อยา HN หรือผู้ให้ข้อมูล แล้วเปิดรายละเอียด</p>
        </div>
        {canWriteClinical(user.role) ? (
          <Link
            className="inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
            to="/medication-history/new"
          >
            บันทึกรายการยา
          </Link>
        ) : null}
      </div>

      <form
        className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={handleSearch}
      >
        <label className="block text-sm font-medium text-slate-700">
          ค้นหา
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Medication status
          <select
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">ทั้งหมด</option>
            {MEDICATION_STATUSES.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <button className="self-end rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50" type="submit">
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
        <table className="min-w-[48rem] w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Medication</th>
              <th className="px-4 py-3 font-medium">HN</th>
              <th className="px-4 py-3 font-medium">ผู้ป่วย</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Verification</th>
              <th className="px-4 py-3 font-medium">Source</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-slate-100">
                <td className="px-4 py-3">
                  <Link className="font-medium text-teal-800 hover:underline" to={`/medication-history/${item.id}`}>
                    {item.medication_name}
                  </Link>
                </td>
                <td className="px-4 py-3">{item.patient_hn || "-"}</td>
                <td className="px-4 py-3">{item.patient_name || "-"}</td>
                <td className="px-4 py-3">{item.medication_status || "-"}</td>
                <td className="px-4 py-3">{item.verification_status}</td>
                <td className="px-4 py-3">{item.source_name || "-"}</td>
              </tr>
            ))}
            {!loading && items.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-slate-500" colSpan={6}>
                  ไม่พบรายการยาตามเงื่อนไขที่ค้นหา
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
            onClick={() => void load(page - 1, q, status)}
          >
            ก่อนหน้า
          </button>
          <button
            className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-50"
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => void load(page + 1, q, status)}
          >
            ถัดไป
          </button>
        </div>
      </div>
    </div>
  );
}
