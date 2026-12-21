import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type EmptyStateAction =
  | { label: string; href: string; onClick?: never }
  | { label: string; onClick: () => void; href?: never };

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  body: string;
  action: EmptyStateAction;
  /** `primary` is the blue (yellow) button; only the page's primary action (Sign in) should use it. */
  variant?: "default" | "primary";
  /** Heading level of the title. Defaults to h1: these pages have no other main heading. */
  titleAs?: "h1" | "h2";
  className?: string;
};

const pillBase = "type-small inline-flex min-h-11 items-center justify-center rounded-md px-6";
const pills = {
  default: `${pillBase} bg-fill text-ink`,
  primary: `${pillBase} bg-blue text-on-blue`,
};

/** Handoff 5.4 empty-state pattern; also used for 404 and error pages. */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  variant = "default",
  titleAs: Title = "h1",
  className,
}: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center px-5 pt-16 text-center", className)}>
      <div className="flex size-16 items-center justify-center rounded-full bg-fill">
        <Icon aria-hidden="true" className="size-6" />
      </div>
      <Title className="type-empty-title mt-5">{title}</Title>
      <p className="type-small mt-2 max-w-70 font-normal text-mute">{body}</p>
      <div className="mt-5">
        {action.href !== undefined ? (
          <Link href={action.href} className={pills[variant]}>
            {action.label}
          </Link>
        ) : (
          <button type="button" onClick={action.onClick} className={pills[variant]}>
            {action.label}
          </button>
        )}
      </div>
    </div>
  );
}
