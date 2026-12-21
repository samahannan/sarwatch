import Link from "next/link";
import { Logo } from "@/components/logo";
import { SoonTag } from "@/components/soon-tag";
import { AccountSlot } from "./account-slot";
import { PrimaryNavLink } from "./primary-nav-link";
import { ThemeToggle } from "./theme-toggle";

const navItem = "type-small inline-flex h-8 items-center gap-2 rounded-md px-2";
// The link is a 44px target; the 32px pill is drawn on the inner span.
const navLink = "group inline-flex min-h-11 items-center";
const navPill = `${navItem} text-mute group-hover:bg-fill group-aria-[current=page]:bg-sun group-aria-[current=page]:text-on-panel`;

export function AppBar() {
  // Sticky from `desk`: the split view pins its left section just below this bar (--app-bar-h).
  return (
    <header className="z-30 flex h-(--app-bar-h) items-center gap-2 border-b border-separator bg-bg px-5 desk:sticky desk:top-0 desk:px-8">
      <Link href="/" aria-label="Sarwatch home" className="inline-flex min-h-11 items-center">
        <Logo className="h-7 w-auto" />
      </Link>
      <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 desk:flex">
        <PrimaryNavLink href="/markets" className={navLink}>
          <span className={navPill}>Markets</span>
        </PrimaryNavLink>
        <span className={`${navItem} text-mute`}>
          Portfolio <SoonTag />
        </span>
        <span className={`${navItem} text-mute`}>
          Alerts <SoonTag />
        </span>
      </nav>
      <div className="ml-auto flex items-center gap-1">
        <ThemeToggle />
        <AccountSlot />
      </div>
    </header>
  );
}
