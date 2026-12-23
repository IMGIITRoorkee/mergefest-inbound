import groupChats, { dayLabel, timeLabel } from "./groupChats";

const aarav = { name: "Aarav Sharma", username: "23114001" };
const meera = { name: "Meera Iyer", username: "23115002" };
const at = (sender, time, message) => ({ sender, time, message });

test("messages in a row from one person make one group, oldest first", () => {
  const days = groupChats([
    at(meera, "2026-12-22T17:46:00", "Free now"),
    at(aarav, "2026-12-22T17:42:00", "Anyone?"),
    at(aarav, "2026-12-22T17:41:00", "Who is next?"),
  ]);
  expect(days).toHaveLength(1);
  expect(days[0].groups.map((g) => [g.sender.name, g.messages])).toEqual([
    ["Aarav Sharma", ["Who is next?", "Anyone?"]],
    ["Meera Iyer", ["Free now"]],
  ]);
});

test("a long pause or a new day starts a new group", () => {
  const days = groupChats([
    at(aarav, "2026-12-23T00:01:00", "three"),
    at(aarav, "2026-12-22T23:59:00", "two"),
    at(aarav, "2026-12-22T17:41:00", "one"),
  ]);
  expect(days.map((day) => day.groups.map((g) => g.messages))).toEqual([
    [["one"], ["two"]],
    [["three"]],
  ]);
});

test("days and times read the way people say them", () => {
  const now = new Date("2026-01-01T09:00:00");
  expect(dayLabel(new Date("2026-01-01T08:00:00"), now)).toBe("Today");
  expect(dayLabel(new Date("2025-12-31T23:00:00"), now)).toBe("Yesterday");
  expect(dayLabel(new Date("2025-12-22T12:00:00"), now)).toBe("22 Dec 2025");
  expect(timeLabel(new Date("2026-01-01T17:41:00"))).toMatch(/^5:41\spm$/);
});
