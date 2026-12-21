import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { CandleShape } from "./candle-shape";

const box = { x: 10, y: 0, width: 8, height: 40 };
const draw = (open: number, close: number) =>
  render(
    <svg aria-hidden="true">
      <CandleShape
        {...box}
        payload={{ ts: 0, open, high: 20, low: 10, close, range: [10, 20], mid: 0 }}
      />
    </svg>,
  ).container;

it("draws a rising candle with the up colour on wick and body", () => {
  const svg = draw(12, 18);
  expect(svg.querySelector("line")).toHaveAttribute("stroke", "var(--up)");
  expect(svg.querySelector("line")).toHaveAttribute("stroke-width", "1");
  expect(svg.querySelector("rect")).toHaveAttribute("fill", "var(--up)");
  expect(svg.querySelector("rect")).toHaveAttribute("rx", "1");
});

it("draws a falling candle with the down colour", () => {
  const svg = draw(18, 12);
  expect(svg.querySelector("line")).toHaveAttribute("stroke", "var(--down)");
  expect(svg.querySelector("rect")).toHaveAttribute("fill", "var(--down)");
});

it("renders nothing without a payload", () => {
  const { container } = render(
    <svg aria-hidden="true">
      <CandleShape {...box} />
    </svg>,
  );
  expect(container.querySelector("g")).toBeNull();
});
