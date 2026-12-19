import React, { useEffect } from "react";
import CheckLogin from "../CheckLogin.js";
import Drawer from "../components/Template";
import PanelsContent from "../components/panels/PanelsContent.js";
import { useDispatch, useSelector } from "react-redux";
import getSeasonList from "../requests/getSeasonList.js";
import getUserList from "../requests/getUserList.js";

export default function Panels() {
  const dispatch = useDispatch();

  useEffect(() => {
    CheckLogin(dispatch);
    const request = getSeasonList();
    request(dispatch);
    const userListRequest = getUserList();
    userListRequest(dispatch);
  }, [dispatch]);
  return <Drawer content={<PanelsContent />} />;
}
