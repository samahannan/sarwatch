import { expect, type Page, test } from "@playwright/test";
import { FEED_SOCKET_PATTERN } from "../ports";

// From 720px /markets is the split view (rows are buttons that select); on a phone rows are links.
const isDesk = (testInfo: { project: { name: string } }) => testInfo.project.name === "public";
const stockRow = (page: Page, desk: boolean, name: RegExp) =>
  page.getByRole("list", { name: "Stocks" }).getByRole(desk ? "button" : "link", { name });

test("lists the Market with a live count and first rows", async ({ page }, testInfo) => {
  const desk = isDesk(testInfo);
  await page.goto("/markets");
  await expect(page.getByRole("heading", { name: "Markets" })).toBeVisible();
  await expect(page.getByText("100 stocks · Live")).toBeVisible({ timeout: 10_000 });
  const apple = stockRow(page, desk, /Apple Inc\./);
  await expect(apple).toBeVisible();
  if (!desk) await expect(apple).toHaveAttribute("href", "/markets/AAPL");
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

test("search filters, shows an empty state and clears", async ({ page }, testInfo) => {
  const desk = isDesk(testInfo);
  await page.goto("/markets");
  const search = page.getByRole("searchbox", { name: "Search by symbol or name" });
  const apple = stockRow(page, desk, /Apple Inc\./);
  const nvidia = stockRow(page, desk, /NVIDIA/);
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
  await expect(page).toHaveURL(/[?&]sort=gainers/);
  await expect(page.getByRole("button", { name: "Sort: Top gainers" })).toBeVisible();

  // Signed change percent of a row: "+1.16%" in the desktop column, "(+1.16%)" when stacked.
  const changePercents = async (count: number) => {
    const values: number[] = [];
    for (let i = 0; i < count; i++) {
      const text = await rows
        .nth(i)
        .getByTestId(/^figures-/)
        .innerText();
      const match = text.match(/([+-])([\d.,]+)%/);
      if (!match) return [];
      const negative = match[1] === "-";
      values.push((negative ? -1 : 1) * Number(match[2]?.replace(/,/g, "")));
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

  await page.goto("/markets");
  await expect(page.getByText("100 stocks · Live")).toBeVisible({ timeout: 10_000 });
  // Wait for a price so the banner can say when prices were last received; dropping the feed
  // before the first snapshot would show the shorter "Reconnecting…" instead.
  await expect(page.getByTestId("figures-AAPL")).toContainText("$", { timeout: 10_000 });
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

test("shows five top movers and hides them while searching", async ({ page }, testInfo) => {
  test.skip(isDesk(testInfo), "the split view has its own movers (split-view.spec.ts)");
  await page.goto("/markets");
  const movers = page.getByRole("list", { name: "Top movers today" });
  await expect(movers.getByRole("link")).toHaveCount(5, { timeout: 15_000 });
  await expect(movers.getByRole("link").first()).toHaveAccessibleName(
    /^[A-Z.]+ \$[\d,.]+ (up|down) [\d.]+% today$/,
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

test("opening a stock from far down the list lands at the top of the detail page", async ({
  page,
}, testInfo) => {
  test.skip(isDesk(testInfo), "the list scrolls the window on a phone only");
  await page.goto("/markets");
  // Rows are virtualised: scroll first, then click one that is actually rendered mid-list.
  const rows = page.getByRole("list", { name: "Stocks" }).getByRole("link");
  await expect(rows.first()).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 3000));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(3000);
  const row = rows.nth(10);
  await expect(row).toBeVisible();
  await row.click();
  await expect(page).toHaveURL(/\/markets\/[A-Z.]+$/, { timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
});

test("Retry now reconnects once the feed gave up and the outage is over", async ({ page }) => {
  // A fake clock makes the backoff deterministic: advancing it fires the client's retry timers.
  await page.clock.install();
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

  await page.goto("/markets");
  await expect(page.getByTestId("figures-AAPL")).toContainText("$", { timeout: 10_000 });
  const status = page.getByRole("status", { name: "Connection status" });
  await expect(status).toBeEmpty();

  outage = true;
  await Promise.all(open.map((ws) => ws.close()));
  await expect(status).toContainText("Reconnecting…", { timeout: 10_000 });

  // Run the clock past each backoff until the client has used its attempts and gives up.
  await expect(async () => {
    await page.clock.runFor(16_000);
    await expect(status).toContainText("Can't reach the feed.", { timeout: 500 });
  }).toPass({ timeout: 30_000 });

  outage = false;
  await page.getByRole("button", { name: "Retry now" }).click();
  await expect(status).toBeEmpty({ timeout: 10_000 });
  await expect(page.getByRole("button", { name: "Retry now" })).toHaveCount(0);
  await expect(page.getByText("100 stocks · Live")).toBeVisible();
});
