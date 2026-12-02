"use client";

import { useEffect, useState, FormEvent } from "react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import AdminDashboard from "./AdminDashboard";

export default function PinGate() {
  const [checking, setChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const res = await fetch("/api/admin/session", { cache: "no-store" });
        if (!active) return;
        if (res.ok) {
          const data = (await res.json()) as { authenticated?: boolean };
          setAuthenticated(Boolean(data.authenticated));
        } else {
          setAuthenticated(false);
        }
      } catch {
        if (active) setAuthenticated(false);
      } finally {
        if (active) setChecking(false);
      }
    }
    checkSession();
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = pin.trim();
    if (!trimmed) {
      setError("Silakan masukkan PIN Admin terlebih dahulu.");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: trimmed }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (res.ok && data.ok) {
        setPin("");
        setAuthenticated(true);
        return;
      }

      if (res.status === 429) {
        setError(
          data.error ||
            "Terlalu banyak percobaan login. Silakan tunggu beberapa menit lalu coba lagi."
        );
      } else if (res.status === 401) {
        setError(
          data.error || "PIN Admin tidak sesuai. Silakan periksa kembali."
        );
      } else {
        setError(
          data.error || "Terjadi kesalahan saat masuk. Silakan coba lagi."
        );
      }
    } catch {
      setError(
        "Tidak dapat terhubung ke server. Periksa koneksi internet Anda."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (checking) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center bg-bg px-4 py-12">
        <div className="flex flex-col items-center gap-3 text-muted">
          <Loader2
            className="h-7 w-7 animate-spin text-blue"
            aria-hidden="true"
          />
          <p className="text-sm font-medium">Memeriksa sesi admin...</p>
        </div>
      </main>
    );
  }

  if (authenticated) {
    return (
      <AdminDashboard
        onLoggedOut={() => {
          setAuthenticated(false);
          setPin("");
          setError(null);
        }}
      />
    );
  }

  return (
    <main className="relative flex min-h-dvh flex-col items-center justify-center bg-bg px-4 py-10">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <ThemeToggle />
      </div>

      <div className="w-full max-w-md">
        <div className="overflow-hidden rounded-2xl border border-line bg-surface shadow-[var(--shadow-card)]">
          {/* Corporate Navy Accent Strip */}
          <div className="h-1.5 w-full bg-gradient-to-r from-[#0f2b66] via-[#1d5bd6] to-[#d93855]" />

          <div className="p-7 sm:p-8">
            <div className="mb-6 flex flex-col items-center text-center">
              <div className="mb-4 rounded-xl border border-line/70 bg-white px-4 py-2 shadow-2xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo/phintraco-logo.png"
                  alt="Phintraco Group"
                  className="h-8 w-auto object-contain"
                />
              </div>
              <p className="text-xs font-bold tracking-wider uppercase text-blue">
                HR Training &amp; Assessment
              </p>
              <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink">
                Panel Admin HR
              </h1>
              <p className="mt-1.5 max-w-xs text-sm text-muted">
                Masukkan PIN Admin untuk mengelola jadwal training, flyer, dan
                bank data Phintraco.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div>
                <label
                  htmlFor="admin-pin"
                  className="mb-1.5 block text-sm font-semibold text-ink"
                >
                  PIN / Password Admin
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-muted">
                    <Lock className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <input
                    id="admin-pin"
                    name="pin"
                    type={showPin ? "text" : "password"}
                    autoComplete="current-password"
                    autoFocus
                    value={pin}
                    onChange={(e) => {
                      setPin(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Masukkan PIN atau password admin"
                    disabled={submitting}
                    className="w-full rounded-xl border border-line bg-bg py-3 pr-11 pl-10 text-base text-ink placeholder:text-muted/70 transition-colors focus:border-blue disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? "Sembunyikan PIN" : "Tampilkan PIN"}
                    className="absolute inset-y-0 right-0 flex cursor-pointer items-center pr-3 text-muted transition-colors hover:text-ink"
                  >
                    {showPin ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger"
                >
                  <AlertCircle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#123173] px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-[#1d5bd6] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Memeriksa PIN...</span>
                  </>
                ) : (
                  <span>Masuk ke Panel Admin</span>
                )}
              </button>
            </form>
          </div>
        </div>
      </div>
    </main>
  );
}
