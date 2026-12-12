"use client";

import { useCallback, useState } from "react";

import { EmptyState, ErrorState, SkeletonRows } from "@/components/data-states";
import { StatusBadge } from "@/components/status-badge";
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

export default function RoomsPage() {
  const loadRooms = useCallback(() => api<Room[]>("/rooms"), []);
  const { data, error, loading, reload } = useResource<Room[]>(loadRooms);
  const [filter, setFilter] = useState<"all" | RoomStatus>("all");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const rooms = data ?? [];
  const visible = filter === "all" ? rooms : rooms.filter((room) => room.status === filter);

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
      return <span className="text-xs text-muted">Check-out tamu dahulu</span>;
    }
    return (
      <select
        aria-label={`Ubah status kamar ${room.room_number}`}
        value={room.status}
        disabled={busyId === room.id}
        onChange={(event) => changeStatus(room, event.target.value as RoomStatus)}
        className="rounded-control border border-line bg-surface px-2 py-1.5 text-sm text-ink disabled:opacity-60"
      >
        <option value="available">Tersedia</option>
        <option value="cleaning">Perlu dibersihkan</option>
      </select>
    );
  }

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Kamar</h1>
          <p className="mt-1 text-sm text-muted">
            Pantau status operasional dan tarif kamar.
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          className="rounded-control border border-line bg-surface px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas"
        >
          Muat ulang
        </button>
      </header>

      <div role="tablist" aria-label="Filter status kamar" className="flex flex-wrap gap-1">
        {FILTERS.map((item) => {
          const count =
            item.value === "all"
              ? rooms.length
              : rooms.filter((room) => room.status === item.value).length;
          const active = filter === item.value;
          return (
            <button
              key={item.value}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setFilter(item.value)}
              className={`rounded-control px-3 py-1.5 text-sm font-medium ${
                active ? "bg-brand text-white" : "bg-surface text-muted hover:text-ink"
              }`}
            >
              {item.label} <span className="num text-xs opacity-80">({count})</span>
            </button>
          );
        })}
      </div>

      {actionError ? (
        <p role="alert" className="rounded-control bg-bad-bg px-3 py-2 text-sm text-bad-fg">
          {actionError}
        </p>
      ) : null}

      {loading ? <SkeletonRows rows={5} columns={5} /> : null}

      {!loading && error ? <ErrorState message={error} onRetry={reload} /> : null}

      {!loading && !error && rooms.length === 0 ? (
        <EmptyState
          title="Belum ada kamar"
          description="Tambahkan kamar lewat API atau seed data agar daftar ini terisi."
        />
      ) : null}

      {!loading && !error && rooms.length > 0 && visible.length === 0 ? (
        <EmptyState
          title="Tidak ada kamar dengan status ini"
          description="Pilih filter lain untuk melihat kamar lainnya."
        />
      ) : null}

      {!loading && !error && visible.length > 0 ? (
        <>
          {/* Mobile: daftar kartu agar tidak perlu scroll horizontal. */}
          <ul className="space-y-2 sm:hidden">
            {visible.map((room) => (
              <li key={room.id} className="rounded-card border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="num text-base font-semibold text-ink">
                    {room.room_number}
                  </span>
                  <StatusBadge kind="room" status={room.status} />
                </div>
                <p className="mt-1 text-sm text-muted">
                  {room.type} ·{" "}
                  <span className="num text-ink">{formatIDR(room.rate_per_night)}</span>
                </p>
                <div className="mt-3">{statusControl(room)}</div>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-card border border-line bg-surface sm:block">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Kamar</th>
                  <th scope="col" className="px-4 py-3 font-medium">Tipe</th>
                  <th scope="col" className="px-4 py-3 font-medium">Tarif / malam</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 font-medium">Ubah status</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((room) => (
                  <tr key={room.id} className="border-b border-line last:border-0">
                    <td className="num px-4 py-3 font-semibold text-ink">
                      {room.room_number}
                    </td>
                    <td className="px-4 py-3 text-muted">{room.type}</td>
                    <td className="num px-4 py-3 text-ink">
                      {formatIDR(room.rate_per_night)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge kind="room" status={room.status} />
                    </td>
                    <td className="px-4 py-3">{statusControl(room)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  );
}
