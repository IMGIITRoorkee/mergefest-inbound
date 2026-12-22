import { useState } from "react";
import { Alert, Box, Button, Typography } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import BackendClient from "../../BackendClient";
import { changeRoundData } from "../../features/roundTabSlice";

// Quotes a value for CSV. A leading =, +, - or @ would run as a formula in a spreadsheet, so it gets a '.
function csvCell(value) {
  const text = String(value ?? "").replace(/^[=+\-@\t\r]/, "'$&");
  return `"${text.replaceAll('"', '""')}"`;
}

export function codeListCsv(rows) {
  return [
    ["Code", "Name", "Enrollment number"],
    ...rows.map((row) => [
      row.candidate_code,
      row.student_name,
      row.enrollment_number,
    ]),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}

// The switch between names and codes above a test round's marks. Only 4th years get the buttons.
export default function BlindMarking({ round, canSwitch }) {
  const dispatch = useDispatch();
  const rounds = useSelector((state) => state.roundTab.roundData);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const blind = round.blind_marking;

  const run = async (action) => {
    setError("");
    setBusy(true);
    try {
      await action();
    } catch (e) {
      setError(e.response?.data?.detail || "That didn't work. Try again.");
    } finally {
      setBusy(false);
    }
  };
  const switchNames = async () => {
    const { data } = await BackendClient.patch(
      `rounds/${round.id}/`,
      { blind_marking: !blind },
      { withXSRFToken: true },
    );
    dispatch(
      changeRoundData(
        rounds.map((r) =>
          r.id === round.id ? { ...r, blind_marking: data.blind_marking } : r,
        ),
      ),
    );
  };
  const downloadCodes = async () => {
    const { data } = await BackendClient.get(`rounds/${round.id}/blind_codes/`);
    const url = URL.createObjectURL(
      new Blob([codeListCsv(data)], { type: "text/csv" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `${round.name} codes.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!blind && !canSwitch) return null;
  return (
    <Box sx={{ backgroundColor: "background.paper", p: 1.5 }}>
      <Box
        sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 1 }}
      >
        <Typography sx={{ color: "primary.contrastText", flex: "1 1 16rem" }}>
          {blind
            ? "Names are hidden while this round is marked. Show names to move candidates."
            : "Markers can see candidates' names."}
        </Typography>
        {canSwitch && blind && (
          <Button
            variant="outlined"
            disabled={busy}
            onClick={() => run(downloadCodes)}
          >
            Download code list
          </Button>
        )}
        {canSwitch && (
          <Button
            variant="contained"
            disabled={busy}
            onClick={() => run(switchNames)}
          >
            {blind ? "Show names" : "Mark without names"}
          </Button>
        )}
      </Box>
      {canSwitch && blind && (
        <Typography variant="body2" sx={{ color: "primary.contrastText" }}>
          The code list links codes to names, so whoever downloads it shouldn't
          mark this round.
        </Typography>
      )}
      {error && <Alert severity="error">{error}</Alert>}
    </Box>
  );
}
