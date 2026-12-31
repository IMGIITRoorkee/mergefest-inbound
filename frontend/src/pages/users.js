import React, { useEffect } from "react";
import CheckLogin from "../CheckLogin.js";
import UsersContent from "../components/users/UsersContent.js";
import { useDispatch } from "react-redux";

export default function Users() {
  const dispatch = useDispatch();
  useEffect(() => {
    CheckLogin(dispatch);
  }, [dispatch]);

  return <UsersContent />;
}
