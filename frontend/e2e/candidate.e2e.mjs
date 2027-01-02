import { expect, test } from "@playwright/test";
import { API, SEASON, signIn, USERS } from "./helpers.mjs";

test("overlapping candidate edits persist without refetching and rejected edits roll back", async ({
  page,
}) => {
  await signIn(page, USERS.fourthYear);
  await page.getByText(SEASON, { exact: true }).first().click();
  await expect(page).toHaveURL(/season\?sid=\d+$/);
  const list =
    API + "candidates/?season=" + new URL(page.url()).searchParams.get("sid");

  const nameCells = page.locator('[role="gridcell"][data-field="name"]');
  await expect(nameCells.nth(1)).toBeVisible();
  const original1 = await nameCells.nth(0).innerText();
  const original2 = await nameCells.nth(1).innerText();
  const id1 = await nameCells.nth(0).locator("..").getAttribute("data-id");
  const id2 = await nameCells.nth(1).locator("..").getAttribute("data-id");
  const cell1 = page.locator(
    `[role="row"][data-id="${id1}"] [role="gridcell"][data-field="name"]`,
  );
  const branch1 = page.locator(
    `[role="row"][data-id="${id1}"] [role="gridcell"][data-field="branch"]`,
  );
  const cell2 = page.locator(
    `[role="row"][data-id="${id2}"] [role="gridcell"][data-field="name"]`,
  );
  const originalBranch1 = await branch1.innerText();
  const editedBranch1 = originalBranch1 === "ECE" ? "CSE" : "ECE";
  const detail1 = API + "candidates/" + id1 + "/";
  const detail2 = API + "candidates/" + id2 + "/";

  let listRequests = 0;
  page.on("request", (request) => {
    if (request.method() === "GET" && request.url() === list) {
      listRequests += 1;
    }
  });

  async function edit(cell, value) {
    await cell.dblclick();
    await cell.locator("input").fill(value);
    await page.keyboard.press("Enter");
  }

  // Overlapping edits on two different rows.
  const releaseFirst = Promise.withResolvers();
  const firstPatch = Promise.withResolvers();
  await page.route(
    detail1,
    async (route) => {
      if (route.request().method() !== "PATCH") {
        await route.continue();
        return;
      }
      firstPatch.resolve();
      await releaseFirst.promise;
      await route.continue();
    },
    { times: 1 },
  );

  const edited1 = original1 + " Edited";
  const edited2 = original2 + " Edited";
  const patch1Done = page.waitForResponse(
    (response) =>
      response.url() === detail1 && response.request().method() === "PATCH",
  );
  await edit(cell1, edited1);
  await firstPatch.promise;

  const patch2Done = page.waitForResponse(
    (response) =>
      response.url() === detail2 && response.request().method() === "PATCH",
  );
  await edit(cell2, edited2);
  expect((await patch2Done).status()).toBe(200);
  await expect(cell2).toHaveText(edited2);

  releaseFirst.resolve();
  expect((await patch1Done).status()).toBe(200);
  await expect(cell1).toHaveText(edited1);
  await expect(cell2).toHaveText(edited2);
  expect(listRequests).toBe(0);

  // Overlapping edits on two different cells of the same row.
  const releaseName = Promise.withResolvers();
  const namePatch = Promise.withResolvers();
  const holdName = async (route) => {
    if (
      route.request().method() === "PATCH" &&
      route.request().postDataJSON()?.name != null
    ) {
      namePatch.resolve();
      await releaseName.promise;
    }
    await route.continue();
  };
  await page.route(detail1, holdName);

  const editedSameRow = original1 + " Again";
  const sameRowNameDone = page.waitForResponse(
    (response) =>
      response.url() === detail1 &&
      response.request().method() === "PATCH" &&
      response.request().postDataJSON()?.name === editedSameRow,
  );
  await edit(cell1, editedSameRow);
  await namePatch.promise;

  const sameRowBranchDone = page.waitForResponse(
    (response) =>
      response.url() === detail1 &&
      response.request().method() === "PATCH" &&
      response.request().postDataJSON()?.branch === editedBranch1,
  );
  await edit(branch1, editedBranch1);
  expect((await sameRowBranchDone).status()).toBe(200);
  await expect(branch1).toHaveText(editedBranch1);

  releaseName.resolve();
  expect((await sameRowNameDone).status()).toBe(200);
  await page.unroute(detail1, holdName);
  await expect(cell1).toHaveText(editedSameRow);
  await expect(branch1).toHaveText(editedBranch1);
  expect(listRequests).toBe(0);

  // Rejected edit rolls back without clobbering the concurrent branch edit.
  await page.route(
    detail1,
    (route) => route.fulfill({ status: 400, json: { name: ["Invalid"] } }),
    { times: 1 },
  );
  await edit(cell1, "Rejected");
  await expect(page.getByRole("alert")).toContainText("Could not save");
  await expect(cell1).toHaveText(editedSameRow);
  await expect(branch1).toHaveText(editedBranch1);

  const restore1 = page.waitForResponse(
    (response) =>
      response.url() === detail1 &&
      response.request().method() === "PATCH" &&
      response.request().postDataJSON()?.name === original1,
  );
  await edit(cell1, original1);
  expect((await restore1).status()).toBe(200);
  const restoreBranch1 = page.waitForResponse(
    (response) =>
      response.url() === detail1 &&
      response.request().method() === "PATCH" &&
      response.request().postDataJSON()?.branch === originalBranch1,
  );
  await edit(branch1, originalBranch1);
  expect((await restoreBranch1).status()).toBe(200);
  const restore2 = page.waitForResponse(
    (response) =>
      response.url() === detail2 && response.request().method() === "PATCH",
  );
  await edit(cell2, original2);
  expect((await restore2).status()).toBe(200);

  await page.goto("/student/" + id1);
  await expect(page.getByText(original1, { exact: true }).first()).toBeVisible();
});
