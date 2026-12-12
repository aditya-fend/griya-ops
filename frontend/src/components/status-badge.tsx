import type { ReservationStatus, RoomStatus } from "@/lib/types";

type Tone = "ok" | "busy" | "warn" | "bad";

const TONE_CLASS: Record<Tone, string> = {
  ok: "bg-ok-bg text-ok-fg",
  busy: "bg-busy-bg text-busy-fg",
  warn: "bg-warn-bg text-warn-fg",
  bad: "bg-bad-bg text-bad-fg",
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

export function StatusBadge({
  status,
  kind,
}: {
  status: RoomStatus | ReservationStatus | "open" | "settled";
  kind: "room" | "reservation" | "folio";
}) {
  const meta =
    kind === "room"
      ? ROOM[status as RoomStatus]
      : kind === "folio"
        ? FOLIO[status as "open" | "settled"]
        : RESERVATION[status as ReservationStatus];

  if (!meta) return null;

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${TONE_CLASS[meta.tone]}`}
    >
      {meta.label}
    </span>
  );
}
