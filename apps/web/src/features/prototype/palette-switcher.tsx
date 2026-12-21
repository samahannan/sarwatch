"use client";
// PROTOTYPE — throwaway. Floating bar that swaps the colour tokens of the whole app by `?palette=`.
// Mounted from the root layout in development only; never ships (see layout.tsx guard).

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { BANDS } from "./bands";
import { PALETTES, paletteCss } from "./palettes";

const STYLE_ID = "prototype-palette";

export function PaletteSwitcher() {
  const params = useSearchParams();
  const key = params.get("palette")?.toUpperCase() ?? "A";
  const index = Math.max(
    0,
    PALETTES.findIndex((p) => p.key === key),
  );
  const palette = PALETTES[index] ?? PALETTES[0]!;
  const bandKey = params.get("band") ?? "0";
  const bandIndex = Math.max(
    0,
    BANDS.findIndex((b) => b.key === bandKey),
  );
  const bandDef = BANDS[bandIndex] ?? BANDS[0]!;
  const [, force] = useState(0);

  useEffect(() => {
    let el = document.getElementById(STYLE_ID) as HTMLStyleElement | null;
    if (!el) {
      el = document.createElement("style");
      el.id = STYLE_ID;
      document.body.appendChild(el);
    }
    el.textContent = paletteCss(palette) + bandDef.css;
  }, [palette, bandDef]);

  const setBand = (key: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("band", key);
    window.history.replaceState(null, "", url);
    force((n) => n + 1);
  };

  const go = (delta: number) => {
    const next = PALETTES[(index + delta + PALETTES.length) % PALETTES.length] ?? PALETTES[0]!;
    const url = new URL(window.location.href);
    url.searchParams.set("palette", next.key);
    window.history.replaceState(null, "", url);
    force((n) => n + 1);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "ArrowRight") go(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div
      style={{
        position: "fixed",
        bottom: 16,
        left: "50%",
        transform: "translateX(-50%)",
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        gap: 12,
        padding: "8px 12px",
        borderRadius: 999,
        background: "#111",
        color: "#fff",
        font: "600 13px/1 system-ui, sans-serif",
        boxShadow: "0 8px 24px rgba(0,0,0,.35)",
      }}
    >
      <button
        type="button"
        onClick={() => go(-1)}
        aria-label="Previous palette"
        style={{ color: "inherit" }}
      >
        ←
      </button>
      <span>
        PROTOTYPE · {palette.key} — {palette.name}
        <span style={{ opacity: 0.7, fontWeight: 400 }}> · {palette.note}</span>
      </span>
      <button
        type="button"
        onClick={() => go(1)}
        aria-label="Next palette"
        style={{ color: "inherit" }}
      >
        →
      </button>
    </div>
  );
}
