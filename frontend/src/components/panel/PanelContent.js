import { Box, Fab } from "@mui/material";
import { useEffect, useState } from "react";
import BeginPanelModal from "./BeginPanelModal";
import StudentDetails from "./StudentDetails";
import Timer from "./Timer";
import ChatIcon from "@mui/icons-material/Chat";
import ChatPopOver from "./ChatPopOver";
import { useDispatch, useSelector } from "react-redux";
import CurrentRound from "./CurrrentRound";
import Result from "./Result";
import {
  setMinutes,
  setSeconds,
  resetTimer,
  increaseHours,
  increaseMinutes,
  increaseSeconds,
} from "../../features/panelModalSlice";
import { useGetPanelQuery } from "../../services/api";

export default function PanelContent(props) {
  const { data: panelInfo } = useGetPanelQuery(props.id, {
    skip: !props.id,
    refetchOnMountOrArgChange: true,
  });
  const [ChatAnchorEl, setChatAnchorEl] = useState();
  const student = useSelector((state) => state.panelModal.student);
  const dispatch = useDispatch();
  const timer = useSelector((state) => state.panelModal.timer);
  const [open, setOpen] = useState(!Boolean(student));
  useEffect(() => {
    if (!student) return;
    let timer = setInterval(() => {
      dispatch(increaseSeconds());
    }, 1000);
    return () => clearInterval(timer);
  }, [student, dispatch]);

  useEffect(() => {
    if (timer.seconds > 59) {
      dispatch(setSeconds(0));
      if (timer.minutes < 59) {
        dispatch(increaseMinutes());
      } else {
        dispatch(setMinutes(0));
        dispatch(increaseHours());
      }
    }
  }, [timer.seconds, timer.minutes, dispatch]);
  return (
    <Box>
      {panelInfo != null ? (
        <Box>
          <BeginPanelModal
            open={open}
            setOpen={setOpen}
            id={props.id}
            season_id={panelInfo.season}
            resetTimer={resetTimer}
          ></BeginPanelModal>
          <Box sx={{ display: "flex" }}>
            <StudentDetails />
            <Timer
              seconds={timer.seconds}
              minutes={timer.minutes}
              hours={timer.hours}
              setModalOpen={setOpen}
              id={props.id}
            />
          </Box>
        </Box>
      ) : (
        <></>
      )}
      {Boolean(student) && <CurrentRound />}
      <Result seasonId={panelInfo?.season} />
      <Fab
        color="secondary"
        sx={{ position: "fixed", bottom: "4rem", right: "4rem" }}
        onClick={(event) => {
          setChatAnchorEl(event.target);
        }}
      >
        <ChatIcon />
      </Fab>
      <ChatPopOver
        anchorEl={ChatAnchorEl}
        setAnchorEl={setChatAnchorEl}
        panel={props.id}
      />
    </Box>
  );
}
