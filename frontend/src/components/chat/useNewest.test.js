import { act, fireEvent, render, screen } from "@testing-library/react";
import { vi } from "vitest";
import useNewest from "./useNewest";

let resized;
let chat;

// jsdom has no layout, so the test sets the heights. The list shows 100 px of its content.
function List() {
  chat = useNewest();
  return (
    <div ref={chat.list} onScroll={chat.onScroll} data-testid="list">
      <div ref={chat.content} />
      {chat.unread && "New messages"}
    </div>
  );
}

function setup() {
  render(<List />);
  const list = screen.getByTestId("list");
  let height = 0;
  let top = 0;
  Object.defineProperties(list, {
    clientHeight: { value: 100 },
    scrollHeight: { get: () => height },
    scrollTop: {
      get: () => top,
      set: (value) => {
        top = Math.max(0, Math.min(value, height - 100));
      },
    },
  });
  const grow = (to) => {
    height = to;
  };
  grow(500);
  act(() => resized());
  fireEvent.scroll(list);
  return { list, grow };
}

beforeEach(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback) {
        resized = callback;
      }
      observe() {}
      disconnect() {}
    },
  );
});

afterEach(() => vi.unstubAllGlobals());

test("messages that come quickly don't lose the newest one", () => {
  const { list, grow } = setup();
  grow(550);
  act(() => resized());
  // The next message is in the page before the event for that scroll runs.
  grow(600);
  fireEvent.scroll(list);
  act(() => resized());
  expect(list.scrollTop).toBe(500);
});

test("scrolled up, you stay where you are until you go to the newest", () => {
  const { list, grow } = setup();
  list.scrollTop = 200;
  fireEvent.scroll(list);
  grow(550);
  act(() => {
    chat.onArrive();
    resized();
  });
  expect(list.scrollTop).toBe(200);
  expect(screen.getByText("New messages")).toBeInTheDocument();

  act(() => chat.toNewest());
  expect(list.scrollTop).toBe(450);
  expect(screen.queryByText("New messages")).toBeNull();
});
