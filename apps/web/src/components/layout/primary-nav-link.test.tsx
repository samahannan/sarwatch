import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PrimaryNavLink } from "./primary-nav-link";

const pathname = vi.hoisted(() => ({ current: "/markets" }));
vi.mock("next/navigation", () => ({ usePathname: () => pathname.current }));

describe("PrimaryNavLink", () => {
  beforeEach(() => {
    pathname.current = "/markets";
  });

  it("marks the link for the current page with aria-current", () => {
    render(<PrimaryNavLink href="/markets">Markets</PrimaryNavLink>);
    expect(screen.getByRole("link", { name: "Markets" })).toHaveAttribute("aria-current", "page");
  });

  it("does not mark it on another path", () => {
    pathname.current = "/markets/AAPL";
    render(<PrimaryNavLink href="/markets">Markets</PrimaryNavLink>);
    expect(screen.getByRole("link", { name: "Markets" })).not.toHaveAttribute("aria-current");
  });
});
