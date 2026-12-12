"use client";

import { useCallback, useState } from "react";

import { EmptyState, ErrorState } from "@/components/data-states";
import { api, ApiError } from "@/lib/api";
import { formatDate, formatDateTime } from "@/lib/format";
import type { Role } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

type Shift = {
  id: string;
  user_id: string;
  shift_date: string;
  clock_in: string | null;
  clock_out: string | null;
  notes: string | null;
};

export default function ShiftsPage() {
  const loadMyShifts = useCallback(() => api<Shift[]>("/staff-shifts/my"), []);
  const loadRole = useCallback(async () => (await api<{ role: Role }>("/auth/me")).role, []);
  const myShifts = useResource<Shift[]>(loadMyShifts);
  const role = useResource<Role>(loadRole);

  const [clocking, setClocking] = useState<"in" | "out" | null>(null);
  const [notes, setNotes] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [allShifts, setAllShifts] = useState<Shift[]>([]);
  const [allLoading, setAllLoading] = useState(false);
  const [allError, setAllError] = useState<string | null>(null);

  const isManagerOrAdmin = role.data === "manager" || role.data === "admin";
  const today = new Date().toISOString().slice(0, 10);
  const todayShift = myShifts.data?.find((s) => s.shift_date === today);

  async function clock(action: "in" | "out") {
    setClocking(action);
    setActionError(null);
    try {
      await api("/staff-shifts/clock", {
        method: "POST",
        body: { action, notes: notes || undefined },
      });
      setNotes("");
      myShifts.reload();
      if (isManagerOrAdmin && showAll) loadAllShifts();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : "Clock gagal. Silakan coba lagi.",
      );
    } finally {
      setClocking(null);
    }
  }

  async function loadAllShifts() {
    if (!isManagerOrAdmin) return;
    setAllLoading(true);
    setAllError(null);
    try {
      setAllShifts(await api<Shift[]>("/staff-shifts"));
    } catch (caught) {
      setAllError(caught instanceof ApiError ? caught.message : "Gagal memuat semua shift.");
    } finally {
      setAllLoading(false);
    }
  }

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Shift Staf</h1>
          <p className="mt-1 text-sm text-muted">Clock-in, clock-out, dan riwayat shift.</p>
        </div>
        {isManagerOrAdmin && (
          <button
            type="button"
            onClick={() => {
              setShowAll(!showAll);
              if (!showAll) loadAllShifts();
            }}
            className="rounded-control border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas"
          >
            {showAll ? "Sembunyikan semua staf" : "Lihat semua staf"}
          </button>
        )}
      </header>

      {actionError ? (
        <p role="alert" className="rounded-control bg-bad-bg px-3 py-2 text-sm text-bad-fg">
          {actionError}
        </p>
      ) : null}

      {/* Clock card */}
      <div className="rounded-card border border-line bg-surface p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="text-sm font-medium text-ink">Hari ini ({formatDate(today + "T00:00:00+07:00")})</p>
            <p className="num text-2xl font-bold text-ink">
              {todayShift?.clock_in
                ? todayShift.clock_out
                  ? `Selesai · ${formatDateTime(todayShift.clock_in)} – ${formatDateTime(todayShift.clock_out!)}`
                  : `Masuk · ${formatDateTime(todayShift.clock_in)}`
                : "Belum clock-in"}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              placeholder="Catatan (opsional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              className="rounded-control border border-line px-3 py-2 text-sm text-ink w-64"
            />
            {!todayShift ? (
              <button
                type="button"
                disabled={clocking !== null}
                onClick={() => clock("in")}
                className="rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
              >
                {clocking === "in" ? "Memproses…" : "Clock-in"}
              </button>
            ) : todayShift && !todayShift.clock_out ? (
              <button
                type="button"
                disabled={clocking !== null}
                onClick={() => clock("out")}
                className="rounded-control bg-warn-bg text-warn-fg px-4 py-2 text-sm font-semibold hover:bg-warn-bg/80 disabled:opacity-60"
              >
                {clocking === "out" ? "Memproses…" : "Clock-out"}
              </button>
            ) : (
              <span className="text-sm text-ok-fg font-medium">Shift selesai</span>
            )}
          </div>
        </div>
      </div>

      {/* My shifts history */}
      <div>
        <h2 className="mb-2 text-lg font-semibold text-ink">Riwayat shift saya</h2>
        {myShifts.loading ? (
          <p className="text-sm text-muted">Memuat…</p>
        ) : myShifts.error ? (
          <ErrorState message={myShifts.error} onRetry={() => myShifts.reload()} />
        ) : myShifts.data && myShifts.data.length === 0 ? (
          <EmptyState title="Belum ada shift" description="Clock-in untuk memulai shift pertama." />
        ) : (
          <ul className="space-y-2">
            {myShifts.data?.map((shift) => (
              <li key={shift.id} className="rounded-card border border-line bg-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-ink">
                      {formatDate(shift.shift_date + "T00:00:00+07:00")}
                    </p>
                    <p className="num text-sm text-muted">
                      {shift.clock_in
                        ? shift.clock_out
                          ? `${formatDateTime(shift.clock_in)} – ${formatDateTime(shift.clock_out)}`
                          : `${formatDateTime(shift.clock_in)} – (belum clock-out)`
                        : "Belum clock-in"}
                    </p>
                  </div>
                  {shift.notes && <p className="text-sm text-muted whitespace-pre-line">{shift.notes}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* All shifts (manager/admin) */}
      {isManagerOrAdmin && showAll && (
        <div className="mt-8">
          <h2 className="mb-2 text-lg font-semibold text-ink">Semua shift staf</h2>
          {allLoading ? (
            <p className="text-sm text-muted">Memuat…</p>
          ) : allError ? (
            <ErrorState message={allError} onRetry={loadAllShifts} />
          ) : allShifts.length === 0 ? (
            <EmptyState title="Belum ada shift" description="Tidak ada data shift." />
          ) : (
            <div className="overflow-x-auto rounded-card border border-line bg-surface">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">Staf</th>
                    <th scope="col" className="px-4 py-3 font-medium">Tanggal</th>
                    <th scope="col" className="px-4 py-3 font-medium">Clock-in</th>
                    <th scope="col" className="px-4 py-3 font-medium">Clock-out</th>
                    <th scope="col" className="px-4 py-3 font-medium">Catatan</th>
                  </tr>
                </thead>
                <tbody>
                  {allShifts.map((shift) => (
                    <tr key={shift.id} className="border-b border-line last:border-0">
                      <td className="px-4 py-3 font-medium text-ink">{shift.user_id.slice(0, 8)}…</td>
                      <td className="num px-4 py-3 text-muted">
                        {formatDate(shift.shift_date + "T00:00:00+07:00")}
                      </td>
                      <td className="num px-4 py-3 text-muted">
                        {shift.clock_in ? formatDateTime(shift.clock_in) : "—"}
                      </td>
                      <td className="num px-4 py-3 text-muted">
                        {shift.clock_out ? formatDateTime(shift.clock_out) : "—"}
                      </td>
                      <td className="px-4 py-3 text-muted">{shift.notes ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}