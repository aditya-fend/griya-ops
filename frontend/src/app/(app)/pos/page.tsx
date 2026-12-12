"use client";

import { motion } from "motion/react";
import { useCallback, useState } from "react";

import { EmptyState, ErrorState, SkeletonRows } from "@/components/data-states";
import { StatusBadge } from "@/components/status-badge";
import { api, ApiError } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import type { Folio, FolioCharge } from "@/lib/types";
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

export default function PosPage() {
  const loadFolios = useCallback(() => api<Folio[]>("/folios"), []);
  const folios = useResource<Folio[]>(loadFolios);

  const [openFolioId, setOpenFolioId] = useState<string | null>(null);
  const [charges, setCharges] = useState<FolioCharge[]>([]);
  const [chargesLoading, setChargesLoading] = useState(false);
  const [chargesError, setChargesError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ category: "fnb", description: "", amount: "" });
  const [pending, setPending] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rows = folios.data ?? [];

  async function loadCharges(folioId: string) {
    setChargesLoading(true);
    setChargesError(null);
    try {
      const detail = await api<{ charges: FolioCharge[] }>(`/folios/${folioId}`);
      setCharges(detail.charges);
    } catch (caught) {
      setChargesError(
        caught instanceof ApiError ? caught.message : "Rincian tagihan gagal dimuat.",
      );
    } finally {
      setChargesLoading(false);
    }
  }

  function openFolioCharges(folio: Folio) {
    if (openFolioId === folio.id) {
      setOpenFolioId(null);
      return;
    }
    setOpenFolioId(folio.id);
    setForm({ category: "fnb", description: "", amount: "" });
    setFormOpen(false);
    loadCharges(folio.id);
  }

  function openNewCharge() {
    setActionError(null);
    setForm({ category: "fnb", description: "", amount: "" });
    setFormOpen(true);
  }

  async function addCharge(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!openFolioId) return;
    setPending(true);
    setActionError(null);
    try {
      await api("/folio-charges", {
        method: "POST",
        body: {
          folio_id: openFolioId,
          category: form.category,
          description: form.description,
          amount: form.amount,
        },
      });
      setFormOpen(false);
      loadCharges(openFolioId);
      folios.reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : "Tagihan gagal ditambahkan.",
      );
    } finally {
      setPending(false);
    }
  }

  async function voidCharge(charge: FolioCharge) {
    const reason = prompt("Alasan void (wajib):");
    if (!reason) return;
    setBusyId(charge.id);
    setActionError(null);
    try {
      await api(`/folio-charges/${charge.id}/void`, {
        method: "POST",
        body: { void_reason: reason },
      });
      loadCharges(openFolioId!);
      folios.reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : "Void gagal. Silakan coba lagi.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const activeCharges = charges.filter((c) => c.voided_at === null);
  const voidedCharges = charges.filter((c) => c.voided_at !== null);

  return (
    <motion.section variants={containerVariants} initial="hidden" animate="show" className="space-y-5">
      {/* Header */}
      <motion.header
        variants={itemVariants}
        className="rounded-card bg-white p-4 shadow-sm"
      >
        <h1 className="text-2xl font-bold text-[#0F172A]">POS — Tagihan Tambahan</h1>
        <p className="mt-0.5 text-sm text-[#475569]">
          Tambah tagihan F&B, laundry ke folio tamu yang check-in.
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
          <SkeletonRows rows={4} columns={3} />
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
            description="Folio muncul otomatis saat tamu check-in."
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
                  aria-expanded={openFolioId === folio.id}
                  onClick={() => openFolioCharges(folio)}
                  className="rounded-control bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#334155] transition-colors hover:bg-[#F1F5F9]"
                >
                  {openFolioId === folio.id ? "Tutup" : "Tagihan"}
                </button>
              </div>

              {openFolioId === folio.id && (
                <div className="border-t border-[#F1F5F9] p-4">
                  {formOpen ? (
                    <form
                      onSubmit={addCharge}
                      className="grid gap-4 rounded-control bg-[#F8FAFC] p-4 sm:grid-cols-3"
                    >
                      <div>
                        <label htmlFor="category" className="block text-sm font-medium text-[#0F172A]">
                          Kategori
                        </label>
                        <select
                          id="category"
                          value={form.category}
                          onChange={(e) => setForm({ ...form, category: e.target.value })}
                          className="mt-1 w-full rounded-control bg-white px-3 py-2 text-sm text-[#0F172A]"
                        >
                          <option value="fnb">F&B</option>
                          <option value="laundry">Laundry</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="description" className="block text-sm font-medium text-[#0F172A]">
                          Deskripsi
                        </label>
                        <input
                          id="description"
                          required
                          maxLength={200}
                          value={form.description}
                          onChange={(e) => setForm({ ...form, description: e.target.value })}
                          className="mt-1 w-full rounded-control bg-white px-3 py-2 text-sm text-[#0F172A]"
                        />
                      </div>
                      <div>
                        <label htmlFor="amount" className="block text-sm font-medium text-[#0F172A]">
                          Jumlah (IDR)
                        </label>
                        <input
                          id="amount"
                          type="number"
                          min="1"
                          step="1000"
                          required
                          value={form.amount}
                          onChange={(e) => setForm({ ...form, amount: e.target.value })}
                          className="mt-1 num w-full rounded-control bg-white px-3 py-2 text-sm text-[#0F172A]"
                        />
                      </div>
                      <div className="flex items-end gap-2 sm:col-span-3">
                        <button
                          type="submit"
                          disabled={pending}
                          className="rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D] disabled:opacity-60"
                        >
                          {pending ? "Menyimpan…" : "Tambah tagihan"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormOpen(false)}
                          className="rounded-control bg-white px-4 py-2 text-sm font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9]"
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={openNewCharge}
                      className="rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D]"
                    >
                      + Tagihan baru
                    </button>
                  )}

                  {chargesLoading ? (
                    <p className="mt-4 text-sm text-[#475569]">Memuat tagihan…</p>
                  ) : chargesError ? (
                    <p role="alert" className="mt-4 text-sm text-red-800">{chargesError}</p>
                  ) : activeCharges.length === 0 && voidedCharges.length === 0 ? (
                    <p className="mt-4 text-sm text-[#475569]">Belum ada tagihan pada folio ini.</p>
                  ) : (
                    <>
                      {activeCharges.length > 0 && (
                        <div className="mt-4">
                          <p className="mb-2 text-sm font-medium text-[#0F172A]">Tagihan aktif</p>
                          <ul className="space-y-1">
                            {activeCharges.map((charge) => (
                              <li
                                key={charge.id}
                                className="flex items-center justify-between gap-3 rounded-control bg-[#F8FAFC] px-3 py-2"
                              >
                                <div>
                                  <p className="text-sm text-[#0F172A]">{charge.description}</p>
                                  <p className="num text-xs uppercase text-[#475569]">
                                    {charge.category}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="num text-[#0F172A]">{formatIDR(charge.amount)}</span>
                                  <button
                                    type="button"
                                    disabled={busyId === charge.id}
                                    onClick={() => voidCharge(charge)}
                                    className="rounded px-2 py-1 text-xs font-medium text-red-800 transition-colors hover:bg-red-50 disabled:opacity-60"
                                  >
                                    Void
                                  </button>
                                </div>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {voidedCharges.length > 0 && (
                        <details className="mt-4">
                          <summary className="cursor-pointer text-sm text-[#475569]">
                            Tagihan di-void ({voidedCharges.length})
                          </summary>
                          <ul className="mt-2 space-y-1 text-sm text-[#475569]">
                            {voidedCharges.map((charge) => (
                              <li key={charge.id} className="flex justify-between gap-3 line-through">
                                <span>{charge.description} ({charge.category})</span>
                                <span className="num">{formatIDR(charge.amount)}</span>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </>
                  )}
                </div>
              )}
            </motion.div>
          ))}
        </motion.div>
      ) : null}
    </motion.section>
  );
}
