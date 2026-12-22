import { useState, useEffect, useMemo, useReducer } from "react";
import { DataGrid, GRID_CHECKBOX_SELECTION_COL_DEF } from "@mui/x-data-grid";
import { useDispatch, useSelector } from "react-redux";
import { Alert, Button, Box, useMediaQuery, useTheme } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { setOpen } from "../../features/questionPaperModalSlice";
import QuestionPaperModal from "./QuestionPaperModal";
import BackendClient from "../../BackendClient";
import SectionAddModal from "./SectionAddModal";
import { setOpen as openSection } from "../../features/sectionAddModalSlice";
import { firstPage } from "../grid";
import useSocket from "../../hooks/useSocket";
import { channels } from "../../hooks/socketEvents";
import { PageHeader } from "../../design/components";
import { marksGrid as size } from "../../design/tokens";
import { roundColumns, gridStyle } from "./roundColumns";

export default function RoundTable({ round, next, children }) {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const theme = useTheme();
  const small = useMediaQuery(theme.breakpoints.down("sm"));
  const [grid, setGrid] = useState(null);
  const [error, setError] = useState("");
  const [revision, reload] = useReducer((n) => n + 1, 0);
  const sections = useSelector((state) => state.section.sectionData);
  useSocket(channels.season, reload);
  useEffect(() => {
    let active = true;
    BackendClient.get("round_candidates/get_marks_by_round/" + round.id + "/", {
      params: { summary: 1 },
    })
      .then(({ data }) => {
        if (active) {
          setGrid(data);
          setError("");
        }
      })
      .catch(() => {
        if (active) setError("Could not load the round.");
      });
    return () => {
      active = false;
    };
  }, [round.id, revision, sections]);

  const { columns, groups } = useMemo(
    () => roundColumns(grid?.sections, round.type, small),
    [grid?.sections, round.type, small],
  );
  const fields = grid?.sections?.flatMap((s) => s.questions) ?? [];
  const maximum = grid?.sections?.every((s) => s.max != null)
    ? grid.sections.reduce((sum, s) => sum + s.max, 0)
    : null;
  const missing = grid?.rows.reduce(
    (sum, row) => sum + fields.filter((q) => row[q.field] == null).length,
    0,
  );
  const visible = Boolean(grid?.sections);
  const rows = grid?.rows ?? [];
  async function save(row, previous) {
    const field = Object.keys(row).find((key) => row[key] !== previous[key]);
    if (!field) return row;
    const endpoint = field.startsWith("q") ? "marks" : "sectional_marks";
    await BackendClient.patch(endpoint + "/" + row.records[field] + "/", {
      marks: row[field] ?? null,
    });
    reload();
    return row;
  }
  return (
    <>
      <PageHeader
        trail={round.season.name + " / Rounds and marks"}
        title={round.name}
        meta={[
          round.candidate_count + " candidates",
          ...(visible && fields.length
            ? [
                fields.length + " questions",
                ...(maximum ? [maximum + " marks"] : []),
                missing + " answers not marked",
              ]
            : []),
        ]}
        actions={
          visible && (
            <>
              {round.type === "T" && (
                <Button
                  variant="outlined"
                  onClick={() => dispatch(setOpen(true))}
                >
                  Question paper
                </Button>
              )}
              <Button
                variant="outlined"
                onClick={() => dispatch(openSection(true))}
              >
                Add section
              </Button>
            </>
          )
        }
      />
      {children}
      {visible && (
        <>
          <QuestionPaperModal />
          <SectionAddModal />
        </>
      )}
      {error && (
        <Alert
          severity="error"
          action={<Button onClick={reload}>Retry</Button>}
        >
          {error}
        </Alert>
      )}
      <Box sx={{ height: size.height, maxHeight: "75vh" }}>
        <DataGrid
          key={String(visible)}
          rows={rows}
          loading={!grid && !error}
          columns={[
            {
              ...GRID_CHECKBOX_SELECTION_COL_DEF,
              width: size.checkbox,
              minWidth: size.checkbox,
              maxWidth: size.checkbox,
            },
            ...columns,
          ]}
          columnGroupingModel={groups}
          rowHeight={size.row}
          columnHeaderHeight={size.header}
          columnGroupHeaderHeight={size.group}
          pageSizeOptions={[10]}
          initialState={{
            ...firstPage(10),
            sorting: { sortModel: [{ field: "total_marks", sort: "desc" }] },
          }}
          checkboxSelection
          disableRowSelectionOnClick
          disableVirtualization={small}
          onCellDoubleClick={({ field, row }) => {
            if (field === "student_name")
              navigate("/student/" + row.student_id + "/");
          }}
          isCellEditable={({ row, field }) => Boolean(row.records[field])}
          processRowUpdate={save}
          onProcessRowUpdateError={() => setError("Unable to save this mark.")}
          sx={gridStyle(theme.palette.tokens, small)}
          showToolbar={visible}
        />
      </Box>
    </>
  );
}
