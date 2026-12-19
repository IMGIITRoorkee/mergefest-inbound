import React, { useEffect } from "react";
import CheckLogin from "../CheckLogin.js";
import SeasonCards from "../components/dashboard/SeasonCards.js";
import Drawer from "../components/Template";
import { useDispatch } from "react-redux";
export default function Dashboard() {
  const dispatch = useDispatch();
  useEffect(() => {
    CheckLogin(dispatch);
  }, [dispatch]);

  return <Drawer content={<SeasonCards />} />;
}
