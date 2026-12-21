import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StockHeader } from "./stock-header";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

describe("StockHeader", () => {
  it("shows monogram, name and Symbol as a level-1 heading on the full page", () => {
    render(<StockHeader symbol="AAPL" name="Apple Inc." />);
    expect(screen.getByRole("heading", { level: 1, name: "Apple Inc." })).toBeInTheDocument();
    expect(screen.getByText("AAPL")).toBeInTheDocument();
    expect(screen.getByText("AA")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Full page" })).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("adds the Full page link and the star in embed mode, under a level-2 heading", () => {
    render(<StockHeader symbol="AAPL" name="Apple Inc." embed titleId="t" />);
    const heading = screen.getByRole("heading", { level: 2, name: "Apple Inc." });
    expect(heading).toHaveAttribute("id", "t");
    expect(screen.getByRole("link", { name: "Full page" })).toHaveAttribute(
      "href",
      "/markets/AAPL",
    );
    expect(screen.getByRole("button", { name: "Add AAPL to watchlist" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});
