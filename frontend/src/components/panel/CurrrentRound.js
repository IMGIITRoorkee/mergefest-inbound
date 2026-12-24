import { Box, Typography, Button } from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import SectionCard from "./SectionCard";
import SectionAddModal from "../season/SectionAddModal";
import { setOpen as sectionAddModalOpenFunction } from "../../features/sectionAddModalSlice";
import AddIcon from "@mui/icons-material/Add";
import {
  useGetRoundQuery,
  useGetSectionalMarksQuery,
} from "../../services/api";

export default function CurrentRound() {
  const dispatch = useDispatch();
  const round = useSelector((state) => state.panelModal.round);
  const student = useSelector((state) => state.panelModal.student);
  const { data: roundInfo = {} } = useGetRoundQuery(round, { skip: !round });
  const { data: sectionData = [] } = useGetSectionalMarksQuery(
    { round, student },
    { skip: !round || !student },
  );
  return (
    <Box>
      <Typography variant="h4" color="secondary" align="center">
        {roundInfo.name}
      </Typography>
      <Box sx={{ display: "flex", width: "100%", justifyContent: "center" }}>
        <Button
          onClick={() => {
            dispatch(sectionAddModalOpenFunction(true));
          }}
          sx={{ color: "secondary.main" }}
        >
          <AddIcon />
          Add Section
        </Button>
        <SectionAddModal fromPanel={true} />
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
        }}
      >
        {sectionData.map((section) => {
          return <SectionCard key={section.id} sectionData={section}></SectionCard>;
        })}
      </Box>
    </Box>
  );
}
