import { vi } from "vitest";

const WIDTH = 600;
const HEIGHT = 240;

/**
 * Gives Recharts a 600x240 container in jsdom, which has no layout: a ResizeObserver that reports
 * that size on observe, and `getBoundingClientRect` returning it. Without this the chart renders
 * at 0x0 and warns. Call from `beforeEach`; `vi.unstubAllGlobals()` and `restoreAllMocks` undo it.
 */
export function stubChartSize() {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private callback: ResizeObserverCallback) {}
      observe(target: Element) {
        const contentRect = { width: WIDTH, height: HEIGHT } as DOMRectReadOnly;
        this.callback([{ target, contentRect } as ResizeObserverEntry], this as never);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({
    width: WIDTH,
    height: HEIGHT,
    top: 0,
    left: 0,
    right: WIDTH,
    bottom: HEIGHT,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
}
