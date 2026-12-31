import * as React from "react";
import { DataGrid, GridToolbar } from "@mui/x-data-grid";
import ConveyButton from "./ConveyButton";
import { useSelector } from "react-redux";
import { Alert, Box, Button, Typography } from "@mui/material";
import { firstPage } from "../grid";
import {
  useGetInformationQuery,
  useSendInformationEmailMutation,
  useUpdateInformationMutation,
  useUpdateRoundCandidateTimeMutation,
} from "../../services/api";
import roundCandidateError from "../../requests/roundCandidateError";

export default function InformationTable() {
  const [error, setError] = React.useState("");
  const seasonValue = useSelector((state) => state.season.value);
  const { currentData: informationData = [], isFetching } =
    useGetInformationQuery(seasonValue, {
      skip: !seasonValue,
      refetchOnMountOrArgChange: true,
    });
  const [updateInformation] = useUpdateInformationMutation();
  const [sendInformationEmail] = useSendInformationEmailMutation();
  const [updateRoundCandidateTime] = useUpdateRoundCandidateTimeMutation();
  const [sendStatus, setSendStatus] = React.useState({});

  const handleToggleConveyed = React.useCallback(
    async (id, is_conveyed) => {
      setError("");
      try {
        await updateInformation({
          seasonId: seasonValue,
          id,
          is_conveyed,
        }).unwrap();
      } catch (err) {
        setError(
          roundCandidateError(
            { response: { data: err?.data } },
            "Could not save conveyed status.",
          ),
        );
      }
    },
    [seasonValue, updateInformation],
  );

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
          <ConveyButton checked={params} onToggle={handleToggleConveyed} />
        ),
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
        headerClassName: "headers",
      },
    ],
    [handleSendEmail, handleToggleConveyed, sendStatus],
  );

  const rows = React.useMemo(
    () =>
      informationData.map((data) => {
        let dateAndTime = null;
        if (data.round_info?.time_start) {
          // The API returns DD-MM-YYYY HH:mm:ss in Asia/Kolkata. The grid needs a Date.
          const [day, month, year, time] =
            data.round_info.time_start.split(/[- ]/);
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
          roundInfoId: data.round_info?.id ?? null,
        };
      }),
    [informationData],
  );
  return (
    <div style={{ height: "86vh", width: "100%" }}>
      {error && (
        <Alert severity="error" onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      <DataGrid
        rows={rows}
        columns={columns}
        loading={isFetching}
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
          if (
            !newRow.roundInfoId ||
            newRow.DateAndTime?.getTime() === oldRow.DateAndTime?.getTime()
          ) {
            return newRow;
          }
          setError("");
          try {
            await updateRoundCandidateTime({
              id: newRow.roundInfoId,
              time_start: newRow.DateAndTime,
            }).unwrap();
            return newRow;
          } catch (e) {
            setError(
              roundCandidateError(
                { response: { data: e?.data } },
                "Could not save the interview time.",
              ),
            );
            return oldRow;
          }
        }}
        showToolbar
      />
    </div>
  );
}
