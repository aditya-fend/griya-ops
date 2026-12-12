"use client";

import { motion } from "motion/react";
import { useCallback, useState } from "react";

import { EmptyState, ErrorState, SkeletonRows } from "@/components/data-states";
import { StatusBadge } from "@/components/status-badge";
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { Role, User } from "@/lib/types";
import { useResource } from "@/lib/use-resource";

const ROLE_OPTIONS: Role[] = ["staff", "manager", "admin"];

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
  name: string;
  email: string;
  password: string;
  role: Role;
};

function emptyForm(): FormState {
  return {
    name: "",
    email: "",
    password: "",
    role: "staff",
  };
}

export default function UsersPage() {
  const loadUsers = useCallback(() => api<User[]>("/users"), []);
  const users = useResource<User[]>(loadUsers);

  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [pending, setPending] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  function openForm() {
    setActionError(null);
    setForm(emptyForm());
    setFormOpen(true);
  }

  async function createUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setActionError(null);
    try {
      await api<User>("/users", {
        method: "POST",
        body: {
          name: form.name,
          email: form.email,
          password: form.password,
          role: form.role,
        },
      });
      setFormOpen(false);
      users.reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : "Gagal membuat user. Silakan coba lagi.",
      );
    } finally {
      setPending(false);
    }
  }

  async function runAction(id: string, method: "DELETE" = "DELETE") {
    setBusyId(id);
    setActionError(null);
    try {
      await api(`/users/${id}`, { method });
      users.reload();
    } catch (caught) {
      setActionError(
        caught instanceof ApiError ? caught.message : "Aksi gagal dijalankan. Silakan coba lagi.",
      );
    } finally {
      setBusyId(null);
    }
  }

  const loading = users.loading;
  const error = users.error;
  const rows = users.data ?? [];

  return (
    <motion.section variants={containerVariants} initial="hidden" animate="show" className="space-y-5">
      {/* Header */}
      <motion.header
        variants={itemVariants}
        className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">Pengguna</h1>
          <p className="mt-0.5 text-sm text-[#475569]">Kelola akun dan role pengguna sistem.</p>
        </div>
        <button
          type="button"
          onClick={openForm}
          className="rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D]"
        >
          + Tambah User
        </button>
      </motion.header>

      {/* Action error */}
      {actionError ? (
        <motion.div variants={itemVariants} role="alert" className="rounded-card bg-red-50 px-4 py-3">
          <p className="text-sm font-medium text-red-800">{actionError}</p>
        </motion.div>
      ) : null}

      {/* Create form */}
      {formOpen ? (
        <motion.form
          variants={itemVariants}
          onSubmit={createUser}
          className="grid gap-4 rounded-card bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4"
        >
          <Field label="Nama" htmlFor="name">
            <input
              id="name"
              required
              maxLength={200}
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Email" htmlFor="email">
            <input
              id="email"
              type="email"
              required
              maxLength={254}
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Password" htmlFor="password">
            <input
              id="password"
              type="password"
              required
              minLength={8}
              maxLength={256}
              value={form.password}
              onChange={(event) => setForm({ ...form, password: event.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label="Role" htmlFor="role">
            <select
              id="role"
              value={form.role}
              onChange={(event) => setForm({ ...form, role: event.target.value as Role })}
              className={inputClass}
            >
              {ROLE_OPTIONS.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </Field>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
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
          <SkeletonRows rows={4} columns={4} />
        </motion.div>
      ) : null}

      {/* Error */}
      {!loading && error ? (
        <motion.div variants={itemVariants}>
          <ErrorState
            message={error}
            onRetry={() => users.reload()}
          />
        </motion.div>
      ) : null}

      {/* Empty */}
      {!loading && !error && rows.length === 0 ? (
        <motion.div variants={itemVariants}>
          <EmptyState
            title="Belum ada user"
            description="Tambahkan user pertama untuk mengelola akses sistem."
            action={
              <button
                type="button"
                onClick={openForm}
                className="rounded-control bg-[#15803D] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#14532D]"
              >
                + Tambah User
              </button>
            }
          />
        </motion.div>
      ) : null}

      {/* Table */}
      {!loading && !error && rows.length > 0 ? (
        <motion.div
          variants={itemVariants}
          className="overflow-x-auto rounded-card bg-white shadow-sm"
        >
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC]">
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Nama
                </th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Email
                </th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Role
                </th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Dibuat
                </th>
                <th scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-[#334155]">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <motion.tr
                  key={row.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, ease: EASE, delay: 0.08 + i * 0.035 }}
                  className="border-b border-[#F1F5F9] transition-colors last:border-0 hover:bg-[#F8FAFC]"
                >
                  <td className="px-4 py-3">
                    <span className="font-semibold text-[#0F172A]">{row.name}</span>
                  </td>
                  <td className="num px-4 py-3 text-[#475569]">{row.email}</td>
                  <td className="px-4 py-3">
                    <StatusBadge kind="role" status={row.role} />
                  </td>
                  <td className="num px-4 py-3 text-[#475569]">
                    {formatDateTime(row.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    <ActionButton
                      disabled={busyId === row.id}
                      tone="danger"
                      onClick={() => runAction(row.id)}
                    >
                      Nonaktifkan
                    </ActionButton>
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      ) : null}
    </motion.section>
  );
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
