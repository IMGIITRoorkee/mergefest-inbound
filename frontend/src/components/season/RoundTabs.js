import { Box, Button, Tabs, Tab, useTheme } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { useSelector, useDispatch } from "react-redux";
import { changeRoundValue } from "../../features/roundTabSlice";
import { setOpen } from "../../features/roundModalSlice";
import AddRoundModal from "./AddRoundModal";
import { type } from "../../design/tokens";

export default function RoundTabs({ rounds }) {
  const value = useSelector((state) => Number(state.roundTab.value));
  const count = useSelector(
    (state) => state.seasonCandidateList.seasonCandidateListData.length,
  );
  const year = useSelector((state) => state.user.year);
  const dispatch = useDispatch();
  const t = useTheme().palette.tokens;
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
      <Tabs
        value={value}
        onChange={(_, id) => dispatch(changeRoundValue(id))}
        variant="scrollable"
        scrollButtons="auto"
        aria-label="Recruitment rounds"
        sx={{ minWidth: 0, "& .MuiTabs-indicator": { display: "none" } }}
      >
        {[{ id: 0, name: "Candidates", candidate_count: count }, ...rounds].map(
          (step) => (
            <Tab
              key={step.id}
              value={step.id}
              label={
                <Box>
                  {step.name}
                  <Box component="span" sx={{ ml: 1, color: t.ink3 }}>
                    {step.candidate_count}
                  </Box>
                </Box>
              }
              sx={{
                ...type.body,
                fontWeight: 500,
                textTransform: "none",
                border: 1,
                borderRadius: 1,
                mr: 1,
                px: 2,
                color: t.ink,
                borderColor: t.line,
                bgcolor: t.surface,
                "&.Mui-selected": {
                  color: t.accent,
                  borderColor: t.accent,
                  bgcolor: t.accentSoft,
                },
              }}
            />
          ),
        )}
      </Tabs>
      {year > 2 && (
        <Button
          aria-label="Add round"
          onClick={() => dispatch(setOpen(true))}
          sx={{ color: t.accent, flexShrink: 0 }}
        >
          <AddIcon />
          <Box sx={{ display: { xs: "none", sm: "block" } }}>Add round</Box>
        </Button>
      )}
      <AddRoundModal />
    </Box>
  );
}
