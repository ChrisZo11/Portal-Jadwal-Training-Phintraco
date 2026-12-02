"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  CalendarX2,
  Mail,
  Phone,
} from "lucide-react";
import type { SchedulePayload, TrainingMonth } from "@/types/schedule";
import { isValidHttpsUrl } from "@/lib/url";
import { ThemeToggle } from "@/components/ThemeToggle";
import { MonthTabs } from "./MonthTabs";
import { FlyerCard } from "./FlyerCard";
import { ProgramCard } from "./ProgramCard";

interface PublicScheduleClientProps {
  initialData: SchedulePayload;
}

function parseEmails(raw: string): string[] {
  return raw
    .split(/[,;]+/)
    .map((item) => item.trim())
    .filter((item) => item.includes("@"));
}

function sortMonthsNewestFirst(months: TrainingMonth[]): TrainingMonth[] {
  return [...months].sort((a, b) => b.month_key.localeCompare(a.month_key));
}

export function PublicScheduleClient({
  initialData,
}: PublicScheduleClientProps) {
  const sortedMonths = useMemo(
    () => sortMonthsNewestFirst(initialData.months ?? []),
    [initialData.months],
  );
  const settings = initialData.settings;

  const [selectedMonthId, setSelectedMonthId] = useState<string>(
    () => sortedMonths[0]?.id ?? "",
  );

  const activeMonth = useMemo(() => {
    if (sortedMonths.length === 0) return null;
    return (
      sortedMonths.find((m) => m.id === selectedMonthId) ?? sortedMonths[0]
    );
  }, [sortedMonths, selectedMonthId]);

  const sortedPrograms = useMemo(() => {
    if (!activeMonth) return [];
    return [...(activeMonth.programs ?? [])].sort((a, b) => {
      const dateDiff = (a.first_date ?? 99) - (b.first_date ?? 99);
      if (dateDiff !== 0) return dateDiff;
      return a.name.localeCompare(b.name, "id");
    });
  }, [activeMonth]);

  const hasFlyer = Boolean(
    activeMonth && isValidHttpsUrl(activeMonth.flyer_url),
  );
  const emailList = useMemo(
    () => parseEmails(settings.emails ?? ""),
    [settings.emails],
  );
  const contacts = (settings.contacts ?? "").trim();
  const note = (settings.note ?? "").trim();

  return (
    <div className="min-h-dvh bg-bg text-ink">
      {/* Sticky Corporate Top Bar */}
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex items-center rounded-lg border border-line/70 bg-white px-2.5 py-1 shadow-2xs">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo/phintraco-logo.png"
                alt="Phintraco Group"
                className="h-6 w-auto object-contain sm:h-7"
              />
            </div>
            <div className="hidden border-l border-line pl-3 sm:block">
              <p className="text-xs font-bold tracking-wide text-navy uppercase">
                HR Training &amp; Assessment
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <ThemeToggle />
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6 sm:pt-8">
        {/* Editorial Corporate Hero Banner */}
        <section
          aria-labelledby="hero-title"
          className="relative mb-6 overflow-hidden rounded-2xl bg-gradient-to-br from-[#0f2b66] via-[#123173] to-[#1a4396] px-6 py-7 text-white shadow-md sm:px-8 sm:py-9"
        >
          {/* Subtle architectural dot pattern */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.09]"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, #ffffff 1px, transparent 0)",
              backgroundSize: "20px 20px",
            }}
          />

          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-white/95 backdrop-blur-xs">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  {activeMonth ? activeMonth.label : "Jadwal Training"}
                </span>
                {activeMonth && (
                  <span className="inline-flex items-center rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-semibold text-blue-100 tabular-nums">
                    {sortedPrograms.length} Training
                  </span>
                )}
              </div>

              <h1
                id="hero-title"
                className="text-[clamp(26px,4.2vw,38px)] leading-[1.14] font-extrabold tracking-tight text-white"
              >
                {activeMonth ? activeMonth.title : "Jadwal Training Phintraco"}
              </h1>

              <p className="mt-2.5 max-w-[60ch] text-sm leading-relaxed text-blue-100/90 sm:text-base">
                {activeMonth
                  ? note || `Jadwal lengkap program training bulan ${activeMonth.label}.`
                  : "Jadwal training belum tersedia saat ini."}
              </p>
            </div>
          </div>
        </section>

        {/* Single-Row Scrollable Month Tabs */}
        <MonthTabs
          months={sortedMonths}
          selectedMonthId={activeMonth?.id ?? ""}
          onSelect={setSelectedMonthId}
        />

        {/* Main Content */}
        <main>
          {!activeMonth ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-14 text-center shadow-[var(--shadow-card)]">
              <CalendarX2
                className="mb-3 h-10 w-10 text-muted/70"
                aria-hidden="true"
              />
              <p className="text-base font-bold text-ink">
                Belum ada jadwal training yang dipublikasikan
              </p>
              <p className="mt-1 max-w-md text-sm text-muted">
                Silakan cek kembali nanti atau hubungi tim HR Phintraco Group
                untuk informasi terbaru.
              </p>
            </div>
          ) : (
            <div
              className={
                hasFlyer
                  ? "grid grid-cols-1 items-start gap-6 md:grid-cols-[minmax(0,340px)_minmax(0,1fr)]"
                  : "block"
              }
            >
              {hasFlyer && (
                <FlyerCard
                  flyerUrl={activeMonth.flyer_url}
                  title={activeMonth.title}
                  monthLabel={activeMonth.label}
                />
              )}

              <div className="min-w-0">
                {sortedPrograms.length === 0 ? (
                  <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
                    Belum ada program training yang dijadwalkan untuk bulan{" "}
                    <span className="font-semibold text-ink">
                      {activeMonth.label}
                    </span>
                    .
                  </div>
                ) : (
                  <div
                    className={
                      hasFlyer
                        ? "space-y-3.5"
                        : "grid grid-cols-1 gap-4 lg:grid-cols-2"
                    }
                  >
                    {sortedPrograms.map((program, index) => (
                      <ProgramCard
                        key={program.id ?? `${program.name}-${index}`}
                        program={program}
                        shortLabel={activeMonth.short_label}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Bottom HR Contact Section */}
          {(contacts || emailList.length > 0) && (
            <section
              aria-label="Informasi dan kontak HR"
              className="mt-10 rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] sm:p-6"
            >
              <h2 className="text-lg font-bold tracking-tight text-ink">
                Butuh bantuan atau info lebih lanjut?
              </h2>

              <div className="mt-4 space-y-3 text-sm">
                {contacts && (
                  <div className="flex items-start gap-2.5 text-muted">
                    <Phone
                      className="mt-0.5 h-4 w-4 shrink-0 text-blue"
                      aria-hidden="true"
                    />
                    <span className="text-ink/90">{contacts}</span>
                  </div>
                )}

                {emailList.length > 0 && (
                  <div className="flex items-start gap-2.5">
                    <Mail
                      className="mt-1 h-4 w-4 shrink-0 text-blue"
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {emailList.map((email) => (
                        <a
                          key={email}
                          href={`mailto:${email}`}
                          className="inline-flex items-center rounded-md border border-line bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-blue transition-colors hover:border-blue/50 hover:bg-chip"
                        >
                          {email}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
        </main>

        {/* Minimal Footer */}
        <footer className="mt-12 border-t border-line pt-5 text-center text-xs text-muted">
          &copy; {new Date().getFullYear()} Phintraco Group · HR Training &amp;
          Assessment
        </footer>
      </div>
    </div>
  );
}
