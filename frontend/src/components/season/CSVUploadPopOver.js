import * as React from "react";
import { Alert, Box } from "@mui/material";
import Popover from "@mui/material/Popover";
import { useDispatch, useSelector } from "react-redux";
import { setAnchorEl } from "../../features/csvUploadPopOverSlice";
import BackendClient from "../../BackendClient";
import getSeasonCandidateList from "../../requests/getSeasonCandidateList";
import { useState } from "react";
import themes from "../../theme";

function UploadError({ error }) {
  return (
    <Alert severity="error" sx={{ mt: 1.5 }}>
      {error.detail}
      {error.errors && (
        <Box
          component="ul"
          tabIndex={0}
          aria-label="Values to fix"
          sx={{ m: 0, mt: 1, pl: 2.5, maxHeight: 240, overflowY: "auto" }}
        >
          {error.errors.map(({ row, column, value, message }) => (
            <li key={`${row} ${column} ${message}`}>
              Row {row}, {column}
              {value && ` "${value}"`}: {message}
            </li>
          ))}
        </Box>
      )}
    </Alert>
  );
}

export default function CSVUploadPopOver(props) {
  const dispatch = useDispatch();
  const anchorEl = useSelector((state) => state.csvUploadPopOver.anchorEl);
  const theme = useSelector((state) => state.theme.theme);
  const [file, changeFile] = useState(null);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  // Counts the uploads. A new key empties the file input, so that the same file can be chosen again once it's fixed.
  const [attempt, setAttempt] = useState(0);

  const handleClose = () => {
    dispatch(setAnchorEl(null));
    changeFile(null);
    setError(null);
  };
  let params = new URLSearchParams(window.location.search);
  const seasonid = params.get("sid");
  const open = Boolean(anchorEl);
  const id = open ? "simple-popover" : undefined;
  const onsubmit = async (e) => {
    e.preventDefault();
    let formData = new FormData();
    formData.append("seasonId", seasonid);
    formData.append("csv_file", file);

    setUploading(true);
    setError(null);
    try {
      await BackendClient.post(
        "candidates/upload_data_through_file/",
        formData,
      );
    } catch (err) {
      const data = err.response?.data;
      setError(
        data?.detail ? data : { detail: "Could not upload the file. Try again." },
      );
      changeFile(null);
      setAttempt((count) => count + 1);
      return;
    } finally {
      setUploading(false);
    }
    handleClose();
    const request = getSeasonCandidateList();
    request(dispatch, seasonid);
  };
  return (
    <div>
      <Popover
        id={id}
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{
          vertical: "top",
          horizontal: "right",
        }}
      >
        <Box sx={{ p: 1.5, maxWidth: 440 }}>
          <form onSubmit={onsubmit}>
            <input
              key={attempt}
              type="file"
              accept=".csv,text/csv"
              aria-label="Candidates CSV"
              onChange={(event) => {
                changeFile(event.target.files[0] ?? null);
              }}
            ></input>
            <input
              type="submit"
              value={uploading ? "Uploading…" : "Upload"}
              disabled={!file || uploading}
              style={{
                backgroundColor: themes[theme].secondary.main,
                opacity: !file || uploading ? 0.5 : 1,
              }}
            />
          </form>
          {error && <UploadError error={error} />}
        </Box>
      </Popover>
    </div>
  );
}
