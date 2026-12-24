import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import { api } from "../../services/api";
import { buildTheme } from "../../theme";
import { roleName, yearName } from "./roles";
import UsersContent from "./UsersContent";

vi.mock("../../BackendClient", () => ({ default: { request: vi.fn() } }));

const users = [
  {
    username: "1",
    name: "Aarav Sharma",
    year: 4,
    email: "aarav@example.com",
  },
  { username: "2", name: "Meera Iyer", year: null, email: null },
  { username: "3", name: null, year: 2, email: "noname@example.com" },
];

// jsdom has no matchMedia, so this renders the laptop table unless a test adds it.
function renderPage() {
  const store = configureStore({
    reducer: { [api.reducerPath]: api.reducer },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });
  render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <UsersContent />
      </ThemeProvider>
    </Provider>,
  );
}

beforeEach(() => {
  BackendClient.request.mockReset();
  BackendClient.request.mockResolvedValue({ data: users });
});

test("roles follow the year, and an empty year has none", () => {
  expect([1, 2, 3, 4, 5, 6].map(roleName)).toEqual([
    "Webmaster",
    "Project associate",
    "Project leader",
    "Coordinator",
    "Emeritus coordinator",
    "Emeritus coordinator",
  ]);
  expect([1, 2, 3, 4, 5].map(yearName)).toEqual([
    "1st year",
    "2nd year",
    "3rd year",
    "4th year",
    "5th year",
  ]);
  for (const empty of [null, undefined, ""]) {
    expect(roleName(empty)).toBe("—");
    expect(yearName(empty)).toBe("—");
  }
});

test("lists the members that have a name, with their email", async () => {
  renderPage();
  expect(screen.getByText("Loading members…")).toBeInTheDocument();
  expect(await screen.findByText("2 members")).toBeInTheDocument();
  expect(BackendClient.request).toHaveBeenCalledWith(
    expect.objectContaining({ url: "users/" }),
  );
  expect(
    screen.getByRole("link", { name: "aarav@example.com" }),
  ).toHaveAttribute("href", "mailto:aarav@example.com");
  expect(screen.queryByText("noname@example.com")).not.toBeInTheDocument();
  expect(screen.getAllByText("—")).toHaveLength(3); // Meera's year, role and email
});

test("on phones an empty year is a single dash, and emails are left out", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener() {},
    removeEventListener() {},
  }));
  try {
    renderPage();
    expect(await screen.findByText("4th year · Coordinator")).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
    expect(screen.queryByText("— · —")).not.toBeInTheDocument();
    expect(screen.queryByText("aarav@example.com")).not.toBeInTheDocument();
  } finally {
    vi.unstubAllGlobals();
  }
});

test("search ignores case and outer spaces, and says when nothing matches", async () => {
  renderPage();
  await screen.findByText("Aarav Sharma");
  const search = screen.getByLabelText("Search members by name");
  fireEvent.change(search, { target: { value: "  MEERA " } });
  expect(screen.getByText("Meera Iyer")).toBeInTheDocument();
  expect(screen.queryByText("Aarav Sharma")).not.toBeInTheDocument();
  fireEvent.change(search, { target: { value: "   " } });
  expect(screen.getByText("Aarav Sharma")).toBeInTheDocument();
  fireEvent.change(search, { target: { value: "zzz" } });
  expect(screen.getByText("No members match")).toBeInTheDocument();
});

test("a failed load offers a retry", async () => {
  BackendClient.request.mockRejectedValueOnce({ response: { status: 500 } });
  renderPage();
  fireEvent.click(await screen.findByRole("button", { name: "Retry" }));
  expect(screen.getByText("Loading members…")).toBeInTheDocument();
  expect(await screen.findByText("Aarav Sharma")).toBeInTheDocument();
  expect(BackendClient.request).toHaveBeenCalledTimes(2);
});
