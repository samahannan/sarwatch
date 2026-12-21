import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChartTypeToggle } from "./chart-type-toggle";

describe("ChartTypeToggle", () => {
  it("keeps each option a 44px target with the segment drawn on an inner span", () => {
    render(<ChartTypeToggle value="line" onChange={() => {}} />);
    for (const name of ["Line", "Candles"]) {
      const radio = screen.getByRole("radio", { name });
      expect(radio).toHaveClass("min-h-11", "min-w-11");
      expect(radio.firstElementChild).toHaveClass("min-h-9");
    }
  });
});
