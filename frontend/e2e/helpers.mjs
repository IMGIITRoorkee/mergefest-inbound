import { expect } from "@playwright/test";
import { BACKEND, FRONTEND } from "./hosts.mjs";

export const API = `${BACKEND}api/`;

// Seeded users (backend/mainapp/management/commands/seed.py).
export const USERS = {
  fourthYear: { username: "23114001", name: "Aarav Sharma" },
  secondYear: { username: "25119005", name: "Rohan Verma" },
};

// The seed names its seasons after the current year, in UTC.
export const YEAR = new Date().getUTCFullYear();
export const SEASON = `Developer recruitment ${YEAR}`;

// Log in through the dev login, as the "Log in" button does when DEV_LOGIN is on.
export async function signIn(page, user) {
  await page.goto(`${API}dev_login/?username=${user.username}`);
  await expect(page).toHaveURL(`${FRONTEND}dashboard`);
  await expect(page.getByText(user.name)).toBeVisible();
}

// Fail the test on any uncaught error in the page, or any API response of 400 or more.
export function watchForErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(`page error: ${error.message}`));
  page.on("response", (response) => {
    if (response.url().startsWith(API) && response.status() >= 400) {
      errors.push(`${response.status()} ${response.request().method()} ${response.url()}`);
    }
  });
  return () => expect(errors).toEqual([]);
}

// Change something through the API as the signed-in user, with the CSRF token the app would send.
export async function patch(page, path, data) {
  const csrf = (await page.context().cookies()).find((cookie) => cookie.name === "csrftoken");
  const response = await page.context().request.patch(`${API}${path}`, {
    data,
    headers: { "X-CSRFToken": csrf.value, Origin: FRONTEND.slice(0, -1), Referer: FRONTEND },
  });
  expect(response.status()).toBe(200);
  return response.json();
}
