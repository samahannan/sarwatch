import { expect, test } from "@playwright/test";

// Signed-out visitors: the app bar offers "Sign in", and so does tapping any star.
test("tapping a star while signed out opens Clerk's sign-in modal", async ({ page }) => {
  await page.goto("/markets");
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible({ timeout: 20_000 });

  await page.getByRole("list", { name: "Stocks" }).getByTestId("star-AAPL").click();
  await expect(page.getByRole("dialog")).toBeVisible({ timeout: 20_000 });
  // The star did not navigate away and is still off.
  await expect(page).toHaveURL(/\/markets/);
  await expect(page.getByRole("list", { name: "Stocks" }).getByTestId("star-AAPL")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});
