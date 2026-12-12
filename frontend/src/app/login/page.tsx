"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { api, ApiError } from "@/lib/api";
import type { LoginResponse } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      await api<LoginResponse>("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      router.replace("/rooms");
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Gagal masuk. Silakan coba lagi.",
      );
      setPending(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand px-4 py-10">
      <div className="w-full max-w-sm rounded-card bg-surface p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <p className="text-xl font-bold tracking-tight text-brand">GriyaOps</p>
          <p className="mt-1 text-sm text-muted">Griya Persada Hotel Bandungan</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-ink">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 w-full rounded-control border border-line px-3 py-2 text-sm text-ink focus:border-brand"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-ink">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 w-full rounded-control border border-line px-3 py-2 text-sm text-ink focus:border-brand"
            />
          </div>

          {error ? (
            <p role="alert" className="rounded-control bg-bad-bg px-3 py-2 text-sm text-bad-fg">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="w-full rounded-control bg-brand px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-60"
          >
            {pending ? "Memproses…" : "Masuk"}
          </button>
        </form>

        <p className="mt-6 border-t border-line pt-4 text-xs text-muted">
          Akun demo tersedia di <code className="font-mono">documentation/docs/demo-accounts.md</code>.
        </p>
      </div>
    </div>
  );
}
