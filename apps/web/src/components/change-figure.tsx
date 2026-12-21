import type { ReactNode } from "react";
import type { Direction } from "@/features/feed";
import { cn } from "@/lib/utils";

const GLYPH: Record<Direction, string> = { up: "▲", down: "▼", flat: "–" };
const WORD: Record<Direction, string> = { up: "up", down: "down", flat: "unchanged" };
/** Text colour of a direction: flat is neutral `mute`, never up or down. */
export const DIRECTION_TEXT: Record<Direction, string> = {
  up: "text-up",
  down: "text-down",
  flat: "text-mute",
};

/** The glyph alone, for decorative (`aria-hidden`) displays that need no spoken direction. */
export function directionGlyph(direction: Direction): string {
  return GLYPH[direction];
}

/**
 * A Change figure with its direction: the glyph is `aria-hidden` and a screen-reader-only
 * "up", "down" or "unchanged" says it instead (screen readers read a bare glyph as "black
 * up-pointing triangle"). The figures follow, in the direction's colour (`mute` when flat).
 */
export function ChangeFigure({
  direction,
  children,
  className,
}: {
  direction: Direction;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums", DIRECTION_TEXT[direction], className)}>
      <span aria-hidden="true">{GLYPH[direction]}</span>{" "}
      <span className="sr-only">{WORD[direction]}</span> {children}
    </span>
  );
}
