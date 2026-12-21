import { expect, type Page, test } from "@playwright/test";

const isDesk = (testInfo: { project: { name: string } }) => testInfo.project.name === "public";

/** The strip track's current transform, sampled after a moment of animation. */
async function trackTransform(page: Page) {
  return page.getByTestId("ticker-track").evaluate((el) => getComputedStyle(el).transform);
}

/** After the smooth scroll settles the section sits at the top of the viewport (the header is not sticky). */
async function expectAtTop(page: Page, selector: string) {
  await expect
    .poll(() => page.locator(selector).evaluate((el) => el.getBoundingClientRect().top), {
      timeout: 5000,
    })
    .toBeGreaterThanOrEqual(0);
  await expect
    .poll(() => page.locator(selector).evaluate((el) => el.getBoundingClientRect().top))
    .toBeLessThan(32);
}

test("renders the marketing page with the Market count in the headline", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("100 US stocks");
  await expect(page).toHaveTitle("Sarwatch");
  for (const name of [
    "What's in the app",
    "What isn't here yet",
    "Sarwatch is free and runs in your browser",
  ]) {
    await expect(page.getByRole("heading", { level: 2, name })).toBeVisible();
  }
  await expect(page.getByRole("contentinfo")).toContainText("© 2026 Sarwatch");
});

test("the header button opens the stock list", async ({ page }, testInfo) => {
  await page.goto("/");
  const name = isDesk(testInfo) ? "Open the app" : "Open app";
  await page.getByRole("banner").getByRole("link", { name, exact: true }).click();
  await expect(page).toHaveURL(/\/markets(\?|$)/, { timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Markets" })).toBeVisible();
});

test("the hero button opens the stock list", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("main").getByRole("link", { name: "Open the app" }).first().click();
  await expect(page).toHaveURL(/\/markets(\?|$)/, { timeout: 20_000 });
});

test("the header anchors scroll to their sections on desktop", async ({ page }, testInfo) => {
  test.skip(!isDesk(testInfo), "the anchors show from 720px");
  await page.goto("/");
  await page.getByRole("link", { name: "Features" }).click();
  await expect(page).toHaveURL(/#features$/);
  await expectAtTop(page, "#features");
  await page.getByRole("link", { name: "Coming later" }).click();
  await expect(page).toHaveURL(/#coming-later$/);
  await expectAtTop(page, "#coming-later");
});

test("the anchors are hidden on a phone", async ({ page }, testInfo) => {
  test.skip(isDesk(testInfo), "phone only");
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Features" })).toBeHidden();
});

test("lists five planned items with Soon tags", async ({ page }) => {
  await page.goto("/");
  const items = page.locator("#coming-later li");
  await expect(items).toHaveCount(5);
  await expect(items.getByText("Soon")).toHaveCount(5);
  await expect(items.locator("p")).toHaveCount(10);
  for (const item of await items.all()) {
    await expect(item.locator("p").nth(1)).not.toBeEmpty();
  }
});

test("the ticker strip is hidden from assistive technology and moves", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const strip = page.getByTestId("ticker-strip");
  await expect(strip).toHaveAttribute("aria-hidden", "true");
  await expect(page.getByTestId("mascot")).toHaveAttribute("aria-hidden", "true");
  // Prices arrive through the shared feed client.
  await expect(page.getByTestId("ticker-AAPL").first()).toContainText(/\$\d/, { timeout: 10_000 });
  const first = await trackTransform(page);
  await page.waitForTimeout(1000);
  expect(await trackTransform(page)).not.toBe(first);
});

test("the ticker strip is static under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("ticker-AAPL").first()).toContainText(/\$\d/, { timeout: 10_000 });
  const first = await trackTransform(page);
  await page.waitForTimeout(1000);
  expect(await trackTransform(page)).toBe(first);
  expect(first).toBe("none");
});

test("the mascot animates, and stays visible and still under reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const names = () =>
    page.evaluate(() =>
      [
        ".mascot-body",
        ".mascot-float",
        ".mascot-lean",
        ".mascot-eyes-track",
        ".mascot-eye",
        ".mascot-dot",
        ".mascot-shadow",
        ".mascot-chip",
      ].map((sel) => getComputedStyle(document.querySelector(sel) as Element).animationName),
    );
  expect(await names()).toEqual([
    "mascot-morph",
    "mascot-float",
    "mascot-lean",
    "mascot-look",
    "mascot-blink",
    "mascot-dot",
    "mascot-shadow",
    "mascot-chip",
  ]);
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(new Set(await names())).toEqual(new Set(["none"]));
  for (const sel of [
    ".mascot-body",
    ".mascot-eye",
    ".mascot-dot",
    ".mascot-chip-top",
    ".mascot-chip-bottom",
  ]) {
    await expect(page.locator(sel).first()).toBeVisible();
    expect(
      await page
        .locator(sel)
        .first()
        .evaluate((el) => getComputedStyle(el).opacity),
    ).toBe("1");
  }
});

test("the mascot is 220px wide on desktop and 180px on a phone", async ({ page }, testInfo) => {
  await page.goto("/");
  const stage = await page.locator(".mascot-stage").boundingBox();
  expect(stage?.width).toBe(isDesk(testInfo) ? 220 : 180);
  const panel = await page.getByTestId("mascot").boundingBox();
  expect(panel?.height).toBe(isDesk(testInfo) ? 420 : 320);
});

test("the theme is light by default, even when the OS prefers dark", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ colorScheme: "dark", baseURL });
  const page = await context.newPage();
  for (const path of ["/", "/markets"]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.classList.contains("dark"))).toBe(
      false,
    );
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
      "rgb(249, 249, 249)",
    );
  }
  await context.close();
});

test("smooth scrolling is on for the marketing page only", async ({ page }) => {
  const behavior = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior);
  await page.goto("/");
  expect(await behavior()).toBe("smooth");
  await page.goto("/markets");
  expect(await behavior()).toBe("auto");
});
