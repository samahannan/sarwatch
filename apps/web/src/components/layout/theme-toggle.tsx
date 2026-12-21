"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const useMounted = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

const buttonClass =
  "inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-fill";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = useMounted();

  // Neutral placeholder until mounted: the server cannot know the stored theme.
  if (!mounted) {
    return <span aria-hidden="true" className="inline-block size-11" />;
  }

  const isDark = resolvedTheme === "dark";
  return (
    <button
      type="button"
      className={buttonClass}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      {isDark ? (
        <Sun aria-hidden="true" className="size-5" />
      ) : (
        <Moon aria-hidden="true" className="size-5" />
      )}
    </button>
  );
}
