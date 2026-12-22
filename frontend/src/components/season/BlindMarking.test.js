import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { configureStore } from "@reduxjs/toolkit";
import { Provider, useSelector } from "react-redux";
import { vi } from "vitest";
import BackendClient from "../../BackendClient";
import roundTabReducer, { changeRoundData } from "../../features/roundTabSlice";
import AssessmentCard from "../assessment/AssessmentCard";
import BlindMarking, { codeListCsv } from "./BlindMarking";

vi.mock("../../BackendClient", () => ({
  default: { get: vi.fn(), patch: vi.fn() },
}));

function Page({ canSwitch }) {
  const round = useSelector((state) => state.roundTab.roundData[0]);
  return <BlindMarking round={round} canSwitch={canSwitch} />;
}

function renderRound(round, canSwitch) {
  const store = configureStore({ reducer: { roundTab: roundTabReducer } });
  store.dispatch(changeRoundData([{ id: 5, name: "Written test", ...round }]));
  render(
    <Provider store={store}>
      <Page canSwitch={canSwitch} />
    </Provider>,
  );
}

test("a 4th year hides the names, then shows them again", async () => {
  BackendClient.patch.mockImplementation((url, data) =>
    Promise.resolve({ data }),
  );
  renderRound({ blind_marking: false }, true);

  await userEvent.click(
    screen.getByRole("button", { name: "Mark without names" }),
  );
  expect(BackendClient.patch.mock.lastCall.slice(0, 2)).toEqual([
    "rounds/5/",
    { blind_marking: true },
  ]);
  expect(await screen.findByText(/Names are hidden/)).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Show names" }));
  expect(BackendClient.patch.mock.lastCall[1]).toEqual({
    blind_marking: false,
  });
  expect(
    await screen.findByRole("button", { name: "Mark without names" }),
  ).toBeInTheDocument();
});

test("a refused switch says why", async () => {
  BackendClient.patch.mockRejectedValue({
    response: { data: { detail: "Only 4th years can hide or show names." } },
  });
  renderRound({ blind_marking: false }, true);
  await userEvent.click(
    screen.getByRole("button", { name: "Mark without names" }),
  );
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Only 4th years can hide or show names.",
  );
});

test("others see that names are hidden, but get no buttons", () => {
  renderRound({ blind_marking: true }, false);
  expect(screen.getByText(/Names are hidden/)).toBeInTheDocument();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

test("the code list can't run formulas in a spreadsheet", () => {
  const csv = codeListCsv([
    {
      candidate_code: "T-482",
      student_name: '=1+1 "x"',
      enrollment_number: null,
    },
  ]);
  expect(csv).toBe(
    '"Code","Name","Enrollment number"\r\n"T-482","\'=1+1 ""x""",""',
  );
});

test("the marking page shows codes when the backend sends no student", async () => {
  BackendClient.get.mockResolvedValue({
    data: {
      checked: [],
      unchecked: [{ id: 1, marks: null, candidate_code: "T-482" }],
    },
  });
  render(<AssessmentCard question={{ id: 9, question_name: "Q1" }} />);
  expect(
    (await screen.findAllByRole("columnheader", { name: "Code" })).length,
  ).toBeGreaterThan(0);
  expect(
    screen.queryByRole("columnheader", { name: "Name" }),
  ).not.toBeInTheDocument();
});
