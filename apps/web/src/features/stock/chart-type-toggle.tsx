"use client";

import { ChartCandlestick, ChartLine } from "lucide-react";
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

/** Handoff 6.1 item 7: grey pill with Line / Candles; icons only on phone. */
export function ChartTypeToggle({ value, onChange }: ChartTypeToggleProps) {
  return (
    <div role="radiogroup" aria-label="Chart type" className="flex rounded-full bg-fill p-0.5">
      {OPTIONS.map(({ type, label, Icon }) => {
        const active = type === value;
        return (
          // biome-ignore lint/a11y/useSemanticElements: a styled segmented button, not a native radio input
          <button
            key={type}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={label}
            onClick={() => onChange(type)}
            className={cn(
              "type-small flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 desk:px-4",
              active ? "bg-bg text-ink shadow-sm" : "text-mute",
            )}
          >
            <Icon aria-hidden="true" className="size-4 desk:hidden" />
            <span aria-hidden="true" className="hidden desk:inline">
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
