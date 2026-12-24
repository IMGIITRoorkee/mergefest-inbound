import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import userList from "../../features/userListSlice";
import { buildTheme } from "../../theme";
import { roleName } from "./roles";
import UsersContent from "./UsersContent";

const userListData = [
  { username: "1", name: "Aarav Sharma", year: 4 },
  { username: "2", name: "Meera Iyer", year: 3 },
  { username: "3", name: null, year: 2 },
];

const renderPage = () =>
  render(
    <Provider
      store={configureStore({
        reducer: { userList },
        preloadedState: { userList: { userListData, isLoading: false } },
      })}
    >
      <ThemeProvider theme={buildTheme("Light")}>
        <UsersContent />
      </ThemeProvider>
    </Provider>,
  );

test("roles follow the year", () => {
  expect([1, 2, 3, 4, 5, null].map(roleName)).toEqual([
    "Webmaster",
    "Project associate",
    "Project leader",
    "Coordinator",
    "Emeritus coordinator",
    "Emeritus coordinator",
  ]);
});

test("the count covers the members that have a name", () => {
  renderPage();
  expect(screen.getByText("2 members")).toBeInTheDocument();
});

test("search filters by name in any case and says when nothing matches", () => {
  renderPage();
  const search = screen.getByLabelText("Search members by name");
  fireEvent.change(search, { target: { value: "MEERA" } });
  expect(screen.getByText("Meera Iyer")).toBeInTheDocument();
  expect(screen.queryByText("Aarav Sharma")).not.toBeInTheDocument();
  fireEvent.change(search, { target: { value: "zzz" } });
  expect(screen.getByText("No members match")).toBeInTheDocument();
});
