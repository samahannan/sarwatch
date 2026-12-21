import type { ReactNode } from "react";
import { copy } from "./copy";

const svg = {
  viewBox: "0 0 160 120",
  width: 160,
  height: 120,
  fill: "none",
  className: "text-ink",
} as const;

/** Small static illustrations: monochrome, drawn with tokens only. */
const illustrations: Record<string, ReactNode> = {
  "price-list": (
    <svg {...svg} aria-hidden="true">
      {[22, 52, 82].map((y) => (
        <g key={y}>
          <circle cx="24" cy={y} r="9" fill="var(--bg)" />
          <rect x="42" y={y - 7} width="48" height="5" rx="2.5" fill="currentColor" />
          <rect x="42" y={y + 3} width="28" height="4" rx="2" fill="var(--mute)" />
          <rect x="108" y={y - 5} width="30" height="5" rx="2.5" fill="currentColor" />
          <rect x="116" y={y + 4} width="22" height="4" rx="2" fill="var(--mute)" />
        </g>
      ))}
    </svg>
  ),
  watchlist: (
    <svg {...svg} aria-hidden="true">
      <path
        d="M80 18l9.8 20 22 3.2-15.9 15.5 3.7 21.9L80 68.2 60.4 78.6l3.7-21.9L48.2 41.2l22-3.2z"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
        fill="var(--bg)"
      />
      <rect x="44" y="94" width="72" height="5" rx="2.5" fill="var(--mute)" />
    </svg>
  ),
  charts: (
    <svg {...svg} aria-hidden="true">
      <path
        d="M16 88l26-22 22 12 28-40 24 18 28-30"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="16" y="102" width="128" height="3" rx="1.5" fill="var(--mute)" />
    </svg>
  ),
};

/** "What's in the app": three blocks, three columns from 720px (handoff 7). */
export function FeaturesSection() {
  return (
    <section
      id="features"
      aria-labelledby="features-heading"
      className="mx-auto w-full max-w-280 scroll-mt-4 px-5 py-12 desk:px-8 desk:py-16"
    >
      <h2 id="features-heading" className="type-marketing-h2">
        {copy.features.heading}
      </h2>
      <ul className="mt-8 grid gap-8 desk:grid-cols-3 desk:gap-6">
        {copy.features.items.map((item) => (
          <li key={item.id}>
            <div className="flex h-42 items-center justify-center rounded-[16px] bg-fill">
              {illustrations[item.id]}
            </div>
            <h3 className="type-section-title mt-5">{item.title}</h3>
            <p className="type-body mt-2 text-mute">{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
