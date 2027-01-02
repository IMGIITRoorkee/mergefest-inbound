import { configureStore } from "@reduxjs/toolkit";
import { ThemeProvider } from "@mui/material";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import theme from "../../features/themeSlice";
import { api } from "../../services/api";
import { buildTheme } from "../../theme";
import SectionCard from "./SectionCard";

vi.mock("../../BackendClient", () => ({ default: { request: vi.fn() } }));

function makeStore() {
  return configureStore({
    reducer: { theme, [api.reducerPath]: api.reducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(api.middleware),
  });
}

test("SectionCard keeps typed marks when sectionData reloads in the background", () => {
  const store = makeStore();

  const { rerender } = render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <SectionCard
          sectionData={{
            id: 5,
            marks: 10,
            comment: "Initial",
            section: { name: "DSA" },
          }}
        />
      </ThemeProvider>
    </Provider>,
  );

  const marksInput = screen.getByLabelText("marks");
  const commentInput = screen.getByLabelText("Comment");
  expect(marksInput).toHaveValue("10");
  expect(commentInput).toHaveValue("Initial");

  fireEvent.change(marksInput, { target: { value: "18" } });
  expect(marksInput).toHaveValue("18");

  rerender(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <SectionCard
          sectionData={{
            id: 5,
            marks: 12,
            comment: "Updated from server",
            section: { name: "DSA" },
          }}
        />
      </ThemeProvider>
    </Provider>,
  );

  expect(marksInput).toHaveValue("18");
  expect(commentInput).toHaveValue("Updated from server");
});

test("SectionCard keeps text typed while a save is in flight", async () => {
  const store = makeStore();
  let resolveSave;
  BackendClient.request.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        resolveSave = resolve;
      }),
  );

  render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <SectionCard
          sectionData={{
            id: 5,
            marks: 10,
            comment: "Initial",
            section: { name: "DSA" },
          }}
        />
      </ThemeProvider>
    </Provider>,
  );

  const marksInput = screen.getByLabelText("marks");
  fireEvent.change(marksInput, { target: { value: "15" } });
  fireEvent.click(screen.getByRole("button", { name: /evaluate/i }));

  await waitFor(() => expect(BackendClient.request).toHaveBeenCalledTimes(1));

  // User continues typing while the save request is still pending.
  fireEvent.change(marksInput, { target: { value: "19" } });
  resolveSave({ data: { id: 5, marks: 15, comment: "Initial" } });

  await waitFor(() => expect(marksInput).toHaveValue("19"));
});

test("SectionCard shows an error alert when saving fails", async () => {
  const store = makeStore();
  BackendClient.request.mockRejectedValueOnce({
    response: { status: 400, data: { detail: "Invalid marks" } },
  });

  render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <SectionCard
          sectionData={{
            id: 5,
            marks: 10,
            comment: "Initial",
            section: { name: "DSA" },
          }}
        />
      </ThemeProvider>
    </Provider>,
  );

  fireEvent.click(screen.getByRole("button", { name: /evaluate/i }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Invalid marks");
});

test("SectionCard shows a colleague's update after saving marks", async () => {
  const store = makeStore();
  BackendClient.request.mockResolvedValueOnce({
    data: { id: 5, marks: 15, comment: "Initial" },
  });

  const { rerender } = render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <SectionCard
          sectionData={{
            id: 5,
            marks: 10,
            comment: "Initial",
            section: { name: "DSA" },
          }}
        />
      </ThemeProvider>
    </Provider>,
  );

  const marksInput = screen.getByLabelText("marks");
  fireEvent.change(marksInput, { target: { value: "15" } });
  fireEvent.click(screen.getByRole("button", { name: /evaluate/i }));

  await waitFor(() => expect(BackendClient.request).toHaveBeenCalledTimes(1));

  rerender(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <SectionCard
          sectionData={{
            id: 5,
            marks: 20,
            comment: "Colleague update",
            section: { name: "DSA" },
          }}
        />
      </ThemeProvider>
    </Provider>,
  );

  expect(marksInput).toHaveValue("20");
  expect(screen.getByLabelText("Comment")).toHaveValue("Colleague update");
});
