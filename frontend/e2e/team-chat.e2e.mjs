import { test, expect } from "@playwright/test";
import { API, USERS, signIn, watchForErrors } from "./helpers.mjs";

test("two people chat live, on a laptop and a phone, and stay at the newest message", async ({ browser }) => {
  const laptop = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const noErrors = [watchForErrors(laptop), watchForErrors(phone)];
  await signIn(laptop, USERS.fourthYear);
  // The phone layout has no sidebar, so signIn's check for the name doesn't fit here.
  await phone.goto(`${API}dev_login/?username=${USERS.secondYear.username}`);
  // Hold the first fetch back: an empty list isn't "no messages" until it's over.
  let release;
  const held = new Promise((resolve) => (release = resolve));
  await laptop.route("**/api/chats/**", async (route) => {
    await held;
    await route.continue();
  });
  await laptop.goto("/chat");
  await expect(laptop.getByText("Loading messages…")).toBeVisible();
  await expect(laptop.getByText("No messages yet")).toHaveCount(0);
  release();
  await phone.goto("/chat");
  // Seeded, so both have loaded; then wait for the live connections.
  for (const page of [laptop, phone]) {
    await expect(page.getByText("IMG lab projector")).toBeVisible();
  }

  const write = (page) => page.getByRole("textbox", { name: "Message everyone in IMG" });
  const send = async (page, text) => {
    await write(page).fill(text);
    // Enter keeps the text until the connection is open.
    await expect(async () => {
      await write(page).press("Enter");
      await expect(write(page)).toHaveValue("", { timeout: 200 });
    }).toPass();
  };

  // The database is shared, and a retry runs on it again, so each run's messages are its own.
  const run = Date.now();
  const text = (message) => `${message} (${run})`;
  for (let i = 1; i <= 12; i++) await send(laptop, text(`Slot ${i} is done`));
  await expect(phone.getByText(text("Slot 12 is done"))).toBeInViewport();
  await send(phone, text("Thanks, calling the next one"));
  await expect(laptop.getByText(text("Thanks, calling the next one"))).toBeInViewport();

  // Someone who has scrolled up to read isn't pulled down: a button takes them to the new message.
  const list = phone.getByRole("log", { name: "Messages" });
  const newMessages = phone.getByRole("button", { name: "New messages" });
  const position = () => list.evaluate((el) => el.scrollTop);
  await expect(newMessages).toHaveCount(0);
  await list.hover();
  await phone.mouse.wheel(0, -300);
  await expect(phone.getByText(text("Thanks, calling the next one"))).not.toBeInViewport();
  // Wait for the wheel's scrolling to finish.
  let before;
  await expect(async () => {
    before = await position();
    await phone.waitForTimeout(100);
    expect(await position()).toBe(before);
  }).toPass();
  await send(laptop, text("Gauri is on her way"));
  await expect(newMessages).toBeVisible();
  await expect(phone.getByText(text("Gauri is on her way"))).not.toBeInViewport();
  expect(await position()).toBe(before);
  await newMessages.click();
  await expect(phone.getByText(text("Gauri is on her way"))).toBeInViewport();
  await expect(newMessages).toHaveCount(0);
  // Back at the bottom, it follows new messages again.
  await send(laptop, text("She's here"));
  await expect(phone.getByText(text("She's here"))).toBeInViewport();
  await expect(newMessages).toHaveCount(0);

  // The box to write in sits above the phone's bottom bar.
  const box = await write(phone).boundingBox();
  const bar = await phone.getByRole("navigation", { name: "Main" }).boundingBox();
  expect(box.y + box.height).toBeLessThan(bar.y);
  // Nothing scrolls sideways, and the page itself doesn't scroll.
  const overflow = await phone.evaluate(() => {
    const el = document.documentElement;
    return [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight];
  });
  expect(overflow).toEqual([0, 0]);
  noErrors.forEach((check) => check());
});
