import {
  ArrowLeftRight,
  Bell,
  Briefcase,
  ChartColumn,
  type LucideIcon,
  Smartphone,
} from "lucide-react";
import type { ReactNode } from "react";
import { SoonTag } from "@/components/soon-tag";
import { copy } from "./copy";

const shapes: ReactNode[] = [
  <polygon
    key="octagon"
    points="58.8,43.1 43.1,58.8 20.9,58.8 5.2,43.1 5.2,20.9 20.9,5.2 43.1,5.2 58.8,20.9"
  />,
  <circle key="circle" cx="32" cy="32" r="28.5" />,
  <polygon key="diamond" points="62,32 32,62 2,32 32,2" />,
  <polygon key="pentagon" points="32,2.5 60.1,22.9 49.4,55.9 14.6,55.9 3.9,22.9" />,
  <polygon key="hexagon" points="60,32 46,56.2 18,56.2 4,32 18,7.8 46,7.8" />,
];

/** One icon per item, in the order of `copy.comingLater.items`. */
const icons: LucideIcon[] = [ArrowLeftRight, Bell, Briefcase, ChartColumn, Smartphone];

/** Outlined geometric numeral badge: decorative, the item's text carries the meaning. */
function Badge({ index }: { index: number }) {
  return (
    <svg
      aria-hidden="true"
      width="56"
      height="56"
      viewBox="0 0 64 64"
      className="block overflow-visible"
    >
      <g fill="none" stroke="var(--ink)" strokeWidth="1.5" strokeLinejoin="round">
        {shapes[index]}
      </g>
      <text
        x="32"
        y="39"
        textAnchor="middle"
        fontSize="18"
        fontWeight="700"
        fill="var(--ink)"
        style={{ fontFamily: "var(--font-figtree), Figtree, sans-serif" }}
      >
        {index + 1}
      </text>
    </svg>
  );
}

/** "What isn't here yet": a short paragraph and five items with Soon tags. */
export function ComingLater() {
  return (
    <section
      id="coming-later"
      aria-labelledby="coming-later-heading"
      className="mx-auto w-full max-w-280 scroll-mt-20 px-5 py-12 desk:px-8 desk:py-20"
    >
      <h2 id="coming-later-heading" className="type-display-h2 text-accent">
        {copy.comingLater.heading}
      </h2>
      <p className="type-lead mt-3 max-w-140">{copy.comingLater.body}</p>
      <ul className="mt-8 grid grid-cols-1 gap-x-8 gap-y-8 desk:mt-12 desk:grid-cols-5">
        {copy.comingLater.items.map((item, index) => {
          const Icon = icons[index];
          return (
            <li key={item}>
              <div className="flex items-center gap-3">
                <Badge index={index} />
                {Icon && <Icon aria-hidden="true" size={20} className="text-ink" />}
              </div>
              <p className="type-small mt-4 flex flex-wrap items-center gap-2">
                <span>{item}</span>
                <SoonTag />
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
