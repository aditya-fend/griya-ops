"use client";

import { motion } from "motion/react";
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
    <motion.section variants={containerVariants} initial="hidden" animate="show" className="space-y-5">
      {/* Header */}
      <motion.header
        variants={itemVariants}
        className="flex flex-wrap items-end justify-between gap-3 rounded-card bg-white p-4 shadow-sm"
      >
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Shift Staf</h1>
          <p className="mt-0.5 text-sm text-[#475569]">Clock-in, clock-out, dan riwayat shift.</p>
        </div>
        {isManagerOrAdmin && (
          <button
            type="button"
            onClick={() => {
              setShowAll(!showAll);
              if (!showAll) loadAllShifts();
            }}
            className="rounded-control bg-[#F8FAFC] px-3 py-1.5 text-sm font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9]"
          >
            {showAll ? "Sembunyikan semua staf" : "Lihat semua staf"}
          </button>
        )}
      </motion.header>

      {/* Action error */}
      {actionError ? (
        <motion.div variants={itemVariants} role="alert" className="rounded-card bg-red-50 px-4 py-3">
          <p className="text-sm font-medium text-red-800">{actionError}</p>
        </motion.div>
      ) : null}

      {/* Clock card */}
      <motion.div variants={itemVariants} className="rounded-card bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-4">
          <div>
            <p className="text-sm font-medium text-[#0F172A]">
              Hari ini ({formatDate(today + "T00:00:00+07:00")})
            </p>
            <p className="num mt-0.5 text-xl font-bold text-[#0F172A]">
              {todayShift?.clock_in
                ? todayShift.clock_out
                  ? `Selesai · ${formatDateTime(todayShift.clock_in)} – ${formatDateTime(todayShift.clock_out!)}`
                  : `Masuk · ${formatDateTime(todayShift.clock_in)}`
                : "Belum clock-in"}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              placeholder="Catatan (opsional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={500}
              className="w-64 rounded-control bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] transition-colors placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#15803D]/30"
            />
            {!todayShift ? (
              <button
                type="button"
                disabled={clocking !== null}
                onClick={() => clock("in")}
                className="rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D] disabled:opacity-60"
              >
                {clocking === "in" ? "Memproses…" : "Clock-in"}
              </button>
            ) : todayShift && !todayShift.clock_out ? (
              <button
                type="button"
                disabled={clocking !== null}
                onClick={() => clock("out")}
                className="rounded-control bg-[#F59E0B] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#D97706] disabled:opacity-60"
              >
                {clocking === "out" ? "Memproses…" : "Clock-out"}
              </button>
            ) : (
              <span className="text-sm font-medium text-[#166534]">Shift selesai</span>
            )}
          </div>
        </div>
      </motion.div>

      {/* My shifts history */}
      <motion.div variants={itemVariants}>
        <h2 className="mb-2 text-lg font-semibold text-[#0F172A]">Riwayat shift saya</h2>
        {myShifts.loading ? (
          <div className="space-y-2.5">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-14 animate-pulse rounded-card bg-white shadow-sm" />
            ))}
          </div>
        ) : myShifts.error ? (
          <ErrorState message={myShifts.error} onRetry={() => myShifts.reload()} />
        ) : myShifts.data && myShifts.data.length === 0 ? (
          <EmptyState title="Belum ada shift" description="Clock-in untuk memulai shift pertama." />
        ) : (
          <ul className="space-y-2">
            {myShifts.data?.map((shift, i) => (
              <motion.li
                key={shift.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, ease: EASE, delay: 0.08 + i * 0.035 }}
                className="rounded-card bg-white p-4 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-[#0F172A]">
                      {formatDate(shift.shift_date + "T00:00:00+07:00")}
                    </p>
                    <p className="num text-sm text-[#475569]">
                      {shift.clock_in
                        ? shift.clock_out
                          ? `${formatDateTime(shift.clock_in)} – ${formatDateTime(shift.clock_out)}`
                          : `${formatDateTime(shift.clock_in)} – (belum clock-out)`
                        : "Belum clock-in"}
                    </p>
                  </div>
                  {shift.notes && <p className="whitespace-pre-line text-sm text-[#475569]">{shift.notes}</p>}
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </motion.div>

      {/* All shifts (manager/admin) */}
      {isManagerOrAdmin && showAll && (
        <motion.div variants={itemVariants}>
          <h2 className="mb-2 text-lg font-semibold text-[#0F172A]">Semua shift staf</h2>
          {allLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-card bg-white shadow-sm" />
              ))}
            </div>
          ) : allError ? (
            <ErrorState message={allError} onRetry={loadAllShifts} />
          ) : allShifts.length === 0 ? (
            <EmptyState title="Belum ada shift" description="Tidak ada data shift." />
          ) : (
            <div className="overflow-x-auto rounded-card bg-white shadow-sm">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                      Staf
                    </th>
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                      Tanggal
                    </th>
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                      Clock-in
                    </th>
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                      Clock-out
                    </th>
                    <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                      Catatan
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {allShifts.map((shift, i) => (
                    <motion.tr
                      key={shift.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3, ease: EASE, delay: 0.08 + i * 0.035 }}
                      className="border-b border-[#F1F5F9] last:border-0"
                    >
                      <td className="px-4 py-3 font-medium text-[#0F172A]">
                        {shift.user_id.slice(0, 8)}…
                      </td>
                      <td className="num px-4 py-3 text-[#475569]">
                        {formatDate(shift.shift_date + "T00:00:00+07:00")}
                      </td>
                      <td className="num px-4 py-3 text-[#475569]">
                        {shift.clock_in ? formatDateTime(shift.clock_in) : "—"}
                      </td>
                      <td className="num px-4 py-3 text-[#475569]">
                        {shift.clock_out ? formatDateTime(shift.clock_out) : "—"}
                      </td>
                      <td className="px-4 py-3 text-[#475569]">{shift.notes ?? "—"}</td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      )}
    </motion.section>
  );
}
