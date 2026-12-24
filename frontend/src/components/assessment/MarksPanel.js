import { Alert, Box, Button, Card, TextField, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Kbd } from "../../design/components";
import { radius } from "../../design/tokens";
import MarkPicker from "./MarkPicker";
import { outOf, sumOfLines } from "./marks";

function RubricRow({ line, marks, active, onActivate, onChange, onEnter }) {
  const t = useTheme().palette.tokens;
  return (
    <Box
      component="li"
      onClick={onActivate}
      sx={{
        py: 1.25,
        px: 1,
        mx: -1,
        cursor: "pointer",
        borderRadius: `${radius.control}px`,
        backgroundColor: active ? t.accentSoft : "transparent",
      }}
    >
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          gap: 2,
          mb: active ? 1 : 0,
        }}
      >
        <Typography sx={{ color: active ? t.ink : t.ink2 }}>
          {line.text}
        </Typography>
        <Typography sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
          {outOf(marks ?? "–", line.max_marks)}
        </Typography>
      </Box>
      {active && (
        <MarkPicker
          label={`Marks for ${line.text}`}
          value={marks}
          max={line.max_marks}
          onChange={onChange}
          onEnter={onEnter}
        />
      )}
    </Box>
  );
}

export default function MarksPanel({
  max,
  rubric,
  draft,
  activeLine,
  entry,
  commentRef,
  onLine,
  onMarks,
  onComment,
  onSave,
  onSkip,
  onEditRubric,
}) {
  const t = useTheme().palette.tokens;
  const total = sumOfLines(draft.lines) ?? draft.marks;
  return (
    <Card component="section" aria-label="Marks" sx={{ p: 2.5 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", mb: 1.5 }}>
        <Typography variant="h6" component="h2">
          Marks
        </Typography>
        {rubric.length > 0 && (
          <Typography variant="h6" component="p" data-testid="total">
            {outOf(total ?? "–", max)}
          </Typography>
        )}
      </Box>
      {rubric.length === 0 && (
        <MarkPicker
          label="Marks"
          value={draft.marks}
          max={max}
          onChange={onMarks}
          onEnter={onSave}
        />
      )}

      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          mt: rubric.length ? 0 : 2,
        }}
      >
        <Typography variant="subtitle1" component="h3">
          Rubric
        </Typography>
        <Button size="small" onClick={onEditRubric}>
          {rubric.length ? "Edit rubric" : "Add a rubric"}
        </Button>
      </Box>
      <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
        {rubric.map((line, index) => (
          <RubricRow
            key={line.id}
            line={line}
            marks={draft.lines[line.id]}
            active={index === activeLine}
            onActivate={() => onLine(index)}
            onChange={onMarks}
            onEnter={onSave}
          />
        ))}
      </Box>

      <TextField
        fullWidth
        multiline
        minRows={2}
        label="Comment for the panel (optional)"
        value={draft.comment}
        inputRef={commentRef}
        onChange={(event) => onComment(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") event.target.blur();
        }}
        color="secondary"
        sx={{ my: 2 }}
      />

      {entry?.status === "failed" && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Not saved. {entry.error} It&apos;s kept on this device until it goes
          through.
        </Alert>
      )}

      <Box sx={{ display: "flex", gap: 1 }}>
        <Button variant="contained" onClick={onSave} sx={{ flex: 1 }}>
          Save and next
        </Button>
        <Button variant="outlined" onClick={onSkip}>
          Skip
        </Button>
      </Box>
      <Typography
        component="div"
        variant="body2"
        sx={{
          color: t.ink3,
          mt: 2,
          display: { xs: "none", md: "flex" },
          alignItems: "center",
          flexWrap: "wrap",
          gap: 0.75,
        }}
      >
        <Kbd>0</Kbd>–<Kbd>9</Kbd> marks <Kbd>Enter</Kbd> save <Kbd>J</Kbd>
        <Kbd>K</Kbd> move <Kbd>?</Kbd> all keys
      </Typography>
    </Card>
  );
}
