import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material";
import { vi } from "vitest";
import { buildTheme } from "../../theme";
import MessageBox from "./MessageBox";

const setup = (sent) => {
  const onSend = vi.fn(() => sent);
  render(
    <ThemeProvider theme={buildTheme("Light")}>
      <MessageBox onSend={onSend} />
    </ThemeProvider>,
  );
  return { onSend, box: screen.getByRole("textbox") };
};

test("Enter sends the trimmed message and empties the box", () => {
  const { onSend, box } = setup(true);
  fireEvent.change(box, { target: { value: "  Panel A is free " } });
  fireEvent.keyDown(box, { key: "Enter", shiftKey: true });
  expect(onSend).not.toHaveBeenCalled();
  fireEvent.keyDown(box, { key: "Enter" });
  expect(onSend).toHaveBeenCalledWith("Panel A is free");
  expect(box).toHaveValue("");
});

test("a blank message isn't sent", () => {
  const { onSend, box } = setup(true);
  fireEvent.change(box, { target: { value: "   " } });
  fireEvent.keyDown(box, { key: "Enter" });
  expect(onSend).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Send message" })).toBeDisabled();
});

test("a message that couldn't be sent stays in the box", () => {
  const { box } = setup(false);
  fireEvent.change(box, { target: { value: "Panel A is free" } });
  fireEvent.click(screen.getByRole("button", { name: "Send message" }));
  expect(box).toHaveValue("Panel A is free");
  expect(screen.getByText(/^Not sent/)).toBeInTheDocument();
});
