"use client";

import { motion } from "motion/react";
import { useCallback, useState } from "react";

import { EmptyState } from "@/components/data-states";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatDateTime, formatIDR } from "@/lib/format";
import type { Role } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

type NightAuditFolio = {
  folio_id: string;
  guest_name: string;
  room_number: string;
  subtotal: string;
  service_charge_amount: string;
  pb1_amount: string;
  total: string;
  settled_at: string;
};

type NightAuditReport = {
  target_date: string;
  folios: NightAuditFolio[];
  totals: {
    subtotal: string;
    service_charge_amount: string;
    pb1_amount: string;
    total: string;
  };
};

const EASE = [0, 0, 0.2, 1] as const;

const containerVariants = {
  hidden: {},
  show: {
    transition: { duration: 0.5, ease: EASE, staggerChildren: 0.07 },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

export default function ReportsPage() {
  const loadRole = useCallback(async () => (await api<{ role: Role }>("/auth/me")).role, []);
  const role = useResource<Role>(loadRole);

  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [report, setReport] = useState<NightAuditReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isManagerOrAdmin = role.data === "manager" || role.data === "admin";

  async function loadReport() {
    if (!isManagerOrAdmin) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api<NightAuditReport>(`/reports/night-audit?target_date=${date}`);
      setReport(data);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : "Laporan gagal dimuat.");
      setReport(null);
    } finally {
      setLoading(false);
    }
  }

  return (
    <motion.section variants={containerVariants} initial="hidden" animate="show" className="space-y-5">
      {/* Header */}
      <motion.header
        variants={itemVariants}
        className="rounded-card bg-white p-4 shadow-sm"
      >
        <h1 className="text-2xl font-bold text-[#0F172A]">Laporan Night Audit</h1>
        <p className="mt-0.5 text-sm text-[#475569]">
          Rekap folio settled per hari (Service Charge 10% + PB1 10%).
        </p>
      </motion.header>

      {/* Access denied */}
      {!isManagerOrAdmin ? (
        <motion.div variants={itemVariants} className="rounded-card bg-red-50 px-6 py-8 text-center">
          <p className="text-sm font-semibold text-red-800">Akses ditolak</p>
          <p className="mt-1 text-sm text-[#475569]">
            Hanya Manager dan Admin yang bisa melihat laporan night audit.
          </p>
        </motion.div>
      ) : (
        <>
          {/* Date picker */}
          <motion.div
            variants={itemVariants}
            className="flex flex-wrap items-center gap-3 rounded-card bg-white p-4 shadow-sm"
          >
            <label htmlFor="report-date" className="text-sm font-medium text-[#0F172A]">
              Tanggal (WIB)
            </label>
            <input
              id="report-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-48 rounded-control bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] transition-colors focus:outline-none focus:ring-2 focus:ring-[#15803D]/30"
            />
            <button
              type="button"
              onClick={loadReport}
              disabled={loading}
              className="rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D] disabled:opacity-60"
            >
              {loading ? "Memuat…" : "Tampilkan"}
            </button>
          </motion.div>

          {/* Error */}
          {error ? (
            <motion.div variants={itemVariants} role="alert" className="rounded-card bg-red-50 px-4 py-3">
              <p className="text-sm font-medium text-red-800">{error}</p>
            </motion.div>
          ) : null}

          {/* Loading */}
          {loading ? (
            <motion.div variants={itemVariants} className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-12 animate-pulse rounded-card bg-white shadow-sm" />
              ))}
            </motion.div>
          ) : report ? (
            <>
              <motion.p variants={itemVariants} className="text-sm text-[#475569]">
                Tanggal laporan:{" "}
                <span className="font-medium text-[#0F172A]">
                  {formatDate(report.target_date + "T00:00:00+07:00")}
                </span>
              </motion.p>

              {report.folios.length === 0 ? (
                <motion.div variants={itemVariants}>
                  <EmptyState
                    title="Tidak ada folio settled"
                    description="Tidak ada tamu yang check-out dan settle pada tanggal ini."
                  />
                </motion.div>
              ) : (
                <>
                  <motion.div
                    variants={itemVariants}
                    className="overflow-x-auto rounded-card bg-white shadow-sm"
                  >
                    <table className="w-full min-w-[800px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                          <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                            Folio
                          </th>
                          <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                            Tamu
                          </th>
                          <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                            Kamar
                          </th>
                          <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-[#334155]">
                            Subtotal
                          </th>
                          <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-[#334155]">
                            Service Charge
                          </th>
                          <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-[#334155]">
                            PB1
                          </th>
                          <th scope="col" className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wide text-[#334155]">
                            Total
                          </th>
                          <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                            Settled
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.folios.map((folio, i) => (
                          <motion.tr
                            key={folio.folio_id}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, ease: EASE, delay: 0.08 + i * 0.035 }}
                            className="border-b border-[#F1F5F9] last:border-0"
                          >
                            <td className="px-4 py-3 font-mono text-xs text-[#0F172A]">
                              {folio.folio_id.slice(0, 8)}…
                            </td>
                            <td className="px-4 py-3 text-[#0F172A]">{folio.guest_name}</td>
                            <td className="num px-4 py-3 text-[#0F172A]">{folio.room_number}</td>
                            <td className="num px-4 py-3 text-right text-[#0F172A]">
                              {formatIDR(folio.subtotal)}
                            </td>
                            <td className="num px-4 py-3 text-right text-[#0F172A]">
                              {formatIDR(folio.service_charge_amount)}
                            </td>
                            <td className="num px-4 py-3 text-right text-[#0F172A]">
                              {formatIDR(folio.pb1_amount)}
                            </td>
                            <td className="num px-4 py-3 text-right font-semibold text-[#14532D]">
                              {formatIDR(folio.total)}
                            </td>
                            <td className="num px-4 py-3 text-[#475569]">
                              {formatDateTime(folio.settled_at)}
                            </td>
                          </motion.tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t border-[#E2E8F0] bg-[#F8FAFC] font-semibold text-[#0F172A]">
                          <td colSpan={3} className="px-4 py-3 text-right">TOTAL</td>
                          <td className="num px-4 py-3 text-right">
                            {formatIDR(report.totals.subtotal)}
                          </td>
                          <td className="num px-4 py-3 text-right">
                            {formatIDR(report.totals.service_charge_amount)}
                          </td>
                          <td className="num px-4 py-3 text-right">
                            {formatIDR(report.totals.pb1_amount)}
                          </td>
                          <td className="num px-4 py-3 text-right text-[#14532D]">
                            {formatIDR(report.totals.total)}
                          </td>
                          <td className="px-4 py-3"></td>
                        </tr>
                      </tfoot>
                    </table>
                  </motion.div>

                  {/* Summary */}
                  <motion.div
                    variants={itemVariants}
                    className="rounded-card bg-[#0F291E] p-5 text-white shadow-sm"
                  >
                    <p className="text-sm font-semibold text-[#CBD5E1]">Ringkasan hari ini</p>
                    <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-4">
                      <div>
                        <dt className="text-xs text-[#CBD5E1]">Folio settled</dt>
                        <dd className="num mt-0.5 text-2xl font-bold text-[#4ADE80]">
                          {report.folios.length}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#CBD5E1]">Subtotal</dt>
                        <dd className="num mt-0.5 text-lg font-semibold text-white">
                          {formatIDR(report.totals.subtotal)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#CBD5E1]">Service charge + PB1</dt>
                        <dd className="num mt-0.5 text-lg font-semibold text-white">
                          {formatIDR(
                            String(
                              Number(report.totals.service_charge_amount) +
                                Number(report.totals.pb1_amount),
                            ),
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#CBD5E1]">Total pembayaran</dt>
                        <dd className="num mt-0.5 text-lg font-bold text-[#4ADE80]">
                          {formatIDR(report.totals.total)}
                        </dd>
                      </div>
                    </dl>
                  </motion.div>
                </>
              )}
            </>
          ) : (
            <motion.p variants={itemVariants} className="text-sm text-[#475569]">
              Pilih tanggal dan klik Tampilkan.
            </motion.p>
          )}
        </>
      )}
    </motion.section>
  );
}
