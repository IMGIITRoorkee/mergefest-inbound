import { act, renderHook } from "@testing-library/react";
import { vi } from "vitest";
import useSocket from "./useSocket";
import { readChat, readPanelEvent } from "./socketEvents";

class FakeSocket {
  static OPEN = 1;
  static made = [];
  constructor(url) {
    this.url = url;
    this.readyState = FakeSocket.OPEN;
    this.sent = [];
    this.closed = false;
    FakeSocket.made.push(this);
  }
  send(text) {
    this.sent.push(text);
  }
  close() {
    this.closed = true;
  }
}

beforeEach(() => {
  FakeSocket.made = [];
  vi.stubGlobal("WebSocket", FakeSocket);
});

afterEach(() => vi.unstubAllGlobals());

test("opens one socket, passes on each message's data and closes on unmount", () => {
  const onMessage = vi.fn();
  const { result, rerender, unmount } = renderHook(() =>
    useSocket("panelws/", onMessage),
  );
  rerender();
  expect(FakeSocket.made).toHaveLength(1);
  const ws = FakeSocket.made[0];
  expect(ws.url).toMatch(/\/ws\/panelws\/$/);

  act(() =>
    ws.onmessage({
      data: JSON.stringify({
        data: { message: "Panel Info Changed", panel: 3 },
      }),
    }),
  );
  expect(onMessage).toHaveBeenCalledWith({
    message: "Panel Info Changed",
    panel: 3,
  });

  result.current({ message: "hello" });
  expect(ws.sent).toEqual(['{"message":"hello"}']);

  unmount();
  expect(ws.closed).toBe(true);
});

test("a null channel opens nothing", () => {
  renderHook(() => useSocket(null, () => {}));
  expect(FakeSocket.made).toHaveLength(0);
});

test("panel and chat messages are read into plain objects", () => {
  expect(readPanelEvent({ message: "Panel Info Changed", panel: 2 })).toEqual({
    kind: "panel",
    panel: 2,
  });
  expect(readPanelEvent({ message: "Comment Changed" })).toEqual({
    kind: "comment",
  });
  const chat = {
    message: "hi",
    sender: JSON.stringify({ name: "Aarav Sharma" }),
  };
  expect(readChat({ message: JSON.stringify(chat) }).sender.name).toBe(
    "Aarav Sharma",
  );
  expect(readChat({ message: "not json" })).toBeNull();
});
