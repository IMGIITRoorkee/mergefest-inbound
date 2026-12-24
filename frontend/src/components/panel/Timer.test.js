import { configureStore } from "@reduxjs/toolkit";
import { ThemeProvider } from "@mui/material";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import panelModal, { setSeconds, setStudent } from "../../features/panelModalSlice";
import theme from "../../features/themeSlice";
import { api } from "../../services/api";
import { buildTheme } from "../../theme";
import Timer from "./Timer";

vi.mock("../../BackendClient", () => ({ default: { request: vi.fn() } }));

test("End Round preserves the running interview until the server confirms success", async () => {
  const store = configureStore({
    reducer: { panelModal, theme, [api.reducerPath]: api.reducer },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(api.middleware),
  });
  store.dispatch(setStudent(14));
  store.dispatch(setSeconds(45));
  const open = vi.fn();
  render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <Timer id={1} hours={0} minutes={0} seconds={45} setModalOpen={open} />
      </ThemeProvider>
    </Provider>,
  );

  const button = screen.getByRole("button", { name: /end round/i });
  BackendClient.request.mockRejectedValueOnce(new Error("network failure"));
  fireEvent.click(button);
  await waitFor(() => expect(button).toBeDisabled());
  expect(await screen.findByRole("alert")).toHaveTextContent(/try again/i);
  expect(open).not.toHaveBeenCalled();
  expect(store.getState().panelModal.student).toBe(14);
  expect(store.getState().panelModal.timer.seconds).toBe(45);
  expect(BackendClient.request).toHaveBeenCalledTimes(1);
  expect(BackendClient.request).toHaveBeenCalledWith(
    expect.objectContaining({
      url: "panels/1/end_interview/",
      method: "post",
      withXSRFToken: true,
    }),
  );

  BackendClient.request.mockResolvedValueOnce({ status: 200, data: {} });
  fireEvent.click(button);
  await waitFor(() => expect(open).toHaveBeenCalledWith(true));
  expect(store.getState().panelModal.student).toBe(0);
  expect(store.getState().panelModal.timer.seconds).toBe(0);
  expect(screen.queryByRole("alert")).toBeNull();
});
