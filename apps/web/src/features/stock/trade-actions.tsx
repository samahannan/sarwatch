const ACTIONS = ["Buy", "Sell", "Set alert"] as const;

/** Handoff 6.1 item 8: disabled Buy / Sell / Set alert with the watch-only line. */
export function TradeActions() {
  return (
    <div className="mt-6">
      <div className="flex gap-3">
        {ACTIONS.map((label) => (
          <button
            key={label}
            type="button"
            disabled
            aria-disabled="true"
            className="type-small h-12 flex-1 rounded-lg bg-separator font-bold text-faint"
          >
            {label}
          </button>
        ))}
      </div>
      <p className="type-caption mt-3 text-mute">
        Trading and price alerts are coming soon. For now, Sarwatch is watch-only.
      </p>
    </div>
  );
}
