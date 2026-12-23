import { test, expect } from "@playwright/test";
import { API, USERS, patch, signIn, watchForErrors } from "./helpers.mjs";

// Seeded data: in Developer recruitment 2026, Jatin Menon has 30 in the written test.
const SEASON = "Developer recruitment 2026";

async function openSeason(page) {
  await page.goto("/dashboard");
  await page.getByText(SEASON, { exact: true }).first().click();
  await expect(page).toHaveURL(/\/season\?sid=\d+$/);
}

function totalOf(page, name) {
  return page.getByRole("row").filter({ hasText: name }).locator('[data-field="total_marks"] > div > span');
}

test("a 4th year sees candidates' CGs and the written test's totals", async ({ page }) => {
  const noErrors = watchForErrors(page);
  await signIn(page, USERS.fourthYear);
  await openSeason(page);
  await expect(page.getByRole("columnheader", { name: "CG" })).toBeVisible();

  await page.getByRole("tab", { name: "Written test" }).click();
  await expect(page.getByRole("columnheader", { name: /^Total\b/ })).toBeVisible();
  await expect(totalOf(page, "Jatin Menon")).toHaveText("30");
  noErrors();
});

test("a 2nd year sees no CGs and no marks", async ({ page }) => {
  await signIn(page, USERS.secondYear);
  await openSeason(page);
  await expect(page.getByRole("row").filter({ hasText: "Aditi Saxena" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "CG" })).toHaveCount(0);

  await page.getByRole("tab", { name: "Written test" }).click();
  await expect(page.getByText("No rows")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: /^Total\b/ })).toHaveCount(0);
});

test("a changed mark reaches an open page without a reload", async ({ page }) => {
  const noErrors = watchForErrors(page);
  await signIn(page, USERS.fourthYear);
  await openSeason(page);
  await page.getByRole("tab", { name: "Written test" }).click();
  const total = totalOf(page, "Jatin Menon");
  await expect(total).toHaveText("30");

  // Find one of Jatin Menon's marked answers in the written test.
  const request = page.context().request;
  const sid = new URL(page.url()).searchParams.get("sid");
  const rounds = await (await request.get(`${API}rounds/?season=${sid}`)).json();
  const written = rounds.find((round) => round.name === "Written test");
  const table = await (
    await request.get(
      `${API}round_candidates/get_marks_by_round/${written.id}/?percent=100&filter-field=total_marks`
    )
  ).json();
  const jatin = table.find((row) => row.student_name === "Jatin Menon");
  const question = Object.keys(jatin).find((key) => /^\d+$/.test(key) && jatin[key] !== null);
  const [answer] = await (
    await request.get(`${API}marks/?student=${jatin.student_id}&question=${question}`)
  ).json();

  try {
    await patch(page, `marks/${answer.id}/`, { marks: answer.marks + 3 });
    // The backend recalculates the total and tells open pages over the websocket.
    await expect(total).toHaveText("33");
  } finally {
    await patch(page, `marks/${answer.id}/`, { marks: answer.marks });
  }
  noErrors();
});

