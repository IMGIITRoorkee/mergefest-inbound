import * as React from "react";
import { DataGrid, GridToolbar } from "@mui/x-data-grid";
import ConveyButton from "./ConveyButton";
import getInformation from "../../requests/getInformation";
import { useSelector, useDispatch } from "react-redux";
import { useEffect } from "react";
import BackendClient from "../../BackendClient";
import { Alert, Button } from "@mui/material";
import { firstPage } from "../grid";
import roundCandidateError from "../../requests/roundCandidateError";

const columns = [
  { field: "id", headerName: "ID", flex: 1, headerClassName: "headers" },
  { field: "name", headerName: "Name", flex: 10, headerClassName: "headers" },
  {
    field: "information",
    headerName: "Information",
    flex: 15,
    headerClassName: "headers",
  },
  { field: "phone", headerName: "Phone", flex: 10, headerClassName: "headers" },
  { field: "email", headerName: "Email", flex: 10, headerClassName: "headers" },
  {
    field: "conveyed",
    headerName: "Conveyed",
    flex: 8,
    display: "flex",
    renderCell: (conveyed, id) => <ConveyButton checked={conveyed} id={id} />,
    editable: true,
    headerClassName: "headers",
  },
  {
    field: "studentID",
    headerName: "SID",
    flex: 5,
    headerClassName: "headers",
  },
  {
    field: "DateAndTime",
    headerName: "DateAndTime",
    headerClassName: "headers",
    flex: 10,
    type: "dateTime",
    editable: "true",
  },
  {
    field: "sendEmail",
    headerName: "Send Email",
    flex: 10,
    display: "flex",
    renderCell: (row) => {
      return (
        <Button
          onClick={(event) => {
            BackendClient.post("info/email/", { data: row.row });
          }}
          color="secondary"
          variant="contained"
        >
          Send
        </Button>
      );
    },
    editable: true,
    headerClassName: "headers",
  },
];

export default function InformationTable() {
  const dispatch = useDispatch();
  const [error, setError] = React.useState("");
  const informationData = useSelector(
    (state) => state.information.informationData,
  );
  const seasonValue = useSelector((state) => state.season.value);
  useEffect(() => {
    const request = getInformation();
    request(dispatch, seasonValue);
  }, [dispatch, seasonValue]);
  const rows2 = [
    informationData.map((data, id) => {
      let dateAndTime = null;
      if (data.round_info.time_start) {
        // The API returns DD-MM-YYYY HH:mm:ss in Asia/Kolkata. The grid needs a Date.
        const [day, month, year, time] = data.round_info.time_start.split(/[- ]/);
        dateAndTime = new Date(`${year}-${month}-${day}T${time}+05:30`);
      }
      return {
        id: data.id,
        name: data.student.name,
        information: data.information,
        phone: data.student.mobile_no,
        email: data.student.email,
        conveyed: data.is_conveyed,
        studentID: data.student.id,
        DateAndTime: dateAndTime,
        roundInfoId: data.round_info.id,
      };
    }),
  ];
  return (
    <div style={{ height: "86vh", width: "100%" }}>
      {error && (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      <DataGrid
        rows={rows2[0]}
        columns={columns}
        initialState={firstPage(10)}
        pageSizeOptions={[10]}
        slots={{
          toolbar: GridToolbar,
        }}
        sx={{
          backgroundColor: "background.paper",
          color: "primary.contrastText",
          ".headers": {
            color: "secondary.main",
          },
        }}
        processRowUpdate={async (newRow, oldRow) => {
          if (newRow.DateAndTime?.getTime() === oldRow.DateAndTime?.getTime()) {
            return newRow;
          }
          setError("");
          try {
            await BackendClient.patch(
              `round_candidates/${newRow.roundInfoId}/`,
              { time_start: newRow.DateAndTime },
              { withXSRFToken: true, headers: { "Content-Type": "application/json" } },
            );
            return newRow;
          } catch (e) {
            setError(roundCandidateError(e, "Could not save the interview time."));
            return oldRow;
          }
        }}
        showToolbar
      />
    </div>
  );
}
