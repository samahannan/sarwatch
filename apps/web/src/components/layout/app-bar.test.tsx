import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppBar } from "./app-bar";

vi.mock("next/navigation", () => ({ usePathname: () => "/markets" }));
vi.mock("./account-slot", () => ({ AccountSlot: () => null }));
vi.mock("./theme-toggle", () => ({ ThemeToggle: () => null }));

describe("AppBar", () => {
  it("links the logo to the marketing page and draws a hairline under the bar", () => {
    render(<AppBar />);
    expect(screen.getByRole("link", { name: "Sarwatch home" })).toHaveAttribute("href", "/");
    expect(screen.getByRole("banner")).toHaveClass("border-b", "border-separator");
  });

  it("keeps the Markets link a 44px target with the pill on an inner span", () => {
    render(<AppBar />);
    const link = screen.getByRole("link", { name: "Markets" });
    expect(link).toHaveClass("min-h-11");
    expect(link.firstElementChild).toHaveClass("h-8");
  });
});
