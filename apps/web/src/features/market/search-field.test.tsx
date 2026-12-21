import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SearchField } from "./search-field";

describe("SearchField", () => {
  it("is a labelled search input", () => {
    render(<SearchField value="" onChange={() => {}} onClear={() => {}} />);
    expect(screen.getByRole("searchbox", { name: "Search by symbol or name" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  });

  it("keeps the global outline focus ring (no outline-none override)", () => {
    render(<SearchField value="" onChange={() => {}} onClear={() => {}} />);
    expect(screen.getByRole("searchbox").className).not.toMatch(/outline-none/);
  });

  it("offers a named clear button once there is text", async () => {
    const onClear = vi.fn();
    render(<SearchField value="nv" onChange={() => {}} onClear={onClear} />);
    await userEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(onClear).toHaveBeenCalled();
  });
});
