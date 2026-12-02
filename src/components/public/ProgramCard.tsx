"use client";

import {
  Building2,
  CalendarDays,
  Clock,
  Globe,
  Layers,
  MapPin,
  UserRound,
} from "lucide-react";
import {
  DELIVERY_MODE_LABELS,
  type DeliveryMode,
  type TrainingProgram,
  type TrainingSession,
} from "@/types/schedule";

interface ProgramCardProps {
  program: TrainingProgram;
  shortLabel: string;
}

interface NormalizedSession {
  day: number;
  times: string[];
}

function normalizeSessions(sessions: TrainingSession[]): NormalizedSession[] {
  return [...sessions]
    .filter((s) => Number.isFinite(s.day) && s.day >= 1 && s.day <= 31)
    .sort((a, b) => a.day - b.day)
    .map((s) => ({
      day: s.day,
      times: (s.times ?? []).map((t) => t.trim()).filter(Boolean),
    }));
}

function haveIdenticalTimes(sessions: NormalizedSession[]): boolean {
  if (sessions.length <= 1) return true;
  const firstKey = JSON.stringify(sessions[0].times);
  return sessions.every((s) => JSON.stringify(s.times) === firstKey);
}

function DeliveryBadge({ mode }: { mode: Exclude<DeliveryMode, ""> }) {
  const styles: Record<Exclude<DeliveryMode, "">, string> = {
    offline: "border-blue/25 bg-chip text-chip-ink",
    online:
      "border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    hybrid:
      "border-violet-600/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
  };

  const Icon =
    mode === "offline" ? Building2 : mode === "online" ? Globe : Layers;

  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold tracking-wide",
        styles[mode],
      ].join(" ")}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      {DELIVERY_MODE_LABELS[mode]}
    </span>
  );
}

export function ProgramCard({ program, shortLabel }: ProgramCardProps) {
  const sessions = normalizeSessions(program.sessions ?? []);
  const sameTimes = haveIdenticalTimes(sessions);
  const sharedTimes = sessions[0]?.times ?? [];

  const deliveryMode = program.delivery_mode || "";
  const location = (program.location ?? "").trim();
  const trainer = (program.trainer ?? "").trim();
  const hasMetadata = Boolean(deliveryMode) || Boolean(location);

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-card)] transition-all duration-200 hover:border-line-strong hover:shadow-[var(--shadow-hover)]">
      {/* Subtle left brand accent */}
      <div
        aria-hidden="true"
        className="absolute inset-y-0 left-0 w-1 bg-navy/20 transition-colors duration-200 group-hover:bg-blue"
      />

      {/* Title + Metadata */}
      <div className="flex flex-wrap items-start justify-between gap-2.5 pl-1">
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] leading-snug font-bold tracking-tight text-ink">
            {program.name}
          </h3>
          {trainer && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted">
              <UserRound
                className="h-3.5 w-3.5 shrink-0 text-muted/80"
                aria-hidden="true"
              />
              <span>{trainer}</span>
            </p>
          )}
        </div>

        {hasMetadata && (
          <div className="flex flex-wrap items-center gap-1.5">
            {deliveryMode && <DeliveryBadge mode={deliveryMode} />}
            {location && (
              <span className="inline-flex items-center gap-1 rounded-md border border-line bg-surface-elevated px-2 py-0.5 text-[11px] font-medium text-muted">
                <MapPin
                  className="h-3 w-3 shrink-0 text-blue"
                  aria-hidden="true"
                />
                <span>{location}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Structured Schedule Block */}
      <div className="mt-4 ml-1 flex flex-1 flex-col justify-center rounded-xl border border-line/75 bg-surface-elevated/70 p-3.5">
        {sessions.length === 0 ? (
          <p className="text-sm text-muted">Jadwal menyusul.</p>
        ) : sameTimes ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-[76px_minmax(0,1fr)] items-start gap-2">
              <span className="inline-flex items-center gap-1.5 pt-0.5 text-xs font-semibold text-muted">
                <CalendarDays
                  className="h-3.5 w-3.5 shrink-0 text-blue"
                  aria-hidden="true"
                />
                Tanggal
              </span>
              <div className="flex flex-wrap gap-1.5">
                {sessions.map((session, idx) => (
                  <span
                    key={`${session.day}-${idx}`}
                    className="rounded-md bg-chip px-2.5 py-0.5 text-[13px] font-bold text-chip-ink tabular-nums"
                  >
                    {session.day} {shortLabel}
                  </span>
                ))}
              </div>
            </div>

            {sharedTimes.length > 0 && (
              <div className="grid grid-cols-[76px_minmax(0,1fr)] items-start gap-2 border-t border-line/60 pt-2.5">
                <span className="inline-flex items-center gap-1.5 pt-0.5 text-xs font-semibold text-muted">
                  <Clock
                    className="h-3.5 w-3.5 shrink-0 text-muted"
                    aria-hidden="true"
                  />
                  Jam
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {sharedTimes.map((time, idx) => (
                    <span
                      key={`${time}-${idx}`}
                      className="rounded-md border border-line-strong/80 bg-surface px-2.5 py-0.5 text-[13px] font-semibold text-ink tabular-nums"
                    >
                      {time} WIB
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
              <CalendarDays
                className="h-3.5 w-3.5 text-blue"
                aria-hidden="true"
              />
              Jadwal Sesi
            </span>
            <ul className="divide-y divide-line/60">
              {sessions.map((session, idx) => (
                <li
                  key={`${session.day}-${idx}`}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0 text-sm"
                >
                  <span className="rounded-md bg-chip px-2.5 py-0.5 text-[13px] font-bold text-chip-ink tabular-nums">
                    {session.day} {shortLabel}
                  </span>
                  {session.times.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {session.times.map((time, tIdx) => (
                        <span
                          key={`${time}-${tIdx}`}
                          className="inline-flex items-center gap-1 rounded-md border border-line-strong/80 bg-surface px-2.5 py-0.5 text-[13px] font-semibold text-ink tabular-nums"
                        >
                          <Clock
                            className="h-3 w-3 text-muted"
                            aria-hidden="true"
                          />
                          {time}
                        </span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}
