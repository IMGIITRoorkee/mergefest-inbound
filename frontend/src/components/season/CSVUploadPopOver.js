import * as React from "react";
import Popover from "@mui/material/Popover";
import { useDispatch, useSelector } from "react-redux";
import { setAnchorEl } from "../../features/csvUploadPopOverSlice";
import { useUploadCandidatesMutation } from "../../services/api";
import Alert from "@mui/material/Alert";
import { useState } from "react";
import themes from "../../theme";

export default function CSVUploadPopOver(props) {
  const dispatch = useDispatch();
  const anchorEl = useSelector((state) => state.csvUploadPopOver.anchorEl);
  const theme = useSelector((state) => state.theme.theme);

  const [uploadCandidates, { isLoading }] = useUploadCandidatesMutation();
  const [error, setError] = useState(null);
  const handleClose = () => {
    setError(null);
    changeFile(null);
    dispatch(setAnchorEl(null));
  };
  let params = new URLSearchParams(window.location.search);
  const seasonid = params.get("sid");
  const open = Boolean(anchorEl);
  const id = open ? "simple-popover" : undefined;
  const [file, changeFile] = useState();
  const onsubmit = async (e) => {
    e.preventDefault();
    let formData = new FormData();
    formData.append("seasonId", seasonid);
    formData.append("csv_file", file);

    setError(null);
    try {
      await uploadCandidates(formData).unwrap();
      handleClose();
    } catch (err) {
      setError(
        err.data?.detail
          ? err.data
          : { detail: "Could not upload the file. Try again." },
      );
      changeFile(null);
      e.target.reset();
    }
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
        <form onSubmit={onsubmit}>
          {error && (
            <Alert severity="error">
              {error.detail}
              {error.errors?.map(({ row, column, value, message }) => (
                <div key={`${row}-${column}`}>
                  Row {row}, {column} ({value}): {message}
                </div>
              ))}
            </Alert>
          )}
          <input
            disabled={isLoading}
            type="file"
            onChange={(event) => {
              changeFile(event.target.files[0]);
            }}
          ></input>
          <input
            type="submit"
            disabled={!file || isLoading}
            style={{ backgroundColor: themes[theme].secondary.main }}
          />
        </form>
      </Popover>
    </div>
  );
}
