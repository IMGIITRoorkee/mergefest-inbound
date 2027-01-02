import { Alert, Box, Button, FormControl, TextField, Typography } from "@mui/material";
import { useState } from "react";
import { useForm, Controller } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import themes from "../../theme";
import roundCandidateError from "../../requests/roundCandidateError";
import RoundMovePopover from "../season/RoundMovePopOver";
import { setAnchorEl } from "../../features/roundMovePopOverSlice";
import {
  useLazyGetRoundCandidatesQuery,
  useUpdateRoundCandidateMutation,
} from "../../services/api";

export default function Result(props) {
  const round = useSelector((state) => state.panelModal.round);
  const student = useSelector((state) => state.panelModal.student);
  const dispatch = useDispatch();
  const [fetchRoundCandidates] = useLazyGetRoundCandidatesQuery();
  const [updateRoundCandidate] = useUpdateRoundCandidateMutation();
  const [error, setError] = useState("");
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm();
  const onSubmit = async (data) => {
    setError("");
    try {
      const rows = await fetchRoundCandidates({ round, student }, false).unwrap();
      for (const row of rows) {
        const remarks =
          row.remarks == null ? data.comment : row.remarks + " ; " + data.comment;
        await updateRoundCandidate({ id: row.id, remarks }).unwrap();
      }
    } catch (e) {
      setError(
        roundCandidateError(
          e?.response ? e : { response: { data: e?.data } },
          "Could not save the comment.",
        ),
      );
    }
  };
  const theme = useSelector((state) => state.theme.theme);
  return (
    <Box
      sx={{
        backgroundColor: themes[theme].background.paper,
        display: "flex",
        justifyContent: "space-between",
      }}
    >
      <Box sx={{ alignSelf: "center" }}>
        <form onSubmit={handleSubmit(onSubmit)}>
          {error && (
            <Alert severity="error" onClose={() => setError("")}>
              {error}
            </Alert>
          )}
          <Controller
            name="comment"
            control={control}
            label="Comment"
            render={({ field }) => (
              <FormControl>
                <TextField
                  {...field}
                  multiline
                  labelId="Comment"
                  label="Comment"
                  size="large"
                  color="secondary"
                  sx={{
                    input: { color: "primary.contrastText" },
                    width: "50rem",
                    margin: "1.5rem",
                  }}
                  slotProps={{
                    input: {
                      style: { color: themes[theme].primary.contrastText },
                    },

                    inputLabel: {
                      style: { color: themes[theme].secondary.main },
                    }
                  }}></TextField>
              </FormControl>
            )}
          />

          <input
            type="submit"
            value="evaluate"
            style={{
              backgroundColor: themes[theme].secondary.main,
              margin: "1.5rem",
            }}
          />
        </form>
      </Box>
      <Box sx={{ display: "flex", justifyContent: "space-around" }}>
        <Button
          variant="contained"
          color="green"
          size="large"
          sx={{ width: "8rem", alignSelf: "center", margin: "2.5rem" }}
          onClick={(event) => {
            dispatch(setAnchorEl(event.target));
          }}
        >
          <Typography sx={{ color: "#ffffff" }}> Move</Typography>
        </Button>
        <Button
          variant="contained"
          color="red"
          size="large"
          sx={{ width: "8rem", alignSelf: "center", margin: "2.5rem" }}
        >
          <Typography sx={{ color: "#ffffff" }}>Exterminate</Typography>
        </Button>
      </Box>
      <RoundMovePopover fromPanel={true} seasonId={props.seasonId} />
    </Box>
  );
}
