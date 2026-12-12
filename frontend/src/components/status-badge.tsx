import type { ReservationStatus, Role, RoomStatus } from "@/lib/types";

type Tone = "ok" | "busy" | "warn" | "bad";

const TONE_CLASS: Record<Tone, string> = {
  ok: "bg-[#DCFCE7] text-[#166534]",
  busy: "bg-[#E2E8F0] text-[#1E293B]",
  warn: "bg-[#F1F5F9] text-[#0F172A]",
  bad: "bg-red-100 text-red-800",
};

const ROOM: Record<RoomStatus, { label: string; tone: Tone }> = {
  available: { label: "Tersedia", tone: "ok" },
  occupied: { label: "Terisi", tone: "busy" },
  cleaning: { label: "Perlu dibersihkan", tone: "warn" },
};

const RESERVATION: Record<ReservationStatus, { label: string; tone: Tone }> = {
  pending: { label: "Menunggu", tone: "warn" },
  confirmed: { label: "Terkonfirmasi", tone: "ok" },
  checked_in: { label: "Menginap", tone: "busy" },
  checked_out: { label: "Selesai", tone: "ok" },
  cancelled: { label: "Dibatalkan", tone: "bad" },
  no_show: { label: "No-show", tone: "bad" },
};

const FOLIO: Record<"open" | "settled", { label: string; tone: Tone }> = {
  open: { label: "Terbuka", tone: "busy" },
  settled: { label: "Lunas", tone: "ok" },
};

const ROLE: Record<Role, { label: string; tone: Tone }> = {
  staff: { label: "Staf", tone: "warn" },
  manager: { label: "Manager", tone: "busy" },
  admin: { label: "Admin", tone: "ok" },
};

export function StatusBadge({
  status,
  kind,
}: {
  status: RoomStatus | ReservationStatus | "open" | "settled" | Role;
  kind: "room" | "reservation" | "folio" | "role";
}) {
  const meta =
    kind === "room"
      ? ROOM[status as RoomStatus]
      : kind === "folio"
        ? FOLIO[status as "open" | "settled"]
        : kind === "role"
          ? ROLE[status as Role]
          : RESERVATION[status as ReservationStatus];

  if (!meta) return null;

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${TONE_CLASS[meta.tone]}`}
    >
      {meta.label}
    </span>
  );
}
