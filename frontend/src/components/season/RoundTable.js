import PercentagePopOver from "./PercentagePopOver";
import { CutSummary, RoundActions } from "./RoundActions";
import getRoundList from "../../requests/getRoundList";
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
import { firstPage, selectedRows } from "../grid";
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
  const [criteria, setCriteria] = useState({
    field: "total_marks",
    percent: 100,
  });
  const [applied, setApplied] = useState(false);
  const [sort, setSort] = useState([{ field: "total_marks", sort: "desc" }]);
  const [filtered, setFiltered] = useState(false);
  const [selection, setSelection] = useState({
    type: "include",
    ids: new Set(),
  });
  const clear = () => setSelection({ type: "include", ids: new Set() });
  const paperOpen = useSelector((state) => state.questionPaperModal.open);
  const [grid, setGrid] = useState(null);
  const [actionError, setActionError] = useState("");
  const [error, setError] = useState("");
  const [revision, reload] = useReducer((n) => n + 1, 0);
  const sections = useSelector((state) => state.section.sectionData);
  useSocket(channels.season, reload);
  useEffect(() => {
    let active = true;
    BackendClient.get("round_candidates/get_marks_by_round/" + round.id + "/", {
      params: {
        summary: 1,
        percent: criteria.percent,
        "filter-field": criteria.field,
      },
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
  }, [round.id, revision, sections, criteria]);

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
  const selected = selectedRows(selection, rows);
  const cut =
    applied &&
    grid?.cut?.field === criteria.field &&
    grid.cut.percent === criteria.percent
      ? grid.cut
      : null;
  const qualified = new Set(cut?.ids);
  const ranked =
    !filtered && sort[0]?.sort === "desc" && sort[0].field === cut?.field;
  const boundary = ranked ? cut.ids.at(-1) : null;
  async function save(row, previous) {
    const field = Object.keys(row).find((key) => row[key] !== previous[key]);
    if (!field) return row;
    const endpoint = field.startsWith("q") ? "marks" : "sectional_marks";
    await BackendClient.patch(
      endpoint + "/" + row.records[field] + "/",
      {
        marks: row[field] ?? null,
      },
      { withXSRFToken: true },
    );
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
                missing +
                  (missing === 1
                    ? " answer not marked"
                    : " answers not marked"),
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
          {!paperOpen && <SectionAddModal />}
        </>
      )}
      {visible && (
        <Box sx={{ my: 1 }}>
          <PercentagePopOver
            columns={columns}
            value={criteria}
            onApply={(value) => {
              clear();
              setApplied(true);
              setCriteria(value);
              setSort([{ field: value.field, sort: "desc" }]);
            }}
          />
          {cut && (
            <CutSummary
              grid={grid}
              columns={columns}
              onSelect={() => setSelection({ type: "include", ids: qualified })}
            />
          )}
        </Box>
      )}
      {actionError && (
        <Alert severity="error" onClose={() => setActionError("")}>
          {actionError}
        </Alert>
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
          }}
          sortModel={visible ? sort : []}
          onSortModelChange={setSort}
          onFilterModelChange={(model) =>
            setFiltered(
              Boolean(model.items.length || model.quickFilterValues?.length),
            )
          }
          getRowClassName={({ id }) =>
            qualified.has(id)
              ? id === boundary
                ? "qualified boundary"
                : "qualified"
              : ""
          }
          rowSelectionModel={selection}
          onRowSelectionModelChange={setSelection}
          disableRowSelectionExcludeModel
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
      {visible && selected.length > 0 && (
        <RoundActions
          selected={selected}
          next={next}
          season={round.season.id}
          onClear={clear}
          onError={setActionError}
          onRefresh={() => {
            reload();
            getRoundList()(dispatch, round.season.id);
          }}
        />
      )}
    </>
  );
}
