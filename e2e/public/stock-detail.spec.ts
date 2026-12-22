import { expect, test } from "@playwright/test";
import { FEED_SOCKET_PATTERN } from "../ports";

test("opens a stock from the list and switches Periods", async ({ page }, testInfo) => {
  await page.goto("/markets");
  if (testInfo.project.name === "public") {
    // Split view: a row selects, and "Full page" opens the detail route.
    await page
      .getByRole("list", { name: "Stocks" })
      .getByRole("button", { name: /Apple Inc\./ })
      .click();
    await page.getByRole("link", { name: "Full page" }).click();
  } else {
    await page.getByRole("link", { name: /Apple Inc\./ }).click();
  }

  await expect(page).toHaveURL(/\/markets\/AAPL$/, { timeout: 20_000 });
  await expect(page).toHaveTitle("AAPL · Sarwatch");
  await expect(page.getByRole("heading", { name: "Apple Inc." })).toBeVisible();
  await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });
  await expect(page.getByRole("link", { name: "‹ Markets" })).toHaveAttribute("href", "/markets");

  const tablist = page.getByRole("tablist", { name: "Period" });
  await expect(tablist).toBeVisible();
  const chart = page.getByRole("img", { name: /Apple Inc\. share price, today/ });
  await expect(chart).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "Today" })).toBeVisible();

  await tablist.getByRole("tab", { name: "1W" }).click();
  await expect(tablist.getByRole("tab", { name: "1W" })).toHaveAttribute("aria-selected", "true");
  await expect(tablist.getByRole("tab", { name: "1D" })).toHaveAttribute("aria-selected", "false");
  await expect(page.getByRole("img", { name: /share price, past week/ })).toBeVisible({
    timeout: 10_000,
  });
});

test("a direct visit to an unknown Symbol shows the not-found state", async ({ page }) => {
  await page.goto("/markets/ZZZZ");
  await expect(page.getByRole("heading", { name: "We can't find “ZZZZ”" })).toBeVisible();

  await page.getByRole("link", { name: "Back to markets" }).click();
  await expect(page).toHaveURL(/\/markets(\?|$)/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Markets" })).toBeVisible();
});

test("toggles the chart between Line and Candles, and trading actions are disabled", async ({
  page,
}) => {
  await page.goto("/markets/AAPL");
  await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });
  await expect(page.getByRole("img", { name: /Apple Inc\. share price, today/ })).toBeVisible({
    timeout: 10_000,
  });

  await page.getByRole("radio", { name: "Candles" }).click();
  await expect(page.getByRole("img", { name: /candlestick chart$/ })).toBeVisible();
  await expect(page.getByTestId("candle").first()).toBeVisible();

  await page.getByRole("radio", { name: "Line" }).click();
  await expect(page.getByRole("img", { name: /candlestick/ })).toHaveCount(0);
  await expect(page.getByRole("img", { name: /Apple Inc\. share price, today/ })).toBeVisible();

  await expect(page.getByRole("button", { name: "Buy" })).toBeDisabled();
  await expect(page.getByRole("heading", { name: /Fundamentals/ })).toBeVisible();
});

test("press-and-drag on the chart shows the tooltip on touch", async ({
  page,
  hasTouch,
  browserName,
}) => {
  test.skip(!hasTouch || browserName !== "chromium", "touch input needs a touch Chromium project");
  await page.goto("/markets/AAPL");
  await page.getByRole("tab", { name: "1W" }).click();
  await page.getByRole("radio", { name: "Candles" }).click();
  const chart = page.getByRole("img", { name: /past week.*candlestick chart$/ });
  await expect(chart).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("candle").first()).toBeVisible();
  await expect(chart.locator('[data-slot="chart"]')).toHaveCSS("touch-action", "pan-y");

  const box = await chart.locator('[data-slot="chart"]').boundingBox();
  if (!box) throw new Error("chart has no box");
  const cdp = await page.context().newCDPSession(page);
  const at = (fx: number) => [{ x: box.x + box.width * fx, y: box.y + box.height / 2, id: 1 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: at(0.5) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: at(0.6) });
  await expect(page.getByText(/^O \d.* · H \d.* · L \d.* · C \d/)).toBeVisible();
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
});