test("mobile keeps names and checkboxes aligned while the scores scroll", async ({
  page,
}) => {
  await signIn(page, USERS.fourthYear);
  await openSeason(page);
  await page.getByRole("tab", { name: "Written test" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(totalOf(page, "Jatin Menon")).toHaveText("30");
  const grid = page.locator(".MuiDataGrid-root");
  const position = (field) =>
    grid
      .locator('[data-field="' + field + '"]')
      .evaluateAll((cells) =>
        cells.slice(0, 2).map((cell) => cell.getBoundingClientRect().x),
      );
  const before = await position("student_name");
  const check = await position("__check__");
  const total = await position("total_marks");
  await grid
    .locator(".MuiDataGrid-virtualScroller")
    .evaluate((el) => (el.scrollLeft = 500));
  await expect
    .poll(async () => (await position("total_marks"))[1])
    .toBeLessThan(total[1]);
  expect(await position("student_name")).toEqual(before);
  expect(await position("__check__")).toEqual(check);
  expect(before[0]).toBe(before[1]);
  expect(before[0]).toBeGreaterThan(check[0]);

  // Nothing scrolled past is drawn over the two sticky columns, or cut off beside them.
  const leaks = await grid.evaluate((root) => {
    const cells = (field) => [...root.querySelectorAll(`[data-field="${field}"]`)];
    const found = [];
    for (const name of cells("student_name").slice(0, 4)) {
      const box = name.getBoundingClientRect();
      const left = cells("__check__")[0].getBoundingClientRect().left;
      for (let x = left + 1; x < box.right - 1; x += 2) {
        const top = document.elementsFromPoint(x, box.top + box.height / 2)[0];
        const field = top?.closest("[data-field]")?.dataset.field;
        if (!["__check__", "student_name"].includes(field)) found.push([x, field]);
      }
    }
    const edge = cells("student_name")[1].getBoundingClientRect().right;
    for (const cell of root.querySelectorAll('.score[role="gridcell"]')) {
      const { left, right } = cell.getBoundingClientRect();
      if (left < edge - 1 && right > edge + 1) found.push([left, cell.dataset.field]);
    }
    return found;
  });
  expect(leaks).toEqual([]);
});

test("mobile selection bar stays on one line", async ({ page }) => {
  await signIn(page, USERS.fourthYear);
  await openSeason(page);
  await page.getByRole("tab", { name: "Written test" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("checkbox", { name: "Select row" }).first().click();
  const middles = [];
  for (const part of [
    page.getByText("1 selected"),
    page.getByRole("button", { name: /Tech interview$/ }),
    page.getByRole("button", { name: "More actions" }),
    page.getByRole("button", { name: "Clear the selection" }),
  ]) {
    const box = await part.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    middles.push(box.y + box.height / 2);
  }
  expect(Math.max(...middles) - Math.min(...middles)).toBeLessThan(4);
});

test("apply a cut, change sort order and move only new candidates", async ({
  page,
}) => {
  const noErrors = watchForErrors(page);
  await signIn(page, USERS.fourthYear);
  await openSeason(page);
  await page.getByRole("tab", { name: "Written test" }).click();
  await page.getByRole("button", { name: "Shortlist", exact: true }).click();
  await page.getByRole("spinbutton", { name: "Percent" }).fill("50");
  await page.getByText("Apply cut").click();
  await expect(page.getByText(/Top 50% by Total · 15 in/)).toBeVisible();
  await page.getByRole("button", { name: "Go to next page" }).click();
  await expect(page.locator(".boundary")).toHaveCount(1);
  await page.getByRole("columnheader", { name: /^Candidate/ }).click();
  await expect(page.locator(".boundary")).toHaveCount(0);
  await page.getByText("Select shortlist").click();
  await expect(page.getByText("15 selected")).toBeVisible();
  await page.getByRole("button", { name: "Move 3 to Tech interview" }).click();
  await expect(
    page.getByRole("tab", { name: /Tech interview\s*15/ }),
  ).toBeVisible();
  await expect(page.getByText("15 selected")).toHaveCount(0);
  noErrors();
});

test("mobile editing distinguishes an unmarked answer from zero", async ({
  page,
}) => {
  const noErrors = watchForErrors(page);
  await signIn(page, USERS.fourthYear);
  await openSeason(page);
  await page.getByRole("tab", { name: "Written test" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  const row = page.getByRole("row").filter({ hasText: "Ira Yadav" });
  const cell = row.locator('[data-field^="q"]').first();
  const original = await cell.innerText();
  const edit = async (value) => {
    await cell.dblclick();
    const input = cell.locator("input");
    await input.fill(value);
    const saved = page.waitForResponse(
      (r) => r.request().method() === "PATCH" && r.url().includes("/marks/"),
    );
    await input.press("Enter");
    expect((await saved).status()).toBe(200);
    await expect(cell).toHaveText(value || "Not marked");
  };
  await edit("");
  await expect(page.getByText(/1 answer not marked/)).toBeVisible();
  await edit("0");
  await expect(page.getByText(/0 answers not marked/)).toBeVisible();
  await edit(original);
  noErrors();
});

test("mobile arrow navigation keeps the focused mark clear of sticky names", async ({ page }) => {
  await signIn(page, USERS.fourthYear);
  await openSeason(page);
  await page.getByRole("tab", { name: "Written test" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await totalOf(page, "Jatin Menon").click();
  const focused = page.locator(".MuiDataGrid-cell:focus");
  const name = page.locator(
    '.MuiDataGrid-row:focus-within [data-field="student_name"]',
  );
  for (let i = 0; i < 8; i++) await page.keyboard.press("ArrowRight");
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press("ArrowLeft");
    await expect
      .poll(async () => {
        const cell = await focused.boundingBox();
        const sticky = await name.boundingBox();
        return cell.x - sticky.x - sticky.width;
      })
      .toBeGreaterThanOrEqual(0);
  }
  await expect(focused).toHaveAttribute("data-field", "total_marks");
});
