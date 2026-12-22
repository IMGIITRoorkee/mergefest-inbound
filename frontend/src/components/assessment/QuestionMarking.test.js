import { render, screen, waitFor, within } from "@testing-library/react";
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

let patch;

beforeEach(() => {
  localStorage.clear();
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

test("a failed save says so, survives a reload and can be retried", async () => {
  patch.mockImplementationOnce(() => Promise.reject(new Error("offline")));
  const { unmount } = await openPage();
  await userEvent.keyboard("7{Enter}");
  await screen.findByRole("button", { name: "Not saved, retry" });
  unmount();

  await openPage();
  await userEvent.click(
    await screen.findByRole("button", { name: "Not saved, retry" }),
  );
  await waitFor(() =>
    expect(within(row("Gauri Menon")).getByText("7 / 10")).toBeInTheDocument(),
  );
  expect(patch).toHaveBeenLastCalledWith(
    expect.objectContaining({ data: { marks: 7, expected_marked_at: null } }),
  );
  await waitFor(() => expect(localStorage).toHaveLength(0));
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
