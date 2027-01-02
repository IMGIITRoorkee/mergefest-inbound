import * as React from "react";
import {
  DataGrid,
  GridFooter,
  GridFooterContainer,
  GridToolbarContainer,
  GridToolbarColumnsButton,
  GridToolbarFilterButton,
  GridToolbarExport,
  GridToolbarDensitySelector,
  useGridApiRef,
} from "@mui/x-data-grid";
import { useDispatch, useSelector } from "react-redux";
import { Alert, Button, Typography, Box, Checkbox } from "@mui/material";
import RoundMovePopover from "./RoundMovePopOver";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelIcon from "@mui/icons-material/Cancel";
import { setSelectionModel } from "../../features/candidateSelectionSlice";
import { setAnchorEl } from "../../features/roundMovePopOverSlice";
import {
  useDeleteCandidatesMutation,
  useUpdateCandidateMutation,
} from "../../services/api";
import CSVUploadPopOver from "./CSVUploadPopOver";
import { setAnchorEl as setAnchor } from "../../features/csvUploadPopOverSlice";
import { useState } from "react";
import ConfirmDelete from "../ConfirmDelete";
import { firstPage, selectedRows } from "../grid";

const FIXED_COLUMNS = [
  {
    field: "id",
    headerName: "ID",
    flex: 1,
    headerClassName: "super-app-theme--header",
  },
  {
    field: "name",
    headerName: "Name",
    flex: 10,
    editable: true,
    headerClassName: "super-app-theme--header",
  },
  {
    field: "mobile_no",
    headerName: "Phone",
    flex: 10,
    editable: true,
    headerClassName: "super-app-theme--header",
  },
  {
    field: "email",
    headerName: "Email",
    flex: 10,
    editable: true,
    headerClassName: "super-app-theme--header",
  },

  {
    field: "enrollment_number",
    headerName: "Enrollment Number",
    flex: 10,
    editable: true,
    headerClassName: "super-app-theme--header",
  },
  {
    field: "is_exterminated",
    headerName: "Status",
    flex: 10,
    type: "boolean",
    headerClassName: "super-app-theme--header",
    editable: true,

    display: "flex",

    renderCell: (status, id) => {
      return status.value ? (
        <CancelIcon color="red"></CancelIcon>
      ) : (
        <CheckCircleIcon color="green"> </CheckCircleIcon>
      );
    },
  },
  {
    field: "candidate_from",
    headerName: "From",
    headerClassName: "super-app-theme--header",
    flex: 10,
    display: "flex",
    renderCell: (from, id) => {
      return from.value == "T" ? (
        <Typography>Test</Typography>
      ) : from.value == "P" ? (
        <Typography>Project</Typography>
      ) : (
        <Typography>Other</Typography>
      );
    },
  },
];
function CustomToolbar() {
  return (
    <GridToolbarContainer>
      <GridToolbarColumnsButton sx={{ color: "secondary.main" }} />
      <GridToolbarFilterButton sx={{ color: "secondary.main" }} />
      <GridToolbarDensitySelector sx={{ color: "secondary.main" }} />
      <GridToolbarExport sx={{ color: "secondary.main" }} />
    </GridToolbarContainer>
  );
}

