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

const moverRows = (page: Page) =>
  page.getByRole("list", { name: "Top movers today" }).getByRole("button");
const leftSection = (page: Page) =>
  page
    .getByRole("list", { name: "Stocks" })
    .locator("xpath=ancestor::div[contains(@class,'@container')][1]");

test("a mover row selects its Stock", async ({ page }) => {
  await page.goto("/markets");
  await expect(moverRows(page)).toHaveCount(5, { timeout: 15_000 });
  // The row's name is built from its text, which starts with the Symbol.
  const symbol = (await moverRows(page).nth(1).innerText()).split(/\s/)[0] ?? "";
  await moverRows(page).nth(1).click();
  await expect(page).toHaveURL(new RegExp(`symbol=${symbol.replace(".", "\\.")}$`));
  await expect(paneHeading(page)).toBeVisible();
});

test("the page scrolls while the left section stays pinned and its rows scroll inside it", async ({
  page,
}) => {
  // A short window: the pane is taller than the pinned section, so the page has room to scroll.
  await page.setViewportSize({ width: 1280, height: 560 });
  await page.goto("/markets");
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");
  await expect(moverRows(page)).toHaveCount(5, { timeout: 15_000 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight))
    .toBeGreaterThan(0);

  const left = leftSection(page);
  const top0 = (await left.boundingBox())?.y ?? Number.NaN;
  await page.mouse.move(900, 300);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  // Pinned: the left section sits at the same offset, just below the 64px app bar.
  const top1 = (await left.boundingBox())?.y ?? Number.NaN;
  expect(top1).toBe(64);
  expect(top0).toBe(64); // it was already at the app bar's edge before the page scrolled
  await expect(page.getByRole("searchbox", { name: "Search by symbol or name" })).toBeInViewport();

  // Its row list still scrolls on its own, with the page already scrolled.
  const scroller = page.getByRole("list", { name: "Stocks" }).locator("xpath=..");
  const before = await scroller.evaluate((el) => el.scrollTop);
  const pageY = await page.evaluate(() => window.scrollY);
  await scroller.hover();
  await page.mouse.wheel(0, 600);
  await expect.poll(() => scroller.evaluate((el) => el.scrollTop)).toBeGreaterThan(before);
  expect(await page.evaluate(() => window.scrollY)).toBe(pageY);
  // Rows keep their ARIA position while virtualised.
  const posinset = await rows(page).first().getAttribute("aria-posinset");
  expect(Number(posinset)).toBeGreaterThan(1);
});

for (const height of [800, 560]) {
  test(`the left section stays pinned at the end of the page (1280x${height})`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height });
    await page.goto("/markets");
    await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");
    await expect(moverRows(page)).toHaveCount(5, { timeout: 15_000 });
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect
      .poll(() =>
        page.evaluate(
          () => window.scrollY >= document.documentElement.scrollHeight - window.innerHeight - 1,
        ),
      )
      .toBe(true);
    // Even at the very end the section is just below the 64px app bar, its title in full view.
    expect((await leftSection(page).boundingBox())?.y).toBe(64);
    const heading = page.getByRole("heading", { level: 1, name: "Markets" });
    await expect(heading).toBeInViewport({ ratio: 1 });
    expect((await heading.boundingBox())?.y).toBeGreaterThanOrEqual(64);
  });
}

