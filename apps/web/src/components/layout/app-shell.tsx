import type { ReactNode } from "react";
import { AppBar } from "./app-bar";

/** App chrome: the app bar, the page, and the not-investment-advice footer. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <>
      <AppBar />
      <main className="flex flex-1 flex-col pt-4">{children}</main>
      <footer // desk:h-16 is part of --footer-h (globals.css): the split view sizes its left section by it.
        className="type-caption px-5 py-6 text-mute desk:h-16 desk:px-8"
      >
        Prices are simulated. Nothing here is real market data or investment advice.
      </footer>
    </>
  );
}
