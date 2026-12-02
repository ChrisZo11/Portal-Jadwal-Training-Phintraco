"use client";

import { useRef } from "react";
import type { TrainingMonth } from "@/types/schedule";

interface MonthTabsProps {
  months: TrainingMonth[];
  selectedMonthId: string;
  onSelect: (monthId: string) => void;
}

export function MonthTabs({
  months,
  selectedMonthId,
  onSelect,
}: MonthTabsProps) {
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  if (months.length === 0) return null;

  function handleSelect(monthId: string) {
    onSelect(monthId);
    const el = tabRefs.current[monthId];
    if (el) {
      el.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: "smooth",
      });
    }
  }

  return (
    <div className="mb-7 border-b border-line">
      <div
        role="tablist"
        aria-label="Pilih bulan jadwal training"
        className="tab-scroller gap-1"
      >
        {months.map((month) => {
          const isActive = month.id === selectedMonthId;
          const count = month.programs?.length ?? 0;
          return (
            <button
              key={month.id}
              ref={(node) => {
                tabRefs.current[month.id] = node;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => handleSelect(month.id)}
              className={[
                "underline-tab inline-flex cursor-pointer items-center gap-2 px-4 py-3 text-sm font-semibold whitespace-nowrap transition-colors",
                isActive
                  ? "text-navy"
                  : "text-muted hover:text-ink",
              ].join(" ")}
            >
              <span>{month.label}</span>
              <span
                className={[
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold tabular-nums",
                  isActive
                    ? "bg-blue/12 text-blue"
                    : "bg-surface-elevated text-muted",
                ].join(" ")}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
