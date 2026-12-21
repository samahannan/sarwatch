import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The page's one primary action: a blue button that opens the stock list. */
export function PrimaryLink({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Link
      href="/markets"
      className={cn(
        "inline-flex min-h-11 items-center justify-center rounded-md bg-blue px-6 text-[14px] leading-5 font-semibold text-on-blue",
        className,
      )}
    >
      {children}
    </Link>
  );
}
