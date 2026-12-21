import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ChangeFigure } from "./change-figure";

describe("ChangeFigure", () => {
  it("hides the glyph and speaks the direction", () => {
    render(<ChangeFigure direction="up">2.15</ChangeFigure>);
    const figure = screen.getByText("2.15");
    expect(figure).toHaveClass("text-up");
    expect(figure.querySelector('[aria-hidden="true"]')).toHaveTextContent("▲");
    expect(figure.querySelector(".sr-only")).toHaveTextContent("up");
  });

  it("says down for a falling Change", () => {
    render(<ChangeFigure direction="down">2.15</ChangeFigure>);
    expect(screen.getByText("2.15")).toHaveClass("text-down");
    expect(screen.getByText("down")).toHaveClass("sr-only");
  });

  it("is neutral, mute and unchanged for a flat Change", () => {
    render(<ChangeFigure direction="flat">0.00</ChangeFigure>);
    const figure = screen.getByText("0.00");
    expect(figure).toHaveClass("text-mute");
    expect(figure).not.toHaveClass("text-up");
    expect(figure).not.toHaveClass("text-down");
    expect(screen.getByText("unchanged")).toHaveClass("sr-only");
  });
});
