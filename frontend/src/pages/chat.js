import React, { useEffect, useState } from "react";
import CheckLogin from "../CheckLogin.js";
import Drawer from "../components/Template";
import { useDispatch } from "react-redux";
import ChatContent from "../components/chat/ChatContent.js";

export default function Chat() {
  const dispatch = useDispatch();
  useEffect(() => {
    CheckLogin(dispatch);
  }, [dispatch]);

  return <Drawer content={<ChatContent />} />;
}
