import type { ReactNode } from "react";
import { MarketingFooter, MarketingHeader } from "@/features/marketing";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    // `data-marketing-page` turns on smooth anchor scrolling for this page only (globals.css).
    <div data-marketing-page className="flex flex-1 flex-col">
      <MarketingHeader />
      <main className="flex-1">{children}</main>
      <MarketingFooter />
    </div>
  );
}
