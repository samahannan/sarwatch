import { expect, test } from "@playwright/test";

// The Market list is static (names ship with the page), so a feed outage must not blank the list:
// names render, prices stay placeholders.
test("the Market list renders names when the feed is down", async ({ page }) => {
  // `GET /stocks` is still served for other clients, but the app must not need it.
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
