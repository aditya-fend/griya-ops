"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { api, ApiError } from "@/lib/api";
import type { Role, User } from "@/lib/types";

const NAV = [
  { href: "/rooms", label: "Kamar" },
  { href: "/reservations", label: "Reservasi" },
  { href: "/folios", label: "Folio" },
  { href: "/pos", label: "POS" },
  { href: "/shifts", label: "Shift" },
  { href: "/reports", label: "Laporan" },
];

const ROLE_LABEL: Record<Role, string> = {
  staff: "Staf",
  manager: "Manager",
  admin: "Admin",
};

export function AppShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api<User>("/auth/me").then(
      (current) => {
        if (active) setUser(current);
      },
      (caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiError && caught.status === 401) {
          router.replace("/login");
          return;
        }
        setError("Gagal memuat sesi. Muat ulang halaman untuk mencoba lagi.");
      },
    );
    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogout() {
    try {
      await api("/auth/logout", { method: "POST" });
    } catch {
      // Cookie tetap dihapus saat pengguna diarahkan ke halaman login.
    }
    router.replace("/login");
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <p role="alert" className="text-sm text-bad-fg">
          {error}
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted">Memuat sesi…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-brand px-4 py-6 text-white lg:flex">
        <Link href="/rooms" className="block">
          <span className="text-lg font-bold tracking-tight">GriyaOps</span>
          <span className="mt-0.5 block text-xs text-white/60">
            Griya Persada Hotel Bandungan
          </span>
        </Link>
        <nav aria-label="Navigasi utama" className="mt-8 flex flex-col gap-1">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={`rounded-control px-3 py-2 text-sm font-medium transition-colors ${
                pathname === item.href
                  ? "bg-accent text-accent-ink"
                  : "text-white/80 hover:bg-white/10 hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto rounded-card bg-white/5 p-3">
          <p className="text-sm font-medium">{user.name}</p>
          <p className="mt-1 text-xs">
            <span className="rounded-full bg-accent px-2 py-0.5 font-medium text-accent-ink">
              {ROLE_LABEL[user.role]}
            </span>
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="border-b border-line bg-surface">
          <div className="flex items-center gap-3 px-4 py-3 lg:px-8">
            <Link href="/rooms" className="lg:hidden">
              <span className="text-base font-bold tracking-tight text-brand">GriyaOps</span>
            </Link>
            <p className="hidden text-sm text-muted lg:block">
              {user.name} · {ROLE_LABEL[user.role]}
            </p>
            <button
              type="button"
              onClick={handleLogout}
              className="ms-auto rounded-control border border-line px-3 py-1.5 text-sm font-medium text-ink hover:bg-canvas"
            >
              Keluar
            </button>
          </div>
          <nav
            aria-label="Navigasi utama"
            className="flex gap-1 overflow-x-auto px-4 pb-3 lg:hidden"
          >
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? "page" : undefined}
                className={`shrink-0 rounded-control px-3 py-2 text-sm font-medium ${
                  pathname === item.href
                    ? "bg-canvas text-brand"
                    : "text-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
