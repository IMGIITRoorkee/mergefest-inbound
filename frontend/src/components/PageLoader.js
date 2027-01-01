import { Box, CircularProgress } from "@mui/material";

// Shown while code is downloading: in the whole window, or just beside the sidebar.
export default function PageLoader({ fullScreen = false }) {
  return (
    <Box
      sx={{
        display: "grid",
        placeItems: "center",
        minHeight: fullScreen ? "100vh" : "50vh",
      }}
    >
      <CircularProgress aria-label="Loading page" />
    </Box>
  );
}
