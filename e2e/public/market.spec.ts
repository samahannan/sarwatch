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
  await expect(
    page.getByRole("list", { name: "Stocks" }).getByRole("listitem").first(),
  ).toHaveAttribute("aria-setsize", "100");

  await search.fill("zzzz");
  await expect(page.getByRole("heading", { name: /No match/ })).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).first().click();
  await expect(apple).toBeVisible();
});

test("sort menu ranks the list by gain", async ({ page }) => {
  await page.goto("/markets");
  const rows = page.getByRole("list", { name: "Stocks" }).getByRole("listitem");
  await expect(page.getByText("100 stocks · Live")).toBeVisible({ timeout: 10_000 });
  await expect(page.getByTestId("figures-AAPL")).toContainText(/\d/, { timeout: 10_000 });
  const firstSymbol = () => rows.first().locator(".type-caption").first().innerText();
  const before = await firstSymbol();

  await page.getByRole("button", { name: /^Sort:/ }).click();
  await page.getByRole("menuitemradio", { name: "Top gainers" }).click();
  await expect(page).toHaveURL(/\?sort=gainers/);
  await expect(page.getByRole("button", { name: "Sort: Top gainers" })).toBeVisible();

  // Signed change percent of a row: the glyph carries the direction, the figures are unsigned.
  const changePercents = async (count: number) => {
    const values: number[] = [];
    for (let i = 0; i < count; i++) {
      const text = await rows
        .nth(i)
        .getByTestId(/^figures-/)
        .innerText();
      const match = text.match(/([▲▼])[^(]*\(([\d.,]+)%\)/);
      if (!match) return [];
      values.push((match[1] === "▼" ? -1 : 1) * Number(match[2]?.replace(/,/g, "")));
    }
    return values;
  };
  // Ranking follows the live prices on a 3 s throttle, so poll for a settled, ordered state.
  await expect
    .poll(
      async () => {
        const [a = 0, b = 0, c = 0] = await changePercents(3);
        return (await firstSymbol()) !== before && a >= b && b >= c;
      },
      { timeout: 15_000, intervals: [500] },
    )
    .toBe(true);
  expect((await changePercents(1))[0]).toBeGreaterThan(0);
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

test("shows five top movers and hides them while searching", async ({ page }) => {
  await page.goto("/markets");
  const movers = page.getByRole("list", { name: "Top movers today" });
  await expect(movers.getByRole("link")).toHaveCount(5, { timeout: 15_000 });
  await expect(movers.getByRole("link").first()).toHaveAccessibleName(
    /^[A-Z.]+, \$[\d,.]+, (up|down) [\d.]+% today$/,
  );

  await page.getByRole("searchbox", { name: "Search by symbol or name" }).fill("nvda");
  await expect(movers).toHaveCount(0);
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(movers.getByRole("link")).toHaveCount(5);
});

test("the movers row scrolls horizontally on a phone", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "public-mobile", "phone layout only");
  await page.goto("/markets");
  const movers = page.getByRole("list", { name: "Top movers today" });
  await expect(movers.getByRole("link")).toHaveCount(5, { timeout: 15_000 });
  const { scrollWidth, clientWidth } = await movers.evaluate((el) => ({
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(scrollWidth).toBeGreaterThan(clientWidth);
});
