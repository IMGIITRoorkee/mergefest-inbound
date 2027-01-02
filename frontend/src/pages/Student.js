import { useParams } from "react-router-dom";
import StudentContent from "../components/student/StudentContent";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import CheckLogin from "../CheckLogin";

export default function Student() {
  let { id } = useParams();
  const dispatch = useDispatch();
  useEffect(() => {
    CheckLogin(dispatch);
  }, [dispatch]);
  return <StudentContent id={Number(id)} />;
}
