"use client";

import type { Period } from "@sarwatch/protocol";
import { PERIODS } from "@sarwatch/protocol";
import type { KeyboardEvent } from "react";
import { useRef } from "react";
import { cn } from "@/lib/utils";

interface PeriodTabsProps {
  value: Period;
  onChange: (period: Period) => void;
}

/** Handoff 6.1 item 7: plain-text Period selector; the active tab sits on a `sun` pill. */
export function PeriodTabs({ value, onChange }: PeriodTabsProps) {
  const refs = useRef<Partial<Record<Period, HTMLButtonElement | null>>>({});

  function onKeyDown(event: KeyboardEvent) {
    const index = PERIODS.indexOf(value);
    let next: number;
    if (event.key === "ArrowRight") next = (index + 1) % PERIODS.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + PERIODS.length) % PERIODS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = PERIODS.length - 1;
    else return;
    event.preventDefault();
    const period = PERIODS[next];
    if (!period) return;
    onChange(period);
    refs.current[period]?.focus();
  }

  return (
    <div role="tablist" aria-label="Period" onKeyDown={onKeyDown} className="flex">
      {PERIODS.map((period) => {
        const active = period === value;
        return (
          <button
            key={period}
            ref={(el) => {
              refs.current[period] = el;
            }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(period)}
            className="type-small flex h-11 min-w-11 items-center justify-center px-0.5"
          >
            <span
              className={cn(
                "inline-block rounded-lg px-2 py-1 font-semibold",
                active ? "bg-sun text-on-panel" : "text-mute",
              )}
            >
              {period}
            </span>
          </button>
        );
      })}
    </div>
  );
}
