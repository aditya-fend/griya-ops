"use client";

import { useCallback, useState } from "react";

import { EmptyState, ErrorState, SkeletonRows } from "@/components/data-states";
import { StatusBadge } from "@/components/status-badge";
import { api, ApiError } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import type { Folio, FolioCharge } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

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
    <section className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-ink">POS — Tagihan Tambahan</h1>
        <p className="mt-1 text-sm text-muted">
          Tambah tagihan F&B, laundry ke folio tamu yang check-in.
        </p>
      </header>

      {actionError ? (
        <p role="alert" className="rounded-control bg-bad-bg px-3 py-2 text-sm text-bad-fg">
          {actionError}
        </p>
      ) : null}

      {folios.loading ? <SkeletonRows rows={4} columns={3} /> : null}

      {!folios.loading && folios.error ? (
        <ErrorState message={folios.error} onRetry={folios.reload} />
      ) : null}

      {!folios.loading && !folios.error && rows.length === 0 ? (
        <EmptyState
          title="Belum ada folio"
          description="Folio muncul otomatis saat tamu check-in."
        />
      ) : null}

      {!folios.loading && !folios.error && rows.length > 0 ? (
        <div className="space-y-2">
          {rows.map((folio) => (
            <div key={folio.id} className="rounded-card border border-line bg-surface">
              <div className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">
                    {folio.guest_name}{" "}
                    <span className="num text-sm font-normal text-muted">
                      · Kamar {folio.room_number}
                    </span>
                  </p>
                  <p className="num mt-0.5 text-sm text-muted">
                    Total {formatIDR(folio.total)}
                  </p>
                </div>
                <StatusBadge kind="folio" status={folio.status} />
                <button
                  type="button"
                  aria-expanded={openFolioId === folio.id}
                  onClick={() => openFolioCharges(folio)}
                  className="rounded-control border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-canvas"
                >
                  {openFolioId === folio.id ? "Tutup" : "Tagihan"}
                </button>
              </div>

              {openFolioId === folio.id && (
                <div className="border-t border-line p-4">
                  {formOpen ? (
                    <form
                      onSubmit={addCharge}
                      className="grid gap-4 rounded-control border border-line bg-canvas p-4 sm:grid-cols-3"
                    >
                      <div>
                        <label htmlFor="category" className="block text-sm font-medium text-ink">
                          Kategori
                        </label>
                        <select
                          id="category"
                          value={form.category}
                          onChange={(e) => setForm({ ...form, category: e.target.value })}
                          className="mt-1 w-full rounded-control border border-line px-3 py-2 text-sm text-ink"
                        >
                          <option value="fnb">F&B</option>
                          <option value="laundry">Laundry</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="description" className="block text-sm font-medium text-ink">
                          Deskripsi
                        </label>
                        <input
                          id="description"
                          required
                          maxLength={200}
                          value={form.description}
                          onChange={(e) => setForm({ ...form, description: e.target.value })}
                          className="mt-1 w-full rounded-control border border-line px-3 py-2 text-sm text-ink"
                        />
                      </div>
                      <div>
                        <label htmlFor="amount" className="block text-sm font-medium text-ink">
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
                          className="mt-1 w-full rounded-control border border-line px-3 py-2 text-sm text-ink num"
                        />
                      </div>
                      <div className="flex items-end gap-2 sm:col-span-3">
                        <button
                          type="submit"
                          disabled={pending}
                          className="rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
                        >
                          {pending ? "Menyimpan…" : "Tambah tagihan"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormOpen(false)}
                          className="rounded-control border border-line px-4 py-2 text-sm font-medium text-ink hover:bg-canvas"
                        >
                          Batal
                        </button>
                      </div>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={openNewCharge}
                      className="rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
                    >
                      + Tagihan baru
                    </button>
                  )}

                  {chargesLoading ? (
                    <p className="mt-4 text-sm text-muted">Memuat tagihan…</p>
                  ) : chargesError ? (
                    <p role="alert" className="mt-4 text-sm text-bad-fg">{chargesError}</p>
                  ) : activeCharges.length === 0 && voidedCharges.length === 0 ? (
                    <p className="mt-4 text-sm text-muted">Belum ada tagihan pada folio ini.</p>
                  ) : (
                    <>
                      {activeCharges.length > 0 && (
                        <div className="mt-4">
                          <p className="mb-2 text-sm font-medium text-ink">Tagihan aktif</p>
                          <ul className="space-y-1">
                            {activeCharges.map((charge) => (
                              <li
                                key={charge.id}
                                className="flex items-center justify-between gap-3 rounded-control border border-line bg-surface px-3 py-2"
                              >
                                <div>
                                  <p className="text-sm text-ink">{charge.description}</p>
                                  <p className="num text-xs text-muted uppercase">
                                    {charge.category}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="num text-ink">{formatIDR(charge.amount)}</span>
                                  <button
                                    type="button"
                                    disabled={busyId === charge.id}
                                    onClick={() => voidCharge(charge)}
                                    className="rounded px-2 py-1 text-xs font-medium text-bad-fg hover:bg-bad-bg disabled:opacity-60"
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
                          <summary className="text-sm text-muted cursor-pointer">
                            Tagihan di-void ({voidedCharges.length})
                          </summary>
                          <ul className="mt-2 space-y-1 text-sm text-muted">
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
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}