import { expect, test } from "@playwright/test";

// The Market list is a static module (names ship with the page), so a feed outage must not blank
// the list: names render, prices stay placeholders. This checks what the browser can see: it never
// requests `/stocks`, and the names render with the WebSocket down. (Playwright cannot observe the
// server's own requests; the static-page test below guards against a server-side fetch.)
test("the Market list renders names when the feed is down", async ({ page }) => {
  // `GET /stocks` is still served for other clients, but the page must not need it.
  let stocksRequests = 0;
  await page.route(/\/stocks$/, (route) => {
    stocksRequests += 1;
    return route.abort();
  });
  await page.routeWebSocket(/localhost:\d+/, (ws) => ws.close());

  await page.goto("/markets");
  await expect(page.getByRole("heading", { name: "Markets" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Stocks" }).getByText("Apple Inc.")).toBeVisible();
  // No prices without a feed: the figures stay placeholders and the caption never says Live.
  await expect(page.getByText(/^100 stocks/)).toBeVisible();
  await expect(page.getByText("100 stocks · Live")).toHaveCount(0);
  await expect(page.getByTestId("figures-AAPL")).not.toContainText("$");
  expect(stocksRequests).toBe(0);
});

// `/markets/[symbol]` is prerendered at build (generateStaticParams). A server-side fetch or a
// dynamic API added to it would make it dynamic, which this catches. Only a production build
// (`next start`, as in CI) serves static cache headers.
test("a Stock page is served as static content", async ({ request }) => {
  test.skip(!process.env.CI, "Static cache headers exist only on a production build (CI=1).");
  const res = await request.get("/markets/AAPL");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toMatch(/s-maxage=\d+/);
});
