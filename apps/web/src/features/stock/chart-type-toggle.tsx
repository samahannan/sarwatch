"use client";

import { ChartCandlestick, ChartLine } from "lucide-react";
import type { KeyboardEvent } from "react";
import { useRef } from "react";
import { cn } from "@/lib/utils";
import type { ChartType } from "./candle-series";

interface ChartTypeToggleProps {
  value: ChartType;
  onChange: (type: ChartType) => void;
}

const OPTIONS = [
  { type: "line", label: "Line", Icon: ChartLine },
  { type: "candles", label: "Candles", Icon: ChartCandlestick },
] as const;

/** Handoff 6.1 item 7: `fill` pill with Line / Candles; icons only on phone. */
export function ChartTypeToggle({ value, onChange }: ChartTypeToggleProps) {
  const refs = useRef<Partial<Record<ChartType, HTMLButtonElement | null>>>({});

  // Radio group keys: arrows move the selection and focus (wrapping); only the checked radio is tabbable.
  function onKeyDown(event: KeyboardEvent) {
    const index = OPTIONS.findIndex((o) => o.type === value);
    let next: number;
    if (event.key === "ArrowRight" || event.key === "ArrowDown")
      next = (index + 1) % OPTIONS.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp")
      next = (index - 1 + OPTIONS.length) % OPTIONS.length;
    else return;
    event.preventDefault();
    const type = OPTIONS[next]?.type;
    if (!type) return;
    onChange(type);
    refs.current[type]?.focus();
  }

  return (
    <div
      role="radiogroup"
      aria-label="Chart type"
      onKeyDown={onKeyDown}
      className="flex rounded-lg bg-fill p-1"
    >
      {OPTIONS.map(({ type, label, Icon }) => {
        const active = type === value;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a styled segmented button, not a native radio input
          <button
            key={type}
            ref={(el) => {
              refs.current[type] = el;
            }}
            type="button"
            tabIndex={active ? 0 : -1}
            role="radio"
            aria-checked={active}
            aria-label={label}
            onClick={() => onChange(type)}
            className={cn("type-caption flex min-h-11 min-w-11 items-center justify-center")}
          >
            <span
              className={cn(
                "flex min-h-9 min-w-9 items-center justify-center gap-1.5 rounded-lg px-3 desk:px-3.5",
                active ? "bg-bg text-ink" : "text-mute",
              )}
            >
              <Icon aria-hidden="true" className="size-4 desk:hidden" />
              <span aria-hidden="true" className="hidden desk:inline">
                {label}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
