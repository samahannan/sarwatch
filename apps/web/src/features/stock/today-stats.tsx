"use client";

import { useIsLive, useLivePrice, useQuoteIsStale } from "@/features/feed";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Handoff 6.1 item 9: Open, High, Low and Prev close from the live store. */
export function TodayStats({ symbol }: { symbol: string }) {
  const quote = useLivePrice(symbol);
  const connected = useIsLive();
  const stale = useQuoteIsStale(symbol);
  const dim = !connected || stale;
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
      <dl
        className={cn(
          "mt-3 grid grid-cols-2 gap-x-4 gap-y-4 desk:grid-cols-4 @max-[480px]:grid-cols-2",
          dim && "opacity-50",
        )}
      >
        {items.map(({ label, value }) => (
          <div key={label}>
            <dt className="type-caption text-mute">{label}</dt>
            <dd className="type-body mt-1 text-ink">
              {value === undefined ? (
                <span aria-hidden="true" className="my-0.5 block h-4 w-16 rounded-lg bg-fill" />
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
