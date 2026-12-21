import { SoonTag } from "@/components/soon-tag";

const INDICES = ["S&P 500", "Nasdaq 100", "Dow Jones"];

/**
 * Handoff 5.1 item 4: no data source yet, so purely presentational. `stacked` is the split-view
 * pane's sidebar (176px, under the movers list), with a title like the movers.
 */
export function IndicesRow({ stacked = false }: { stacked?: boolean }) {
  const items = INDICES.map((name) => (
    <div key={name} className="flex flex-col gap-1">
      <span className="type-caption text-mute">{name}</span>
      <span className="flex items-center gap-1.5">
        <span className="type-empty-title text-faint">—</span>
        <SoonTag />
      </span>
    </div>
  ));
  if (stacked) {
    return (
      <section aria-labelledby="indices-title" className="flex flex-col gap-4">
        <h2 id="indices-title" className="type-section-title">
          Indices
        </h2>
        {items}
      </section>
    );
  }
  return (
    <section aria-label="Indices" className="mt-4 grid grid-cols-3 gap-3">
      {items}
    </section>
  );
}
