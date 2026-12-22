import { configureStore } from "@reduxjs/toolkit";
import { ThemeProvider } from "@mui/material";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import panelModal, { setSeconds, setStudent } from "../../features/panelModalSlice";
import theme from "../../features/themeSlice";
import { buildTheme } from "../../theme";
import Timer from "./Timer";

vi.mock("../../BackendClient", () => ({ default: { post: vi.fn() } }));

test("End Round preserves the running interview until the server confirms success", async () => {
  const store = configureStore({ reducer: { panelModal, theme } });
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
  BackendClient.post.mockRejectedValueOnce(new Error("network failure"));
  fireEvent.click(button);
  expect(button).toBeDisabled();
  expect(await screen.findByRole("alert")).toHaveTextContent(/try again/i);
  expect(open).not.toHaveBeenCalled();
  expect(store.getState().panelModal.student).toBe(14);
  expect(store.getState().panelModal.timer.seconds).toBe(45);
  expect(BackendClient.post).toHaveBeenCalledTimes(1);
  expect(BackendClient.post).toHaveBeenCalledWith(
    "panels/1/end_interview/", undefined, { withXSRFToken: true },
  );

  BackendClient.post.mockResolvedValueOnce({ status: 200 });
  fireEvent.click(button);
  await waitFor(() => expect(open).toHaveBeenCalledWith(true));
  expect(store.getState().panelModal.student).toBe(0);
  expect(store.getState().panelModal.timer.seconds).toBe(0);
  expect(screen.queryByRole("alert")).toBeNull();
});
