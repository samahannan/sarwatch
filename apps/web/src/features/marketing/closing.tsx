import { copy } from "./copy";
import { PrimaryLink } from "./primary-link";

export function Closing() {
  return (
    <section
      aria-labelledby="closing-heading"
      className="mx-auto w-full max-w-280 px-5 py-12 desk:px-8 desk:py-20"
    >
      <h2 id="closing-heading" className="type-marketing-h2 max-w-160">
        {copy.closing.heading}
      </h2>
      <p className="type-marketing-lead mt-5 max-w-140 text-mute">{copy.closing.body}</p>
      <PrimaryLink className="mt-8 h-12 rounded-xl">{copy.closing.cta}</PrimaryLink>
    </section>
  );
}
