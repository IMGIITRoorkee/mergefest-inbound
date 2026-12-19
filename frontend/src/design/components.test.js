import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material";
import { vi } from "vitest";
import { buildTheme } from "../theme";
import { initials, ProgressRow, SegmentedControl } from "./components";

const withTheme = (ui) =>
  render(<ThemeProvider theme={buildTheme("Light")}>{ui}</ThemeProvider>);

test("initials take the first letters of the first two names", () => {
  expect(initials("Aarav Sharma")).toBe("AS");
  expect(initials("  meera  iyer  rao ")).toBe("MI");
  expect(initials("")).toBe("?");
});

test("the segmented control marks the picked option and reports clicks", () => {
  const onChange = vi.fn();
  const options = [
    { value: "marks", label: "Marks" },
    { value: "normalised", label: "Normalised" },
  ];
  withTheme(
    <SegmentedControl
      label="Show"
      options={options}
      value="marks"
      onChange={onChange}
    />,
  );
  expect(screen.getByRole("radio", { name: "Marks" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  fireEvent.click(screen.getByRole("radio", { name: "Normalised" }));
  expect(onChange).toHaveBeenCalledWith("normalised");
});

test("a progress row says how far along it is", () => {
  withTheme(<ProgressRow label="Q3 Bus timings" value={16} max={30} />);
  expect(
    screen.getByRole("progressbar", { name: "Q3 Bus timings" }),
  ).toHaveAttribute("aria-valuenow", "16");
  expect(screen.getByText("16 / 30")).toBeInTheDocument();
});
