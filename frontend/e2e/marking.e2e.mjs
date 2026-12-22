import { test, expect } from "@playwright/test";
import { API, USERS, patch, signIn, watchForErrors } from "./helpers.mjs";

const SEASON = "Developer recruitment 2026";

// Open one of the signed-in user's questions with its first `clear` answers unmarked.
async function openQuestion(page, name, clear) {
  const request = page.context().request;
  const get = async (path) => (await request.get(`${API}${path}`)).json();
  const season = (await get("seasons/")).find((one) => one.name === SEASON);
  const user = USERS.fourthYear.username;
  const questions = await get(`questions/get_questions_by_asignee/${season.id}/${user}/`);
  const question = questions.find((one) => one.question_name === name);
  const { checked, unchecked } = await get(`marks/get_status_by_question/${question.id}/`);
  const answers = [...checked, ...unchecked].sort((a, b) => a.id - b.id);
  for (const answer of answers.slice(0, clear)) {
    await patch(page, `marks/${answer.id}/`, { marks: null, comment: null });
  }
  const restore = async () => {
    for (const { id, marks } of answers.slice(0, clear)) {
      await patch(page, `marks/${id}/`, { marks, comment: null });
    }
  };
  await page.goto(`/assessment?sid=${season.id}&question=${question.id}`);
  await expect(page.getByRole("heading", { name, level: 1 })).toBeVisible();
  return { question, answers, restore };
}

function row(page, answer) {
  return page.getByRole("listitem").filter({ hasText: answer.student.name });
}

// A mark shows before the server has it, so wait for that before reloading.
async function everythingSaved(page) {
  await expect
    .poll(() => page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes("unsaved"))))
    .toEqual([]);
}

test("a question is marked with the keyboard only", async ({ page }) => {
  const noErrors = watchForErrors(page);
  await signIn(page, USERS.fourthYear);
  const { answers, restore } = await openQuestion(page, "Q2 Mess queue", 3);
  try {
    await page.keyboard.type("7");
    await page.keyboard.press("Enter");
    await page.keyboard.type("10");
    await page.keyboard.press("c");
    await page.keyboard.type("Solved it in 5 lines");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Enter");
    await page.keyboard.type("0");
    await page.keyboard.press("Enter");
    await expect(row(page, answers[0])).toContainText("7 / 10");
    await expect(row(page, answers[1])).toContainText("10 / 10");
    await expect(row(page, answers[2])).toContainText("0 / 10");

    // The server has them too.
    await everythingSaved(page);
    await page.reload();
    await expect(row(page, answers[1])).toContainText("10 / 10");
    await row(page, answers[1]).getByRole("button").click();
    await expect(page.getByLabel("Comment for the panel (optional)")).toHaveValue("Solved it in 5 lines");
  } finally {
    await restore();
  }
  noErrors();
});

test("a rubric is marked line by line and adds up to the mark", async ({ page }) => {
  const noErrors = watchForErrors(page);
  await signIn(page, USERS.fourthYear);
  const { answers, restore } = await openQuestion(page, "Q3 Bus timings", 1);
  try {
    // Out of 4, 3 and 3: Enter goes to the next line until every line has a mark.
    for (const marks of ["4", "0", "2"]) {
      await page.keyboard.type(marks);
      await page.keyboard.press("Enter");
    }
    await expect(row(page, answers[0])).toContainText("6 / 10");
    await everythingSaved(page);
    await page.reload();
    await expect(row(page, answers[0])).toContainText("6 / 10");
  } finally {
    await restore();
  }
  noErrors();
});

test("two markers see each other, never land on the same answer, and choose when they collide", async ({
  page,
  browser,
}) => {
  await signIn(page, USERS.fourthYear);
  const { answers, restore } = await openQuestion(page, "Q4 Puzzles", 3);
  const other = await browser.newContext();
  const meera = await other.newPage();
  try {
    await expect(page.getByRole("heading", { name: answers[0].student.name })).toBeVisible();
    await page.waitForTimeout(1500);

    // Meera arrives. Aarav has the first answer, so she gets the second.
    await signIn(meera, { username: "23115002", name: "Meera Iyer" });
    await meera.goto(page.url());
    await expect(meera.getByRole("heading", { name: answers[1].student.name })).toBeVisible();
    await expect(row(page, answers[1]).getByLabel("Meera Iyer is marking this")).toBeVisible();

    // Aarav goes past hers, and she sees his mark without a reload.
    await page.keyboard.type("7");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("heading", { name: answers[2].student.name })).toBeVisible();
    await expect(row(meera, answers[0])).toContainText("7 / 10");

    // Both type on the same answer. The second save asks instead of overwriting.
    await row(page, answers[1]).getByRole("button").click();
    await page.keyboard.type("6");
    await meera.keyboard.type("9");
    await meera.keyboard.press("Enter");
    await expect(page.getByText("Meera Iyer just saved this answer")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Meera Iyer marked this 9/10 while you were on it.")).toBeVisible();
    await page.getByRole("button", { name: "Keep 9" }).click();
    await expect(row(page, answers[1])).toContainText("9 / 10");
    await expect(row(meera, answers[1])).toContainText("9 / 10");
  } finally {
    await other.close();
    await restore();
  }
});
