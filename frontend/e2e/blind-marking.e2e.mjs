import { test, expect } from "@playwright/test";
import { API, USERS, patch, signIn, watchForErrors } from "./helpers.mjs";

const SEASON = "Developer recruitment 2026";

test("a 4th year marks the written test without names, then shows them", async ({ page }) => {
  const noErrors = watchForErrors(page);
  await signIn(page, USERS.fourthYear);
  await page.getByText(SEASON, { exact: true }).first().click();
  await expect(page).toHaveURL(/\/season\?sid=\d+$/);
  const sid = new URL(page.url()).searchParams.get("sid");
  const rounds = await (await page.context().request.get(`${API}rounds/?season=${sid}`)).json();
  const written = rounds.find((round) => round.name === "Written test");

  await page.getByRole("tab", { name: "Written test" }).click();
  await expect(page.getByRole("row").filter({ hasText: "Jatin Menon" })).toBeVisible();
  let undo = null;
  try {
    await page.getByRole("button", { name: "Mark without names" }).click();
    await expect(page.getByRole("columnheader", { name: "Code" })).toBeVisible();
    await expect(page.getByRole("gridcell", { name: /^T-\d+$/ }).first()).toBeVisible();
    await expect(page.getByText("Jatin Menon")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Move", exact: true })).toHaveCount(0);

    // Marks typed into the grid are saved without knowing whose they are.
    const cell = page.getByRole("row").nth(2).locator('[data-field]:not([data-field="total_marks"])').last();
    const shown = await cell.textContent();
    const before = shown === "" ? null : Number(shown);
    const saved = page.waitForResponse(
      (response) => response.request().method() === "PATCH" && response.url().includes("/marks/")
    );
    await cell.dblclick();
    await page.keyboard.press("ControlOrMeta+a");
    await page.keyboard.type(String(before + 1));
    await page.keyboard.press("Enter");
    const answer = await (await saved).json();
    undo = () => patch(page, `marks/${answer.id}/`, { marks: before });
    expect(answer.marks).toBe(before + 1);

    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download code list" }).click();
    expect((await download).suggestedFilename()).toBe("Written test codes.csv");

    await page.getByRole("button", { name: "Show names" }).click();
    await expect(page.getByRole("row").filter({ hasText: "Jatin Menon" })).toBeVisible();
  } finally {
    // The other tests share this database.
    if (undo) await undo();
    await patch(page, `rounds/${written.id}/`, { blind_marking: false });
  }
  noErrors();
});
