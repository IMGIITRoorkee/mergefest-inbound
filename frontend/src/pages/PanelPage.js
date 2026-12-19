import { useParams } from "react-router-dom";
import Drawer from "../components/Template";
import PanelContent from "../components/panel/PanelContent";
import { useDispatch } from "react-redux";
import { useEffect } from "react";
import CheckLogin from "../CheckLogin";

export default function PanelPage() {
  let { id } = useParams();
  const dispatch = useDispatch();
  useEffect(() => {
    CheckLogin(dispatch);
  }, []);

  return <Drawer content={<PanelContent id={id} />} />;
}
