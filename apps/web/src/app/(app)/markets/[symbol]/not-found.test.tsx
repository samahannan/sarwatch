import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

let pathname = "/markets/ZZZZ";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import StockNotFound from "./not-found";

describe("stock not-found", () => {
  it("names the requested Symbol and links back to the Market", () => {
    pathname = "/markets/zzzz";
    render(<StockNotFound />);
    expect(screen.getByRole("heading", { name: "We can't find “ZZZZ”" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to markets" })).toHaveAttribute(
      "href",
      "/markets",
    );
  });

  it("falls back to generic copy without a Symbol in the path", () => {
    pathname = "/markets";
    render(<StockNotFound />);
    expect(screen.getByRole("heading", { name: "We can't find that stock" })).toBeInTheDocument();
  });
});
