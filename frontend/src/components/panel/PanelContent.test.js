import { configureStore } from "@reduxjs/toolkit";
import { ThemeProvider } from "@mui/material";
import { render, waitFor } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import panelModal from "../../features/panelModalSlice";
import roundMovePopOver from "../../features/roundMovePopOverSlice";
import roundTab from "../../features/roundTabSlice";
import candidateSelection from "../../features/candidateSelectionSlice";
import season from "../../features/seasonSlice";
import user from "../../features/userSlice";
import theme from "../../features/themeSlice";
import { api } from "../../services/api";
import { buildTheme } from "../../theme";
import PanelContent from "./PanelContent";

vi.mock("../../BackendClient", () => ({ default: { request: vi.fn() } }));
vi.mock("../../hooks/useSocket", () => ({ default: () => vi.fn() }));

test("PanelContent refetches panel data when remounted within the cache window", async () => {
  const store = configureStore({
    reducer: {
      panelModal,
      roundMovePopOver,
      roundTab,
      candidateSelection,
      season,
      user,
      theme,
      [api.reducerPath]: api.reducer,
    },
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(api.middleware),
  });

  BackendClient.request.mockImplementation(({ url }) => {
    if (url === "panels/1/") {
      return Promise.resolve({
        data: { id: 1, season: 1, current_round: null, current_student: null },
      });
    }
    return Promise.resolve({ data: [] });
  });

  const tree = (
    <Provider store={store}>
      <MemoryRouter>
        <ThemeProvider theme={buildTheme("Light")}>
          <PanelContent id={1} />
        </ThemeProvider>
      </MemoryRouter>
    </Provider>
  );

  const { unmount } = render(tree);
  await waitFor(() =>
    expect(
      BackendClient.request.mock.calls.filter(([c]) => c.url === "panels/1/")
        .length,
    ).toBe(1),
  );

  unmount();
  render(tree);

  await waitFor(() =>
    expect(
      BackendClient.request.mock.calls.filter(([c]) => c.url === "panels/1/")
        .length,
    ).toBe(2),
  );
});
