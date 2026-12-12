"use client";

import { motion, useAnimationControls } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { api, ApiError } from "@/lib/api";
import type { LoginResponse } from "@/lib/types";
import Gunungan3D from "@/components/gunungan-3d";

// Easing cinematic: mulai pelan, cepat di tengah, pelan di akhir.
const EASE_IN = [0.4, 0, 0.6, 1] as const;
const EASE_OUT = [0, 0, 0.2, 1] as const;

// Initial pose untuk elemen form — offset ke atas agar masuk "jatuh ke bawah".
const STAGGER_INITIAL = { opacity: 0, y: 18 };

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [unmountingGunungan, setUnmountingGunungan] = useState(false);
  const [showGunungan, setShowGunungan] = useState(false);

  // Render gunungan hanya di md ke atas. Di bawah itu form tampil langsung.
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    setShowGunungan(mq.matches);
    const handler = (event: MediaQueryListEvent) => setShowGunungan(event.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  // Parent variant untuk stagger mount form.
  const formStagger = useAnimationControls();

  // Form tampil langsung bila gunungan tidak dirender (mobile/tablet).
  useEffect(() => {
    if (!showGunungan) formStagger.start("show");
  }, [showGunungan, formStagger]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      // Animate form keluar dengan stagger ke atas.
      await formStagger.start({
        opacity: 0,
        y: -14,
        transition: { duration: 0.35, ease: EASE_IN, staggerChildren: 0.04 },
      });
      // Trigger exit animation gunungan; onUnmount akan router.replace.
      setUnmountingGunungan(true);
      // API call jalan paralel — tidak perlu tunggu animasi form selesai.
      await api<LoginResponse>("/auth/login", {
        method: "POST",
        body: { email, password },
      });
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Gagal masuk. Silakan coba lagi.",
      );
      setPending(false);
    }
  }

  const staggerVariants = {
    hidden: { opacity: 0, y: 18 },
    show: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.55, ease: EASE_OUT, staggerChildren: 0.07 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 18 },
    show: { opacity: 1, y: 0 },
  };

  return (
    <div className="relative grid h-screen w-full grid-cols-1 overflow-hidden bg-[#100d0a] text-[#f3e7cf] md:grid-cols-2">
      {/* 3D gunungan — hanya dirender di md ke atas (mobile/tablet: form saja). */}
      {showGunungan ? (
        <div className="relative md:col-start-2 md:row-start-1 md:h-full md:w-full">
          <Gunungan3D
            unmounting={unmountingGunungan}
            onUnmount={() => router.replace("/rooms")}
            onMountDone={() => {
              // Stagger form masuk setelah mount gunungan selesai.
              formStagger.start("show");
            }}
          />
        </div>
      ) : null}

      {/* Form — full-width di mobile/tablet, 50% kiri di desktop. */}
      <div className="relative flex items-center justify-center px-6 py-10 sm:px-10 md:col-start-1 md:row-start-1 md:h-full md:w-full md:px-10 lg:px-12">
        <motion.div
          variants={staggerVariants}
          initial="hidden"
          animate={formStagger}
          className="relative z-10 mx-auto w-full max-w-md"
        >
          {/* Header block */}
          <motion.div variants={itemVariants} className="mb-8">
            <p className="font-serif text-[11px] uppercase tracking-[0.32em] text-[#c9a96e]">
              Griya Persada · Bandungan
            </p>
            <h2 className="mt-3 font-serif text-5xl font-light tracking-wide text-[#f3e7cf]">
              GriyaOps
            </h2>
            <p className="mt-2 text-sm text-[#b6a58c]">
              Sistem operasional internal hotel
            </p>
          </motion.div>

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            <motion.div variants={itemVariants}>
              <label
                htmlFor="email"
                className="mb-2 block text-[11px] uppercase tracking-[0.22em] text-[#c9a96e]"
              >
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
                className="w-full rounded-control border border-[#c59b43]/30 bg-[#0a0805]/60 px-4 py-3 text-sm text-[#f3e7cf] placeholder-[#6b5c45] backdrop-blur-sm focus:border-[#c59b43] focus:outline-none focus:ring-1 focus:ring-[#c59b43]/50"
                placeholder="nama@griyapersada.id"
              />
            </motion.div>

            <motion.div variants={itemVariants}>
              <label
                htmlFor="password"
                className="mb-2 block text-[11px] uppercase tracking-[0.22em] text-[#c9a96e]"
              >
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
                className="w-full rounded-control border border-[#c59b43]/30 bg-[#0a0805]/60 px-4 py-3 text-sm text-[#f3e7cf] placeholder-[#6b5c45] backdrop-blur-sm focus:border-[#c59b43] focus:outline-none focus:ring-1 focus:ring-[#c59b43]/50"
                placeholder="••••••••"
              />
            </motion.div>

            {error ? (
              <motion.p
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                className="rounded-control border border-bad-fg/40 bg-bad-bg/10 px-3 py-2.5 text-sm text-[#e79c98]"
              >
                {error}
              </motion.p>
            ) : null}

            <motion.button
              type="submit"
              disabled={pending}
              variants={itemVariants}
              transition={{ duration: 0.55, ease: EASE_OUT }}
              className="group relative w-full overflow-hidden rounded-control border border-[#c59b43] bg-[#c59b43]/10 px-4 py-3 text-sm font-medium uppercase tracking-[0.24em] text-[#e2c58d] hover:bg-[#c59b43]/20 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span className="relative z-10">
                {pending ? "Memproses…" : "Masuk"}
              </span>
              <span
                className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-[#c59b43]/25 to-transparent transition-transform duration-700 group-hover:translate-x-full"
                aria-hidden="true"
              />
            </motion.button>
          </form>

          <motion.p variants={itemVariants} className="mt-7 text-center text-xs text-[#8a7a5c]">
            Akun demo tersedia di{" "}
            <code className="font-mono text-[#c9a96e]">
              documentation/docs/demo-accounts.md
            </code>
            .
          </motion.p>
        </motion.div>
      </div>
    </div>
  );
}
