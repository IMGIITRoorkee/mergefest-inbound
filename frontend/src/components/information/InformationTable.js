import * as React from "react";
import { DataGrid, GridToolbar } from "@mui/x-data-grid";
import ConveyButton from "./ConveyButton";
import { useSelector } from "react-redux";
import { Box, Button, Typography } from "@mui/material";
import { commitCellEdits, firstPage } from "../grid";
import {
  useGetInformationQuery,
  useSendInformationEmailMutation,
  useUpdateInformationMutation,
  useUpdateRoundCandidateTimeMutation,
} from "../../services/api";

function parseTimeStart(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const match =
    typeof value === "string" &&
    value.match(/^(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2}):(\d{2})$/);
  if (match) {
    const [, day, month, year, hour, minute, second] = match;
    return new Date(
      Number(year),
      Number(month) - 1,
      Number(day),
      Number(hour),
      Number(minute),
      Number(second),
    );
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export default function InformationTable() {
  const seasonValue = useSelector((state) => state.season.value);
  const { data: informationData = [], isLoading } = useGetInformationQuery(
    seasonValue,
    { skip: !seasonValue },
  );
  const [updateInformation] = useUpdateInformationMutation();
  const [sendInformationEmail] = useSendInformationEmailMutation();
  const [updateRoundCandidateTime] = useUpdateRoundCandidateTimeMutation();
  const [sendStatus, setSendStatus] = React.useState({});

  const handleSendEmail = React.useCallback(
    async (id) => {
      setSendStatus((prev) => ({ ...prev, [id]: { status: "sending" } }));
      try {
        await sendInformationEmail(id).unwrap();
        setSendStatus((prev) => ({ ...prev, [id]: { status: "sent" } }));
      } catch (err) {
        const message = err?.data?.detail || "Failed to send";
        setSendStatus((prev) => ({
          ...prev,
          [id]: { status: "error", message },
        }));
      }
    },
    [sendInformationEmail],
  );

  const columns = React.useMemo(
    () => [
      { field: "id", headerName: "ID", flex: 1, headerClassName: "headers" },
      { field: "name", headerName: "Name", flex: 10, headerClassName: "headers" },
      {
        field: "information",
        headerName: "Information",
        flex: 15,
        headerClassName: "headers",
      },
      {
        field: "phone",
        headerName: "Phone",
        flex: 10,
        headerClassName: "headers",
      },
      {
        field: "email",
        headerName: "Email",
        flex: 10,
        headerClassName: "headers",
      },
      {
        field: "conveyed",
        headerName: "Conveyed",
        flex: 8,
        display: "flex",
        renderCell: (params) => (
          <ConveyButton
            checked={params}
            onToggle={(id, is_conveyed) => updateInformation({ id, is_conveyed })}
          />
        ),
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
        editable: true,
      },
      {
        field: "sendEmail",
        headerName: "Send Email",
        flex: 12,
        minWidth: 160,
        display: "flex",
        renderCell: (params) => {
          const rowStatus = sendStatus[params.row.id];
          return (
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Button
                disabled={rowStatus?.status === "sending"}
                onClick={() => handleSendEmail(params.row.id)}
                color="secondary"
                variant="contained"
              >
                Send
              </Button>
              {rowStatus?.status === "sent" && (
                <Typography variant="caption" color="success.main">
                  Sent
                </Typography>
              )}
              {rowStatus?.status === "error" && (
                <Typography variant="caption" color="error">
                  {rowStatus.message}
                </Typography>
              )}
            </Box>
          );
        },
        editable: true,
        headerClassName: "headers",
      },
    ],
    [handleSendEmail, sendStatus, updateInformation],
  );

  const rows = React.useMemo(
    () =>
      informationData.map((data) => ({
        id: data.id,
        name: data.student.name,
        information: data.information,
        phone: data.student.mobile_no,
        email: data.student.email,
        conveyed: data.is_conveyed,
        studentID: data.student.id,
        DateAndTime: parseTimeStart(data.round_info?.time_start),
        roundInfoId: data.round_info?.id ?? null,
      })),
    [informationData],
  );

  return (
    <div style={{ height: "86vh", width: "100%" }}>
      <DataGrid
        rows={rows}
        columns={columns}
        loading={isLoading}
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
        processRowUpdate={commitCellEdits((event) => {
          if (event.field === "DateAndTime" && event.row.roundInfoId) {
            updateRoundCandidateTime({
              id: event.row.roundInfoId,
              time_start:
                event.value instanceof Date
                  ? event.value.toISOString()
                  : event.value,
            });
          }
        })}
        showToolbar
      />
    </div>
  );
}