test("the pane has no scrollbar of its own and shows the movers list beside the detail", async ({
  page,
}) => {
  await page.goto("/markets");
  await expect(moverRows(page)).toHaveCount(5, { timeout: 15_000 });
  const pane = page.getByRole("region", { name: "Apple Inc." });
  const overflows = await pane.evaluate((el) => {
    const scrolls = (e: Element) => {
      const s = getComputedStyle(e);
      return /(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight;
    };
    return [el, ...el.querySelectorAll("*")].filter(scrolls).length;
  });
  expect(overflows).toBe(0);
  expect(await pane.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(0);
  // Sidebar beside the detail: the movers sit to the right of the stock heading.
  const heading = (await paneHeading(page).boundingBox())?.x ?? 0;
  const movers = (await moverRows(page).first().boundingBox())?.x ?? 0;
  expect(movers).toBeGreaterThan(heading + 200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test("the Watchlist tab hides the sidebar", async ({ page }) => {
  await page.goto("/markets?tab=watchlist");
  await expect(page.getByRole("tab", { name: /Watchlist/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByRole("list", { name: "Top movers today" })).toHaveCount(0);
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

  // The sidebar drops under the detail.
  await expect(moverRows(page)).toHaveCount(5, { timeout: 15_000 });
  const detailY = (await heading.boundingBox())?.y ?? 0;
  const moversBox = await moverRows(page).first().boundingBox();
  expect(moversBox?.y ?? 0).toBeGreaterThan(detailY + 200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test("the server HTML already shows the view the URL asks for", async ({ page }) => {
  const html = await (await page.request.get("/markets?tab=watchlist&sort=gainers")).text();
  const tabs = [...html.matchAll(/<button[^>]*role="tab"[^>]*>[\s\S]*?<\/button>/g)].map(
    (m) => m[0],
  );
  const selected = tabs.filter((t) => t.includes('aria-selected="true"'));
  expect(selected).toHaveLength(1);
  expect(selected[0]).toContain("Watchlist");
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

test("no layout shift between the server HTML and the hydrated page, also for a deep link", async ({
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

  // The default view and a deep link: the server HTML already shows the view the URL asks for.
  for (const url of ["/markets", "/markets?symbol=MSFT"]) {
    // With the app's scripts blocked the page is exactly the server HTML, laid out by CSS alone. Only
    // the inline scripts run: they are what swaps the streamed page in for loading.tsx's skeleton,
    // so a context with JavaScript off would measure the skeleton instead.
    const bare = await browser.newContext({ viewport, baseURL });
    const barePage = await bare.newPage();
    await barePage.route(/\/_next\/static\/.*\.js/, (route) => route.abort());
    await barePage.goto(url);
    // The inline swap of the streamed page can land just after `load`.
    await expect(barePage.getByRole("list", { name: "Stocks" })).toBeVisible();
    const before = await measure(barePage);
    await bare.close();

    await page.setViewportSize(viewport);
    await page.goto(url);
    if (!url.includes("symbol=")) {
      await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");
    }
    await expect(paneHeading(page)).toBeVisible();
    const after = await measure(page);

    // The pane is in normal flow, so its height follows its content (skeleton vs live detail); the
    // pinned left section and the first row keep their exact boxes.
    for (const key of ["left", "row", "pane"] as const) {
      expect(before[key], `${key} exists in the server HTML`).not.toBeNull();
      for (const side of ["x", "y", "width", "height"] as const) {
        if (key === "pane" && side === "height") continue;
        expect(
          Math.abs((before[key]?.[side] ?? Number.NaN) - (after[key]?.[side] ?? Number.NaN)),
          `${key}.${side}`,
        ).toBeLessThanOrEqual(1);
      }
    }
  }
});

test("the phone-only movers list is not visible at 1280px", async ({ page }) => {
  await page.goto("/markets");
  await expect(rowButton(page, 0)).toHaveAttribute("aria-pressed", "true");
  // Wait for the pane's movers; the phone row is hidden by CSS and not mounted on a desktop.
  await expect(moverRows(page)).toHaveCount(5, { timeout: 15_000 });
  const visibleLists = await page
    .getByRole("list", { name: "Top movers today" })
    .evaluateAll((els) => els.filter((el) => (el as HTMLElement).offsetParent !== null).length);
  expect(visibleLists).toBe(1);
});

test("app pages pad scroll targets below the sticky app bar; the marketing page does not", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "public", "desktop-only");
  await page.goto("/markets/AAPL");
  const padding = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop);
  const bar = await page.getByRole("banner").boundingBox();
  expect(await padding()).toBe(`${Math.round(bar?.height ?? 0)}px`);
  await page.goto("/");
  expect(await padding()).toBe("auto");
});
