import { Component } from "react";
import { Box, Button, Typography } from "@mui/material";

// If a page's file can't be downloaded (say, after a deploy), show a message, not a blank screen.
export default class PageErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  // Going to another page clears the message.
  componentDidUpdate(previous) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Box
        sx={{
          display: "grid",
          placeItems: "center",
          alignContent: "center",
          gap: 2,
          minHeight: "50vh",
        }}
      >
        <Typography>This page couldn&apos;t load.</Typography>
        <Button variant="contained" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </Box>
    );
  }
}
