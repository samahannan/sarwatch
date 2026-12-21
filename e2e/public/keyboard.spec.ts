import { expect, type Locator, type Page, test } from "@playwright/test";

// The walkthrough is the desktop split view; phone focus order is covered by the same markup.
test.skip(({ isMobile }) => isMobile, "desktop keyboard walkthrough");

const rows = (page: Page) => page.getByRole("list", { name: "Stocks" }).getByRole("listitem");
const rowButton = (page: Page, index: number) =>
  rows(page).nth(index).locator("button[aria-pressed]:not([data-testid^='star-'])");

/** The focused element has a visible `:focus-visible` outline (handoff 10: focus visible everywhere). */
async function expectFocusRing(locator: Locator) {
  const outline = await locator.evaluate((el) => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: Number.parseFloat(style.outlineWidth) };
  });
  expect(outline.style).not.toBe("none");
  expect(outline.width).toBeGreaterThan(0);
}

/** Presses Tab until `target` has focus (it must be reached within `limit` stops), then checks the ring. */
async function tabTo(page: Page, target: Locator, name: string, limit = 12) {
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press("Tab");
    if (await target.evaluate((el) => el === document.activeElement)) {
      await expectFocusRing(target);
      return;
    }
  }
  throw new Error(`Tab never reached ${name} within ${limit} presses`);
}

test("Tab reaches the app bar, search, tabs, sort, first row and its star in order", async ({
  page,
}) => {
  await page.goto("/markets");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: /^Switch to/ })).toBeVisible();
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");

  // Start from the document start so the first Tab lands on the logo.
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const stops: [Locator, string][] = [
    [page.getByRole("link", { name: "Sarwatch home" }), "logo"],
    [
      page.getByRole("navigation", { name: "Primary" }).getByRole("link", { name: "Markets" }),
      "nav",
    ],
    [page.getByRole("button", { name: /^Switch to/ }), "theme toggle"],
    [page.getByRole("button", { name: "Sign in" }), "sign in"],
    [page.getByRole("searchbox", { name: "Search by symbol or name" }), "search"],
    [page.getByRole("tab", { name: "All" }), "tabs"],
    [page.getByRole("button", { name: /^Sort:/ }), "sort"],
    [rowButton(page, 0), "first row"],
    [
      rows(page)
        .first()
        .getByTestId(/^star-/),
      "first star",
    ],
  ];
  for (const [target, name] of stops) await tabTo(page, target, name);
});

test("the sort menu opens with Enter, moves with ArrowDown and closes with Escape", async ({
  page,
}) => {
  await page.goto("/markets");
  const trigger = page.getByRole("button", { name: /^Sort:/ });
  await expect(page.getByTestId("figures-AAPL")).toContainText(/\d/, { timeout: 10_000 });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  const items = menu.getByRole("menuitemradio");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(items.nth(1)).toBeFocused();
  // Menu items show focus as a highlighted background rather than an outline.
  const bg = await items.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).not.toBe("rgba(0, 0, 0, 0)");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("arrow keys move within the tablist and the chart-type radiogroup", async ({ page }) => {
  await page.goto("/markets/AAPL");
  await expect(page.getByTestId("price")).toContainText(/\$\d/, { timeout: 10_000 });

  const period = page.getByRole("tablist", { name: "Period" });
  await period.getByRole("tab", { name: "1D" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(period.getByRole("tab", { name: "1W" })).toHaveAttribute("aria-selected", "true");
  await expect(period.getByRole("tab", { name: "1W" })).toBeFocused();

  const group = page.getByRole("radiogroup", { name: "Chart type" });
  await group.getByRole("radio", { name: "Line" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(group.getByRole("radio", { name: "Candles" })).toBeChecked();
  await expect(group.getByRole("radio", { name: "Candles" })).toBeFocused();
});

test("a focused row stays focused while it is scrolled out of the virtual range and back", async ({
  page,
}) => {
  await page.goto("/markets");
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("figures-AAPL")).toContainText(/\d/, { timeout: 10_000 });

  const row = rowButton(page, 1);
  await row.focus();
  const handle = await row.elementHandle();
  if (!handle) throw new Error("row button not found");
  const isFocusedAndMounted = () =>
    handle.evaluate((el) => el.isConnected && el === document.activeElement);
  expect(await isFocusedAndMounted()).toBe(true);

  // The page scrolls too (the left section is pinned); the row list still scrolls inside it.
  await page.evaluate(() => window.scrollTo(0, 150));
  // Wheel over the list scrolls the desktop scroll container far past the overscan.
  await rows(page).first().hover();
  await page.mouse.wheel(0, 3000);
  await expect
    .poll(() =>
      page
        .getByRole("list", { name: "Stocks" })
        .locator("xpath=..")
        .evaluate((el) => el.scrollTop),
    )
    .toBeGreaterThan(1500);
  await expect(rows(page).first()).not.toHaveAttribute("data-index", "0");
  expect(await isFocusedAndMounted()).toBe(true);

  await page.mouse.wheel(0, -6000);
  await expect(rowButton(page, 0)).toBeVisible();
  expect(await isFocusedAndMounted()).toBe(true);
  await expect(row).toBeFocused();
});

test("Escape closes the sign-in modal", async ({ page }) => {
  test.skip(
    !process.env.E2E_AUTH_CONFIGURED,
    "Needs Clerk's real modal (publishable key, secret key and DATABASE_URL); public-no-auth covers the keyless dialog.",
  );
  await page.goto("/markets");
  await page.getByRole("button", { name: "Sign in" }).click();
  const modal = page.locator(".cl-modalContent, .cl-modalBackdrop").first();
  await expect(modal).toBeVisible({ timeout: 15_000 });
  await page.keyboard.press("Escape");
  await expect(modal).toBeHidden();
});

test("every focusable control in the app bar and the detail controls row is at least 44x44", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/markets");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("radio", { name: "Line" })).toBeVisible({ timeout: 15_000 });

  const groups = [
    page.getByRole("banner").locator("a, button"),
    page.getByRole("radiogroup", { name: "Chart type" }).getByRole("radio"),
    page.getByRole("tablist", { name: "Period" }).getByRole("tab"),
  ];
  for (const group of groups) {
    const count = await group.count();
    expect(count).toBeGreaterThan(0);
    for (let i = 0; i < count; i++) {
      const control = group.nth(i);
      if (!(await control.isVisible())) continue;
      const box = await control.boundingBox();
      const name = await control.evaluate((el) => el.getAttribute("aria-label") ?? el.textContent);
      expect(box?.width ?? 0, `${name} width`).toBeGreaterThanOrEqual(44);
      expect(box?.height ?? 0, `${name} height`).toBeGreaterThanOrEqual(44);
    }
  }
});
