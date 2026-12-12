"use client";

import { useCallback, useState } from "react";

import { EmptyState, ErrorState, SkeletonRows } from "@/components/data-states";
import { StatusBadge } from "@/components/status-badge";
import { api, ApiError } from "@/lib/api";
import { formatDateTime, fromJakartaInputValue, toJakartaInputValue } from "@/lib/format";
import type { Reservation, ReservationStatus, Room } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

const FILTERS: { value: "all" | ReservationStatus; label: string }[] = [
  { value: "all", label: "Semua" },
  { value: "pending", label: "Menunggu" },
  { value: "confirmed", label: "Terkonfirmasi" },
  { value: "checked_in", label: "Menginap" },
  { value: "checked_out", label: "Selesai" },
  { value: "cancelled", label: "Dibatalkan" },
];

type FormState = {
  guest_name: string;
  guest_phone: string;
  room_id: string;
  check_in: string;
  check_out: string;
};

function emptyForm(rooms: Room[]): FormState {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  return {
    guest_name: "",
    guest_phone: "",
    room_id: rooms.find((room) => room.status !== "occupied")?.id ?? rooms[0]?.id ?? "",
    check_in: toJakartaInputValue(now),
    check_out: toJakartaInputValue(tomorrow),
  };
}

export default function ReservationsPage() {
  const loadReservations = useCallback(() => api<Reservation[]>("/reservations"), []);
  const loadRooms = useCallback(() => api<Room[]>("/rooms"), []);
  const reservations = useResource<Reservation[]>(loadReservations);
  const rooms = useResource<Room[]>(loadRooms);

  const [filter, setFilter] = useState<"all" | ReservationStatus>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState | null>(null);
  const [pending, setPending] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const roomById = new Map((rooms.data ?? []).map((room) => [room.id, room]));
  const rows = reservations.data ?? [];
  const visible = filter === "all" ? rows : rows.filter((row) => row.status === filter);

  function openForm() {
    setActionError(null);
    setForm(emptyForm(rooms.data ?? []));
    setFormOpen(true);
  }

  async function createReservation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form) return;
    setPending(true);
    setActionError(null);
    try {
      await api<Reservation>("/reservations", {
        method: "POST",
        body: {
          guest_name: form.guest_name,
          guest_phone: form.guest_phone,
          room_id: form.room_id,
          check_in: fromJakartaInputValue(form.check_in),
          check_out: fromJakartaInputValue(form.check_out),
          status: "pending",
        },
      });
      setFormOpen(false);
      reservations.reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : "Reservasi gagal dibuat. Silakan coba lagi.",
      );
    } finally {
      setPending(false);
    }
  }

  async function runAction(id: string, path: string, method: "POST" | "DELETE" = "POST") {
    setBusyId(id);
    setActionError(null);
    try {
      await api(`/reservations/${id}${path}`, { method });
      reservations.reload();
      rooms.reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : "Aksi gagal dijalankan. Silakan coba lagi.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const loading = reservations.loading || rooms.loading;
  const error = reservations.error ?? rooms.error;

  return (
    <section className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink">Reservasi</h1>
          <p className="mt-1 text-sm text-muted">
            Buat reservasi, check-in, dan check-out tamu.
          </p>
        </div>
        <button
          type="button"
          onClick={openForm}
          disabled={rooms.data === null}
          className="rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
        >
          + Reservasi baru
        </button>
      </header>

      <div role="tablist" aria-label="Filter status reservasi" className="flex flex-wrap gap-1">
        {FILTERS.map((item) => {
          const count =
            item.value === "all" ? rows.length : rows.filter((row) => row.status === item.value).length;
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

      {formOpen && form ? (
        <form
          onSubmit={createReservation}
          className="grid gap-4 rounded-card border border-line bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          <Field label="Nama tamu" htmlFor="guest_name">
            <input
              id="guest_name"
              required
              maxLength={200}
              value={form.guest_name}
              onChange={(event) => setForm({ ...form, guest_name: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Nomor telepon" htmlFor="guest_phone">
            <input
              id="guest_phone"
              required
              minLength={5}
              maxLength={30}
              inputMode="tel"
              value={form.guest_phone}
              onChange={(event) => setForm({ ...form, guest_phone: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Kamar" htmlFor="room_id">
            <select
              id="room_id"
              required
              value={form.room_id}
              onChange={(event) => setForm({ ...form, room_id: event.target.value })}
              className={inputClass}
            >
              {(rooms.data ?? []).map((room) => (
                <option key={room.id} value={room.id}>
                  {room.room_number} · {room.type}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Check-in (WIB)" htmlFor="check_in">
            <input
              id="check_in"
              type="datetime-local"
              required
              value={form.check_in}
              onChange={(event) => setForm({ ...form, check_in: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Check-out (WIB)" htmlFor="check_out">
            <input
              id="check_out"
              type="datetime-local"
              required
              value={form.check_out}
              onChange={(event) => setForm({ ...form, check_out: event.target.value })}
              className={inputClass}
            />
          </Field>
          <div className="flex items-end gap-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover disabled:opacity-60"
            >
              {pending ? "Menyimpan…" : "Simpan"}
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
      ) : null}

      {loading ? <SkeletonRows rows={4} columns={5} /> : null}

      {!loading && error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            reservations.reload();
            rooms.reload();
          }}
        />
      ) : null}

      {!loading && !error && rows.length === 0 ? (
        <EmptyState
          title="Belum ada reservasi"
          description="Buat reservasi baru untuk tamu yang akan menginap."
          action={
            <button
              type="button"
              onClick={openForm}
              className="rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-hover"
            >
              + Reservasi baru
            </button>
          }
        />
      ) : null}

      {!loading && !error && rows.length > 0 && visible.length === 0 ? (
        <EmptyState
          title="Tidak ada reservasi dengan status ini"
          description="Pilih filter lain untuk melihat reservasi lainnya."
        />
      ) : null}

      {!loading && !error && visible.length > 0 ? (
        <>
          <ul className="space-y-2 lg:hidden">
            {visible.map((row) => (
              <li key={row.id} className="rounded-card border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{row.guest_name}</span>
                  <StatusBadge kind="reservation" status={row.status} />
                </div>
                <p className="mt-1 text-sm text-muted">
                  Kamar{" "}
                  <span className="num text-ink">
                    {roomById.get(row.room_id)?.room_number ?? "—"}
                  </span>{" "}
                  · {row.guest_phone}
                </p>
                <p className="num mt-1 text-xs text-muted">
                  {formatDateTime(row.check_in)} – {formatDateTime(row.check_out)}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">{actions(row)}</div>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-card border border-line bg-surface lg:block">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">Tamu</th>
                  <th scope="col" className="px-4 py-3 font-medium">Kamar</th>
                  <th scope="col" className="px-4 py-3 font-medium">Check-in</th>
                  <th scope="col" className="px-4 py-3 font-medium">Check-out</th>
                  <th scope="col" className="px-4 py-3 font-medium">Status</th>
                  <th scope="col" className="px-4 py-3 font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id} className="border-b border-line last:border-0">
                    <td className="px-4 py-3">
                      <span className="font-semibold text-ink">{row.guest_name}</span>
                      <span className="num block text-xs text-muted">{row.guest_phone}</span>
                    </td>
                    <td className="num px-4 py-3 text-ink">
                      {roomById.get(row.room_id)?.room_number ?? "—"}
                    </td>
                    <td className="num px-4 py-3 text-muted">{formatDateTime(row.check_in)}</td>
                    <td className="num px-4 py-3 text-muted">{formatDateTime(row.check_out)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge kind="reservation" status={row.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">{actions(row)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : null}
    </section>
  );

  function actions(row: Reservation) {
    const disabled = busyId === row.id;
    if (row.status === "confirmed") {
      return (
        <ActionButton disabled={disabled} onClick={() => runAction(row.id, "/check-in")}>
          Check-in
        </ActionButton>
      );
    }
    if (row.status === "checked_in") {
      return (
        <ActionButton disabled={disabled} onClick={() => runAction(row.id, "/check-out")}>
          Check-out
        </ActionButton>
      );
    }
    if (row.status === "pending") {
      return (
        <ActionButton
          disabled={disabled}
          tone="danger"
          onClick={() => runAction(row.id, "", "DELETE")}
        >
          Hapus
        </ActionButton>
      );
    }
    return <span className="text-xs text-muted">—</span>;
  }
}

const inputClass =
  "mt-1 w-full rounded-control border border-line px-3 py-2 text-sm text-ink focus:border-brand";

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
    </div>
  );
}

function ActionButton({
  children,
  disabled,
  tone = "primary",
  onClick,
}: {
  children: React.ReactNode;
  disabled: boolean;
  tone?: "primary" | "danger";
  onClick: () => void;
}) {
  const style =
    tone === "danger"
      ? "border border-bad-fg/30 text-bad-fg hover:bg-bad-bg"
      : "bg-brand text-white hover:bg-brand-hover";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-control px-3 py-1.5 text-xs font-semibold disabled:opacity-60 ${style}`}
    >
      {children}
    </button>
  );
}
