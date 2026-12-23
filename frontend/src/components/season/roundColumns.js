import { Box } from "@mui/material";
import { NotMarked } from "../../design/components";
import { marksGrid as size, type } from "../../design/tokens";

function scoreCell({ value, row, field }) {
  if (value == null) return <NotMarked />;
  const z = row.z[field];
  if (z == null) return value;
  return (
    <Box sx={{ ...type.body, fontWeight: 600, textAlign: "center" }}>
      <span>{value}</span>
      <Box sx={{ ...type.label, color: (theme) => theme.palette.tokens.ink3 }}>
        z {z.toFixed(2)}
      </Box>
    </Box>
  );
}

function score(field, headerName, editable = false) {
  return {
    field,
    headerName,
    minWidth: size.score,
    flex: 1,
    type: "number",
    align: "center",
    headerAlign: "center",
    editable,
    renderCell: scoreCell,
    cellClassName: "score",
    getSortComparator: (direction) => (a, b) => {
      if (a == null || b == null) return Number(a == null) - Number(b == null);
      return direction === "desc" ? b - a : a - b;
    },
  };
}

export function roundColumns(sections, kind, small, blind) {
  const columns = [
    {
      field: blind ? "candidate_code" : "student_name",
      headerName: blind ? "Code" : "Candidate",
      hideable: false,
      width: small ? size.compactName : size.name,
      resizable: false,
    },
  ];
  const groups = [];
  if (!sections) return { columns, groups };
  columns.push(score("total_marks", "Total"));
  if (kind === "P")
    columns.push({
      field: "submission_link",
      headerName: "Submission link",
      width: size.name,
    });
  if (kind !== "T")
    columns.push({ field: "panel", headerName: "Panel", width: size.name });
  let number = 0;
  for (const section of sections) {
    const children = [];
    for (const question of section.questions) {
      const label = "Q" + ++number;
      columns.push({
        ...score(question.field, label, true),
        description: question.name,
        renderHeader: () => (
          <Box sx={{ ...type.label, textAlign: "center", overflow: "hidden" }}>
            {label}
            <Box
              sx={{
                overflow: "hidden",
                textOverflow: "ellipsis",
                color: (theme) => theme.palette.tokens.ink3,
              }}
            >
              {question.name.replace(/^Q\d+\s*/i, "")}
            </Box>
          </Box>
        ),
      });
      children.push({ field: question.field });
    }
    columns.push(
      score(
        section.field,
        children.length ? "Subtotal" : section.name,
        !children.length,
      ),
    );
    columns.at(-1).description = section.name + " total";
    children.push({ field: section.field });
    groups.push({
      groupId: section.field,
      headerName:
        section.name + (section.max == null ? "" : " / " + section.max),
      children,
    });
  }
  return { columns, groups };
}

export function gridStyle(t, small, blind) {
  // Above the scrolled headers' column separators, which the grid draws at z-index 30.
  const fixed = { position: "sticky", zIndex: 31, backgroundColor: t.surface };
  const edge = { borderRight: 1, borderRightColor: t.line };
  const pinned = size.compactName + size.checkbox;
  return {
    ...type.body,
    backgroundColor: t.surface,
    color: t.ink,
    borderColor: t.line,
    "& .MuiDataGrid-columnHeader": {
      ...type.label,
      backgroundColor: t.surface,
      px: 0.5,
    },
    "& .score": {
      px: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
    },
    '& [data-field="total_marks"]': { backgroundColor: t.accentSoft },
    "& .MuiCheckbox-root.Mui-checked": { color: t.accent },
    "& .qualified .MuiDataGrid-cell": { backgroundColor: t.accentSoft },
    "& .boundary .MuiDataGrid-cell": {
      borderBottom: size.divider,
      borderColor: t.accent,
    },
    ...(small && {
      '& [data-field="__check__"]': { ...fixed, left: 0 },
      '& [data-field="student_name"]': {
        ...fixed,
        ...edge,
        left: size.checkbox,
      },
      '& [data-field="candidate_code"]': { ...fixed, ...edge, left: 0 },
      // Stop on a whole column, so half a mark never sits beside the names.
      "& .MuiDataGrid-virtualScroller": {
        scrollSnapType: "x mandatory",
        scrollPaddingLeft: (blind ? size.compactName : pinned) + "px",
      },
      "& .MuiDataGrid-columnHeader:not(.MuiDataGrid-columnHeader--filledGroup, .MuiDataGrid-columnHeader--emptyGroup)":
        { scrollSnapAlign: "start" },
      "& .MuiDataGrid-toolbar": { flexWrap: "wrap" },
    }),
  };
}
