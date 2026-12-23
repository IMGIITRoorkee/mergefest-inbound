// Turns the chat list (newest first) into what the page shows: oldest first, split into days, and
// within a day, one group for each run of messages from the same person.

// A longer pause than this starts a new group, so its time is shown again.
const GROUP_GAP = 5 * 60 * 1000;

const sameDay = (a, b) => a.toDateString() === b.toDateString();

export function timeLabel(date) {
  return date.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function dayLabel(date, now = new Date()) {
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (sameDay(date, now)) return "Today";
  if (sameDay(date, yesterday)) return "Yesterday";
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    ...(date.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}

/**
 * @returns {{ date: Date, groups: { sender: object, date: Date, messages: string[] }[] }[]}
 */
export default function groupChats(chats) {
  const days = [];
  let last = null;
  for (const chat of [...chats].reverse()) {
    const date = new Date(chat.time);
    let day = days[days.length - 1];
    if (!day || !sameDay(day.date, date)) {
      day = { date, groups: [] };
      days.push(day);
    }
    const group = day.groups[day.groups.length - 1];
    if (
      group &&
      group.sender.username === chat.sender.username &&
      date - last < GROUP_GAP
    ) {
      group.messages.push(chat.message);
    } else {
      day.groups.push({ sender: chat.sender, date, messages: [chat.message] });
    }
    last = date;
  }
  return days;
}
