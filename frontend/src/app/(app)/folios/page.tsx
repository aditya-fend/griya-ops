"use client";

import { useCallback, useState } from "react";

import { EmptyState, ErrorState, SkeletonRows } from "@/components/data-states";
import { StatusBadge } from "@/components/status-badge";
import { api, ApiError } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import type { Folio, FolioDetail, Role } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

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
    <section className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-ink">Folio</h1>
        <p className="mt-1 text-sm text-muted">
          Tagihan tamu termasuk service charge 10% dan PB1 10%.
        </p>
      </header>

      {actionError ? (
        <p role="alert" className="rounded-control bg-bad-bg px-3 py-2 text-sm text-bad-fg">
          {actionError}
        </p>
      ) : null}

      {folios.loading ? <SkeletonRows rows={3} columns={4} /> : null}

      {!folios.loading && folios.error ? (
        <ErrorState message={folios.error} onRetry={folios.reload} />
      ) : null}

      {!folios.loading && !folios.error && rows.length === 0 ? (
        <EmptyState
          title="Belum ada folio"
          description="Folio dibuat otomatis saat tamu melakukan check-in."
        />
      ) : null}

      {!folios.loading && !folios.error && rows.length > 0 ? (
        <ul className="space-y-2">
          {rows.map((folio) => (
            <li key={folio.id} className="rounded-card border border-line bg-surface">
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
                  aria-expanded={openId === folio.id}
                  onClick={() => toggleDetail(folio.id)}
                  className="rounded-control border border-line px-3 py-1.5 text-xs font-semibold text-ink hover:bg-canvas"
                >
                  {openId === folio.id ? "Tutup" : "Rincian"}
                </button>
                {canSettle && folio.status === "open" ? (
                  <button
                    type="button"
                    disabled={busyId === folio.id}
                    onClick={() => settle(folio.id)}
                    className="rounded-control bg-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
                  >
                    {busyId === folio.id ? "Memproses…" : "Settle"}
                  </button>
                ) : null}
              </div>

              {openId === folio.id ? (
                <div className="border-t border-line px-4 py-3">
                  {detailLoading ? <p className="text-sm text-muted">Memuat rincian…</p> : null}
                  {detailError ? (
                    <p role="alert" className="text-sm text-bad-fg">
                      {detailError}
                    </p>
                  ) : null}
                  {detail ? <FolioBreakdown folio={detail} /> : null}
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function FolioBreakdown({ folio }: { folio: FolioDetail }) {
  const active = folio.charges.filter((charge) => charge.voided_at === null);
  return (
    <div className="space-y-2 text-sm">
      {active.length === 0 ? (
        <p className="text-muted">Belum ada tagihan pada folio ini.</p>
      ) : (
        <ul>
          {active.map((charge) => (
            <li key={charge.id} className="flex justify-between gap-3 py-1">
              <span className="text-ink">
                {charge.description}{" "}
                <span className="ms-1 rounded bg-canvas px-1.5 py-0.5 text-xs uppercase text-muted">
                  {charge.category}
                </span>
              </span>
              <span className="num text-ink">{formatIDR(charge.amount)}</span>
            </li>
          ))}
        </ul>
      )}
      <dl className="space-y-1 border-t border-line pt-2 text-muted">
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
    <div className={`flex justify-between gap-3 ${strong ? "font-semibold text-ink" : ""}`}>
      <dt>{label}</dt>
      <dd className="num">{formatIDR(value)}</dd>
    </div>
  );
}
