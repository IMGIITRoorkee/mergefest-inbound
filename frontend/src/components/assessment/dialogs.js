import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutlineOutlined";
import { Kbd } from "../../design/components";
import { useSaveRubricMutation } from "../../services/api";
import { candidateLabel, withBody } from "./marks";

const SHORTCUTS = [
  [["0", "–", "9"], "Type a mark"],
  [["Backspace"], "Clear the mark"],
  [["Enter"], "Save and go to the next unmarked answer"],
  [["J"], "Next answer, without saving"],
  [["K"], "Previous answer, without saving"],
  [["S"], "Skip to the next unmarked answer"],
  [["↑", "↓"], "Move between rubric lines"],
  [["C"], "Write a comment. Esc comes back out"],
  [["?"], "Show these shortcuts"],
];

export function ShortcutsDialog({ open, onClose }) {
  const t = useTheme().palette.tokens;
  return (
    <Dialog open={open} onClose={onClose} aria-labelledby="shortcuts-title">
      <DialogTitle id="shortcuts-title">Keyboard shortcuts</DialogTitle>
      <DialogContent>
        {SHORTCUTS.map(([keys, what]) => (
          <Box
            key={what}
            sx={{ display: "flex", alignItems: "center", gap: 2, py: 0.75 }}
          >
            <Box sx={{ width: 96, display: "flex", gap: 0.5, flexShrink: 0 }}>
              {keys.map((key) =>
                key === "–" ? (
                  <span key={key}>–</span>
                ) : (
                  <Kbd key={key}>{key}</Kbd>
                ),
              )}
            </Box>
            <Typography sx={{ color: t.ink2 }}>{what}</Typography>
          </Box>
        ))}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

const shownMarks = (marks) => (marks === null ? "not marked" : marks);

// Someone else saved this answer first. Nothing is focused or picked by default, so a marker who is
// still typing can't choose by accident.
export function CollisionDialog({ answer, entry, max, onKeep, onReplace }) {
  if (!answer) return null;
  const { saved, body } = entry;
  const mine = withBody(saved, body);
  const who = saved.marked_by?.name ?? "Someone else";
  const sameMarks = mine.marks === saved.marks;
  return (
    <Dialog open aria-labelledby="collision-title">
      <DialogTitle id="collision-title">
        Two marks for {candidateLabel(answer)}
      </DialogTitle>
      <DialogContent>
        <Typography>
          {saved.marks === null
            ? `${who} changed this answer`
            : `${who} marked this ${saved.marks}${max === null ? "" : `/${max}`}`}{" "}
          while you were on it.
          {sameMarks &&
            " Your total is the same, but the rubric or comment is different."}
        </Typography>
        {saved.comment && (
          <Typography sx={{ mt: 1 }}>Their comment: {saved.comment}</Typography>
        )}
        {body.comment && (
          <Typography sx={{ mt: 1 }}>Your comment: {body.comment}</Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onKeep}>
          {sameMarks ? "Keep theirs" : `Keep ${shownMarks(saved.marks)}`}
        </Button>
        <Button variant="contained" onClick={onReplace}>
          {sameMarks
            ? "Save mine instead"
            : `Save my ${shownMarks(mine.marks)} instead`}
        </Button>
      </DialogActions>
    </Dialog>
  );
}

let newLines = 0;
const newLine = () => ({
  key: `new-${(newLines += 1)}`,
  text: "",
  max_marks: "",
});

export function RubricDialog({ question, onClose }) {
  const t = useTheme().palette.tokens;
  const [saveRubric, { isLoading, error }] = useSaveRubricMutation();
  const [lines, setLines] = useState(() =>
    question.rubric.length
      ? question.rubric.map((line) => ({ ...line, key: line.id }))
      : [newLine()],
  );
  const total = lines.reduce((sum, line) => sum + Number(line.max_marks), 0);
  const complete = lines.every(
    (line) => line.text.trim() && line.max_marks > 0,
  );
  const removes = lines.length === 0;
  const ready = removes || (complete && total === question.max_marks);

  const change = (key, values) =>
    setLines(
      lines.map((line) => (line.key === key ? { ...line, ...values } : line)),
    );
  const moveUp = (index) => {
    const next = [...lines];
    [next[index - 1], next[index]] = [next[index], next[index - 1]];
    setLines(next);
  };

  async function submit(event) {
    event.preventDefault();
    const result = await saveRubric({
      question: question.id,
      lines: lines.map(({ id, text, max_marks }) => ({
        ...(id && { id }),
        text: text.trim(),
        max_marks: Number(max_marks),
      })),
    });
    if (!result.error) onClose();
  }

  return (
    <Dialog open onClose={onClose} fullWidth aria-labelledby="rubric-title">
      <form onSubmit={submit}>
        <DialogTitle id="rubric-title">
          Rubric for {question.question_name}
        </DialogTitle>
        <DialogContent>
          {lines.map((line, index) => (
            <Box key={line.key} sx={{ display: "flex", gap: 1, pt: 1.5 }}>
              <TextField
                size="small"
                color="secondary"
                label={`Line ${index + 1}`}
                value={line.text}
                onChange={(event) =>
                  change(line.key, { text: event.target.value })
                }
                sx={{ flex: 1 }}
              />
              <TextField
                size="small"
                color="secondary"
                label="Marks"
                value={line.max_marks}
                onChange={(event) =>
                  change(line.key, {
                    max_marks: event.target.value.replace(/\D/g, ""),
                  })
                }
                slotProps={{ htmlInput: { inputMode: "numeric" } }}
                sx={{ width: 76 }}
              />
              <IconButton
                aria-label={`Move line ${index + 1} up`}
                disabled={index === 0}
                onClick={() => moveUp(index)}
              >
                <ArrowUpwardIcon fontSize="small" />
              </IconButton>
              <IconButton
                aria-label={`Delete line ${index + 1}`}
                onClick={() =>
                  setLines(lines.filter((other) => other !== line))
                }
              >
                <DeleteOutlineIcon fontSize="small" />
              </IconButton>
            </Box>
          ))}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              mt: 1.5,
            }}
          >
            <Button onClick={() => setLines([...lines, newLine()])}>
              Add a line
            </Button>
            <Typography role="status" sx={{ color: ready ? t.ok : t.warn }}>
              {removes
                ? "No rubric: marks are typed as one total"
                : `Adds up to ${total} of ${question.max_marks ?? "–"}`}
            </Typography>
          </Box>
          {error && (
            <Alert severity="error" sx={{ mt: 1.5 }}>
              {error.data?.detail ?? "The rubric wasn't saved. Try again."}
            </Alert>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!ready || isLoading}
          >
            {removes ? "Remove rubric" : "Save rubric"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
