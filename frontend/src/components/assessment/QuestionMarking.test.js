import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { ThemeProvider } from "@mui/material";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import { api, useGetAnswersQuery } from "../../services/api";
import { buildTheme } from "../../theme";
import QuestionMarking from "./QuestionMarking";

vi.mock("../../BackendClient", () => ({ default: { request: vi.fn() } }));

const AARAV = { username: "23114001", name: "Aarav Sharma" };
const KABIR = { username: "24113003", name: "Kabir Singh" };

const question = {
  id: 3,
  question_name: "Q1 Reverse words",
  question_text: "Reverse the words.",
  section: { id: 1, round: 1, name: "Programming" },
  asignee: [AARAV, KABIR],
  max_marks: 10,
  rubric: [],
};

function answer(id, name, marks = null) {
  return {
    id,
    student: { id, name },
    marks,
    comment: null,
    marked_by: null,
    marked_at: null,
    rubric_marks: [],
    submission_link: null,
  };
}

// The marking channel: what the page sent, and a way to say what colleagues do.
class FakeSocket {
  static OPEN = 1;
  readyState = 1;
  sent = [];
  constructor() {
    FakeSocket.last = this;
  }
  send(text) {
    this.sent.push(JSON.parse(text));
  }
  close() {}
}
const hear = (data) =>
  act(() => FakeSocket.last.onmessage({ data: JSON.stringify({ data }) }));
const kabirIsOn = (id) => hear({ kind: "marking", answer: id, marker: KABIR });

let patch;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("WebSocket", FakeSocket);
  patch = vi.fn(({ url, data }) => {
    const id = Number(url.split("/")[1]);
    return {
      data: {
        ...answer(id, "", data.marks),
        marked_by: AARAV,
        marked_at: "2026-12-22T10:00:00Z",
      },
    };
  });
  BackendClient.request.mockImplementation(async (request) =>
    request.method === "patch"
      ? patch(request)
      : {
          data: {
            checked: [answer(2, "Harsh Das", 2)],
            unchecked: [answer(1, "Gauri Menon"), answer(3, "Yash Agarwal")],
          },
        },
  );
});

function Page({ question }) {
  const { data } = useGetAnswersQuery(question.id);
  return data ? (
    <QuestionMarking
      question={question}
      roundName="Written test"
      answers={data}
      username={AARAV.username}
    />
  ) : null;
}

async function openPage(props = {}) {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });
  const view = render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <Page question={{ ...question, ...props }} />
      </ThemeProvider>
    </Provider>,
  );
  await screen.findByRole("heading", { name: "Q1 Reverse words" });
  return view;
}

const row = (name) =>
  screen
    .getAllByRole("listitem")
    .find((item) => within(item).queryByText(name));
const isOpen = (name) =>
  expect(screen.getByRole("heading", { name })).toBeInTheDocument();
const serverError = (status, data) =>
  Object.assign(new Error(), { response: { status, data } });

test("a digit and Enter save the mark and open the next unmarked answer", async () => {
  await openPage();
  await userEvent.keyboard("7{Enter}");
  isOpen("Yash Agarwal");
  expect(within(row("Gauri Menon")).getByText("7 / 10")).toBeInTheDocument();
  expect(patch).toHaveBeenCalledWith(
    expect.objectContaining({
      url: "marks/1/",
      data: { marks: 7, expected_marked_at: null },
    }),
  );
  await waitFor(() => expect(localStorage).toHaveLength(0));
});

test("J, K and S move without saving, and Enter with no mark stays", async () => {
  await openPage();
  await userEvent.keyboard("j");
  isOpen("Harsh Das");
  await userEvent.keyboard("k");
  isOpen("Gauri Menon");
  await userEvent.keyboard("s");
  isOpen("Yash Agarwal");
  await userEvent.keyboard("{Enter}");
  isOpen("Yash Agarwal");
  expect(screen.getByText(/Type a mark first/)).toBeInTheDocument();
  expect(patch).not.toHaveBeenCalled();
});

test("typing in the comment never changes the mark", async () => {
  await openPage();
  await userEvent.keyboard("c5 jumps{Escape}6{Enter}");
  expect(patch.mock.calls[0][0].data).toEqual({
    marks: 6,
    comment: "5 jumps",
    expected_marked_at: null,
  });
});

