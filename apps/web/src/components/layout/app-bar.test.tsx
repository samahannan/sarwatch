import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppBar } from "./app-bar";

vi.mock("next/navigation", () => ({ usePathname: () => "/markets" }));
vi.mock("./account-slot", () => ({ AccountSlot: () => null }));
vi.mock("./theme-toggle", () => ({ ThemeToggle: () => null }));

describe("AppBar", () => {
  it("keeps the Markets link a 44px target with the pill on an inner span", () => {
    render(<AppBar />);
    const link = screen.getByRole("link", { name: "Markets" });
    expect(link).toHaveClass("min-h-11");
    expect(link.firstElementChild).toHaveClass("h-8");
  });
});
