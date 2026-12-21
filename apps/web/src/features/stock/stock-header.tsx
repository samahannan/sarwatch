import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { StarButton } from "@/features/watchlist";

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
        className="flex size-10 shrink-0 items-center justify-center rounded-full bg-fill text-[13px] leading-4 font-semibold tracking-[0.02em]"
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
            className="type-small flex min-h-11 shrink-0 items-center gap-1 rounded-lg px-2 text-mute"
          >
            Full page
            <ArrowUpRight aria-hidden="true" className="size-4" />
          </Link>
          <StarButton symbol={symbol} className="-mr-3" />
        </>
      )}
    </div>
  );
}
