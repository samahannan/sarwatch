"use client";
// PROTOTYPE — throwaway. Picks a right-pane layout from `?variant=` (A–D) and renders the switcher.
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { StockPane } from "@/features/market/stock-pane";
import { type PaneProps, PaneVariantB, PaneVariantC, PaneVariantD } from "./pane-variants";

const VARIANTS = [
  { key: "A", name: "Current: detail, then indices + 3 scrolling tiles" },
  { key: "B", name: "Movers first (5, no scroll); detail aligned with the rows" },
  { key: "C", name: "Movers as a vertical sidebar beside the detail" },
  { key: "D", name: "Compact header with price; movers strip under it; chart below" },
];

export function PanePrototype(props: PaneProps) {
  const params = useSearchParams();
  const key = params.get("variant")?.toUpperCase() ?? "A";
  const index = Math.max(
    0,
    VARIANTS.findIndex((v) => v.key === key),
  );
  const variant = VARIANTS[index] ?? VARIANTS[0]!;
  const [, force] = useState(0);
  const go = (delta: number) => {
    const next = VARIANTS[(index + delta + VARIANTS.length) % VARIANTS.length] ?? VARIANTS[0]!;
    const url = new URL(window.location.href);
    url.searchParams.set("variant", next.key);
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
  const Pane =
    variant.key === "B"
      ? PaneVariantB
      : variant.key === "C"
        ? PaneVariantC
        : variant.key === "D"
          ? PaneVariantD
          : StockPane;
  return (
    <>
      <Pane {...props} />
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
          aria-label="Previous variant"
          style={{ color: "inherit" }}
        >
          ←
        </button>
        <span>
          PROTOTYPE · {variant.key}{" "}
          <span style={{ opacity: 0.7, fontWeight: 400 }}>— {variant.name}</span>
        </span>
        <button
          type="button"
          onClick={() => go(1)}
          aria-label="Next variant"
          style={{ color: "inherit" }}
        >
          →
        </button>
      </div>
    </>
  );
}
