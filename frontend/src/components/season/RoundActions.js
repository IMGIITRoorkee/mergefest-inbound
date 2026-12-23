import { useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogTitle,
  DialogActions,
  Menu,
  MenuItem,
  useTheme,
} from "@mui/material";
import { SelectionBar } from "../../design/components";
import { type } from "../../design/tokens";
import BackendClient from "../../BackendClient";
import moveRound from "../../requests/MoveRound";

// Rows have a code instead of an id while names are hidden.
export const rowId = (row) => row.candidate_code ?? row.id;

export function CutSummary({ grid, columns, onSelect }) {
  const { cut, rows, sections } = grid;
  const t = useTheme().palette.tokens;
  const label = columns.find((c) => c.field === cut.field);
  const questions = sections.flatMap((s) => s.questions);
  const edge = rows
    .filter((row) => cut.edge.includes(rowId(row)))
    .map((row) => {
      const missing = questions
        .filter((q) => row[q.field] == null)
        .map((q) => q.name);
      return (
        (row.candidate_code ?? row.student_name) +
        (missing.length ? " (" + missing.join(", ") + " not marked)" : "")
      );
    });
  return (
    <Box
      sx={{
        ...type.body,
        display: "flex",
        alignItems: "center",
        flexWrap: "wrap",
        gap: 1,
        my: 1,
        p: 1.5,
        bgcolor: t.accentSoft,
        color: t.ink,
        borderRadius: 1,
      }}
    >
      <Box sx={{ flex: 1 }}>
        <strong>
          Top {cut.percent}% by {label?.description || label?.headerName} ·{" "}
          {cut.ids.length} in
        </strong>
        {cut.mark != null && (
          <>
            {" "}
            · At the cut ({cut.mark}) — {edge.join(", ")}.
            {cut.edge.some((id) => !cut.ids.includes(id)) &&
              (onSelect ? " Ties use entry order." : " Ties use code order.")}
          </>
        )}
      </Box>
      {onSelect && (
        <Button
          disabled={!cut.ids.length}
          onClick={onSelect}
          sx={{ color: t.accent }}
        >
          Select shortlist
        </Button>
      )}
    </Box>
  );
}

export function RoundActions({
  selected,
  next,
  season,
  onClear,
  onRefresh,
  onError,
}) {
  const [busy, setBusy] = useState(false);
  const [anchor, setAnchor] = useState(null);
  const [confirm, setConfirm] = useState("");
  const t = useTheme().palette.tokens;
  const eligible = selected.filter(
    (r) => !r.is_exterminated && !r.in_next_round,
  );
  async function run(action) {
    onError("");
    setBusy(true);
    setConfirm("");
    try {
      if (action === "move") {
        await moveRound(next.id, season, eligible, next.name);
      } else {
        await Promise.all(
          selected.map((row) =>
            action === "Remove from round"
              ? BackendClient.delete("round_candidates/" + row.id + "/", {
                  withXSRFToken: true,
                })
              : BackendClient.patch(
                  "candidates/" + row.student_id + "/",
                  { is_exterminated: true },
                  { withXSRFToken: true },
                ),
          ),
        );
      }
      onClear();
    } catch (e) {
      onError(
        e.response?.data?.detail ||
          "Could not complete the action. Check the refreshed round before retrying.",
      );
    } finally {
      setBusy(false);
      onRefresh();
    }
  }
  return (
    <Box
      sx={{
        position: "sticky",
        bottom: (theme) => theme.spacing(10),
        zIndex: 3,
        display: "flex",
        justifyContent: "center",
        mt: 1,
        "& > div": {
          flexWrap: "wrap",
          justifyContent: "center",
          gap: 0.5,
          px: 1,
        },
      }}
    >
      <SelectionBar
        count={selected.length}
        onClear={onClear}
        actions={
          <>
            {next && (
              <Button
                disabled={busy || !eligible.length}
                sx={{
                  bgcolor: t.surface,
                  color: t.ink,
                  "&.Mui-disabled": { color: t.ink3 },
                }}
                onClick={() => run("move")}
              >
                {eligible.length
                  ? "Move " +
                    (eligible.length === selected.length
                      ? ""
                      : eligible.length + " ") +
                    "to " +
                    next.name
                  : selected.every((r) => r.in_next_round)
                    ? "Already in " + next.name
                    : "No eligible moves"}
              </Button>
            )}
            <Button
              disabled={busy}
              sx={{ color: "inherit", minWidth: 0 }}
              aria-label="More actions"
              onClick={(e) => setAnchor(e.currentTarget)}
            >
              •••
            </Button>
          </>
        }
      />
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        {["Remove from round", "Eliminate"].map((action) => (
          <MenuItem
            key={action}
            onClick={() => {
              setAnchor(null);
              setConfirm(action);
            }}
          >
            {action}
          </MenuItem>
        ))}
      </Menu>
      <Dialog open={!!confirm} onClose={() => setConfirm("")}>
        <DialogTitle>
          {confirm} ({selected.length} selected)?
        </DialogTitle>
        <DialogActions>
          <Button onClick={() => setConfirm("")}>Cancel</Button>
          <Button color="error" onClick={() => run(confirm)}>
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
