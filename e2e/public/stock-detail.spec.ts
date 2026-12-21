import { expect, test } from "@playwright/test";

test("opens a stock from the list and switches Periods", async ({ page }) => {
  await page.goto("/markets");
  await page.getByRole("link", { name: /Apple Inc\./ }).click();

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
  await expect(page).toHaveURL(/\/markets$/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Markets" })).toBeVisible();
});
