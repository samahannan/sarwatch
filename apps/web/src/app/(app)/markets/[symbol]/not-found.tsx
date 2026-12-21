"use client";

import { SearchX } from "lucide-react";
import { usePathname } from "next/navigation";
import { EmptyState } from "@/components/empty-state";

/** The requested Symbol, read from the URL (a segment-level not-found cannot read params). */
function requestedSymbol(pathname: string | null): string | null {
  const segment = pathname?.split("/").filter(Boolean)[1];
  if (!segment) return null;
  try {
    return decodeURIComponent(segment).toUpperCase().slice(0, 12);
  } catch {
    return null;
  }
}

export default function StockNotFound() {
  const symbol = requestedSymbol(usePathname());
  return (
    <EmptyState
      icon={SearchX}
      title={symbol ? `We can't find “${symbol}”` : "We can't find that stock"}
      body="Check the symbol, or browse the market to find it."
      action={{ label: "Back to markets", href: "/markets" }}
    />
  );
}
