"use client";

import { motion } from "motion/react";
import { useCallback, useMemo, useState } from "react";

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

  const roomById = useMemo(
    () => new Map((rooms.data ?? []).map((room) => [room.id, room])),
    [rooms.data],
  );
  const rows = reservations.data ?? [];
  const visible = useMemo(
    () => (filter === "all" ? rows : rows.filter((row) => row.status === filter)),
    [filter, rows],
  );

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
    <motion.section variants={containerVariants} initial="hidden" animate="show" className="space-y-5">
      {/* Header */}
      <motion.header
        variants={itemVariants}
        className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Reservasi</h1>
          <p className="mt-0.5 text-sm text-[#475569]">Buat reservasi, check-in, dan check-out tamu.</p>
        </div>
        <button
          type="button"
          onClick={openForm}
          disabled={rooms.data === null}
          className="rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D] disabled:opacity-60"
        >
          + Reservasi baru
        </button>
      </motion.header>

      {/* Filter tabs */}
      <motion.div
        variants={itemVariants}
        role="tablist"
        aria-label="Filter status reservasi"
        className="flex flex-wrap gap-2"
      >
        {FILTERS.map((item) => {
          const count =
            item.value === "all"
              ? rows.length
              : rows.filter((row) => row.status === item.value).length;
          const active = filter === item.value;
          return (
            <button
              key={item.value}
              role="tab"
              type="button"
              aria-selected={active}
              onClick={() => setFilter(item.value)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                active
                  ? "bg-[#15803D] text-white"
                  : "bg-[#F8FAFC] text-[#334155] hover:bg-[#DCFCE7] hover:text-[#14532D]"
              }`}
            >
              {item.label}{" "}
              <span className={`num text-xs ${active ? "text-white/70" : "text-[#64748B]"}`}>
                ({count})
              </span>
            </button>
          );
        })}
      </motion.div>

      {/* Action error */}
      {actionError ? (
        <motion.div variants={itemVariants} role="alert" className="rounded-card bg-red-50 px-4 py-3">
          <p className="text-sm font-medium text-red-800">{actionError}</p>
        </motion.div>
      ) : null}

      {/* Create form */}
      {formOpen && form ? (
        <motion.form
          variants={itemVariants}
          onSubmit={createReservation}
          className="grid gap-4 rounded-card bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3"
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
              className="rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D] disabled:opacity-60"
            >
              {pending ? "Menyimpan…" : "Simpan"}
            </button>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-control bg-[#F8FAFC] px-4 py-2 text-sm font-medium text-[#334155] transition-colors hover:bg-[#F1F5F9]"
            >
              Batal
            </button>
          </div>
        </motion.form>
      ) : null}

      {/* Loading */}
      {loading ? (
        <motion.div variants={itemVariants} aria-hidden="true">
          <SkeletonRows rows={4} columns={5} />
        </motion.div>
      ) : null}

      {/* Error */}
      {!loading && error ? (
        <motion.div variants={itemVariants}>
          <ErrorState
            message={error}
            onRetry={() => {
              reservations.reload();
              rooms.reload();
            }}
          />
        </motion.div>
      ) : null}

      {/* Empty */}
      {!loading && !error && rows.length === 0 ? (
        <motion.div variants={itemVariants}>
          <EmptyState
            title="Belum ada reservasi"
            description="Buat reservasi baru untuk tamu yang akan menginap."
            action={
              <button
                type="button"
                onClick={openForm}
                className="rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D]"
              >
                + Reservasi baru
              </button>
            }
          />
        </motion.div>
      ) : null}

      {/* Empty — filter */}
      {!loading && !error && rows.length > 0 && visible.length === 0 ? (
        <motion.div variants={itemVariants}>
          <EmptyState
            title="Tidak ada reservasi dengan status ini"
            description="Pilih filter lain untuk melihat reservasi lainnya."
          />
        </motion.div>
      ) : null}

      {/* Table */}
      {!loading && !error && visible.length > 0 ? (
        <motion.div
          variants={itemVariants}
          className="overflow-x-auto rounded-card bg-white shadow-sm"
        >
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Tamu
                </th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Kamar
                </th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Check-in
                </th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Check-out
                </th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row, i) => (
                <motion.tr
                  key={row.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: EASE, delay: 0.08 + i * 0.035 }}
                  className="border-b border-[#F1F5F9] transition-colors last:border-0 hover:bg-[#F8FAFC]"
                >
                  <td className="px-4 py-3">
                    <span className="font-semibold text-[#0F172A]">{row.guest_name}</span>
                    <span className="num block text-xs text-[#475569]">{row.guest_phone}</span>
                  </td>
                  <td className="num px-4 py-3 text-[#0F172A]">
                    {roomById.get(row.room_id)?.room_number ?? "—"}
                  </td>
                  <td className="num px-4 py-3 text-[#475569]">{formatDateTime(row.check_in)}</td>
                  <td className="num px-4 py-3 text-[#475569]">{formatDateTime(row.check_out)}</td>
                  <td className="px-4 py-3">
                    <StatusBadge kind="reservation" status={row.status} />
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">{actions(row)}</div>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      ) : null}
    </motion.section>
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
    return <span className="text-xs text-[#64748B]">—</span>;
  }
}

const inputClass =
  "mt-1 w-full rounded-control bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A] transition-colors hover:bg-[#F1F5F9] focus:outline-none focus:ring-2 focus:ring-[#15803D]/30";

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
      <label htmlFor={htmlFor} className="block text-sm font-medium text-[#0F172A]">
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
      ? "bg-red-50 text-red-800 hover:bg-red-100"
      : "bg-[#15803D] text-white hover:bg-[#14532D]";
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-control px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${style}`}
    >
      {children}
    </button>
  );
}
