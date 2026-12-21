"use client";

import type { KeyboardEvent } from "react";
import { useRef } from "react";

export type MarketTab = "all" | "watchlist";

const TABS: MarketTab[] = ["all", "watchlist"];

/** The tabpanel the tabs control, and each tab's id (for `aria-labelledby`). */
export const TABPANEL_ID = "market-tabpanel";
export const tabId = (tab: MarketTab) => `market-tab-${tab}`;

interface MarketTabsProps {
  value: MarketTab;
  onChange: (tab: MarketTab) => void;
  /** Number shown in the Watchlist label; undefined hides it. */
  watchlistCount?: number;
}

/** All / Watchlist tabs (handoff 5.1, 10): 36px pill in a 44px button, roving tabindex. */
export function MarketTabs({ value, onChange, watchlistCount }: MarketTabsProps) {
  const refs = useRef<Record<MarketTab, HTMLButtonElement | null>>({ all: null, watchlist: null });

  const onKeyDown = (event: KeyboardEvent) => {
    const index = TABS.indexOf(value);
    let next: number;
    if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    else return;
    event.preventDefault();
    const tab = TABS[next] as MarketTab;
    onChange(tab);
    refs.current[tab]?.focus();
  };

  const label = (tab: MarketTab) =>
    tab === "all"
      ? "All"
      : watchlistCount === undefined
        ? "Watchlist"
        : `Watchlist · ${watchlistCount}`;

  return (
    <div role="tablist" aria-label="Stocks" className="flex" onKeyDown={onKeyDown}>
      {TABS.map((tab) => {
        const active = tab === value;
        return (
          <button
            key={tab}
            ref={(el) => {
              refs.current[tab] = el;
            }}
            id={tabId(tab)}
            type="button"
            role="tab"
            aria-controls={TABPANEL_ID}
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(tab)}
            className="flex min-h-11 items-center"
          >
            <span
              className={`type-small inline-flex h-9 items-center rounded-lg px-3.5 ${
                active ? "bg-sun text-on-panel" : "text-mute"
              }`}
            >
              {label(tab)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
