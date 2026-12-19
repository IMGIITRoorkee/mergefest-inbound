import { render, screen } from "@testing-library/react";
import { vi } from "vitest";
import ConveyButton from "./ConveyButton";

vi.mock("../../BackendClient", () => ({ default: { patch: vi.fn() } }));

const row = (isConveyed) => ({
  value: isConveyed,
  formattedValue: isConveyed,
  row: { id: 1, information: "Selected for the tech interview", studentID: 7 },
});

test("the switch shows whether the information was conveyed", () => {
  render(<ConveyButton checked={row(true)} />);
  expect(screen.getByRole("checkbox")).toBeChecked();
});

test("the switch is off when it was not conveyed", () => {
  render(<ConveyButton checked={row(false)} />);
  expect(screen.getByRole("checkbox")).not.toBeChecked();
});
