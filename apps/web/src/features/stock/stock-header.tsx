import { Star } from "lucide-react";
import Link from "next/link";

interface StockHeaderProps {
  symbol: string;
  name: string;
  /**
   * Split-view pane: the name is a level-2 heading with the given id, and the line also carries
   * the "Full page" link and the star. The full page has its star in the back row instead.
   */
  embed?: boolean;
  /** Id of the name heading, so a section can be labelled by it. */
  titleId?: string;
}

/** Monogram, name and Symbol of a Stock (handoff 6.1 item 3, and 5.2 for the pane). */
export function StockHeader({ symbol, name, embed = false, titleId }: StockHeaderProps) {
  const Heading = embed ? "h2" : "h1";
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="type-small flex size-10 shrink-0 items-center justify-center rounded-full bg-fill"
      >
        {symbol.slice(0, 2).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <Heading id={titleId} className="truncate text-[17px] font-semibold leading-[22px]">
          {name}
        </Heading>
        <p className="type-caption text-mute">{symbol}</p>
      </div>
      {embed && (
        <>
          <Link
            href={`/markets/${symbol}`}
            className="type-small flex min-h-11 shrink-0 items-center rounded-lg px-2"
          >
            Full page
          </Link>
          {/* Placeholder until sign-in and the Watchlist arrive; focusable but does nothing. */}
          <button
            type="button"
            aria-pressed="false"
            aria-label={`Add ${symbol} to watchlist`}
            className="-mr-3 flex size-11 shrink-0 items-center justify-center rounded-lg text-line"
          >
            <Star aria-hidden="true" className="size-5" />
          </button>
        </>
      )}
    </div>
  );
}
