"use client";

import { useMemo, useState } from "react";
import { Clock, Plus, Sparkles, X } from "lucide-react";
import { SHORT_DAYS_ID } from "@/types/schedule";

export interface SessionDraftItem {
  uid: string;
  day: string;
  timesText: string;
}

interface SessionScheduleEditorProps {
  monthKey: string;
  shortLabel: string;
  sessions: SessionDraftItem[];
  onChange: (nextSessions: SessionDraftItem[]) => void;
  onNotify: (type: "success" | "error" | "info", message: string) => void;
}

// 07.00 to 20.30 in 30-minute intervals
const TIME_SLOTS: string[] = [];
for (let h = 7; h <= 20; h++) {
  const hh = String(h).padStart(2, "0");
  TIME_SLOTS.push(`${hh}.00`);
  TIME_SLOTS.push(`${hh}.30`);
}

let localUid = 1;
function makeSessionUid(): string {
  localUid += 1;
  return `sess-dd-${localUid}-${Date.now()}`;
}

export function parseTimesList(raw: string): string[] {
  return raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

function getMonthDaysMeta(monthKey: string): {
  day: number;
  dayName: string;
  isWeekend: boolean;
}[] {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const daysCount =
    Number.isInteger(y) && Number.isInteger(m) && m >= 1 && m <= 12
      ? new Date(Date.UTC(y, m, 0)).getUTCDate()
      : 31;

  const list: { day: number; dayName: string; isWeekend: boolean }[] = [];
  for (let d = 1; d <= daysCount; d++) {
    let dayName = "";
    let isWeekend = false;
    if (Number.isInteger(y) && Number.isInteger(m) && m >= 1 && m <= 12) {
      const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      dayName = SHORT_DAYS_ID[dow];
      isWeekend = dow === 0 || dow === 6;
    }
    list.push({ day: d, dayName, isWeekend });
  }
  return list;
}

function formatSlot(start: string, end: string): string {
  if (!start) return "";
  if (end && end !== start) {
    return `${start}–${end}`;
  }
  return start;
}

function RowTimeAdder({
  onAdd,
}: {
  onAdd: (slot: string) => void;
}) {
  const [start, setStart] = useState("10.00");
  const [end, setEnd] = useState("");

  function handleAdd() {
    if (!start) return;
    if (end && end <= start) {
      return;
    }
    onAdd(formatSlot(start, end));
    setEnd("");
  }

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5">
      <select
        aria-label="Pilih jam mulai"
        value={start}
        onChange={(e) => {
          const val = e.target.value;
          setStart(val);
          if (end && end <= val) setEnd("");
        }}
        className="cursor-pointer rounded-lg border border-line bg-bg px-2 py-1 text-xs font-semibold text-ink tabular-nums"
      >
        {TIME_SLOTS.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>

      <span className="text-[11px] text-muted">s/d</span>

      <select
        aria-label="Pilih jam selesai (opsional)"
        value={end}
        onChange={(e) => setEnd(e.target.value)}
        className="cursor-pointer rounded-lg border border-line bg-bg px-2 py-1 text-xs text-ink tabular-nums"
      >
        <option value="">Tunggal</option>
        {TIME_SLOTS.filter((t) => t > start).map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={handleAdd}
        title="Tambahkan jam ini"
        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-blue/40 bg-blue/10 px-2 text-xs font-bold text-blue transition-colors hover:bg-blue hover:text-white"
      >
        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Jam</span>
      </button>
    </div>
  );
}

export default function SessionScheduleEditor({
  monthKey,
  shortLabel,
  sessions,
  onChange,
  onNotify,
}: SessionScheduleEditorProps) {
  const daysMeta = useMemo(() => getMonthDaysMeta(monthKey), [monthKey]);

  // Quick-add state
  const [quickDays, setQuickDays] = useState<number[]>([]);
  const [quickStart, setQuickStart] = useState("10.00");
  const [quickEnd, setQuickEnd] = useState("");
  const [quickTimes, setQuickTimes] = useState<string[]>([]);

  function toggleQuickDay(day: number) {
    setQuickDays((prev) =>
      prev.includes(day)
        ? prev.filter((d) => d !== day)
        : [...prev, day].sort((a, b) => a - b)
    );
  }

  function handleAddQuickTimeChip() {
    if (!quickStart) return;
    if (quickEnd && quickEnd <= quickStart) {
      onNotify("error", "Jam selesai harus lebih besar dari jam mulai.");
      return;
    }
    const slot = formatSlot(quickStart, quickEnd);
    setQuickTimes((prev) => (prev.includes(slot) ? prev : [...prev, slot]));
    setQuickEnd("");
  }

  function handleApplyQuickAdd() {
    if (quickDays.length === 0) {
      onNotify("info", "Klik minimal 1 tanggal pada kalender mini di atas.");
      return;
    }

    let timesToApply = quickTimes;
    if (timesToApply.length === 0) {
      if (quickEnd && quickEnd <= quickStart) {
        onNotify("error", "Jam selesai harus lebih besar dari jam mulai.");
        return;
      }
      timesToApply = [formatSlot(quickStart, quickEnd)];
    }

    const existingByDay = new Map<number, SessionDraftItem>();
    for (const s of sessions) {
      const d = Number(s.day);
      if (Number.isInteger(d) && d >= 1 && d <= 31) {
        existingByDay.set(d, s);
      }
    }

    for (const d of quickDays) {
      const existing = existingByDay.get(d);
      if (existing) {
        const merged = Array.from(
          new Set([...parseTimesList(existing.timesText), ...timesToApply])
        );
        existingByDay.set(d, {
          ...existing,
          timesText: merged.join(", "),
        });
      } else {
        existingByDay.set(d, {
          uid: makeSessionUid(),
          day: String(d),
          timesText: timesToApply.join(", "),
        });
      }
    }

    const nextSessions = Array.from(existingByDay.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([, val]) => val);

    onChange(nextSessions);
    setQuickDays([]);
    setQuickTimes([]);
    setQuickEnd("");
  }

  function handleAddSingleDate() {
    const usedDays = new Set(
      sessions.map((s) => Number(s.day)).filter((n) => Number.isInteger(n))
    );
    const nextAvailable =
      daysMeta.find((d) => !usedDays.has(d.day))?.day ?? 1;

    onChange([
      ...sessions,
      {
        uid: makeSessionUid(),
        day: String(nextAvailable),
        timesText: "10.00",
      },
    ]);
  }

  function handleChangeRowDay(uid: string, nextDay: string) {
    onChange(
      sessions.map((s) => (s.uid === uid ? { ...s, day: nextDay } : s))
    );
  }

  function handleAddRowTime(uid: string, slot: string) {
    onChange(
      sessions.map((s) => {
        if (s.uid !== uid) return s;
        const current = parseTimesList(s.timesText);
        if (current.includes(slot)) return s;
        return { ...s, timesText: [...current, slot].join(", ") };
      })
    );
  }

  function handleRemoveRowTime(uid: string, slotToRemove: string) {
    onChange(
      sessions.map((s) => {
        if (s.uid !== uid) return s;
        const next = parseTimesList(s.timesText).filter(
          (t) => t !== slotToRemove
        );
        return { ...s, timesText: next.join(", ") };
      })
    );
  }

  function handleRemoveRow(uid: string) {
    onChange(sessions.filter((s) => s.uid !== uid));
  }

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-ink">
          <Clock className="h-3.5 w-3.5 text-blue" aria-hidden="true" />
          <span>Jadwal Sesi per Tanggal ({shortLabel})</span>
        </div>
        <button
          type="button"
          onClick={handleAddSingleDate}
          className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-line bg-surface-elevated px-2.5 py-1 text-xs font-semibold text-ink transition-colors hover:border-blue"
        >
          <Plus className="h-3.5 w-3.5 text-blue" aria-hidden="true" />
          <span>Tambah 1 Tanggal</span>
        </button>
      </div>

      {/* Anti-Typo Quick-Add Helper */}
      <div className="space-y-3 rounded-xl border border-dashed border-blue/40 bg-bg/70 p-3">
        <div className="flex items-center gap-1.5 text-xs font-bold text-navy">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Tambah Cepat (pilih beberapa tanggal &amp; jam sekaligus)</span>
        </div>

        {/* Clickable Date Pills */}
        <div>
          <p className="mb-1.5 text-[11px] font-semibold text-muted">
            1. Klik tanggal yang diinginkan ({quickDays.length} dipilih):
          </p>
          <div className="flex flex-wrap gap-1">
            {daysMeta.map(({ day, dayName, isWeekend }) => {
              const selected = quickDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => toggleQuickDay(day)}
                  title={`${day} ${shortLabel}${dayName ? ` (${dayName})` : ""}`}
                  aria-pressed={selected}
                  className={[
                    "h-7 min-w-[30px] cursor-pointer rounded-md border px-1.5 text-xs font-semibold tabular-nums transition-colors",
                    selected
                      ? "border-[#123173] bg-[#123173] text-white"
                      : isWeekend
                        ? "border-line/70 bg-surface-elevated/60 text-muted hover:border-blue/60"
                        : "border-line bg-surface text-ink hover:border-blue/60",
                  ].join(" ")}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>

        {/* Time Dropdown Selector */}
        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-end">
          <div>
            <span className="mb-1 block text-[11px] font-semibold text-muted">
              2. Pilih Jam Mulai &amp; Selesai (opsional):
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                aria-label="Jam mulai cepat"
                value={quickStart}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuickStart(val);
                  if (quickEnd && quickEnd <= val) setQuickEnd("");
                }}
                className="cursor-pointer rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink tabular-nums"
              >
                {TIME_SLOTS.map((t) => (
                  <option key={t} value={t}>
                    {t} WIB
                  </option>
                ))}
              </select>

              <span className="text-xs text-muted">s/d</span>

              <select
                aria-label="Jam selesai cepat (opsional)"
                value={quickEnd}
                onChange={(e) => setQuickEnd(e.target.value)}
                className="cursor-pointer rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs text-ink tabular-nums"
              >
                <option value="">Jam tunggal</option>
                {TIME_SLOTS.filter((t) => t > quickStart).map((t) => (
                  <option key={t} value={t}>
                    {t} WIB
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleAddQuickTimeChip}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-blue/40 bg-blue/10 px-2.5 py-1.5 text-xs font-bold text-blue transition-colors hover:bg-blue hover:text-white"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tambah Jam</span>
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={handleApplyQuickAdd}
            className="inline-flex h-[32px] cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#123173] px-3.5 text-xs font-bold text-white transition-colors hover:bg-[#1d5bd6] sm:ml-auto"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Terapkan ke Jadwal</span>
          </button>
        </div>

        {quickTimes.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            <span className="text-[11px] font-medium text-muted">
              Jam dipilih:
            </span>
            {quickTimes.map((t) => (
              <span
                key={t}
                className="inline-flex items-center gap-1 rounded-md bg-chip px-2 py-0.5 text-xs font-bold text-chip-ink tabular-nums"
              >
                {t}
                <button
                  type="button"
                  onClick={() =>
                    setQuickTimes((prev) => prev.filter((item) => item !== t))
                  }
                  aria-label={`Hapus jam ${t}`}
                  className="cursor-pointer rounded-xs hover:text-danger"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Individual Session Rows (All Dropdowns + Chips) */}
      {sessions.length === 0 ? (
        <p className="py-1 text-xs italic text-muted">
          Belum ada sesi tanggal. Pilih tanggal &amp; jam di &ldquo;Tambah
          Cepat&rdquo; di atas atau klik &ldquo;Tambah 1 Tanggal&rdquo;.
        </p>
      ) : (
        <div className="divide-y divide-line/70 rounded-xl border border-line/80 bg-bg/40">
          {sessions.map((sess) => {
            const timesList = parseTimesList(sess.timesText);
            return (
              <div
                key={sess.uid}
                className="flex flex-col gap-2.5 p-2.5 sm:flex-row sm:items-center sm:justify-between"
              >
                {/* Date Dropdown */}
                <div className="flex items-center gap-2 shrink-0">
                  <select
                    aria-label="Pilih tanggal sesi"
                    value={sess.day}
                    onChange={(e) => handleChangeRowDay(sess.uid, e.target.value)}
                    className="w-36 cursor-pointer rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-bold text-ink tabular-nums"
                  >
                    <option value="">Pilih tgl...</option>
                    {daysMeta.map(({ day, dayName }) => (
                      <option key={day} value={String(day)}>
                        {day} {shortLabel}
                        {dayName ? ` (${dayName})` : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Selected Time Chips + Inline Dropdown Adder */}
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  {timesList.length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {timesList.map((t) => (
                        <span
                          key={t}
                          className="inline-flex items-center gap-1 rounded-md border border-line-strong/80 bg-surface px-2 py-1 text-xs font-bold text-ink tabular-nums"
                        >
                          <span>{t} WIB</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveRowTime(sess.uid, t)}
                            aria-label={`Hapus jam ${t}`}
                            className="cursor-pointer rounded-xs text-muted hover:text-danger"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs italic text-danger">
                      Pilih minimal 1 jam →
                    </span>
                  )}

                  <RowTimeAdder
                    onAdd={(slot) => handleAddRowTime(sess.uid, slot)}
                  />
                </div>

                {/* Delete Row Button */}
                <button
                  type="button"
                  onClick={() => handleRemoveRow(sess.uid)}
                  aria-label="Hapus baris tanggal ini"
                  className="self-end cursor-pointer rounded-lg p-1.5 text-muted transition-colors hover:bg-danger/10 hover:text-danger sm:self-center shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
