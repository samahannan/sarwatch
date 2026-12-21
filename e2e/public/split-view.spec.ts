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
  const label = (await tiles.first().getAttribute("aria-label")) ?? "";
  const symbol = label.split(",")[0] ?? "";
  await tiles.first().click();
  await expect(page).toHaveURL(new RegExp(`symbol=${symbol.replace(".", "\\.")}$`));
  await expect(paneHeading(page)).toBeVisible();
});

test("the page does not scroll as a whole, only the rows and the pane do", async ({ page }) => {
  await page.goto("/markets");
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");
  const doc = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
  }));
  expect(doc.scrollHeight).toBeLessThanOrEqual(doc.innerHeight);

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
