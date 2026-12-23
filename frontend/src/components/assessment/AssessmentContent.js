import {
  Button,
  CircularProgress,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router-dom";
import { PageHeader } from "../../design/components";
import {
  useGetAnswersQuery,
  useGetAssignedQuestionsQuery,
  useGetRoundsQuery,
} from "../../services/api";
import { useCurrentSeason } from "../Template";
import QuestionMarking from "./QuestionMarking";

function Empty({ meta, children, actions }) {
  return (
    <>
      <PageHeader title="Marking" meta={meta} actions={actions} />
      <Typography>{children}</Typography>
    </>
  );
}

export default function AssessmentContent() {
  const username = useSelector((state) => state.user.username);
  const [params, setParams] = useSearchParams();
  const { current: season } = useCurrentSeason();
  const skip = !season || !username;
  const questions = useGetAssignedQuestionsQuery(
    { season: season?.id, username },
    { skip },
  );
  const rounds = useGetRoundsQuery(season?.id, { skip });
  const assigned = questions.currentData ?? [];
  const question =
    assigned.find((q) => String(q.id) === params.get("question")) ??
    assigned[0];
  const answers = useGetAnswersQuery(question?.id, {
    skip: !question,
    refetchOnMountOrArgChange: true,
  });

  const meta = season ? [season.name] : [];
  const failed = [questions, answers].find((request) => request.isError);
  if (failed) {
    const denied = failed.error.status === 403;
    return (
      <Empty
        meta={meta}
        actions={!denied && <Button onClick={failed.refetch}>Try again</Button>}
      >
        {denied
          ? "Only 3rd and 4th years mark answers."
          : "The questions didn't load."}
      </Empty>
    );
  }
  if (!questions.currentData || (question && !answers.currentData)) {
    return <CircularProgress color="secondary" aria-label="Loading" />;
  }
  if (!question) {
    return (
      <Empty meta={meta}>
        No questions are assigned to you in this season.
      </Empty>
    );
  }

  const picker = assigned.length > 1 && (
    <TextField
      select
      size="small"
      color="secondary"
      label="Question"
      value={question.id}
      onChange={(event) => {
        const next = new URLSearchParams(params);
        next.set("question", event.target.value);
        setParams(next);
      }}
      sx={{ minWidth: 200 }}
    >
      {assigned.map((q) => (
        <MenuItem key={q.id} value={q.id}>
          {q.question_name}
        </MenuItem>
      ))}
    </TextField>
  );
  if (answers.currentData.length === 0) {
    return (
      <Empty meta={[...meta, question.question_name]} actions={picker}>
        There are no answers here that you can mark. Either nobody is in this
        round yet, or this season&apos;s marks are hidden from your year.
      </Empty>
    );
  }
  const round = rounds.data?.find(({ id }) => id === question.section.round);
  return (
    <QuestionMarking
      key={question.id}
      question={question}
      roundName={round?.name}
      answers={answers.currentData}
      username={username}
      picker={picker}
    />
  );
}
