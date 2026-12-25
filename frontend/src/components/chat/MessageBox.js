// The box to write in. Enter sends and Shift+Enter starts a new line.
import { useState } from "react";
import { Box, IconButton, InputAdornment, TextField } from "@mui/material";
import SendOutlinedIcon from "@mui/icons-material/SendOutlined";

// `onSend` returns false when the message couldn't be sent, and then the text stays in the box.
export default function MessageBox({ onSend }) {
  const [text, setText] = useState("");
  const [failed, setFailed] = useState(false);
  const message = text.trim();

  const submit = (event) => {
    event.preventDefault();
    if (!message) return;
    const sent = onSend(message);
    setFailed(!sent);
    if (sent) setText("");
  };

  const onKeyDown = (event) => {
    // While an input method is composing, Enter picks a word.
    if (
      event.key !== "Enter" ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;
    submit(event);
  };

  return (
    <Box
      component="form"
      onSubmit={submit}
      sx={{ p: { xs: 1.5, md: 2.5 }, borderTop: 1, borderColor: "divider" }}
    >
      <TextField
        fullWidth
        multiline
        maxRows={5}
        size="small"
        color="secondary"
        placeholder="Message everyone in IMG"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        error={failed}
        helperText={
          failed && "Not sent: the chat is disconnected. Reload the page."
        }
        slotProps={{
          htmlInput: { "aria-label": "Message everyone in IMG" },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  type="submit"
                  edge="end"
                  color="secondary"
                  aria-label="Send message"
                  disabled={!message}
                >
                  <SendOutlinedIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />
    </Box>
  );
}
