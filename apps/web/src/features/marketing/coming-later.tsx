import { SoonTag } from "@/components/soon-tag";
import { copy } from "./copy";

/** "What isn't here yet": a short paragraph and four items with Soon tags. */
export function ComingLater() {
  return (
    <section
      id="coming-later"
      aria-labelledby="coming-later-heading"
      className="mx-auto w-full max-w-280 scroll-mt-4 px-5 py-12 desk:px-8 desk:py-16"
    >
      <h2 id="coming-later-heading" className="type-marketing-h2">
        {copy.comingLater.heading}
      </h2>
      <p className="type-marketing-lead mt-5 max-w-140 text-mute">{copy.comingLater.body}</p>
      <ul className="mt-8 grid gap-3 desk:grid-cols-2">
        {copy.comingLater.items.map((item) => (
          <li
            key={item}
            className="type-body flex min-h-14 items-center justify-between gap-3 rounded-xl bg-fill px-5"
          >
            <span>{item}</span>
            <SoonTag />
          </li>
        ))}
      </ul>
    </section>
  );
}
