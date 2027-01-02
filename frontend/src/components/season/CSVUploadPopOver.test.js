import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import csvUploadPopOver, {
  setAnchorEl,
} from "../../features/csvUploadPopOverSlice";
import { api } from "../../services/api";
import CSVUploadPopOver from "./CSVUploadPopOver";

vi.mock("../../BackendClient", () => ({
  default: { request: vi.fn() },
}));

let store;

async function openBox() {
  window.history.replaceState({}, "", "/season?sid=1");
  store = configureStore({
    reducer: {
      csvUploadPopOver,
      theme: () => ({ theme: "Light" }),
      [api.reducerPath]: api.reducer,
    },
    middleware: (defaults) =>
      defaults({ serializableCheck: false }).concat(api.middleware),
  });
  BackendClient.request.mockResolvedValueOnce({ data: [] });
  await store.dispatch(api.endpoints.getSeasonCandidates.initiate("1"));
  BackendClient.request.mockClear();
  store.dispatch(setAnchorEl(document.body));
  render(
    <Provider store={store}>
      <CSVUploadPopOver />
    </Provider>,
  );
}

async function upload() {
  await userEvent.upload(
    screen.getByLabelText("Candidates CSV"),
    new File(["name"], "candidates.csv", { type: "text/csv" }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Upload" }));
}

function listRefetches() {
  return BackendClient.request.mock.calls.filter(
    ([config]) =>
      (config.method ?? "get") === "get" && config.url === "candidates/",
  );
}

beforeEach(() => {
  BackendClient.request.mockReset();
});

afterEach(() => {
  if (store) {
    store.dispatch(api.util.resetApiState());
    store = undefined;
  }
});

test("a refused file shows each value to fix, and can be chosen again", async () => {
  await openBox();
  BackendClient.request.mockRejectedValueOnce({
    response: {
      data: {
        detail: "2 values need fixing. Nothing was uploaded.",
        errors: [
          {
            row: 3,
            column: "year",
            value: "two",
            message: "Must be a whole number.",
          },
          { row: 5, column: "name", value: "", message: "Can't be empty." },
        ],
      },
    },
  });
  await upload();

  expect(await screen.findByRole("alert")).toHaveTextContent(
    "2 values need fixing.",
  );
  expect(
    screen.getAllByRole("listitem").map((item) => item.textContent),
  ).toEqual([
    'Row 3, year "two": Must be a whole number.',
    "Row 5, name: Can't be empty.",
  ]);
  expect(screen.getByLabelText("Candidates CSV").files).toHaveLength(0);
  expect(listRefetches()).toHaveLength(0);

  BackendClient.request
    .mockResolvedValueOnce({ data: {} })
    .mockResolvedValueOnce({ data: [] });
  await upload();
  await waitFor(() =>
    expect(screen.queryByLabelText("Candidates CSV")).not.toBeInTheDocument(),
  );
  await waitFor(() => expect(listRefetches()).toHaveLength(1));
});

test("a failure without a message still says something", async () => {
  await openBox();
  BackendClient.request.mockRejectedValueOnce(new Error("Network Error"));
  await upload();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not upload the file. Try again.",
  );
});
