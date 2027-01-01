import { test, expect } from "@playwright/test";
import { SEASON, USERS, YEAR, signIn, watchForErrors } from "./helpers.mjs";

test("a logged-out visitor is sent to the sign-in page", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("a 4th year signs in and sees every season", async ({ page }) => {
  const noErrors = watchForErrors(page);
  await signIn(page, USERS.fourthYear);
  await expect(page.getByText("4th year, IMG")).toBeVisible();
  for (const season of [`Developer recruitment ${YEAR - 2}`, SEASON, `Designer recruitment ${YEAR}`]) {
    await expect(page.getByText(season, { exact: true }).first()).toBeVisible();
  }
  noErrors();
});
