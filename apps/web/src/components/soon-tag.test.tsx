import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { SoonTag } from "./soon-tag";

it("renders the Soon label", () => {
  render(<SoonTag />);
  expect(screen.getByText("Soon")).toBeInTheDocument();
});
