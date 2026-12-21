import type { ReactNode } from "react";
import { AppBar } from "./app-bar";

/** App chrome: the app bar, the page, and the not-investment-advice footer. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <AppBar />
      <main className="flex-1 pt-4 desk:has-[[data-split-view]]:flex desk:has-[[data-split-view]]:min-h-0 desk:has-[[data-split-view]]:flex-col">
        {children}
      </main>
      <footer className="type-caption px-5 py-6 text-mute desk:px-8">
        Prices are simulated. Nothing here is real market data or investment advice.
      </footer>
    </>
  );
}
