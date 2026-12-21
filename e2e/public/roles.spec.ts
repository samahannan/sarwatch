import { expect, type Page, test } from "@playwright/test";

const rows = (page: Page) => page.getByRole("list", { name: "Stocks" }).getByRole("listitem");

test.describe("/markets roles and names (handoff 10)", () => {
  test("landmarks, one h1, current page, named lists", async ({ page }) => {
    await page.goto("/markets");
    await expect(page.getByText("100 stocks · Live")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("banner")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    // On a phone the primary nav is hidden, so only desktop shows the current-page marker.
    const markets = page.getByRole("navigation", { name: "Primary" }).getByRole("link", {
      name: "Markets",
    });
    if (await markets.isVisible()) await expect(markets).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("list", { name: "Stocks" })).toBeVisible();
    await expect(page.getByRole("list", { name: "Top movers today" })).toBeVisible();
  });

  test("a phone row's computed name speaks the direction, not the glyph", async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name === "public", "Rows are links on the phone project only.");
    await page.goto("/markets");
    await expect(page.getByTestId("figures-AAPL")).toContainText("$", { timeout: 10_000 });
    // Playwright matches the browser-computed accessible name, so this is what a screen reader gets.
    await expect(
      page.getByRole("link", {
        name: /^Apple Inc\. AAPL \$[\d,.]+ (up|down|unchanged) [\d.]+ \([+-]?[\d.]+%\)$/,
      }),
    ).toHaveCount(1);
  });

  test("rows are links on a phone and aria-pressed buttons on desktop; stars toggle", async ({
    page,
  }, testInfo) => {
    const desk = testInfo.project.name === "public";
    await page.goto("/markets");
    const first = rows(page).first();
    await expect(first).toBeVisible();
    if (desk) {
      await expect(first.getByRole("button", { pressed: true, name: /Apple Inc\./ })).toBeVisible();
      await expect(first.getByRole("link")).toHaveCount(0);
    } else {
      await expect(first.getByRole("link", { name: /Apple Inc\./ })).toHaveAttribute(
        "href",
        "/markets/AAPL",
      );
    }
    // The star is a sibling of the row link/button, never nested inside it.
    const nested = await first.locator("a button, button button, a [role=button]").count();
    expect(nested).toBe(0);
    const star = first.getByRole("button", { name: "Add AAPL to watchlist" });
    await expect(star).toHaveAttribute("aria-pressed", "false");
  });

  test("search, sort menu, tabs and status regions have names", async ({ page }) => {
    await page.goto("/markets");
    await expect(page.getByText("100 stocks · Live")).toBeVisible({ timeout: 10_000 });
    const search = page.getByRole("searchbox", { name: "Search by symbol or name" });
    await search.fill("nvda");
    await expect(page.getByRole("button", { name: "Clear search" })).toBeVisible();
    await search.fill("");

    const tablist = page.getByRole("tablist", { name: "Stocks" });
    const all = tablist.getByRole("tab", { name: "All" });
    await expect(all).toHaveAttribute("aria-selected", "true");
    const controls = await all.getAttribute("aria-controls");
    expect(controls).toBeTruthy();
    await expect(page.locator(`#${controls}`)).toHaveAttribute("role", "tabpanel");
    await expect(page.getByRole("tabpanel")).toHaveAccessibleName("All");

    await page.getByRole("button", { name: /^Sort:/ }).click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("menuitemradio").first()).toBeVisible();
    await page.keyboard.press("Escape");

    await expect(page.getByRole("status", { name: "Connection status" })).toBeAttached();
    // The toast region exists for the star-failure toasts.
    await expect(page.getByRole("region", { name: /Notifications/ })).toBeAttached();
    await expect(page.getByRole("button", { name: /^Switch to/ })).toBeVisible();
  });
});

test.describe("/markets/AAPL roles and names", () => {
  test("one h1, chart image, period tabs, chart type, status and icon buttons", async ({
    page,
  }) => {
    await page.goto("/markets/AAPL");
    await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(
      page.getByRole("img", { name: /^Apple Inc\. share price, today: (up|down) [\d.]+%/ }),
    ).toBeVisible({
      timeout: 10_000,
    });

    const period = page.getByRole("tablist", { name: "Period" });
    await expect(period.getByRole("tab")).toHaveCount(5);
    await expect(period.getByRole("tab", { name: "1D" })).toHaveAttribute("aria-selected", "true");

    // Both chart-type radios are named whether or not the label text is shown (icons only on a phone).
    const group = page.getByRole("radiogroup", { name: "Chart type" });
    await expect(group.getByRole("radio", { name: "Line" })).toBeChecked();
    await expect(group.getByRole("radio", { name: "Candles" })).toBeVisible();
    await expect(group.getByRole("radio", { name: "Line" })).toHaveAttribute("aria-label", "Line");
    await expect(page.getByRole("button", { name: /^Add AAPL to watchlist$/ })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });
});

test.describe("/markets/AAPL chart states", () => {
  test("a failed candles fetch shows an alert with a retry", async ({ page }) => {
    await page.route("**/candles*", (route) => route.fulfill({ status: 500, body: "nope" }));
    await page.goto("/markets/AAPL");
    const alert = page.getByRole("alert").filter({ hasText: "Couldn't load the 1D chart" });
    await expect(alert).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });

  test("the loading status container is always mounted and announces the Period", async ({
    page,
  }) => {
    await page.route("**/candles*", async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.goto("/markets/AAPL");
    // Present (even while empty) before any loading text appears.
    await expect(page.locator("div[role=status].absolute")).toBeAttached();
    await expect(page.getByRole("status").filter({ hasText: /^Loading 1D$/ })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByRole("status").filter({ hasText: /^Loading/ })).toHaveCount(0, {
      timeout: 15_000,
    });
  });
});

test("the not-found page has one h1 and a main landmark", async ({ page }) => {
  await page.goto("/markets/ZZZZ");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("main")).toHaveCount(1);
});
