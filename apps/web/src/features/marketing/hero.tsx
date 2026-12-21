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
      className="mx-auto grid w-full max-w-280 items-center gap-8 px-5 pt-6 pb-12 desk:grid-cols-2 desk:gap-12 desk:px-8 desk:pt-8 desk:pb-16"
    >
      <div>
        <h1 id="hero-heading" className="type-marketing-h1">
          {count === undefined
            ? `${copy.hero.headlinePrefix} ${copy.hero.headlineSuffix}`
            : `${copy.hero.headlinePrefix} ${count} ${copy.hero.headlineSuffix}`}
        </h1>
        <p className="type-marketing-lead mt-5 max-w-120 text-mute">{copy.hero.lead}</p>
        <PrimaryLink className="mt-8 h-12 rounded-xl">{copy.hero.cta}</PrimaryLink>
      </div>
      <Mascot />
    </section>
  );
}
