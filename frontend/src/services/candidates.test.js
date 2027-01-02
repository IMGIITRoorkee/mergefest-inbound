import { configureStore } from "@reduxjs/toolkit";
import { vi } from "vitest";
import BackendClient from "../BackendClient";
import { api } from "./api";

vi.mock("../BackendClient", () => ({ default: { request: vi.fn() } }));

test("overlapping candidate edits update only successful rows without refetching", async () => {
  const store = configureStore({
    reducer: { api: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const { getSeasonCandidates, updateCandidate } = api.endpoints;
  const rows = [
    { id: 1, name: "Alpha", season: { id: 7, name: "Recruitment 2026" } },
    { id: 2, name: "Beta", season: { id: 7, name: "Recruitment 2026" } },
  ];
  const request = BackendClient.request.mockReset();
  request.mockResolvedValueOnce({ data: rows });
  await store.dispatch(getSeasonCandidates.initiate("7"));
  const names = () =>
    getSeasonCandidates
      .select("7")(store.getState())
      .data.map((row) => row.name);
  const edit = (id, name) =>
    store.dispatch(updateCandidate.initiate({ seasonId: "7", id, name }));

  const first = Promise.withResolvers();
  request
    .mockReturnValueOnce(first.promise)
    .mockResolvedValueOnce({ data: { id: 2, name: "Beta Edited", season: 7 } });
  const pending = edit(1, "Alpha Edited");
  await edit(2, "Beta Edited").unwrap();
  expect(names()).toEqual(["Alpha", "Beta Edited"]);
  first.resolve({ data: { id: 1, name: "Alpha Edited", season: 7 } });
  await pending.unwrap();
  expect(names()).toEqual(["Alpha Edited", "Beta Edited"]);
  expect(request).toHaveBeenCalledTimes(3);
  expect(request.mock.calls[1][0].data).toEqual({ name: "Alpha Edited" });
  expect(request.mock.calls[2][0].data).toEqual({ name: "Beta Edited" });

  request.mockRejectedValueOnce(new Error("Save failed"));
  await edit(2, "Rejected");
  expect(names()).toEqual(["Alpha Edited", "Beta Edited"]);
  store.dispatch(api.util.resetApiState());
});

test("overlapping field edits on one candidate keep both values and season object", async () => {
  const store = configureStore({
    reducer: { api: api.reducer },
    middleware: (defaults) => defaults().concat(api.middleware),
  });
  const { getSeasonCandidates, updateCandidate } = api.endpoints;
  const season = { id: 7, name: "Recruitment 2026" };
  const request = BackendClient.request.mockReset();
  request.mockResolvedValueOnce({
    data: [{ id: 1, name: "Alpha", email: "alpha@example.com", season }],
  });
  await store.dispatch(getSeasonCandidates.initiate("7"));
  const candidate = () =>
    getSeasonCandidates.select("7")(store.getState()).data[0];

  const first = Promise.withResolvers();
  request.mockReturnValueOnce(first.promise).mockResolvedValueOnce({
    data: { id: 1, name: "Alpha", email: "new@example.com", season: 7 },
  });
  const pending = store.dispatch(
    updateCandidate.initiate({ seasonId: "7", id: 1, name: "Alpha Edited" }),
  );
  await store
    .dispatch(
      updateCandidate.initiate({
        seasonId: "7",
        id: 1,
        email: "new@example.com",
      }),
    )
    .unwrap();
  first.resolve({
    data: {
      id: 1,
      name: "Alpha Edited",
      email: "alpha@example.com",
      season: 7,
    },
  });
  await pending.unwrap();

  expect(candidate()).toEqual({
    id: 1,
    name: "Alpha Edited",
    email: "new@example.com",
    season,
  });
  expect(request).toHaveBeenCalledTimes(3);
  store.dispatch(api.util.resetApiState());
});
