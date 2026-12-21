import type { IllustrationProps } from "./types";

/** Decorative: the item title next to it carries the meaning. */
export function BuyingSelling({ size = 96 }: IllustrationProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 112 112"
      className="block shrink-0"
    >
      <path
        d="M56 7C86 5 107 27 104 57 101 88 80 106 52 104 24 102 6 80 8 52 10 26 28 9 56 7Z"
        fill="var(--sun)"
      />
      <g strokeWidth="6" strokeLinejoin="round">
        <polygon
          points="38,20 56,44 46,44 46,80 30,80 30,44 20,44"
          fill="var(--coral)"
          stroke="var(--coral)"
          transform="rotate(8 38 50)"
        />
        <polygon
          points="68,34 84,34 84,68 94,68 76,92 58,68 68,68"
          fill="var(--sky)"
          stroke="var(--sky)"
          transform="rotate(8 76 62)"
        />
      </g>
    </svg>
  );
}
