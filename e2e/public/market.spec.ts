import { expect, test } from "@playwright/test";

test("lists the Market with a live count and first rows", async ({ page }) => {
  await page.goto("/markets");
  await expect(page.getByRole("heading", { name: "Markets" })).toBeVisible();
  await expect(page.getByText("100 stocks · Live")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("link", { name: /Apple Inc\./ })).toHaveAttribute(
    "href",
    "/markets/AAPL",
  );
});

test("a price appears and then changes", async ({ page }) => {
  await page.goto("/markets");
  const figures = page.getByTestId("figures-AAPL");
  await expect(figures).toContainText(/\d/, { timeout: 10_000 });
  const first = await figures.innerText();
  await expect
    .poll(async () => figures.innerText(), { timeout: 20_000, intervals: [500] })
    .not.toBe(first);
});

test("search filters, shows an empty state and clears", async ({ page }) => {
  await page.goto("/markets");
  const search = page.getByRole("searchbox", { name: "Search by symbol or name" });
  const apple = page.getByRole("link", { name: /Apple Inc\./ });
  const nvidia = page.getByRole("link", { name: /NVIDIA/ });
  await expect(apple).toBeVisible();

  await search.fill("nvda");
  await expect(nvidia).toBeVisible();
  await expect(apple).toHaveCount(0);

  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(apple).toBeVisible();
  // The list is virtualised, so NVIDIA is not mounted; the full set is back when setsize is 100.
  await expect(page.getByRole("listitem").first()).toHaveAttribute("aria-setsize", "100");

  await search.fill("zzzz");
  await expect(page.getByRole("heading", { name: /No match/ })).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).first().click();
  await expect(apple).toBeVisible();
});

test("sort menu reorders the list by gain", async ({ page }) => {
  await page.goto("/markets");
  const links = page.getByRole("list", { name: "Stocks" }).getByRole("link");
  await expect(page.getByTestId("figures-AAPL")).toContainText(/\d/, { timeout: 10_000 });
  const before = await links.first().innerText();

  await page.getByRole("button", { name: /^Sort:/ }).click();
  await page.getByRole("menuitemradio", { name: "Top gainers" }).click();

  await expect(page).toHaveURL(/\?sort=gainers/);
  await expect(page.getByRole("button", { name: "Sort: Top gainers" })).toBeVisible();
  await expect(links.first()).toContainText("▲");
  expect(await links.first().innerText()).not.toBe(before);
});

test("shows the reconnecting banner when the feed drops, then clears it", async ({ page }) => {
  // Simulate a feed outage without controlling the real server: proxy the page's WebSocket to
  // the real feed, then on demand close the live socket and refuse new ones. Lifting the
  // outage lets the client's own reconnect reach the real server.
  let outage = false;
  const open: { close: () => Promise<void> }[] = [];
  await page.routeWebSocket(/localhost:4100/, (ws) => {
    if (outage) {
      void ws.close();
      return;
    }
    const server = ws.connectToServer();
    ws.onMessage((m) => server.send(m));
    server.onMessage((m) => ws.send(m));
    open.push(ws);
  });

  await page.goto("/markets");
  await expect(page.getByText("100 stocks · Live")).toBeVisible({ timeout: 10_000 });
  const status = page.getByRole("status", { name: "Connection status" });
  await expect(status).toBeEmpty();

  outage = true;
  await Promise.all(open.map((ws) => ws.close()));
  await expect(status).toContainText("Reconnecting…", { timeout: 10_000 });
  await expect(page.getByText("100 stocks · Offline")).toBeVisible();

  outage = false;
  await expect(status).toBeEmpty({ timeout: 30_000 });
  await expect(page.getByText("100 stocks · Live")).toBeVisible();
});
