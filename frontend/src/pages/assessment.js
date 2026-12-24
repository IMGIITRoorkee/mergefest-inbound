import Drawer from "../components/Template";
import AssessmentContent from "../components/assessment/AssessmentContent";
import { useEffect } from "react";
import CheckLogin from "../CheckLogin";
import { useDispatch } from "react-redux";

export default function Assessment() {
  const dispatch = useDispatch();
  useEffect(() => {
    CheckLogin(dispatch);
  }, [dispatch]);
  return <Drawer content={<AssessmentContent />} />;
}