test("clicking the chart does not draw a focus outline", async ({ page }) => {
  // 1W, not the default 1D: the 1D chart only fills up as the UTC day goes on, so before about
  // noon UTC its centre is empty and a click there focuses nothing.
  await page.goto("/markets/AAPL?period=1W");
  const chart = page.getByRole("img", { name: /share price/ });
  await expect(chart).toBeVisible({ timeout: 20_000 });
  const box = await chart.boundingBox();
  if (!box) throw new Error("chart has no box");
  // Only the line and the fill under it take focus, and the line moves with the clock. Click just
  // above the 30px time axis: the value scale's padding keeps the line higher than that.
  await page.mouse.click(box.x + box.width / 2, box.y + box.height - 36);
  // Focus must have landed inside the chart, otherwise `activeElement` is <body> and the
  // outline check would pass whether or not the fix is there.
  const { inChart, outline } = await page.evaluate(() => {
    const el = document.activeElement as Element;
    return {
      inChart: el !== document.body && !!el.closest('[role="img"]'),
      outline: getComputedStyle(el).outlineStyle,
    };
  });
  expect(inChart).toBe(true);
  expect(outline).toBe("none");
});

test("the Period and chart type live in the URL", async ({ page }) => {
  await page.goto("/markets/AAPL?period=1W&type=candles");
  const tablist = page.getByRole("tablist", { name: "Period" });
  await expect(tablist.getByRole("tab", { name: "1W" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("radio", { name: "Candles" })).toBeChecked();
  await expect(page.getByRole("img", { name: /past week.*candlestick chart$/ })).toBeVisible({
    timeout: 10_000,
  });
  await expect(page.getByTestId("candle").first()).toBeVisible();

  // Switching rewrites the URL in place (no new history entry), dropping defaults.
  const historyLength = await page.evaluate(() => window.history.length);
  await tablist.getByRole("tab", { name: "1M" }).click();
  await expect(page).toHaveURL(/\/markets\/AAPL\?period=1M&type=candles$/);
  await page.getByRole("radio", { name: "Line" }).click();
  await expect(page).toHaveURL(/\/markets\/AAPL\?period=1M$/);
  await tablist.getByRole("tab", { name: "1D" }).click();
  await expect(page).toHaveURL(/\/markets\/AAPL$/);
  expect(await page.evaluate(() => window.history.length)).toBe(historyLength);

  // An invalid value falls back to the default.
  await page.goto("/markets/AAPL?period=9Z&type=bars");
  await expect(tablist.getByRole("tab", { name: "1D" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("radio", { name: "Line" })).toBeChecked();
});

test("the detail page shows the reconnecting banner with Retry now when the socket drops", async ({
  page,
}) => {
  let outage = false;
  const open: { close: () => Promise<void> }[] = [];
  await page.routeWebSocket(FEED_SOCKET_PATTERN, (ws) => {
    if (outage) {
      void ws.close();
      return;
    }
    const server = ws.connectToServer();
    ws.onMessage((m) => server.send(m));
    server.onMessage((m) => ws.send(m));
    open.push(ws);
  });
  await page.goto("/markets/AAPL");
  await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });
  const status = page.getByRole("status", { name: "Connection status" });
  await expect(status).toBeEmpty();

  outage = true;
  await Promise.all(open.map((ws) => ws.close()));
  await expect(status).toContainText("Reconnecting…", { timeout: 10_000 });
  await expect(page.getByRole("button", { name: "Retry now" })).toBeVisible();

  // Clicking is covered deterministically in market.spec.ts; here the client recovers by itself.
  outage = false;
  await expect(status).toBeEmpty({ timeout: 30_000 });
});
