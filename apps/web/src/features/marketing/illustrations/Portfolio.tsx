import type { IllustrationProps } from "./types";

/** Decorative: the item title next to it carries the meaning. */
export function Portfolio({ size = 96 }: IllustrationProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 112 112"
      className="block shrink-0"
    >
      <path
        d="M52 8C80 4 104 24 105 52 106 82 86 104 58 105 30 106 8 86 7 58 6 32 26 12 52 8Z"
        fill="var(--fill)"
      />
      <g strokeWidth="5" strokeLinejoin="round" transform="rotate(-8 56 56)">
        <path d="M52 62V28A34 34 0 1 0 86 62Z" fill="var(--sky)" stroke="var(--sky)" />
        <path d="M61 53V19A34 34 0 0 1 95 53Z" fill="var(--coral)" stroke="var(--coral)" />
      </g>
      <circle cx="34" cy="76" r="5" fill="var(--sun)" />
    </svg>
  );
}
