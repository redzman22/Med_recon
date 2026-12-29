import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { MedicationMaster, PublicUser } from "@med-recon/shared";
import { canWriteClinical, searchMedicationMaster } from "../api/client";

interface MedicationMasterListPageProps {
  user: PublicUser;
}

export function MedicationMasterListPage({ user }: MedicationMasterListPageProps) {
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<MedicationMaster[]>([]);
  const [total, setTotal] = useState(0);
  const [pageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(nextPage = page, nextQ = q) {
    setLoading(true);
    setError("");
    try {
      const result = await searchMedicationMaster({ q: nextQ, page: nextPage, pageSize });
      setItems(result.items);
      setTotal(result.total);
      setPage(result.page);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ค้นหา medication master ไม่สำเร็จ");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load(1, "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSearch(event: FormEvent) {
    event.preventDefault();
    void load(1, q);
  }

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold">Medication Master</h2>
          <p className="text-sm text-slate-600">ค้นหาด้วย medication code, generic name หรือ brand name</p>
        </div>
        {canWriteClinical(user.role) ? (
          <Link
            className="inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
            to="/medication-master/new"
          >
            เพิ่มรายการยา
          </Link>
        ) : null}
      </div>

      <form
        className="grid gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:grid-cols-[1fr_auto]"
        onSubmit={handleSearch}
      >
        <label className="block text-sm font-medium text-slate-700">
          ค้นหายา
          <input
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            value={q}
            onChange={(event) => setQ(event.target.value)}
          />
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
        <table className="min-w-[40rem] w-full text-left text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-medium">Medication code</th>
              <th className="px-4 py-3 font-medium">Generic name</th>
              <th className="px-4 py-3 font-medium">Brand name</th>
              <th className="px-4 py-3 font-medium">Strength</th>
              <th className="px-4 py-3 font-medium">Route</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-slate-100">
                <td className="px-4 py-3">
                  <Link className="font-medium text-teal-800 hover:underline" to={`/medication-master/${item.id}`}>
                    {item.medication_code}
                  </Link>
                </td>
                <td className="px-4 py-3">{item.generic_name}</td>
                <td className="px-4 py-3">{item.brand_name || "-"}</td>
                <td className="px-4 py-3">{item.strength || "-"}</td>
                <td className="px-4 py-3">{item.route || "-"}</td>
              </tr>
            ))}
            {!loading && items.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-slate-500" colSpan={5}>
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
            onClick={() => void load(page - 1, q)}
          >
            ก่อนหน้า
          </button>
          <button
            className="rounded-lg border border-slate-300 px-3 py-1.5 disabled:opacity-50"
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => void load(page + 1, q)}
          >
            ถัดไป
          </button>
        </div>
      </div>
    </div>
  );
}
