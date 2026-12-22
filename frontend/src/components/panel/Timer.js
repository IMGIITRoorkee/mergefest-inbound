import { Button, Typography } from "@mui/material";
import { Box } from "@mui/system";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import themes from "../../theme";
import { reset, resetTimer } from "../../features/panelModalSlice";
import BackendClient from "../../BackendClient";
export default function Timer(props) {
  const theme = useSelector((state) => state.theme.theme);
  const dispatch = useDispatch();
  const [ending, setEnding] = useState(false);
  const [error, setError] = useState("");

  async function endRound() {
    if (ending) return;
    setEnding(true);
    setError("");
    try {
      const response = await BackendClient.post(
        `panels/${props.id}/end_interview/`,
        undefined,
        { withXSRFToken: true },
      );
      if (response.status !== 200) {
        setError("Could not end the interview. Please try again.");
        return;
      }
      dispatch(reset());
      dispatch(resetTimer());
      props.setModalOpen(true);
    } catch (err) {
      setError(err.response?.data?.detail || "Could not end the interview. Please try again.");
    } finally {
      setEnding(false);
    }
  }

  return (
    <Box
      sx={{
        padding: "3rem",
        backgroundColor: themes[theme].background.paper,
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
      }}
    >
      <Typography variant="h1" color="secondary">
        {props.hours}:{props.minutes}:{props.seconds}
      </Typography>
      <Button
        variant="contained"
        color="red"
        disabled={ending}
        onClick={endRound}
      >
        <Typography sx={{ color: "#ffffff" }}>
          {ending ? "Ending…" : "End Round"}
        </Typography>
      </Button>
      {error && <Typography role="alert">{error}</Typography>}
    </Box>
  );
}
