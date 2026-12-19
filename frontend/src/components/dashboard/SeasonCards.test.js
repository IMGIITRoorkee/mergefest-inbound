import { render, screen } from "@testing-library/react";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import { api } from "../../services/api";
import userReducer from "../../features/userSlice";
import themeReducer from "../../features/themeSlice";
import seasonEditModalReducer from "../../features/seasonEditModalSlice";
import seasonModalReducer from "../../features/seasonModalSlice";
import { buildTheme } from "../../theme";
import SeasonCards from "./SeasonCards";

vi.mock("../../BackendClient", () => ({ default: { request: vi.fn() } }));

function renderWithStore(ui) {
  const store = configureStore({
    reducer: {
      user: userReducer,
      theme: themeReducer,
      seasonEditModal: seasonEditModalReducer,
      seasonModal: seasonModalReducer,
      [api.reducerPath]: api.reducer,
    },
    middleware: (getDefault) => getDefault().concat(api.middleware),
  });
  return render(
    <Provider store={store}>
      <ThemeProvider theme={buildTheme("Light")}>
        <MemoryRouter>{ui}</MemoryRouter>
      </ThemeProvider>
    </Provider>,
  );
}

test("Home lists the seasons the API returns", async () => {
  BackendClient.request.mockResolvedValue({
    data: [
      {
        id: 1,
        name: "Developer recruitment 2026",
        session: 2026,
        season_type: "developer",
        is_ongoing: true,
      },
      {
        id: 2,
        name: "Designer recruitment 2026",
        session: 2026,
        season_type: "designer",
        is_ongoing: false,
      },
    ],
  });
  renderWithStore(<SeasonCards />);
  expect(
    await screen.findByText("Developer recruitment 2026"),
  ).toBeInTheDocument();
  expect(screen.getByText("Designer recruitment 2026")).toBeInTheDocument();
  expect(BackendClient.request).toHaveBeenCalledWith(
    expect.objectContaining({ url: "seasons/" }),
  );
});
