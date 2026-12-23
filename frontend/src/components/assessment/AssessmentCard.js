import { Card, Typography, Box } from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import { useEffect, useState } from "react";
import BackendClient from "../../BackendClient";
import getStudentByQuestion from "../../requests/getStudentsByQuestion";
import { commitCellEdits, firstPage } from "../grid";

export default function AssessmentCard(props) {
  const [studentData, setStudentData] = useState([]);
  useEffect(() => {
    getStudentByQuestion(props.question.id, setStudentData);
  }, [props.question.id]);
  // In a round marked without names, the backend sends a code and no student.
  const blind = [
    ...(studentData.checked ?? []),
    ...(studentData.unchecked ?? []),
  ].some((question) => question.candidate_code);
  const columns = [
    {
      field: "name",
      headerName: blind ? "Code" : "Name",
      minWidth: blind ? 64 : undefined,
      hideable: "true",
      flex: 50,
    },
    {
      field: "studentId",
      headerName: "SID",
      hideable: "true",
      type: "number",
      flex: 50,
    },
    {
      field: "marks",
      headerName: "Marks",
      hideable: "true",
      type: "number",
      editable: "true",
      flex: 50,
    },
  ].filter((column) => !blind || column.field !== "studentId");
  const [checkedRows, setCheckedRows] = useState([]);
  const [uncheckedRows, setUnCheckedRows] = useState([]);

  useEffect(() => {
    let checked_rows = [];
    let unchecked_rows = [];
    studentData.checked &&
      studentData.checked.map((question, id) => {
        checked_rows.push({
          name: question.candidate_code ?? question.student.name,
          studentId: question.student?.id,
          marks: question.marks,
          id: question.id,
        });
      });
    studentData.unchecked &&
      studentData.unchecked.map((question, id) => {
        unchecked_rows.push({
          name: question.candidate_code ?? question.student.name,
          studentId: question.student?.id,
          marks: question.marks,
          id: question.id,
        });
      });
    setCheckedRows(checked_rows);
    setUnCheckedRows(unchecked_rows);
  }, [studentData]);
  return (
    <Card
      sx={{ height: "80%", width: "30%", padding: "1rem", marginLeft: "2rem" }}
    >
      <Box>
        <Typography color="secondary" variant="h5" align="center">
          {props.question.question_name}
        </Typography>
        <Typography
          sx={{
            color: "primary.contrastText",
          }}
        >
          {props.question.question_text}
        </Typography>
        <Box sx={{ display: "flex" }}>
          <Typography color="secondary">Max Marks:</Typography>
          <Typography
            sx={{
              color: "primary.contrastText",
            }}
          >
            100
          </Typography>
        </Box>
      </Box>
      <Box sx={{ width: "100%" }}>
        <Typography color="secondary" align="center">
          Unchecked
        </Typography>
        <DataGrid
          sx={{
            width: "100%",
            ".headers": {
              color: "secondary.main",
            },
            backgroundColor: "background.paper",
            color: "primary.contrastText",
          }}
          rows={uncheckedRows}
          columns={columns}
          autoHeight
          pageSizeOptions={[4]}
          initialState={{
            ...firstPage(4),
            columns: {
              columnVisibilityModel: {
                studentId: false,
              },
            },
          }}
          processRowUpdate={commitCellEdits((data) => {
            BackendClient.patch("/marks/" + data.id + "/", {
              marks: data.value,
            }).then((res) => {
              getStudentByQuestion(props.question.id, setStudentData);
            });
          })}
        ></DataGrid>
        <Typography color="secondary" align="center">
          Checked
        </Typography>
        <DataGrid
          rows={checkedRows}
          columns={columns}
          autoHeight
          pageSizeOptions={[4]}
          initialState={{
            ...firstPage(4),
            columns: {
              columnVisibilityModel: {
                studentId: false,
              },
            },
          }}
          processRowUpdate={commitCellEdits((data) => {
            BackendClient.patch("/marks/" + data.id, {
              marks: data.value,
            }).then((res) => {
              getStudentByQuestion(props.question.id, setStudentData);
            });
          })}
          sx={{
            ".headers": {
              color: "secondary.main",
            },
            backgroundColor: "background.paper",
            color: "primary.contrastText",
            " &.MuiDataGrid-footerContainer": {
              color: "#ffffff",
            },
          }}
        ></DataGrid>
      </Box>
    </Card>
  );
}
