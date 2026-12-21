import { SoonTag } from "@/components/soon-tag";

const INDICES = ["S&P 500", "Nasdaq 100", "Dow Jones"];

/** Handoff 5.1 item 4: no data source yet, so purely presentational. */
export function IndicesRow() {
  return (
    <section aria-label="Indices" className="mt-4 grid grid-cols-3 gap-3">
      {INDICES.map((name) => (
        <div key={name} className="flex flex-col gap-1">
          <span className="type-caption text-mute">{name}</span>
          <span className="flex items-center gap-1.5">
            <span className="type-body text-faint">—</span>
            <SoonTag />
          </span>
        </div>
      ))}
    </section>
  );
}
