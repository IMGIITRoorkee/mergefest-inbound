import { CircularProgress } from "@mui/material";
import { useSelector } from "react-redux";
import CandidateListTable from "./CandidateListTable";
import RoundTable from "./RoundTable";
import RoundTabs from "./RoundTabs";

export default function SeasonContent({ seasonId, candidates }) {
  const { isLoading, value, roundData } = useSelector(
    (state) => state.roundTab,
  );
  if (isLoading && !roundData.length) return <CircularProgress />;
  // Round IDs follow creation order, unlike the alphabetically sorted list endpoint.
  const rounds = [...roundData].sort((a, b) => a.id - b.id);
  const index = rounds.findIndex((r) => r.id === value);
  const tabs = <RoundTabs rounds={rounds} count={candidates.length} />;
  return index < 0 ? (
    <>
      {tabs}
      <CandidateListTable seasonId={seasonId} candidates={candidates} />
    </>
  ) : (
    <RoundTable key={value} round={rounds[index]} next={rounds[index + 1]}>
      {tabs}
    </RoundTable>
  );
}
