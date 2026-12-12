/** "450000.00" -> "Rp 450.000,00" tanpa melewati float. */
export function formatIDR(value: string): string {
  const negative = value.startsWith("-");
  const [rawInt, rawDec = "0"] = (negative ? value.slice(1) : value).split(".");
  const grouped = rawInt.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const decimals = rawDec.padEnd(2, "0").slice(0, 2);
  return `${negative ? "-" : ""}Rp ${grouped},${decimals}`;
}

const dateFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Jakarta",
});

const dateOnlyFormatter = new Intl.DateTimeFormat("id-ID", {
  dateStyle: "medium",
  timeZone: "Asia/Jakarta",
});

export function formatDateTime(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

export function formatDate(iso: string): string {
  return dateOnlyFormatter.format(new Date(iso));
}

/** Nilai untuk <input type="datetime-local"> pada zona Asia/Jakarta. */
export function toJakartaInputValue(date: Date): string {
  const jakarta = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  return jakarta.toISOString().slice(0, 16);
}

/** "2030-12-20T14:00" (input lokal) -> "2030-12-20T14:00:00+07:00" */
export function fromJakartaInputValue(value: string): string {
  return `${value}:00+07:00`;
}
