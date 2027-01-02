import { Button, Typography } from "@mui/material";
import { Box } from "@mui/system";
import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import themes from "../../theme";
import { reset, resetTimer } from "../../features/panelModalSlice";
import { useEndInterviewMutation } from "../../services/api";

export default function Timer(props) {
  const theme = useSelector((state) => state.theme.theme);
  const dispatch = useDispatch();
  const [endInterview, { isLoading: ending }] = useEndInterviewMutation();
  const [error, setError] = useState("");

  async function endRound() {
    if (ending) return;
    setError("");
    try {
      await endInterview(props.id).unwrap();
      dispatch(reset());
      dispatch(resetTimer());
      props.setModalOpen(true);
    } catch (err) {
      setError(err?.data?.detail || "Could not end the interview. Please try again.");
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
