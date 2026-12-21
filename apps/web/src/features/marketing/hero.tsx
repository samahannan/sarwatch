import { copy } from "./copy";
import { Mascot } from "./mascot";
import { PrimaryLink } from "./primary-link";

/**
 * Two columns from 720px, stacked below (handoff 4 and 7). Without a `count` (the Market could not
 * be fetched) the headline simply leaves the number out.
 */
export function Hero({ count }: { count?: number }) {
  return (
    <section
      aria-labelledby="hero-heading"
      className="mx-auto grid w-full max-w-280 items-center gap-8 px-5 pt-6 pb-12 desk:grid-cols-[1.4fr_1fr] desk:gap-16 desk:px-8 desk:pt-12 desk:pb-20"
    >
      <div>
        <h1 id="hero-heading" className="type-display-h1">
          {count === undefined
            ? `${copy.hero.headlinePrefix} ${copy.hero.headlineSuffix}`
            : `${copy.hero.headlinePrefix} ${count} ${copy.hero.headlineSuffix}`}
        </h1>
        <p className="type-lead mt-5 max-w-120">{copy.hero.lead}</p>
        <PrimaryLink className="mt-8 h-12 rounded-md">{copy.hero.cta}</PrimaryLink>
      </div>
      <Mascot />
    </section>
  );
}
