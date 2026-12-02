"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Database,
  Info,
  Loader2,
  LogOut,
  RefreshCw,
  Settings,
  X,
} from "lucide-react";
import {
  DEFAULT_SITE_SETTINGS,
  type SchedulePayload,
} from "@/types/schedule";
import { ThemeToggle } from "@/components/ThemeToggle";
import MonthEditor from "./MonthEditor";
import BankDataTable from "./BankDataTable";
import SettingsForm from "./SettingsForm";

interface AdminDashboardProps {
  onLoggedOut: () => void;
}

type AdminTab = "months" | "bank" | "settings";

interface ToastState {
  type: "success" | "error" | "info";
  message: string;
}

export default function AdminDashboard({ onLoggedOut }: AdminDashboardProps) {
  const [schedule, setSchedule] = useState<SchedulePayload>({
    months: [],
    settings: DEFAULT_SITE_SETTINGS,
  });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>("months");
  const [toast, setToast] = useState<ToastState | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const showNotify = useCallback(
    (type: "success" | "error" | "info", message: string) => {
      setToast({ type, message });
    },
    []
  );

  useEffect(() => {
    if (!toast || toast.type === "error") return;
    const timer = window.setTimeout(() => setToast(null), 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const fetchSchedule = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/schedule", { cache: "no-store" });
      if (!res.ok) {
        throw new Error("Gagal memuat data jadwal dari server.");
      }
      const data = (await res.json()) as SchedulePayload;
      setSchedule({
        months: Array.isArray(data.months) ? data.months : [],
        settings: data.settings || DEFAULT_SITE_SETTINGS,
      });
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : "Tidak dapat terhubung ke server."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const handleScheduleUpdated = useCallback((payload: SchedulePayload) => {
    setSchedule({
      months: Array.isArray(payload.months) ? payload.months : [],
      settings: payload.settings || DEFAULT_SITE_SETTINGS,
    });
  }, []);

  const handleUnauthorized = useCallback(() => {
    onLoggedOut();
  }, [onLoggedOut]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch {
      // Even if network fails, clear client state
    } finally {
      setLoggingOut(false);
      onLoggedOut();
    }
  }

  const totalPrograms = useMemo(
    () =>
      schedule.months.reduce(
        (sum, m) => sum + (Array.isArray(m.programs) ? m.programs.length : 0),
        0
      ),
    [schedule.months]
  );

  return (
    <div className="min-h-dvh bg-bg text-ink">
      {/* Top Corporate Bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-line/70 bg-white px-2.5 py-1 shadow-2xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo/phintraco-logo.png"
                alt="Phintraco Group"
                className="h-6 w-auto object-contain sm:h-7"
              />
            </div>
            <div className="border-l border-line pl-3">
              <h1 className="text-sm leading-tight font-extrabold text-navy sm:text-base">
                Panel Admin HR
              </h1>
              <p className="hidden text-[11px] text-muted sm:block">
                Manajemen Jadwal Training Phintraco
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-danger/35 px-3 text-xs font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-60 sm:text-sm"
            >
              {loggingOut ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>Keluar</span>
            </button>
          </div>
        </div>

        {/* Single-Row Scrollable Underline Tabs */}
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div
            role="tablist"
            aria-label="Menu Panel Admin"
            className="tab-scroller gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "months"}
              onClick={() => setActiveTab("months")}
              className={`underline-tab inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                activeTab === "months"
                  ? "text-navy"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Calendar className="h-4 w-4" aria-hidden="true" />
              <span>Kelola Bulan</span>
              <span
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                  activeTab === "months"
                    ? "bg-blue/12 text-blue"
                    : "bg-surface-elevated text-muted"
                }`}
              >
                {schedule.months.length}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "bank"}
              onClick={() => setActiveTab("bank")}
              className={`underline-tab inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                activeTab === "bank"
                  ? "text-navy"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Database className="h-4 w-4" aria-hidden="true" />
              <span>Bank Data</span>
              <span
                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums ${
                  activeTab === "bank"
                    ? "bg-blue/12 text-blue"
                    : "bg-surface-elevated text-muted"
                }`}
              >
                {totalPrograms}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "settings"}
              onClick={() => setActiveTab("settings")}
              className={`underline-tab inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm font-semibold whitespace-nowrap transition-colors ${
                activeTab === "settings"
                  ? "text-navy"
                  : "text-muted hover:text-ink"
              }`}
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>Kontak &amp; Info</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        {/* Status / Toast Banner */}
        {toast && (
          <div
            role={toast.type === "error" ? "alert" : "status"}
            className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium ${
              toast.type === "success"
                ? "border-emerald-600/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : toast.type === "error"
                  ? "border-danger/40 bg-danger/10 text-danger"
                  : "border-blue/35 bg-blue/10 text-navy"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {toast.type === "success" ? (
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : toast.type === "error" ? (
                <AlertCircle
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              ) : (
                <Info
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
              )}
              <span>{toast.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
              className="shrink-0 cursor-pointer rounded-lg p-0.5 opacity-75 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Main Content Area */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-line bg-surface p-12 text-muted shadow-[var(--shadow-card)]">
            <Loader2
              className="h-7 w-7 animate-spin text-blue"
              aria-hidden="true"
            />
            <p className="text-sm font-medium">Memuat data jadwal training...</p>
          </div>
        ) : loadError ? (
          <div className="space-y-3 rounded-2xl border border-danger/30 bg-surface p-8 text-center shadow-[var(--shadow-card)]">
            <AlertCircle
              className="mx-auto h-8 w-8 text-danger"
              aria-hidden="true"
            />
            <p className="text-base font-bold text-ink">{loadError}</p>
            <button
              type="button"
              onClick={fetchSchedule}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-navy px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-blue dark:bg-blue dark:hover:bg-blue-hover"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Muat Ulang</span>
            </button>
          </div>
        ) : (
          <div role="tabpanel">
            {activeTab === "months" && (
              <MonthEditor
                months={schedule.months}
                onScheduleUpdated={handleScheduleUpdated}
                onNotify={showNotify}
                onUnauthorized={handleUnauthorized}
              />
            )}

            {activeTab === "bank" && (
              <BankDataTable
                months={schedule.months}
                onNotify={showNotify}
              />
            )}

            {activeTab === "settings" && (
              <SettingsForm
                settings={schedule.settings}
                onScheduleUpdated={handleScheduleUpdated}
                onNotify={showNotify}
                onUnauthorized={handleUnauthorized}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
