// The backend's live channels (routed in backend/Inbound/asgi.py) and how to read their messages.

export const channels = {
  // A mark changed somewhere: refetch the round.
  season: "anchor/",
  // A panel or an interview comment changed.
  panels: "panelws/",
  // Chat. Room 0 is everyone; otherwise it's a panel's id.
  chat: (room) => `chat/${room}/`,
  // Who is marking which answer of a question, and marks as they're saved.
  marking: (question) => `marking/${question}/`,
};

/**
 * A message on the panels channel.
 * @returns {{ kind: "panel", panel: number } | { kind: "comment" } | { kind: "other" }}
 */
export function readPanelEvent(data) {
  if (data && data.message === "Panel Info Changed") {
    return { kind: "panel", panel: data.panel };
  }
  if (data && data.message === "Comment Changed") return { kind: "comment" };
  return { kind: "other" };
}

/**
 * A message on a question's marking channel. `answer` is a mark row's id, or the whole saved mark.
 * @returns {{ kind: "joined" }
 *   | { kind: "marking", answer: number | null, marker: { username: string, name: string } }
 *   | { kind: "saved", answer: object } | { kind: "other" }}
 */
export function readMarkingEvent(data) {
  const known = ["joined", "marking", "saved"];
  return data && known.includes(data.kind) ? data : { kind: "other" };
}

/**
 * A chat message, as the chat list shows it.
 * @returns {{ message: string, time: string, panel?: number, sender: { name: string, username: string } } | null}
 */
export function readChat(data) {
  try {
    const chat = JSON.parse(data.message);
    return { ...chat, sender: JSON.parse(chat.sender) };
  } catch {
    return null;
  }
}
