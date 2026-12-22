import { expect, test } from "@playwright/test";

// The app with no Clerk or database keys (see the `public-no-auth` project): browsing works, and
// every sign-in entry point explains how to turn sign-in on.

test("the Market list renders and prices arrive", async ({ page }) => {
  await page.goto("/markets");
  await expect(page.getByRole("heading", { name: "Markets" })).toBeVisible();
  await expect(page.getByText("100 stocks · Live")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("list", { name: "Stocks" })).toContainText("Apple Inc.");
  await expect(page.getByTestId("figures-AAPL")).toContainText(/\d/, { timeout: 10_000 });
});

test("the marketing page and a Stock page render", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("100 US stocks");
  await page.goto("/markets/AAPL");
  await expect(page.getByRole("heading", { name: "Apple Inc." })).toBeVisible();
});

test("Sign in opens the explanation, which closes with Escape and returns focus", async ({
  page,
}) => {
  await page.goto("/markets");
  const signIn = page.getByRole("button", { name: "Sign in" });
  await expect(signIn).toBeVisible({ timeout: 20_000 });
  await signIn.click();

  const dialog = page.getByRole("dialog", { name: "Add the API keys to enable sign-in" });
  await expect(dialog).toBeVisible();
  for (const name of ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY", "DATABASE_URL"]) {
    await expect(dialog).toContainText(name);
  }
  await expect(dialog.getByRole("link", { name: /README/ })).toHaveAttribute("href", /README|#/);

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(signIn).toBeFocused();
});

test("a star click opens the same explanation and the star stays off", async ({ page }) => {
  await page.goto("/markets");
  const star = page.getByRole("list", { name: "Stocks" }).getByTestId("star-AAPL");
  await star.click();
  await expect(
    page.getByRole("dialog", { name: "Add the API keys to enable sign-in" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Got it" }).click();
  await expect(star).toHaveAttribute("aria-pressed", "false");
  await expect(page).toHaveURL(/\/markets/);
});

test("the Watchlist tab's Sign in opens the explanation", async ({ page }) => {
  await page.goto("/markets?tab=watchlist");
  await expect(page.getByRole("heading", { name: "Sign in to see your watchlist" })).toBeVisible({
    timeout: 20_000,
  });
  await page.getByRole("button", { name: "Sign in" }).last().click();
  await expect(
    page.getByRole("dialog", { name: "Add the API keys to enable sign-in" }),
  ).toBeVisible();
});

test("the Watchlist API answers 503 auth_not_configured", async ({ request }) => {
  for (const [method, url] of [
    ["GET", "/api/watchlist"],
    ["PUT", "/api/watchlist/AAPL"],
    ["DELETE", "/api/watchlist/AAPL"],
  ] as const) {
    const res = await request.fetch(url, { method });
    expect(res.status(), `${method} ${url}`).toBe(503);
    expect(await res.json()).toEqual({ code: "auth_not_configured" });
  }
});