export default function CandidateListTable({ seasonId, candidates }) {
  const apiRef = useGridApiRef();
  const [columns, setColumns] = useState(FIXED_COLUMNS);
  const [updateCandidate] = useUpdateCandidateMutation();
  const [deleteCandidates] = useDeleteCandidatesMutation();
  const [error, setError] = useState("");
  const year = useSelector((state) => state.user.year);
  React.useEffect(() => {
    if (year > 2) {
      let columns1 = [
        ...FIXED_COLUMNS,
        {
          field: "branch",
          headerName: "Branch",
          flex: 10,
          editable: true,
          headerClassName: "super-app-theme--header",
        },
        {
          field: "CG",
          headerName: "CG",
          flex: 10,
          type: "number",
          editable: true,
          headerClassName: "super-app-theme--header",
        },
      ];
      setColumns(columns1);
    }
  }, [year]);

  const selectionModel = useSelector(
    (state) => state.candidateSelection.selectionModel,
  );
  const dispatch = useDispatch();
  const handleClick = (event) => {
    dispatch(setAnchorEl(event.currentTarget));
  };
  const handleButtonClick = (event) => {
    dispatch(setAnchor(event.currentTarget));
  };
  const CustomCheckBox = (props) => {
    return (
      <Checkbox
        sx={{ color: "secondary.main" }}
        {...props}
        color="secondary"
      ></Checkbox>
    );
  };

  const studentdeleteFEl = React.useRef();
  const [deleteStudentPopOverAnchorEl, setDeletePopOverAnchorEl] =
    useState(false);
  const deleteStudent = async () => {
    setDeletePopOverAnchorEl(false);
    setError("");
    try {
      await deleteCandidates(selectionModel.map(({ id }) => id)).unwrap();
    } catch {
      setError("Could not delete all selected candidates.");
    }
  };

  async function saveCandidate(newRow, oldRow) {
    const field = Object.keys(newRow).find(
      (key) => newRow[key] !== oldRow[key],
    );
    if (!field) return oldRow;
    setError("");
    try {
      const saved = await updateCandidate({
        seasonId,
        id: newRow.id,
        [field]: newRow[field],
      }).unwrap();
      const current = apiRef.current?.getRow(newRow.id) ?? oldRow;
      return { ...current, [field]: saved[field] };
    } catch {
      setError(
        "Could not save the edit. The previous value has been restored.",
      );
      return apiRef.current?.getRow(newRow.id) ?? oldRow;
    }
  }

  const handleDeletePopOverClose = () => {
    setDeletePopOverAnchorEl(false);
  };
  const CustomFooter = () => {
    return (
      <GridFooterContainer>
        <GridFooter sx={{ backgroundcolor: "primary.contrastText" }} />
        <Box>
          <Button
            variant="contained"
            color="secondary"
            onClick={handleButtonClick}
          >
            Upload CSV
          </Button>
          <CSVUploadPopOver></CSVUploadPopOver>
        </Box>

        <Box>
          <Button
            ref={studentdeleteFEl}
            sx={{ color: "orange" }}
            onClick={(event) => {
              setDeletePopOverAnchorEl(studentdeleteFEl);
            }}
          >
            Delete
          </Button>
          <ConfirmDelete
            anchorEl={deleteStudentPopOverAnchorEl}
            onClose={handleDeletePopOverClose}
            deleteAction={deleteStudent}
          />
          <Button onClick={handleClick} sx={{ color: "secondary.main" }}>
            <Typography>Move</Typography>
          </Button>

          <RoundMovePopover />
        </Box>
      </GridFooterContainer>
    );
  };

  return (
    <div style={{ height: "86vh", width: "100%" }}>
      {error && (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      <DataGrid
        apiRef={apiRef}
        rows={candidates}
        columns={columns}
        initialState={firstPage(10)}
        pageSizeOptions={[10]}
        slots={{
          toolbar: CustomToolbar,
          footer: CustomFooter,
          baseCheckbox: CustomCheckBox,
        }}
        sx={{
          backgroundColor: "background.paper",
          color: "primary.contrastText",
          "& .super-app-theme--header": {
            color: "secondary.main",
          },
        }}
        onRowSelectionModelChange={(selection) => {
          const selected = selectedRows(selection, candidates);
          dispatch(
            setSelectionModel(
              selected.map((row) => ({ ...row, student_id: row.id })),
            ),
          );
        }}
        checkboxSelection
        disableRowSelectionOnClick
        processRowUpdate={saveCandidate}
        showToolbar
      ></DataGrid>
    </div>
  );
}
