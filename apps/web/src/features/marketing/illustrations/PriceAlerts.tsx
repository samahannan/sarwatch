import type { IllustrationProps } from "./types";

/** Decorative: the item title next to it carries the meaning. */
export function PriceAlerts({ size = 96 }: IllustrationProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 112 112"
      className="block shrink-0"
    >
      <path
        d="M60 8C88 10 106 34 102 62 98 90 74 108 48 103 22 98 6 74 10 48 14 24 34 6 60 8Z"
        fill="var(--sky)"
        fillOpacity="0.3"
      />
      <g transform="rotate(14 56 58)">
        <circle cx="56" cy="90" r="8" fill="var(--coral)" />
        <path
          d="M36 76V54a20 20 0 0 1 40 0V76l8 9H28Z"
          fill="var(--sun)"
          stroke="var(--sun)"
          strokeWidth="6"
          strokeLinejoin="round"
        />
        <circle cx="56" cy="29" r="5" fill="var(--coral)" />
      </g>
      <g fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round">
        <path d="M91 34q7 9 6 20" />
        <path d="M20 44q-5 9 -2 19" />
      </g>
    </svg>
  );
}
