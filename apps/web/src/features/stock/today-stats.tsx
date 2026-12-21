"use client";

import { useLivePrice } from "@/features/feed";
import { formatPrice } from "@/lib/format";

/** Handoff 6.1 item 9: Open, High, Low and Prev close from the live store. */
export function TodayStats({ symbol }: { symbol: string }) {
  const quote = useLivePrice(symbol);
  const items = [
    { label: "Open", value: quote?.open },
    { label: "High", value: quote?.high },
    { label: "Low", value: quote?.low },
    { label: "Prev close", value: quote?.prevClose },
  ];
  return (
    <section aria-labelledby={`today-${symbol}`}>
      <h2 id={`today-${symbol}`} className="type-section-title">
        Today
      </h2>
      <dl className="mt-3 grid grid-cols-2 gap-3 desk:grid-cols-4">
        {items.map(({ label, value }) => (
          <div key={label} className="rounded-xl bg-fill px-4 py-3">
            <dt className="type-caption text-mute">{label}</dt>
            <dd className="type-body mt-1 text-ink">
              {value === undefined ? (
                <span aria-hidden="true" className="my-0.5 block h-4 w-16 rounded-lg bg-bg/70" />
              ) : (
                formatPrice(value)
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
