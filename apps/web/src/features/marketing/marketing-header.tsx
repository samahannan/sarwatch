import Link from "next/link";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import { Logo } from "@/components/logo";
import { copy } from "./copy";
import { PrimaryLink } from "./primary-link";

const anchor = "type-small inline-flex min-h-11 items-center rounded-lg px-3 hover:bg-fill";

/** Marketing header (handoff 7): 56px on phone, 72px from 720px. */
export function MarketingHeader() {
  return (
    <header className="mx-auto flex h-14 w-full max-w-280 items-center gap-2 px-5 desk:h-18 desk:px-8">
      <Link
        href="/"
        aria-label={`${copy.brand} home`}
        className="inline-flex min-h-11 items-center"
      >
        <Logo className="h-7 w-auto" />
      </Link>
      <nav aria-label="Page sections" className="ml-4 hidden items-center gap-1 desk:flex">
        <a href="#features" className={anchor}>
          {copy.header.features}
        </a>
        <a href="#coming-later" className={anchor}>
          {copy.header.comingLater}
        </a>
      </nav>
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle />
        <PrimaryLink className="min-h-11 rounded-full desk:hidden">
          {copy.header.openAppShort}
        </PrimaryLink>
        <PrimaryLink className="hidden min-h-11 rounded-full desk:inline-flex">
          {copy.header.openApp}
        </PrimaryLink>
      </div>
    </header>
  );
}
