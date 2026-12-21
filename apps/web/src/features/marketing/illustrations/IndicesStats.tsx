import type { IllustrationProps } from "./types";

/** Decorative: the item title next to it carries the meaning. */
export function IndicesStats({ size = 96 }: IllustrationProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 112 112"
      className="block shrink-0"
    >
      <path
        d="M58 6C84 8 108 30 104 58 100 86 80 107 54 105 26 103 5 82 8 54 11 28 32 4 58 6Z"
        fill="var(--coral)"
        fillOpacity="0.22"
      />
      <g transform="rotate(-5 56 60)">
        <rect x="24" y="60" width="18" height="34" rx="9" fill="var(--sun)" />
        <rect x="47" y="42" width="18" height="52" rx="9" fill="var(--sky)" />
        <rect x="70" y="24" width="18" height="70" rx="9" fill="var(--coral)" />
      </g>
      <circle cx="33" cy="42" r="5" fill="var(--ink)" />
    </svg>
  );
}
