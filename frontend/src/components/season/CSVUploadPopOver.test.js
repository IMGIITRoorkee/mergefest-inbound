import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import csvUploadPopOver, {
  setAnchorEl,
} from "../../features/csvUploadPopOverSlice";
import CSVUploadPopOver from "./CSVUploadPopOver";

vi.mock("../../BackendClient", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));

function openBox() {
  const store = configureStore({
    reducer: { csvUploadPopOver, theme: () => ({ theme: "Light" }) },
    middleware: (defaults) => defaults({ serializableCheck: false }),
  });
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

beforeEach(() => {
  BackendClient.get.mockReset().mockResolvedValue({ data: [] });
  BackendClient.post.mockReset();
});

test("a refused file shows each value to fix, and can be chosen again", async () => {
  BackendClient.post.mockRejectedValueOnce({
    response: {
      data: {
        detail: "2 values need fixing. Nothing was uploaded.",
        errors: [
          { row: 3, column: "year", value: "two", message: "Must be a whole number." },
          { row: 5, column: "name", value: "", message: "Can't be empty." },
        ],
      },
    },
  });
  openBox();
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
  expect(BackendClient.get).not.toHaveBeenCalled();

  BackendClient.post.mockResolvedValueOnce({});
  await upload();
  await waitFor(() =>
    expect(screen.queryByLabelText("Candidates CSV")).not.toBeInTheDocument(),
  );
  expect(BackendClient.get).toHaveBeenCalledTimes(1);
});

test("a failure without a message still says something", async () => {
  BackendClient.post.mockRejectedValueOnce(new Error("Network Error"));
  openBox();
  await upload();
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Could not upload the file. Try again.",
  );
});
