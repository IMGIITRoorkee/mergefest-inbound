import { expect, test } from "@playwright/test";
import { API, signIn, USERS } from "./helpers.mjs";

test("candidate edits refresh the season list and rejected edits roll back", async ({
  page,
}) => {
  await signIn(page, USERS.fourthYear);
  await page
    .getByText("Developer recruitment 2026", { exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/season\?sid=\d+$/);
  const list =
    API + "candidates/?season=" + new URL(page.url()).searchParams.get("sid");
  const cell = page.locator('[role="gridcell"][data-field="name"]').first();
  await expect(cell).toBeVisible();
  const original = await cell.innerText();
  const id = await cell.locator("..").getAttribute("data-id");
  const detail = API + "candidates/" + id + "/";

  async function edit(name) {
    await cell.dblclick();
    await cell.locator("input").fill(name);
    await page.keyboard.press("Enter");
  }

  const refreshed = page.waitForResponse(list);
  await edit(original + " Edited");
  const candidates = await (await refreshed).json();
  expect(candidates.find((item) => String(item.id) === id).name).toBe(
    original + " Edited",
  );
  await expect(cell).toHaveText(original + " Edited");

  await page.route(
    detail,
    (route) => route.fulfill({ status: 400, json: { name: ["Invalid"] } }),
    { times: 1 },
  );
  await edit("Rejected");
  await expect(page.getByRole("alert")).toContainText("Could not save");
  await expect(cell).toHaveText(original + " Edited");

  const restored = page.waitForResponse(list);
  await edit(original);
  await restored;
  await page.goto("/student/" + id);
  await expect(page.getByText(original, { exact: true }).first()).toBeVisible();
});
