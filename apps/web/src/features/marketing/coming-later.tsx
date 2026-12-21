import { SoonTag } from "@/components/soon-tag";
import { copy } from "./copy";
import { illustrations } from "./illustrations";

/** "What isn't here yet": an intro and five illustrated items with Soon tags. */
export function ComingLater() {
  return (
    <section
      id="coming-later"
      aria-labelledby="coming-later-heading"
      className="mx-auto w-full max-w-280 scroll-mt-4 px-5 py-12 desk:px-8 desk:py-20"
    >
      <h2 id="coming-later-heading" className="type-display-h2 text-accent">
        {copy.comingLater.heading}
      </h2>
      <p className="type-lead mt-3 max-w-140">{copy.comingLater.body}</p>
      <ul className="mt-8 grid grid-cols-1 gap-6 desk:mt-12 desk:grid-cols-5">
        {copy.comingLater.items.map((item) => {
          const Illustration = illustrations[item.id];
          return (
            <li key={item.id} className="text-left">
              {Illustration && <Illustration size={96} />}
              <p className="type-small mt-4 flex flex-wrap items-center gap-2 font-semibold">
                <span>{item.title}</span>
                <SoonTag />
              </p>
              <p className="mt-2 text-[13px] leading-5 text-mute">{item.body}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
