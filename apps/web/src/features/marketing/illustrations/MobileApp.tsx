import type { IllustrationProps } from "./types";

/** Decorative: the item title next to it carries the meaning. */
export function MobileApp({ size = 96 }: IllustrationProps) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 112 112"
      className="block shrink-0"
    >
      <path
        d="M54 7C83 6 106 28 104 57 102 87 79 106 52 104 25 102 6 79 8 52 10 26 28 8 54 7Z"
        fill="var(--sun)"
        fillOpacity="0.5"
      />
      <g transform="rotate(-6 56 56)">
        <rect
          x="34"
          y="14"
          width="44"
          height="82"
          rx="12"
          fill="var(--fill)"
          stroke="var(--ink)"
          strokeWidth="5"
          strokeLinejoin="round"
        />
        <g fill="none" stroke="var(--ink)" strokeWidth="3" strokeLinecap="round">
          <path d="M49 38V72" />
          <path d="M63 30V60" />
        </g>
        <rect x="44" y="46" width="10" height="18" rx="5" fill="var(--sky)" />
        <rect x="58" y="38" width="10" height="16" rx="5" fill="var(--coral)" />
        <circle cx="56" cy="86" r="3" fill="var(--ink)" />
      </g>
    </svg>
  );
}
