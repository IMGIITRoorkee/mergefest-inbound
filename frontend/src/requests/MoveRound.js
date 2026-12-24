import BackendClient from "../BackendClient";
import store from "../store";
import { api } from "../services/api";

export default async function moveRound(rid, sid, studentData, roundName) {
  const postData = [];
  const infoData = [];
  studentData.forEach((data) => {
    if (!data.is_exterminated) {
      postData.push({
        round: rid,
        student: data.student_id,
        time_start: null,
        duration: null,
        _marks_obtained: 0,
        remarks: null,
        panel: null,
      });
      infoData.push({
        information: "Moved To Round " + roundName,
        remarks: "",
        student: data.student_id,
        is_conveyed: false,
        season: sid,
      });
    }
  });
  if (!postData.length) return;
  const config = {
    withXSRFToken: true,
    headers: { "Content-Type": "application/json" },
  };
  const { data } = await BackendClient.post(
    "round_candidates/multiple_create/",
    postData,
    config,
  );
  if (!Array.isArray(data) || data.length !== postData.length) {
    throw new Error("The round did not accept the selection.");
  }
  await BackendClient.post(
    "info/multiple_create/",
    infoData.map((entry, index) => ({
      ...entry,
      round_info: data[index].id,
    })),
    config,
  );
  store.dispatch(api.util.invalidateTags(["Information"]));
}
