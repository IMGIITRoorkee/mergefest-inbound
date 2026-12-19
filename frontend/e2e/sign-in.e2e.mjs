import { test, expect } from "@playwright/test";
import { USERS, signIn, watchForErrors } from "./helpers.mjs";

test("a logged-out visitor is sent to the sign-in page", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login$/);
});

test("a 4th year signs in and sees every season", async ({ page }) => {
  const noErrors = watchForErrors(page);
  await signIn(page, USERS.fourthYear);
  await expect(page.getByText("4th year, IMG")).toBeVisible();
  for (const season of ["Developer recruitment 2024", "Developer recruitment 2026", "Designer recruitment 2026"]) {
    await expect(page.getByText(season, { exact: true }).first()).toBeVisible();
  }
  noErrors();
});
