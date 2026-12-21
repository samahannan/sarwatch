import { SoonTag } from "@/components/soon-tag";

const ITEMS = ["Volume", "Market cap", "P/E ratio", "52-week range"] as const;

/** Handoff 6.1 item 10: placeholder block, no data yet. */
export function Fundamentals({ symbol }: { symbol: string }) {
  return (
    <section aria-labelledby={`fundamentals-${symbol}`}>
      <h2 id={`fundamentals-${symbol}`} className="type-section-title flex items-center gap-2">
        Fundamentals <SoonTag />
      </h2>
      <dl className="mt-3 grid grid-cols-2 gap-3 desk:grid-cols-4">
        {ITEMS.map((label) => (
          <div key={label} className="rounded-xl bg-fill px-4 py-3">
            <dt className="type-caption text-mute">{label}</dt>
            <dd className="type-body mt-1 text-faint">—</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
