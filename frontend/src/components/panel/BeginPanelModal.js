import {
  Alert,
  Box,
  Modal,
  Typography,
  TextField,
  FormControl,
  MenuItem,
} from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import { useDispatch, useSelector } from "react-redux";
import themes from "../../theme";
import {
  setStudent,
  setRound,
  resetTimer,
} from "../../features/panelModalSlice";
import { useEffect, useState } from "react";
import useSocket from "../../hooks/useSocket";
import { channels, readPanelEvent } from "../../hooks/socketEvents";
import {
  api,
  useGetPanelQuery,
  useGetRoundCandidatesQuery,
  useGetRoundsQuery,
  useUpdatePanelMutation,
} from "../../services/api";

export default function BeginPanelModal(props) {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.theme.theme);
  const { data: rounds = [] } = useGetRoundsQuery(props.season_id, {
    skip: !props.season_id,
  });
  const { data: panelData } = useGetPanelQuery(props.id, { skip: !props.id });
  const [updatePanel] = useUpdatePanelMutation();
  const [error, setError] = useState("");

  const {
    control,
    handleSubmit,
    setValue,
    reset,
    watch,
    formState: { isSubmitting },
  } = useForm({ defaultValues: { student: "", round: "" } });

  const selectedRound = watch("round");
  const activeRoundId = selectedRound || panelData?.current_round?.id;
  const { currentData: roundCandidates = [] } = useGetRoundCandidatesQuery(
    { round: activeRoundId },
    { skip: !activeRoundId, refetchOnMountOrArgChange: true },
  );
  const studentList = roundCandidates.map((row) => row.student);

  // Only follow panel assignments while choosing the next interview.
  useSocket(props.open && !isSubmitting ? channels.panels : null, (data) => {
    const event = readPanelEvent(data);
    if (event.kind === "panel" && String(event.panel) === String(props.id)) {
      dispatch(
        api.util.invalidateTags([
          { type: "Panel", id: props.id },
          "RoundCandidate",
        ]),
      );
    }
  });
  const handleClose = () => {
    props.setOpen(false);
  };
  const onSubmit = async (data) => {
    if (!data.student || !data.round) return;
    setError("");
    const current_date = new Date();
    try {
      await updatePanel({
        id: props.id,
        current_student: data.student,
        start_time: current_date,
        current_round: data.round,
      }).unwrap();
    } catch (err) {
      setError(
        err?.data?.detail || "Could not start the interview. Please try again.",
      );
      return;
    }
    dispatch(setStudent(data.student));
    dispatch(setRound(data.round));
    reset();
    handleClose();
    dispatch(resetTimer());
  };

  useEffect(() => {
    if (!panelData?.current_round || !panelData?.current_student) {
      reset();
      return;
    }
    setValue("round", panelData.current_round.id);
    setValue("student", panelData.current_student.id);
  }, [panelData, reset, setValue]);
  return (
    <Modal open={props.open} onClose={handleClose}>
      <Box
        sx={{
          position: "relative",
          width: "40rem",
          height: "30rem",
          backgroundColor: "background.paper",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          textAlign: "center",
        }}
      >
        <Typography variant="h2" color="secondary">
          Panel
        </Typography>
        <Box>
          <form onSubmit={handleSubmit(onSubmit)}>
            {error && (
              <Alert severity="error" onClose={() => setError("")}>
                {error}
              </Alert>
            )}
            <Controller
              name="round"
              control={control}
              label="Round"
              render={({ field }) => (
                <FormControl>
                  <TextField
                    select
                    {...field}
                    labelId="Round"
                    label="Round"
                    size="large"
                    color="secondary"
                    sx={{
                      input: { color: "primary.contrastText" },
                      width: "20rem",
                      margin: "1.5rem",
                    }}
                    onChange={(event) => {
                      field.onChange(event);
                      setValue("student", "");
                    }}
                    slotProps={{
                      input: {
                        style: { color: themes[theme].primary.contrastText },
                      },

                      inputLabel: {
                        style: { color: themes[theme].secondary.main },
                      },
                    }}
                  >
                    {rounds.map((round, id) => {
                      if (round.name != null) {
                        return (
                          <MenuItem
                            value={round.id}
                            key={round.id}
                            sx={{ color: "primary.contrastText" }}
                          >
                            {round.name}
                          </MenuItem>
                        );
                      }
                    })}
                  </TextField>
                </FormControl>
              )}
            />
            <br></br>
            <Controller
              name="student"
              control={control}
              label="Student"
              render={({ field }) => (
                <FormControl>
                  <TextField
                    select
                    {...field}
                    labelId="Student"
                    label="Student"
                    size="large"
                    color="secondary"
                    sx={{
                      input: { color: "primary.contrastText" },
                      margin: "1.5rem",
                      width: "20rem",
                    }}
                    slotProps={{
                      input: {
                        style: { color: themes[theme].primary.contrastText },
                      },

                      inputLabel: {
                        style: { color: themes[theme].secondary.main },
                      },
                    }}
                  >
                    {studentList.map((student, id) => {
                      if (student.name != null) {
                        return (
                          <MenuItem
                            value={student.id}
                            key={student.id}
                            sx={{ color: "primary.contrastText" }}
                          >
                            {student.name}
                          </MenuItem>
                        );
                      }
                    })}
                  </TextField>
                </FormControl>
              )}
            />
            <br></br>

            <input
              type="submit"
              value="begin"
              disabled={isSubmitting}
              style={{ backgroundColor: themes[theme].secondary.main }}
            />
          </form>
        </Box>
      </Box>
    </Modal>
  );
}
