import Drawer from "../components/Template";
import SeasonContent from "../components/season/SeasonContent";
import React, { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import CheckLogin from "../CheckLogin.js";
import getRoundList from "../requests/getRoundList";
import { useDispatch } from "react-redux";
import { useGetSeasonCandidatesQuery } from "../services/api";
import getUserList from "../requests/getUserList";
import { setSelectionModel } from "../features/candidateSelectionSlice";
import { changeSeasonValue } from "../features/seasonSlice";
import { changeRoundValue } from "../features/roundTabSlice";
import "./styles/season.css";

export default function SeasonPage() {
  const dispatch = useDispatch();
  const [params] = useSearchParams();
  const id = params.get("sid");
  const { currentData: candidates = [] } = useGetSeasonCandidatesQuery(id, {
    skip: !id,
    refetchOnMountOrArgChange: true,
  });
  useEffect(() => {
    CheckLogin(dispatch);
    const request = getRoundList();
    request(dispatch, id);
    const userListRequest = getUserList();
    userListRequest(dispatch);
    dispatch(setSelectionModel([]));
    dispatch(changeSeasonValue(id));
    dispatch(changeRoundValue(0));
  }, [id, dispatch]);

  return <Drawer content={<SeasonContent candidates={candidates} />} />;
}
