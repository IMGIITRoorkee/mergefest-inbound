import {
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
import BackendClient from "../../BackendClient";
import {
  setStudent,
  setRound,
  setStudentData,
  setRoundData,
  setSectionData,
  setMarksData,
} from "../../features/panelModalSlice";
import { useCallback, useEffect, useState } from "react";
import getRoundList from "../../requests/getRoundList";
import { resetTimer } from "../../features/panelModalSlice";
import useSocket from "../../hooks/useSocket";
import { channels, readPanelEvent } from "../../hooks/socketEvents";

export default function BeginPanelModal(props) {
  const dispatch = useDispatch();
  const theme = useSelector((state) => state.theme.theme);
  const rounds = useSelector((state) => state.roundTab.roundData);
  const [studentList, changeStudentList] = useState([]);
  useEffect(() => {
    getRoundList()(dispatch, props.season_id);
  }, [dispatch, props.season_id]);
  const {
    control,
    handleSubmit,
    setValue,
    reset,
    formState: { isSubmitting },
  } = useForm({ defaultValues: { student: "", round: "" } });

  // Only follow panel assignments while choosing the next interview.
  useSocket(props.open && !isSubmitting ? channels.panels : null, (data) => {
    const event = readPanelEvent(data);
    if (event.kind === "panel" && String(event.panel) === String(props.id)) {
      loadAssignment();
    }
  });
  const handleClose = () => {
    props.setOpen(false);
  };
  const onSubmit = async (data) => {
    if (!data.student || !data.round) return;
    const current_date = new Date();
    dispatch(setStudent(data.student));
    dispatch(setRound(data.round));
    let StudentData = await BackendClient.get(
      "candidates/" + data.student + "/",
    ).then((res) => {
      return res.data;
    });
    dispatch(setStudentData(StudentData));
    let RoundData = await BackendClient.get(
      "round_candidates/?student=" + data.student,
    ).then((res) => {
      return res.data;
    });
    dispatch(setRoundData(RoundData));
    let sectionData = await BackendClient.get(
      "sectional_marks/?section__round=" +
        data.round +
        "&student=" +
        data.student,
    ).then((res) => {
      return res.data;
    });
    dispatch(setSectionData(sectionData));
    let marksData = await BackendClient.get(
      "round_candidates/get_projects_by_round/" + data.round + "/",
    ).then((res) => {
      return res.data;
    });
    dispatch(setMarksData(marksData));
    await BackendClient.patch(
      "panels/" + props.id + "/",
      { current_student: data.student, start_time: current_date, current_round: data.round },
      { withXSRFToken: true },
    );
    reset();
    changeStudentList([]);
    handleClose();
    dispatch(resetTimer());
  };
  const loadAssignment = useCallback(async () => {
    const { data } = await BackendClient.get(`panels/${props.id}/`);
    if (!data.current_round || !data.current_student) {
      reset();
      changeStudentList([]);
      return;
    }
    const candidates = await BackendClient.get(
      `round_candidates/?round=${data.current_round.id}`,
    );
    changeStudentList(candidates.data.map((row) => row.student));
    setValue("round", data.current_round.id);
    setValue("student", data.current_student.id);
  }, [props.id, reset, setValue]);

  useEffect(() => {
    loadAssignment();
  }, [loadAssignment]);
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
                    onChange={async (event) => {
                      field.onChange(event);
                      let data = await BackendClient.get(
                        "round_candidates/?round=" + event.target.value,
                      ).then((res) => {
                        return res.data;
                      });
                      let List = [];
                      for (let x in data) {
                        List.push(data[x].student);
                      }
                      changeStudentList(List);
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
