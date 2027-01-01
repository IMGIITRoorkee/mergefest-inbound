import { configureStore } from "@reduxjs/toolkit";
import { vi } from "vitest";
import BackendClient from "../BackendClient";
import { api } from "./api";

vi.mock("../BackendClient", () => ({ default: { request: vi.fn() } }));

test("overlapping Conveyed saves update only successful rows without refetching", async () => {
  const store = configureStore({
    reducer: { api: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const { getInformation, updateInformation } = api.endpoints;
  const rows = [1, 2].map((id) => ({ id, is_conveyed: false }));
  const request = BackendClient.request.mockResolvedValue({ data: rows });
  await store.dispatch(getInformation.initiate(7));
  const values = () =>
    getInformation.select(7)(store.getState()).data.map((row) => row.is_conveyed);
  const toggle = (id, is_conveyed) =>
    store.dispatch(updateInformation.initiate({ seasonId: 7, id, is_conveyed }));

  const first = Promise.withResolvers();
  request.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ data: {} });
  const pending = toggle(1, true);
  await toggle(2, true).unwrap();
  expect(values()).toEqual([false, true]);
  first.resolve({ data: {} });
  await pending.unwrap();
  expect(values()).toEqual([true, true]);
  expect(request).toHaveBeenCalledTimes(3);
  expect(request.mock.calls[1][0].data).toEqual({ is_conveyed: true });

  request.mockRejectedValueOnce(new Error("Save failed"));
  await toggle(2, false);
  expect(values()).toEqual([true, true]);
  store.dispatch(api.util.resetApiState());
});
