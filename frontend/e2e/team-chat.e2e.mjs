import { test, expect } from "@playwright/test";
import { API, USERS, signIn, watchForErrors } from "./helpers.mjs";

test("two people chat live, on a laptop and a phone, and stay at the newest message", async ({ browser }) => {
  const laptop = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const noErrors = [watchForErrors(laptop), watchForErrors(phone)];
  await signIn(laptop, USERS.fourthYear);
  // The phone layout has no sidebar, so signIn's check for the name doesn't fit here.
  await phone.goto(`${API}dev_login/?username=${USERS.secondYear.username}`);
  await laptop.goto("/chat");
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

  for (let i = 1; i <= 12; i++) await send(laptop, `Slot ${i} is done`);
  await expect(phone.getByText("Slot 12 is done")).toBeInViewport();
  await send(phone, "Thanks, calling the next one");
  await expect(laptop.getByText("Thanks, calling the next one")).toBeInViewport();

  // Someone who has scrolled up to read isn't pulled down: a button takes them to the new message.
  const list = phone.getByRole("log", { name: "Messages" });
  const newMessages = phone.getByRole("button", { name: "New messages" });
  const position = () => list.evaluate((el) => el.scrollTop);
  await expect(newMessages).toHaveCount(0);
  await list.hover();
  await phone.mouse.wheel(0, -300);
  await expect(phone.getByText("Thanks, calling the next one")).not.toBeInViewport();
  const before = await position();
  await send(laptop, "Gauri is on her way");
  await expect(newMessages).toBeVisible();
  await expect(phone.getByText("Gauri is on her way")).not.toBeInViewport();
  expect(await position()).toBe(before);
  await newMessages.click();
  await expect(phone.getByText("Gauri is on her way")).toBeInViewport();
  await expect(newMessages).toHaveCount(0);
  // Back at the bottom, it follows new messages again.
  await send(laptop, "She's here");
  await expect(phone.getByText("She's here")).toBeInViewport();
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
