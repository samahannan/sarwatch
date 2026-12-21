import Link from "next/link";
import { Logo } from "@/components/logo";
import { SoonTag } from "@/components/soon-tag";
import { AccountSlot } from "./account-slot";
import { PrimaryNavLink } from "./primary-nav-link";
import { ThemeToggle } from "./theme-toggle";

const navItem = "type-small inline-flex h-8 items-center gap-2 rounded-md px-2";

export function AppBar() {
  return (
    <header className="flex h-14 items-center gap-2 px-5 desk:h-16 desk:px-8">
      <Link
        href="/markets"
        aria-label="Sarwatch home"
        className="inline-flex min-h-11 items-center"
      >
        <Logo className="h-7 w-auto" />
      </Link>
      <nav aria-label="Primary" className="ml-4 hidden items-center gap-1 desk:flex">
        <PrimaryNavLink
          href="/markets"
          className={`${navItem} text-mute hover:bg-fill aria-[current=page]:bg-sun aria-[current=page]:text-on-panel`}
        >
          Markets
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
