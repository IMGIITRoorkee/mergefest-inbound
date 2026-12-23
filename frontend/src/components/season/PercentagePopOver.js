import { useState } from "react";
import { Box, Button, MenuItem, Popover, TextField } from "@mui/material";

export default function PercentagePopOver({ columns, value, onApply }) {
  const [anchor, setAnchor] = useState(null);
  const [field, setField] = useState(value.field);
  return (
    <>
      <Button
        variant="outlined"
        onClick={(e) => {
          setField(value.field);
          setAnchor(e.currentTarget);
        }}
      >
        Shortlist
      </Button>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      >
        <Box
          component="form"
          sx={{ display: "grid", gap: 2, p: 2 }}
          onSubmit={(event) => {
            event.preventDefault();
            onApply({
              field,
              percent: Number(new FormData(event.currentTarget).get("percent")),
            });
            setAnchor(null);
          }}
        >
          <TextField
            label="Rank by"
            select
            value={field}
            onChange={(e) => setField(e.target.value)}
          >
            {columns
              .filter((c) => c.type === "number")
              .map((c) => (
                <MenuItem key={c.field} value={c.field}>
                  {c.description || c.headerName}
                </MenuItem>
              ))}
          </TextField>
          <TextField
            name="percent"
            required
            label="Percent"
            defaultValue={value.percent}
            type="number"
            slotProps={{ htmlInput: { min: 0, max: 100, step: 1 } }}
          />
          <Button variant="contained" type="submit">
            Apply cut
          </Button>
        </Box>
      </Popover>
    </>
  );
}
