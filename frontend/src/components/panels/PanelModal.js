import { useDispatch, useSelector } from "react-redux";
import {
  setOpen,
  setStudent,
  setRound,
  setStudentData,
  setRoundData,
  setSectionData,
  setMarksData,
} from "../../features/panelModalSlice";
import {
  Alert,
  Modal,
  Box,
  MenuItem,
  FormControl,
  Typography,
  Button,
  TextField,
} from "@mui/material";
import { useForm, Controller } from "react-hook-form";
import BackendClient from "../../BackendClient";
import roundCandidateError from "../../requests/roundCandidateError";
import { useState } from "react";
import { DataGrid } from "@mui/x-data-grid";
import themes from "../../theme";
import RoundMovePopover from "../season/RoundMovePopOver";
import { setAnchorEl } from "../../features/roundMovePopOverSlice";
import { setOpen as sectionAddModalOpenFunction } from "../../features/sectionAddModalSlice";
import AddIcon from "@mui/icons-material/Add";
import SectionAddModal from "../season/SectionAddModal";
import { firstPage } from "../grid";
export default function PanelModal() {
  let rows = [];
  let columns = [];
  const open = useSelector((state) => state.panelModal.open);
  const rounds = useSelector((state) => state.roundTab.roundData);
  const theme = useSelector((state) => state.theme.theme);
  const panel = useSelector((state) => state.panelModal.panel);
  const dispatch = useDispatch();
  const [commentError, setCommentError] = useState("");
  const handleClose = () => {
    setCommentError("");
    dispatch(setOpen(false));
  };
  const onSubmit = async (data) => {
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
      "sections/?round=" + data.round,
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
    BackendClient.patch("panels/" + panel + "/", {
      current_student: data.student,
    });
  };
  const style = {
    position: "relative",
    backgroundColor: themes[theme].background.paper,
    color: themes[theme].primary.contrastText,
    width: 1200,
    height: 1000,
    top: "50%",
    left: "50%",
    transform: "translate(-50%, -50%)",
    textAlign: "center",
    borderRadius: 5,
  };
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    defaultValues: {
      student: null,
      round: null,
    },
  });
  const {
    control: control2,
    handleSubmit: handleCommentSubmit,
    formState: { errors: errors2 },
  } = useForm({
    defaultValues: {},
  });
  const [studentList, changeStudentList] = useState([]);
  const studentData = useSelector((state) => state.panelModal.studentData);
  const sectionData = useSelector((state) => state.panelModal.sectionData);
  const marksData = useSelector((state) => state.panelModal.marksData);
  const student = useSelector((state) => state.panelModal.student);
  const roundData = useSelector((state) => state.panelModal.roundData);
  const round = useSelector((state) => state.panelModal.round);
  let column = {};
  let row = {};
  for (let x in sectionData) {
    column = [];
    column = {
      field: sectionData[x].name,
      headerName: sectionData[x].name,
      editable: "true",
      headerClassName: "headers",
    };
    columns.push(column);
  }
  for (let x in marksData) {
    if (marksData[x].student_id == student) {
      rows.push(marksData[x]);
    }
  }

  const onCommentSubmit = async (data) => {
    setCommentError("");
    try {
      const { data: roundInfo } = await BackendClient.get("round_candidates/", {
        params: { round, student },
      });
      for (const row of roundInfo) {
        const remarks = row.remarks == null ? data.message : row.remarks + " , " + data.message;
        await BackendClient.patch(
          `round_candidates/${row.id}/`,
          { remarks },
          { withXSRFToken: true },
        );
      }
    } catch (e) {
      setCommentError(roundCandidateError(e, "Could not save the comment."));
    }
  };
  const handleClick = (event) => {
    dispatch(setAnchorEl(event.currentTarget));
  };
  return (
    <Modal onClose={handleClose} open={open} onBackdropClick={handleClose}>
      <Box sx={style}>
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
                    size="small"
                    color="secondary"
                    sx={{
                      input: { color: "primary.contrastText" },
                      width: "14rem",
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
                    size="small"
                    color="secondary"
                    sx={{
                      input: { color: "primary.contrastText" },
                      width: "14rem",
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
              style={{ backgroundColor: themes[theme].secondary.main }}
            />
          </form>
        </Box>
        <Box>
          <Typography variant="h4" sx={{ color: "secondary.main" }}>
            Report
          </Typography>
          <Box
            sx={{
              display: "flex",
              justifyContent: "center",
              width: "100%",
            }}
          >
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                width: "60%",
                alignSelf: "center",
                flexDirection: "column",
              }}
            >
              <>
                <Typography variant="h6" sx={{ color: "secondary.main" }}>
                  Name :{" "}
                </Typography>
                <Typography
                  sx={{
                    display: "inline",
                  }}
                >
                  {studentData.name}{" "}
                </Typography>
              </>
              <>
                <Typography variant="h6" sx={{ color: "secondary.main" }}>
                  Email :{" "}
                </Typography>
                <Typography>{studentData.email} </Typography>
              </>
              <>
                <Typography variant="h6" sx={{ color: "secondary.main" }}>
                  CG :{" "}
                </Typography>
                <Typography>{studentData.CG} </Typography>
              </>
            </Box>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                width: "60%",
                alignSelf: "center",
              }}
            >
              <>
                <Typography variant="h6" sx={{ color: "secondary.main" }}>
                  Branch :{" "}
                </Typography>
                <Typography>{studentData.branch} </Typography>
              </>
              <>
                <Typography variant="h6" sx={{ color: "secondary.main" }}>
                  Mobile No :{" "}
                </Typography>
                <Typography>{studentData.mobile_no} </Typography>
              </>
              <>
                <Typography variant="h6" sx={{ color: "secondary.main" }}>
                  Year :{" "}
                </Typography>
                <Typography>{studentData.year} </Typography>
              </>
            </Box>
          </Box>
        </Box>
        <Box>
          <Button
            onClick={() => {
              dispatch(sectionAddModalOpenFunction(true));
            }}
            sx={{ color: "secondary.main" }}
          >
            <AddIcon sx={{ color: "secondary.main" }}></AddIcon>
            Add Section
          </Button>
          <SectionAddModal fromPanel={true} />
          <DataGrid
            rows={rows}
            columns={columns}
            initialState={firstPage(10)}
            autoHeight
            pageSizeOptions={[10]}
            hideFooter={true}
            sx={{
              color: "primary.contrastText",
              ".headers": {
                color: "secondary.main",
              },
            }}
          ></DataGrid>
        </Box>
        <Box>
          <Typography variant="h6" color="secondary">
            Comments
          </Typography>
          {roundData.map((round, id) => {
            return (
              <Box sx={{ width: "100%", textAlign: "left" }}>
                <Typography sx={{ display: "inline" }}>
                  {round.round.name} :
                </Typography>
                <Typography sx={{ display: "inline" }}>
                  {round.remarks}
                </Typography>
              </Box>
            );
          })}
        </Box>
        <Box>
          <form onSubmit={handleCommentSubmit(onCommentSubmit)}>
            {commentError && (
              <Alert severity="error" onClose={() => setCommentError("")}>
                {commentError}
              </Alert>
            )}
            <Controller
              name="message"
              control={control2}
              rules={{ required: true }}
              render={({ field }) => (
                <TextField
                  variant="outlined"
                  label="Message"
                  size="small"
                  margin="normal"
                  color="secondary"
                  sx={{
                    input: { color: "primary.contrastText" },
                    width: "80%",
                  }}
                  {...field}
                  slotProps={{
                    input: {
                      style: { color: themes[theme].primary.contrastText },
                    },

                    inputLabel: {
                      style: { color: themes[theme].secondary.main },
                    },
                  }}
                />
              )}
            />
            <input
              type="submit"
              value="Send"
              style={{ backgroundColor: themes[theme].secondary.main }}
            />
            {errors.location && (
              <div className="error">This field is required</div>
            )}
          </form>
        </Box>
        <Box
          sx={{
            display: "flex",
            alignContent: "center",
            justifyContent: "center",
          }}
        >
          <Button sx={{ color: "green" }} onClick={handleClick}>
            Move
          </Button>
          <RoundMovePopover fromPanel={true} />
          <Button sx={{ color: "red" }}>Exterminate</Button>
        </Box>
      </Box>
    </Modal>
  );
}
