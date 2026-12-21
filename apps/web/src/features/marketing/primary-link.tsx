import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The page's one primary action: a blue button that opens the stock list. */
export function PrimaryLink({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Link
      href="/markets"
      className={cn(
        "type-small inline-flex items-center justify-center bg-blue px-6 text-on-blue",
        className,
      )}
    >
      {children}
    </Link>
  );
}
