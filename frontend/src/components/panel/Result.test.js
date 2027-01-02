import { configureStore } from "@reduxjs/toolkit";
import { ThemeProvider } from "@mui/material";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import panelModal, { setRound, setStudent } from "../../features/panelModalSlice";
import roundMovePopOver from "../../features/roundMovePopOverSlice";
import roundTab from "../../features/roundTabSlice";
import candidateSelection from "../../features/candidateSelectionSlice";
import season from "../../features/seasonSlice";
import theme from "../../features/themeSlice";
import { api } from "../../services/api";
import { buildTheme } from "../../theme";
import Result from "./Result";

vi.mock("../../BackendClient", () => ({ default: { request: vi.fn() } }));

function makeStore() {
  const store = configureStore({
    reducer: {
      panelModal,
      roundMovePopOver,
      roundTab,
      candidateSelection,
      season,
      theme,
      [api.reducerPath]: api.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(api.middleware),
  });
  store.dispatch(setRound(2));
  store.dispatch(setStudent(14));
  return store;
}

test("Result fetches fresh round_candidates and appends remarks instead of overwriting", async () => {
  const store = makeStore();
  BackendClient.request.mockImplementation(({ url, method }) => {
    if (url === "round_candidates/") {
      return Promise.resolve({
        data: [{ id: 9, remarks: "Existing remark" }],
      });
    }
    if (url === "round_candidates/9/" && method === "patch") {
      return Promise.resolve({
        data: { id: 9, remarks: "Existing remark ; New remark" },
      });
    }
    return Promise.resolve({ data: [] });
  });

  render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <Result seasonId={1} />
      </ThemeProvider>
    </Provider>,
  );

  fireEvent.change(screen.getByLabelText("Comment"), {
    target: { value: "New remark" },
  });
  fireEvent.click(screen.getByRole("button", { name: /evaluate/i }));

  await waitFor(() =>
    expect(BackendClient.request).toHaveBeenCalledWith(
      expect.objectContaining({
        url: "round_candidates/9/",
        method: "patch",
        data: { remarks: "Existing remark ; New remark" },
      }),
    ),
  );
  expect(BackendClient.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: "round_candidates/",
      params: { round: 2, student: 14 },
    }),
  );
});

test("Result shows an alert when saving remarks fails", async () => {
  const store = makeStore();
  BackendClient.request.mockImplementation(({ url, method }) => {
    if (url === "round_candidates/") {
      return Promise.resolve({ data: [{ id: 9, remarks: null }] });
    }
    if (url === "round_candidates/9/" && method === "patch") {
      return Promise.reject({
        response: { status: 400, data: { detail: "Cannot edit remarks" } },
      });
    }
    return Promise.resolve({ data: [] });
  });

  render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <Result seasonId={1} />
      </ThemeProvider>
    </Provider>,
  );

  fireEvent.change(screen.getByLabelText("Comment"), {
    target: { value: "First remark" },
  });
  fireEvent.click(screen.getByRole("button", { name: /evaluate/i }));

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Cannot edit remarks",
  );
});
