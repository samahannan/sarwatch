import { expect, type Page, test } from "@playwright/test";

/** Adds a skeleton element (the class the Watchlist loading state uses) and reads its sweep band. */
async function sweepBand(page: Page) {
  return page.evaluate(() => {
    const el = document.createElement("div");
    el.className = "skeleton-sweep";
    el.style.cssText = "width:100px;height:20px";
    document.body.append(el);
    const after = getComputedStyle(el, "::after");
    const result = { display: after.display, animationName: after.animationName };
    el.remove();
    return result;
  });
}

test("without a motion preference the logo dot scales in and the skeleton band sweeps", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/markets");
  const dot = page.locator(".logo-dot").first();
  await expect(dot).toBeAttached();
  expect(await dot.evaluate((el) => getComputedStyle(el).animationName)).toBe("logo-dot-in");
  const band = await sweepBand(page);
  expect(band.display).not.toBe("none");
  expect(band.animationName).toBe("skeleton-sweep");
});

test("reduced motion: the logo dot, skeleton sweep and transitions are static, content visible", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/markets");
  await expect(page.getByTestId("figures-AAPL")).toContainText(/\d/, { timeout: 10_000 });

  // Logo dot: no running animation and it sits at its finished (full-size) position.
  const dot = page.locator(".logo-dot").first();
  const dotStyle = await dot.evaluate((el) => {
    const style = getComputedStyle(el);
    return { name: style.animationName, transform: style.transform };
  });
  expect(dotStyle.name).toBe("none");
  expect(["none", "matrix(1, 0, 0, 1, 0, 0)"]).toContain(dotStyle.transform);
  await expect(dot).toBeVisible();

  // Skeleton: the sweep band is hidden, the skeleton itself is still there.
  const band = await sweepBand(page);
  expect(band.display).toBe("none");

  // Nothing animates or transitions anywhere, including on hover.
  await page.getByRole("button", { name: /^Switch to/ }).hover();
  await rowsHover(page);
  const offenders = await page.evaluate(() => {
    const bad: string[] = [];
    const seconds = (value: string) => value.split(",").map((v) => Number.parseFloat(v));
    for (const el of document.querySelectorAll("*")) {
      for (const pseudo of [null, "::before", "::after"]) {
        const s = getComputedStyle(el, pseudo);
        const running = s.animationName !== "none" && s.animationName !== "";
        const slow = seconds(s.transitionDuration).some((d) => d > 0);
        if (running || slow) bad.push(`${el.tagName.toLowerCase()}${pseudo ?? ""}.${el.className}`);
      }
    }
    return bad;
  });
  expect(offenders).toEqual([]);
});

async function rowsHover(page: Page) {
  await page.getByRole("list", { name: "Stocks" }).getByRole("listitem").first().hover();
}

test("reduced motion: the marketing page animates nothing and shows everything", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByTestId("ticker-AAPL").first()).toContainText(/\d/, { timeout: 10_000 });
  await expect(page.getByTestId("mascot")).toBeVisible();
  await expect(page.locator(".mascot-eye").first()).toBeVisible();
  const offenders = await page.evaluate(() => {
    const bad: string[] = [];
    for (const el of document.querySelectorAll("*")) {
      for (const pseudo of [null, "::before", "::after"]) {
        const name = getComputedStyle(el, pseudo).animationName;
        if (name !== "none" && name !== "") bad.push(`${el.tagName.toLowerCase()}.${el.className}`);
      }
    }
    return bad;
  });
  expect(offenders).toEqual([]);
});

test("without a motion preference the logo dot scales in on the marketing page", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const dot = page.locator(".logo-dot").first();
  await expect(dot).toBeAttached();
  expect(await dot.evaluate((el) => getComputedStyle(el).animationName)).toBe("logo-dot-in");
});
