import { expect, type Page, test } from "@playwright/test";

// The split view is the desktop layout (1280px); the phone project is covered by market.spec.ts.
test.skip(({ isMobile }) => isMobile, "desktop split view only");

const rows = (page: Page) => page.getByRole("list", { name: "Stocks" }).getByRole("listitem");
/** The selection button of a row (not its star, which is also a pressed-state button). */
const rowButton = (page: Page, index: number) =>
  rows(page).nth(index).locator("button[aria-pressed]:not([data-testid^='star-'])");
const paneHeading = (page: Page) =>
  page.getByRole("region").getByRole("heading", { level: 2 }).first();

test("selects the first row on load and shows it in the pane", async ({ page }) => {
  await page.goto("/markets");
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");
  await expect(rowButton(page, 0)).toContainText("Apple Inc.");
  await expect(page.getByRole("region", { name: "Apple Inc." })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Apple Inc." })).toBeVisible();
  await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });
  await expect(page.getByRole("link", { name: "Full page" })).toHaveAttribute(
    "href",
    "/markets/AAPL",
  );
  // Embed mode: no trade actions, no Fundamentals.
  await expect(page.getByRole("button", { name: "Buy" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /Fundamentals/ })).toHaveCount(0);
});

test("clicking a row updates the pane and the URL; Full page and back keep the selection", async ({
  page,
}) => {
  await page.goto("/markets");
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");

  const thirdName = (await rowButton(page, 2).locator(".type-body").first().innerText()).trim();
  await rowButton(page, 2).click();
  await expect(rowButton(page, 2)).toHaveAttribute("aria-pressed", "true");
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByRole("heading", { level: 2, name: thirdName })).toBeVisible();
  await expect(page).toHaveURL(/\/markets\?symbol=[A-Z.]+$/);
  const symbol = new URL(page.url()).searchParams.get("symbol");

  await page.getByRole("link", { name: "Full page" }).click();
  await expect(page).toHaveURL(new RegExp(`/markets/${symbol}$`), { timeout: 20_000 });
  await expect(page.getByRole("heading", { level: 1, name: thirdName })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/markets\\?symbol=${symbol}$`));
  await expect(rowButton(page, 2)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("heading", { level: 2, name: thirdName })).toBeVisible();
});

test("a mover tile selects its Stock", async ({ page }) => {
  await page.goto("/markets");
  const tiles = page.getByRole("list", { name: "Top movers today" }).getByRole("button");
  await expect(tiles).toHaveCount(3, { timeout: 15_000 });
  // The tile's name is built from its text, which starts with the Symbol.
  const symbol = (await tiles.first().innerText()).split(/\s/)[0] ?? "";
  await tiles.first().click();
  await expect(page).toHaveURL(new RegExp(`symbol=${symbol.replace(".", "\\.")}$`));
  await expect(paneHeading(page)).toBeVisible();
});

test("the page does not scroll as a whole, only the rows and the pane do", async ({ page }) => {
  await page.goto("/markets");
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");
  // The pane's movers are the last thing to mount; their sr-only text once overflowed the page.
  await expect(
    page.getByRole("list", { name: "Top movers today" }).getByRole("button"),
  ).toHaveCount(3, { timeout: 15_000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight))
    .toBeLessThanOrEqual(0);

  const list = page.getByRole("list", { name: "Stocks" });
  const scroller = list.locator("xpath=..");
  const before = await scroller.evaluate((el) => el.scrollTop);
  await scroller.hover();
  await page.mouse.wheel(0, 600);
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(before);
  // The header stays: the page itself did not move.
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await expect(page.getByRole("searchbox", { name: "Search by symbol or name" })).toBeInViewport();
});

test("at 800px the pane keeps at least 300px and the list switches to stacked figures", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 800 });
  await page.goto("/markets");
  const heading = page.getByRole("region").getByRole("heading", { level: 2 }).first();
  await expect(heading).toBeVisible();
  const pane = page.getByRole("region", { name: "Apple Inc." });
  const paneBox = await pane.boundingBox();
  expect(paneBox?.width ?? 0).toBeGreaterThanOrEqual(300);

  // The list pane is narrower than 460px: no column header, stacked figures.
  const list = page.getByRole("list", { name: "Stocks" });
  const listPane = list.locator("xpath=ancestor::div[contains(@class,'@container')][1]");
  expect((await listPane.boundingBox())?.width ?? 999).toBeLessThan(460);
  await expect(page.getByText("Change %", { exact: true })).toBeHidden();
  const figures = page.getByTestId("figures-AAPL");
  await expect(figures).toHaveCSS("flex-direction", "column");

  // The pane is under 480px wide, so the Today block has two columns.
  expect(paneBox?.width ?? 999).toBeLessThan(480);
  const columns = await page
    .getByRole("heading", { name: "Today" })
    .locator("xpath=following-sibling::dl")
    .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
  expect(columns).toBe(2);
});

test("the server HTML already carries the split-view shell and the first rows", async ({
  page,
}) => {
  const html = await (await page.request.get("/markets")).text();
  // The pane container and the column header are in the markup, not added after hydration.
  expect(html).toContain('aria-label="Selected stock"');
  expect(html).toContain('data-testid="pane-skeleton"');
  expect(html).toContain("Change %");
  // At least the 15 rows of the initial viewport are rendered on the server.
  const rowCount = (html.match(/aria-posinset="\d+"/g) ?? []).length;
  expect(rowCount).toBeGreaterThanOrEqual(15);
  expect(html).toContain("Apple Inc.");
  // Prices only ever come from the Price Feed in the browser, never from the server (ADR-0005).
  // A formatted price ("$1,234.56") is the signal: bare "$1" strings are React's own references.
  const price = /\$\d[\d,]*\.\d{2}/;
  expect(html).not.toMatch(price);
  const detail = await (await page.request.get("/markets/AAPL")).text();
  expect(detail).toContain("Apple Inc.");
  expect(detail).not.toMatch(price);
});

test("no layout shift between the server HTML and the hydrated page", async ({
  browser,
  baseURL,
  page,
}) => {
  const viewport = { width: 1280, height: 800 };
  const measure = (p: Page) =>
    p.evaluate(() => {
      const box = (el: Element | null | undefined) => {
        const r = el?.getBoundingClientRect();
        return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null;
      };
      return {
        left: box(document.querySelector("ul[aria-label='Stocks']")?.closest(".\\@container")),
        row: box(document.querySelector("li[data-index='0']")),
        pane: box(
          document.querySelector(
            "section[aria-label='Selected stock'], section[aria-labelledby='pane-stock-title']",
          ),
        ),
      };
    });

  // Without JavaScript the page is exactly the server HTML, laid out by CSS alone.
  const bare = await browser.newContext({ javaScriptEnabled: false, viewport, baseURL });
  const barePage = await bare.newPage();
  await barePage.goto("/markets");
  const before = await measure(barePage);
  await bare.close();

  await page.setViewportSize(viewport);
  await page.goto("/markets");
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");
  await expect(paneHeading(page)).toBeVisible();
  const after = await measure(page);

  for (const key of ["left", "row", "pane"] as const) {
    expect(before[key], `${key} exists in the server HTML`).not.toBeNull();
    for (const side of ["x", "y", "width", "height"] as const) {
      expect(
        Math.abs((before[key]?.[side] ?? Number.NaN) - (after[key]?.[side] ?? Number.NaN)),
        `${key}.${side}`,
      ).toBeLessThanOrEqual(1);
    }
  }
});

test("the phone-only movers list and indices are not visible at 1280px", async ({ page }) => {
  await page.goto("/markets");
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");
  // Wait for the pane's movers (3 tiles); the phone row has 5 and is hidden by CSS.
  await expect(
    page.getByRole("list", { name: "Top movers today" }).getByRole("button"),
  ).toHaveCount(3, { timeout: 15_000 });
  const visibleLists = await page
    .getByRole("list", { name: "Top movers today" })
    .evaluateAll((els) => els.filter((el) => (el as HTMLElement).offsetParent !== null).length);
  expect(visibleLists).toBe(1);
  await expect(page.getByRole("region", { name: "Indices" })).toHaveCount(1);
});