test("Enter walks through the rubric before it saves", async () => {
  await openPage({
    rubric: [
      { id: 8, text: "Works", max_marks: 6 },
      { id: 9, text: "Reads well", max_marks: 4 },
    ],
  });
  await userEvent.keyboard("6{Enter}");
  expect(patch).not.toHaveBeenCalled();
  await userEvent.keyboard("3");
  expect(screen.getByTestId("total")).toHaveTextContent("9 / 10");
  await userEvent.keyboard("{Enter}");
  expect(patch.mock.calls[0][0].data.rubric_marks).toEqual([
    { line: 8, marks: 6 },
    { line: 9, marks: 3 },
  ]);
});

test("a failed save says so and can be retried", async () => {
  patch.mockImplementationOnce(() => Promise.reject(new Error("offline")));
  await openPage();
  await userEvent.keyboard("7{Enter}");
  await userEvent.click(
    await screen.findByRole("button", { name: "Not saved, retry" }),
  );
  await waitFor(() => expect(localStorage).toHaveLength(0));
  expect(within(row("Gauri Menon")).getByText("7 / 10")).toBeInTheDocument();
});

test("a mark that didn't get through is sent again after a reload", async () => {
  patch.mockImplementationOnce(() => Promise.reject(new Error("offline")));
  const { unmount } = await openPage();
  await userEvent.keyboard("7{Enter}");
  await screen.findByRole("button", { name: "Not saved, retry" });
  unmount();

  await openPage();
  await waitFor(() => expect(localStorage).toHaveLength(0));
  expect(patch).toHaveBeenCalledTimes(2);
  expect(patch).toHaveBeenLastCalledWith(
    expect.objectContaining({
      url: "marks/1/",
      data: { marks: 7, expected_marked_at: null },
    }),
  );
  expect(within(row("Gauri Menon")).getByText("7 / 10")).toBeInTheDocument();
});

test("Enter goes past an answer someone else is on, and they can leave it", async () => {
  await openPage();
  kabirIsOn(3);
  expect(
    within(row("Yash Agarwal")).getByLabelText("Kabir Singh is marking this"),
  ).toBeInTheDocument();
  await userEvent.keyboard("7{Enter}");
  isOpen("Gauri Menon");
  expect(
    screen.getByText(/Someone else is on every answer/),
  ).toBeInTheDocument();
  kabirIsOn(null);
  await userEvent.keyboard("s");
  isOpen("Yash Agarwal");
});

test("a newcomer moves off an answer that was already taken, then says where they are", async () => {
  await openPage();
  kabirIsOn(1);
  expect(FakeSocket.last.sent).toEqual([]);
  await screen.findByRole(
    "heading",
    { name: "Yash Agarwal" },
    { timeout: 3000 },
  );
  await waitFor(() =>
    expect(FakeSocket.last.sent.at(-1)).toEqual({ answer: 3 }),
  );
});

test("a colleague's mark shows up, and warns whoever is typing on that answer", async () => {
  await openPage();
  await userEvent.keyboard("6");
  hear({
    kind: "saved",
    answer: {
      id: 1,
      marks: 7,
      comment: null,
      rubric_marks: [],
      marked_by: KABIR,
      marked_at: "2026-12-22T09:59:00Z",
    },
  });
  expect(
    await screen.findByText(/Kabir Singh just saved this answer/),
  ).toBeInTheDocument();
  await userEvent.keyboard("{Enter}");
  // Still sends the version we started from, so the server can refuse it.
  expect(patch.mock.calls[0][0].data).toEqual({
    marks: 6,
    expected_marked_at: null,
  });
});

describe("when Kabir saved it first", () => {
  const saved = {
    ...answer(1, "Gauri Menon", 7),
    marked_by: KABIR,
    marked_at: "2026-12-22T09:59:00Z",
  };

  beforeEach(async () => {
    patch.mockImplementationOnce(() =>
      Promise.reject(serverError(409, { saved })),
    );
    await openPage();
    await userEvent.keyboard("6{Enter}");
    await screen.findByText(/Kabir Singh marked this 7\/10/);
  });

  test("typing on doesn't answer the question by accident", async () => {
    await userEvent.keyboard("5{Enter}");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(patch).toHaveBeenCalledTimes(1);
  });

  test("their mark can be kept", async () => {
    await userEvent.click(screen.getByRole("button", { name: "Keep 7" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(row("Gauri Menon")).getByText("7 / 10")).toBeInTheDocument();
    expect(patch).toHaveBeenCalledTimes(1);
  });

  test("mine can replace it", async () => {
    await userEvent.click(
      screen.getByRole("button", { name: "Save my 6 instead" }),
    );
    expect(patch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: { marks: 6, expected_marked_at: saved.marked_at },
      }),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(row("Gauri Menon")).getByText("6 / 10")).toBeInTheDocument();
  });
});
