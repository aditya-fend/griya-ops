"use client";

import { motion } from "motion/react";
import { useCallback, useState } from "react";

import { EmptyState, ErrorState, SkeletonRows } from "@/components/data-states";
import { StatusBadge } from "@/components/status-badge";
import { api, ApiError } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import type { Folio, FolioDetail, Role } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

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

export default function FoliosPage() {
  const loadFolios = useCallback(() => api<Folio[]>("/folios"), []);
  const loadRole = useCallback(async () => (await api<{ role: Role }>("/auth/me")).role, []);
  const folios = useResource<Folio[]>(loadFolios);
  const role = useResource<Role>(loadRole);

  const [openId, setOpenId] = useState<string | null>(null);
  const [detail, setDetail] = useState<FolioDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rows = folios.data ?? [];
  const canSettle = role.data === "manager" || role.data === "admin";

  async function toggleDetail(id: string) {
    if (openId === id) {
      setOpenId(null);
      return;
    }
    setOpenId(id);
    setDetail(null);
    setDetailError(null);
    setDetailLoading(true);
    try {
      setDetail(await api<FolioDetail>(`/folios/${id}`));
    } catch (caught) {
      setDetailError(
        caught instanceof ApiError ? caught.message : "Rincian folio gagal dimuat.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function settle(id: string) {
    setBusyId(id);
    setActionError(null);
    try {
      await api(`/folios/${id}/settle`, { method: "POST" });
      folios.reload();
      if (openId === id) setDetail(await api<FolioDetail>(`/folios/${id}`));
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : "Folio gagal di-settle. Silakan coba lagi.",
      );
    } finally {
      setBusyId(null);
    }
  }

  return (
    <motion.section variants={containerVariants} initial="hidden" animate="show" className="space-y-5">
      {/* Header */}
      <motion.header
        variants={itemVariants}
        className="rounded-card bg-white p-4 shadow-sm"
      >
        <h1 className="text-2xl font-bold text-[#0F172A]">Folio</h1>
        <p className="mt-0.5 text-sm text-[#475569]">
          Tagihan tamu termasuk service charge 10% dan PB1 10%.
        </p>
      </motion.header>

      {/* Action error */}
      {actionError ? (
        <motion.div variants={itemVariants} role="alert" className="rounded-card bg-red-50 px-4 py-3">
          <p className="text-sm font-medium text-red-800">{actionError}</p>
        </motion.div>
      ) : null}

      {/* Loading */}
      {folios.loading ? (
        <motion.div variants={itemVariants} aria-hidden="true">
          <SkeletonRows rows={3} columns={4} />
        </motion.div>
      ) : null}

      {/* Error */}
      {!folios.loading && folios.error ? (
        <motion.div variants={itemVariants}>
          <ErrorState message={folios.error} onRetry={folios.reload} />
        </motion.div>
      ) : null}

      {/* Empty */}
      {!folios.loading && !folios.error && rows.length === 0 ? (
        <motion.div variants={itemVariants}>
          <EmptyState
            title="Belum ada folio"
            description="Folio dibuat otomatis saat tamu melakukan check-in."
          />
        </motion.div>
      ) : null}

      {/* Folio cards */}
      {!folios.loading && !folios.error && rows.length > 0 ? (
        <motion.div variants={itemVariants} className="space-y-2">
          {rows.map((folio, i) => (
            <motion.div
              key={folio.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, ease: EASE, delay: 0.08 + i * 0.04 }}
              className="rounded-card bg-white shadow-sm"
            >
              <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-[#0F172A]">
                    {folio.guest_name}{" "}
                    <span className="num text-sm font-normal text-[#475569]">
                      · Kamar {folio.room_number}
                    </span>
                  </p>
                  <p className="num mt-0.5 text-sm text-[#475569]">
                    Total {formatIDR(folio.total)}
                  </p>
                </div>
                <StatusBadge kind="folio" status={folio.status} />
                <button
                  type="button"
                  aria-expanded={openId === folio.id}
                  onClick={() => toggleDetail(folio.id)}
                  className="rounded-control bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F1F5F9]"
                >
                  {openId === folio.id ? "Tutup" : "Rincian"}
                </button>
                {canSettle && folio.status === "open" ? (
                  <button
                    type="button"
                    disabled={busyId === folio.id}
                    onClick={() => settle(folio.id)}
                    className="rounded-control bg-[#15803D] px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D] disabled:opacity-60"
                  >
                    {busyId === folio.id ? "Memproses…" : "Settle"}
                  </button>
                ) : null}
              </div>

              {openId === folio.id ? (
                <div className="border-t border-[#F1F5F9] px-4 py-3">
                  {detailLoading ? <p className="text-sm text-[#475569]">Memuat rincian…</p> : null}
                  {detailError ? (
                    <p role="alert" className="text-sm text-red-800">
                      {detailError}
                    </p>
                  ) : null}
                  {detail ? <FolioBreakdown folio={detail} /> : null}
                </div>
              ) : null}
            </motion.div>
          ))}
        </motion.div>
      ) : null}
    </motion.section>
  );
}

function FolioBreakdown({ folio }: { folio: FolioDetail }) {
  const active = folio.charges.filter((charge) => charge.voided_at === null);
  return (
    <div className="space-y-2 text-sm">
      {active.length === 0 ? (
        <p className="text-[#475569]">Belum ada tagihan pada folio ini.</p>
      ) : (
        <ul>
          {active.map((charge) => (
            <li key={charge.id} className="flex justify-between gap-3 py-1">
              <span className="text-[#0F172A]">
                {charge.description}{" "}
                <span className="ms-1 rounded bg-[#F8FAFC] px-1.5 py-0.5 text-xs uppercase text-[#475569]">
                  {charge.category}
                </span>
              </span>
              <span className="num text-[#0F172A]">{formatIDR(charge.amount)}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="space-y-1 border-t border-[#E2E8F0] pt-2 text-[#475569]">
        <Total label="Subtotal" value={folio.subtotal} />
        <Total label="Service charge (10%)" value={folio.service_charge_amount} />
        <Total label="PB1 (10%)" value={folio.pb1_amount} />
        <Total label="Total" value={folio.total} strong />
      </dl>
    </div>
  );
}

function Total({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-3 ${strong ? "font-semibold text-[#0F172A]" : ""}`}>
      <dt>{label}</dt>
      <dd className="num">{formatIDR(value)}</dd>
    </div>
  );
}
