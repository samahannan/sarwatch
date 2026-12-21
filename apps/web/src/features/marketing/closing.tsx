import { copy } from "./copy";
import { PrimaryLink } from "./primary-link";

/** Full-width `sky` band; the button sits on a coloured panel, so it takes the dark focus ring. */
export function Closing() {
  return (
    <section aria-labelledby="closing-heading" className="focus-on-panel mt-12 bg-sky desk:mt-16">
      <div className="mx-auto flex w-full max-w-280 flex-col items-center px-5 py-16 text-center text-on-panel desk:px-8 desk:py-24">
        <h2 id="closing-heading" className="type-display-h2 max-w-160 normal-case">
          {copy.closing.heading}
        </h2>
        <p className="type-lead mt-5 max-w-140 text-on-panel">{copy.closing.body}</p>
        <PrimaryLink className="mt-7 h-12 rounded-md">{copy.closing.cta}</PrimaryLink>
      </div>
    </section>
  );
}
