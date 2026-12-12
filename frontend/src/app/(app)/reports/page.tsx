"use client";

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
    <section className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-ink">Laporan Night Audit</h1>
        <p className="mt-1 text-sm text-muted">
          Rekap folio settled per hari (Service Charge 10% + PB1 10%).
        </p>
      </header>

      {!isManagerOrAdmin ? (
        <div className="rounded-card border border-bad-fg/20 bg-bad-bg px-6 py-8 text-center">
          <p className="text-sm font-semibold text-bad-fg">Akses ditolak</p>
          <p className="mt-1 text-sm text-muted">
            Hanya Manager dan Admin yang bisa melihat laporan night audit.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="report-date" className="text-sm font-medium text-ink">
              Tanggal (WIB)
            </label>
            <input
              id="report-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-control border border-line px-3 py-2 text-sm text-ink w-48"
            />
            <button
              type="button"
              onClick={loadReport}
              disabled={loading}
              className="rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
            >
              {loading ? "Memuat…" : "Tampilkan"}
            </button>
          </div>

          {error ? (
            <p role="alert" className="rounded-control bg-bad-bg px-3 py-2 text-sm text-bad-fg">
              {error}
            </p>
          ) : null}

          {loading ? (
            <p className="text-sm text-muted">Memuat laporan…</p>
          ) : report ? (
            <div className="space-y-4">
              <p className="text-sm text-muted">
                Tanggal laporan: <span className="font-medium text-ink">{formatDate(report.target_date + "T00:00:00+07:00")}</span>
              </p>

              {report.folios.length === 0 ? (
                <EmptyState
                  title="Tidak ada folio settled"
                  description="Tidak ada tamu yang check-out dan settle pada tanggal ini."
                />
              ) : (
                <>
                  <div className="overflow-x-auto rounded-card border border-line bg-surface">
                    <table className="w-full min-w-[800px] text-left text-sm">
                      <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                        <tr>
                          <th scope="col" className="px-4 py-3 font-medium">Folio</th>
                          <th scope="col" className="px-4 py-3 font-medium">Tamu</th>
                          <th scope="col" className="px-4 py-3 font-medium">Kamar</th>
                          <th scope="col" className="px-4 py-3 font-medium">Subtotal</th>
                          <th scope="col" className="px-4 py-3 font-medium">Service Charge (10%)</th>
                          <th scope="col" className="px-4 py-3 font-medium">PB1 (10%)</th>
                          <th scope="col" className="px-4 py-3 font-medium">Total</th>
                          <th scope="col" className="px-4 py-3 font-medium">Settled</th>
                        </tr>
                      </thead>
                      <tbody>
                        {report.folios.map((folio) => (
                          <tr key={folio.folio_id} className="border-b border-line last:border-0">
                            <td className="px-4 py-3 font-mono text-xs text-ink">{folio.folio_id.slice(0, 8)}…</td>
                            <td className="px-4 py-3 text-ink">{folio.guest_name}</td>
                            <td className="num px-4 py-3 text-ink">{folio.room_number}</td>
                            <td className="num px-4 py-3 text-ink">{formatIDR(folio.subtotal)}</td>
                            <td className="num px-4 py-3 text-ink">{formatIDR(folio.service_charge_amount)}</td>
                            <td className="num px-4 py-3 text-ink">{formatIDR(folio.pb1_amount)}</td>
                            <td className="num px-4 py-3 font-semibold text-ink">{formatIDR(folio.total)}</td>
                            <td className="num px-4 py-3 text-muted">{formatDateTime(folio.settled_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="bg-canvas">
                        <tr className="border-t-2 border-line font-semibold text-ink">
                          <td colSpan={3} className="px-4 py-3 text-right">TOTAL</td>
                          <td className="num px-4 py-3">{formatIDR(report.totals.subtotal)}</td>
                          <td className="num px-4 py-3">{formatIDR(report.totals.service_charge_amount)}</td>
                          <td className="num px-4 py-3">{formatIDR(report.totals.pb1_amount)}</td>
                          <td className="num px-4 py-3">{formatIDR(report.totals.total)}</td>
                          <td className="px-4 py-3"></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  <div className="rounded-control bg-ok-bg px-4 py-3 text-sm text-ok-fg">
                    <p className="font-medium">Ringkasan hari ini</p>
                    <dl className="mt-2 grid gap-1 sm:grid-cols-4 text-xs">
                      <dt>Folio settled</dt>
                      <dd className="font-mono">{report.folios.length}</dd>
                      <dt>Total pembayaran</dt>
                      <dd className="num font-mono">{formatIDR(report.totals.total)}</dd>
                    </dl>
                  </div>
                </>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted">Pilih tanggal dan klik Tampilkan.</p>
          )}
        </>
      )}
    </section>
  );
}