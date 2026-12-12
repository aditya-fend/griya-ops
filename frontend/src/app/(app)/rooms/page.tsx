"use client";

import { motion } from "motion/react";
import { useCallback, useMemo, useState } from "react";

import { api, ApiError } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import type { Room, RoomStatus } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

const FILTERS: { value: "all" | RoomStatus; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "available", label: "Tersedia" },
  { value: "occupied", label: "Terisi" },
  { value: "cleaning", label: "Perlu dibersihkan" },
];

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

const ROOM_TONE: Record<
  RoomStatus,
  { label: string; bg: string; fg: string; dot: string }
> = {
  available: { label: "Tersedia", bg: "#DCFCE7", fg: "#166534", dot: "#15803D" },
  occupied: { label: "Terisi", bg: "#E2E8F0", fg: "#1E293B", dot: "#475569" },
  cleaning: { label: "Perlu dibersihkan", bg: "#F1F5F9", fg: "#0F172A", dot: "#64748B" },
};

export default function RoomsPage() {
  const loadRooms = useCallback(() => api<Room[]>("/rooms"), []);
  const { data, error, loading, reload } = useResource<Room[]>(loadRooms);
  const [filter, setFilter] = useState<"all" | RoomStatus>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rooms = data ?? [];
  const visible = useMemo(
    () => (filter === "all" ? rooms : rooms.filter((room) => room.status === filter)),
    [filter, rooms],
  );

  const counts = useMemo(() => {
    const base = { available: 0, occupied: 0, cleaning: 0 };
    for (const room of rooms) base[room.status] += 1;
    return base;
  }, [rooms]);

  const stats = useMemo(() => {
    const total = rooms.length;
    const occupied = counts.occupied;
    const cleaning = counts.cleaning;
    const available = counts.available;
    const occupancy = total ? Math.round((occupied / total) * 100) : 0;
    const rates = rooms.map((room) => Number(room.rate_per_night));
    const minRate = rates.length ? Math.min(...rates) : 0;
    const maxRate = rates.length ? Math.max(...rates) : 0;
    const avgRate = rates.length ? Math.round(rates.reduce((a, b) => a + b, 0) / rates.length) : 0;
    return { total, occupied, cleaning, available, occupancy, minRate, maxRate, avgRate };
  }, [rooms, counts]);

  async function changeStatus(room: Room, status: RoomStatus) {
    setBusyId(room.id);
    setActionError(null);
    try {
      await api(`/rooms/${room.id}/status`, { method: "PATCH", body: { status } });
      reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError
          ? caught.message
          : "Status kamar gagal diubah. Silakan coba lagi.",
      );
    } finally {
      setBusyId(null);
    }
  }

  function statusControl(room: Room) {
    if (room.status === "occupied") {
      return <span className="text-xs font-medium text-[#64748B]">Check-out tamu dahulu</span>;
    }
    return (
      <select
        aria-label={`Ubah status kamar ${room.room_number}`}
        value={room.status}
        disabled={busyId === room.id}
        onChange={(event) => changeStatus(room, event.target.value as RoomStatus)}
        className="cursor-pointer rounded-control bg-[#F8FAFC] px-2.5 py-1.5 text-sm font-medium text-[#14532D] transition-colors hover:bg-[#DCFCE7] disabled:cursor-not-allowed disabled:opacity-50"
      >
        <option value="available">Tersedia</option>
        <option value="cleaning">Perlu dibersihkan</option>
      </select>
    );
  }

  const statusCard: { key: RoomStatus; label: string; value: number; tone: string }[] = [
    { key: "available", label: "Tersedia", value: counts.available, tone: "#15803D" },
    { key: "occupied", label: "Terisi", value: counts.occupied, tone: "#475569" },
    { key: "cleaning", label: "Perlu dibersihkan", value: counts.cleaning, tone: "#64748B" },
  ];

  return (
    <motion.section
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="space-y-5"
    >
      {/* Header — title + filter tabs + reload, baris seperti tab bar pada gambar. */}
      <motion.header
        variants={itemVariants}
        className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Kamar</h1>
          <p className="mt-0.5 text-sm text-[#475569]">Pantau status operasional dan tarif kamar.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {FILTERS.map((item) => {
            const active = filter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.value)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#15803D] text-white"
                    : "bg-[#F8FAFC] text-[#334155] hover:bg-[#DCFCE7] hover:text-[#14532D]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={reload}
            className="rounded-control bg-[#15803D] px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D]"
          >
            Muat ulang
          </button>
        </div>
      </motion.header>

      {/* Action error */}
      {actionError ? (
        <motion.div variants={itemVariants} role="alert" className="rounded-card bg-red-50 px-4 py-3">
          <p className="text-sm font-medium text-red-800">{actionError}</p>
        </motion.div>
      ) : null}

      {/* Loading skeleton */}
      {loading ? (
        <motion.div variants={itemVariants} aria-hidden="true" className="grid gap-4 lg:grid-cols-[320px_1fr]">
          <div className="space-y-4">
            <div className="h-32 animate-pulse rounded-card bg-white shadow-sm" />
            <div className="h-40 animate-pulse rounded-card bg-white shadow-sm" />
          </div>
          <div className="space-y-2.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex animate-pulse items-center gap-4 rounded-card bg-white px-5 py-4 shadow-sm">
                <div className="h-3.5 w-14 rounded bg-[#E2E8F0]" />
                <div className="h-3.5 flex-1 rounded bg-[#F1F5F9]" />
                <div className="h-3.5 w-20 rounded bg-[#E2E8F0]" />
              </div>
            ))}
          </div>
        </motion.div>
      ) : null}

      {/* Error state */}
      {!loading && error ? (
        <motion.div variants={itemVariants} role="alert" className="rounded-card bg-red-50 px-6 py-10 text-center">
          <p className="text-sm font-medium text-red-800">{error}</p>
          <button
            type="button"
            onClick={reload}
            className="mt-4 rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D]"
          >
            Coba lagi
          </button>
        </motion.div>
      ) : null}

      {/* Empty — no rooms */}
      {!loading && !error && rooms.length === 0 ? (
        <motion.div variants={itemVariants} className="rounded-card bg-white px-6 py-14 text-center shadow-sm">
          <p className="text-base font-semibold text-[#0F172A]">Belum ada kamar</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#475569]">
            Tambahkan kamar lewat API atau seed data agar daftar ini terisi.
          </p>
        </motion.div>
      ) : null}

      {/* Empty — filter mismatch */}
      {!loading && !error && rooms.length > 0 && visible.length === 0 ? (
        <motion.div variants={itemVariants} className="rounded-card bg-white px-6 py-14 text-center shadow-sm">
          <p className="text-base font-semibold text-[#0F172A]">Tidak ada kamar dengan status ini</p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#475569]">
            Pilih filter lain untuk melihat kamar lainnya.
          </p>
        </motion.div>
      ) : null}

      {/* Bento — kiri ringkasan & statistik, kanan tabel. */}
      {!loading && !error && visible.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
          {/* Left column */}
          <div className="space-y-4">
            {/* Status summary */}
            <motion.div variants={itemVariants} className="rounded-card bg-white p-5 shadow-sm">
              <h2 className="text-sm font-semibold text-[#334155]">Ringkasan status</h2>
              <div className="mt-4 space-y-3">
                {statusCard.map((item) => {
                  const pct = stats.total ? Math.round((item.value / stats.total) * 100) : 0;
                  return (
                    <div key={item.key}>
                      <div className="mb-1.5 flex items-center justify-between text-sm">
                        <span className="flex items-center gap-2 font-medium text-[#0F172A]">
                          <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.tone }} />
                          {item.label}
                        </span>
                        <span className="num text-sm font-semibold text-[#334155]">{item.value}</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-[#F1F5F9]">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${pct}%`, backgroundColor: item.tone }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>

            {/* Occupancy + rates */}
            <motion.div variants={itemVariants} className="rounded-card bg-[#0F291E] p-5 text-white shadow-sm">
              <h2 className="text-sm font-semibold text-[#CBD5E1]">Okupansi & tarif</h2>
              <div className="mt-4 flex items-end gap-2">
                <span className="num text-4xl font-bold text-[#4ADE80]">{stats.occupancy}%</span>
                <span className="pb-1.5 text-sm text-[#CBD5E1]">terisi</span>
              </div>
              <p className="mt-1 text-sm text-[#CBD5E1]">
                {stats.occupied} dari {stats.total} kamar
              </p>
              <dl className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-control bg-white/10 p-3">
                  <dt className="text-xs text-[#CBD5E1]">Tarif terendah</dt>
                  <dd className="num mt-0.5 text-sm font-semibold text-white">
                    {formatIDR(String(stats.minRate))}
                  </dd>
                </div>
                <div className="rounded-control bg-white/10 p-3">
                  <dt className="text-xs text-[#CBD5E1]">Tarif rata-rata</dt>
                  <dd className="num mt-0.5 text-sm font-semibold text-[#4ADE80]">
                    {formatIDR(String(stats.avgRate))}
                  </dd>
                </div>
              </dl>
            </motion.div>
          </div>

          {/* Right column — table */}
          <motion.div variants={itemVariants} className="min-w-0 overflow-x-auto rounded-card bg-white shadow-sm">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                  <th scope="col" className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                    Kamar
                  </th>
                  <th scope="col" className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                    Tipe
                  </th>
                  <th scope="col" className="px-5 py-3 text-right text-xs font-semibold uppercase tracking-wide text-[#334155]">
                    Tarif / malam
                  </th>
                  <th scope="col" className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                    Ubah status
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map((room, i) => (
                  <motion.tr
                    key={room.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, ease: EASE, delay: 0.08 + i * 0.035 }}
                    className="border-b border-[#F1F5F9] transition-colors last:border-0 hover:bg-[#F8FAFC]"
                  >
                    <td className="num px-5 py-3.5 font-semibold text-[#0F172A]">
                      {room.room_number}
                    </td>
                    <td className="px-5 py-3.5 text-[#475569]">{room.type}</td>
                    <td className="num px-5 py-3.5 text-right font-medium text-[#14532D]">
                      {formatIDR(room.rate_per_night)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className="inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold"
                        style={{
                          backgroundColor: ROOM_TONE[room.status].bg,
                          color: ROOM_TONE[room.status].fg,
                        }}
                      >
                        {ROOM_TONE[room.status].label}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">{statusControl(room)}</td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </motion.div>
        </div>
      ) : null}
    </motion.section>
  );
}
