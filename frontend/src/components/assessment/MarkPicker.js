import { Box, ButtonBase, IconButton, TextField } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { radius } from "../../design/tokens";

const MOST_BUTTONS = 10;

// One button per mark up to 10. Above that they wouldn't fit on a phone, so a number field with - and +.
export default function MarkPicker({ label, value, max, onChange, onEnter }) {
  const t = useTheme().palette.tokens;

  if (max !== null && max <= MOST_BUTTONS) {
    return (
      <Box
        role="group"
        aria-label={label}
        sx={{
          display: "grid",
          gridTemplateColumns: `repeat(${max + 1}, minmax(0, 40px))`,
          gap: 0.5,
        }}
      >
        {Array.from({ length: max + 1 }, (_, marks) => {
          const picked = marks === value;
          return (
            <ButtonBase
              key={marks}
              aria-pressed={picked}
              onClick={() => onChange(marks)}
              sx={{
                height: 40,
                borderRadius: `${radius.control}px`,
                border: `1px solid ${picked ? t.ink : t.line}`,
                fontFamily: "inherit",
                fontSize: 14,
                fontWeight: 500,
                color: picked ? t.surface : t.ink,
                backgroundColor: picked ? t.ink : t.surface,
              }}
            >
              {marks}
            </ButtonBase>
          );
        })}
      </Box>
    );
  }

  const clamp = (marks) =>
    Math.max(0, max === null ? marks : Math.min(marks, max));
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <IconButton
        aria-label="One mark less"
        disabled={!value}
        onClick={() => onChange(clamp(value - 1))}
      >
        <RemoveIcon />
      </IconButton>
      <TextField
        size="small"
        value={value ?? ""}
        placeholder="–"
        onChange={(event) => {
          const digits = event.target.value.replace(/\D/g, "");
          onChange(digits === "" ? null : clamp(Number(digits)));
        }}
        onKeyDown={(event) => {
          if (event.key !== "Enter") return;
          event.preventDefault();
          onEnter();
        }}
        slotProps={{
          htmlInput: {
            inputMode: "numeric",
            "aria-label": label,
            style: { textAlign: "center" },
          },
        }}
        sx={{ width: 88 }}
      />
      <IconButton
        aria-label="One mark more"
        disabled={max !== null && value === max}
        onClick={() => onChange(clamp((value ?? -1) + 1))}
      >
        <AddIcon />
      </IconButton>
      {max !== null && <Box sx={{ color: t.ink3 }}>out of {max}</Box>}
    </Box>
  );
}
