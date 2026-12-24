// Marking one question: the answers on the left, the open answer in the middle, its marks on the right.
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Box, Button, Card, Link, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import { PageHeader, ProgressRow } from "../../design/components";
import { space } from "../../design/tokens";
import AnswerQueue from "./AnswerQueue";
import MarksPanel from "./MarksPanel";
import { CollisionDialog, RubricDialog, ShortcutsDialog } from "./dialogs";
import {
  bodyOf,
  candidateLabel,
  nextUnmarked,
  outOf,
  startDraft,
  sumOfLines,
  typeDigit,
  withBody,
} from "./marks";
import useMarkSaver from "./useMarkSaver";
import useMarkingKeys from "./useMarkingKeys";
import useMarkingRoom from "./useMarkingRoom";

function markers(question, username) {
  const others = question.asignee
    .filter((user) => user.username !== username)
    .map((user) => user.name);
  const mine = others.length < question.asignee.length;
  const names = [...(mine ? ["You"] : []), ...others];
  if (names.length === 1)
    return mine
      ? "Only you mark this question"
      : `${names[0]} marks this question`;
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)} mark this question`;
}

export default function QuestionMarking({
  question,
  roundName,
  answers: savedAnswers,
  username,
  picker,
}) {
  const theme = useTheme();
  const t = theme.palette.tokens;
  const { unsaved, save, discard } = useMarkSaver(question.id, username);
  const { rubric, max_marks: max } = question;

  // Show a mark as soon as it's typed in, before the server has it.
  const answers = useMemo(
    () =>
      savedAnswers.map((answer) =>
        unsaved[answer.id] ? withBody(answer, unsaved[answer.id].body) : answer,
      ),
    [savedAnswers, unsaved],
  );

  const [currentId, setCurrentId] = useState(
    () => (nextUnmarked(answers, null) ?? answers[0]).id,
  );
  const [drafts, setDrafts] = useState({});
  const [filter, setFilter] = useState("all");
  const [line, setLine] = useState(0);
  // Whether the next digit goes on the end of the number, or starts a new one.
  const [typing, setTyping] = useState(false);
  const [note, setNote] = useState("");
  const [dialog, setDialog] = useState(null);
  const commentRef = useRef(null);

  const current =
    answers.find((answer) => answer.id === currentId) ?? answers[0];
  const entry = unsaved[current.id];
  const draft = drafts[current.id] ?? {
    ...startDraft(current, rubric),
    ...(entry && { base: entry.body.expected_marked_at }),
  };
  const { others, settled } = useMarkingRoom(question.id, current.id, username);
  const colleague = others.get(current.id);
  // Someone saved this answer after we started typing on it.
  const overtaken = drafts[current.id] && current.marked_at !== draft.base;
  const activeLine = Math.min(line, rubric.length - 1);
  const collidedId = Object.keys(unsaved).find(
    (id) => unsaved[id].status === "collided",
  );
  const collided = answers.find((answer) => String(answer.id) === collidedId);
  const marked = answers.filter((answer) => answer.marks !== null).length;

  // The open answer stays in the list even when the filter would now hide it.
  const shown = answers.filter(
    (answer) =>
      filter === "all" ||
      answer.id === current.id ||
      (answer.marks !== null) === (filter === "marked"),
  );

  function open(id, message = "") {
    setCurrentId(id);
    setLine(0);
    setTyping(false);
    setNote(message);
  }

  function edit(values) {
    const next = { ...draft, ...values };
    const changed = bodyOf(next, rubric) !== null;
    setDrafts(({ [current.id]: _, ...others }) =>
      changed ? { ...others, [current.id]: next } : others,
    );
    setNote("");
  }

  function setMarks(marks) {
    if (rubric.length) {
      edit({ lines: { ...draft.lines, [rubric[activeLine].id]: marks } });
    } else {
      edit({ marks });
    }
  }

  function pickMarks(marks) {
    setTyping(false);
    setMarks(marks);
  }

  function typeMarks(digit) {
    const [value, limit] = rubric.length
      ? [draft.lines[rubric[activeLine].id], rubric[activeLine].max_marks]
      : [draft.marks, max];
    setMarks(typeDigit(value, digit, limit, typing));
    setTyping(true);
  }

  function moveLine(by) {
    setLine(Math.max(0, Math.min(rubric.length - 1, activeLine + by)));
    setTyping(false);
  }

  function move(by) {
    const at = shown.findIndex((answer) => answer.id === current.id);
    const next = shown[at + by];
    if (next) open(next.id);
  }

  function goToNext(from, message) {
    // Go past answers someone else has open, so two markers never land on the same one.
    const next = nextUnmarked(from, current.id, others);
    if (next) open(next.id, message);
    else {
      setTyping(false);
      const why = nextUnmarked(from, current.id)
        ? "Someone else is on every answer that's left."
        : "That was the last unmarked answer.";
      setNote(`${message} ${why}`.trim());
    }
  }

  function skip() {
    if (nextUnmarked(answers, current.id)) goToNext(answers, "");
    else setNote("There is no other unmarked answer.");
  }

  // The answer picked on arrival may already be taken. Move on once, unless the marker has started.
  const arrived = useRef(false);
  useEffect(() => {
    if (!settled || arrived.current) return;
    arrived.current = true;
    const started = Object.keys(drafts).length > 0 || current.marks !== null;
    if (colleague && !started) goToNext(answers, "");
  });

  function saveAndNext() {
    if (entry?.status === "saving") {
      setNote("Still saving this answer.");
      return;
    }
    const body = bodyOf(draft, rubric);
    if (!body) {
      if (current.marks === null)
        setNote("Type a mark first, or press S to skip.");
      else goToNext(answers, "");
      return;
    }
    // Part of a rubric isn't a mark yet, so Enter walks through the lines that are left.
    const left = rubric.findIndex((row) => draft.lines[row.id] === null);
    if (body.rubric_marks && left !== -1 && sumOfLines(draft.lines) !== null) {
      setLine(left);
      setTyping(false);
      return;
    }
    // Saving again before the first try got through: keep what that one changed too.
    const whole = entry ? { ...entry.body, ...body } : body;
    if (body.rubric_marks) delete whole.marks;
    if ("marks" in body) delete whole.rubric_marks;
    save(current.id, whole);
    setDrafts(({ [current.id]: _, ...others }) => others);
    const after = withBody(current, whole);
    goToNext(
      answers.map((answer) => (answer.id === current.id ? after : answer)),
      after.marks === null
        ? `${candidateLabel(current)} is not marked.`
        : `${candidateLabel(current)}: ${outOf(after.marks, max)}.`,
    );
  }

  useMarkingKeys({
    off: dialog !== null || Boolean(collided),
    digit: typeMarks,
    keys: {
      Enter: saveAndNext,
      Backspace: () => pickMarks(null),
      j: () => move(1),
      k: () => move(-1),
      s: skip,
      c: () => commentRef.current?.focus(),
      "?": () => setDialog("shortcuts"),
      ...(rubric.length && {
        ArrowUp: () => moveLine(-1),
        ArrowDown: () => moveLine(1),
      }),
    },
  });

  return (
    <>
      <PageHeader
        trail={[roundName, question.section.name].filter(Boolean).join(" / ")}
        title={question.question_name}
        meta={[
          ...(max === null ? [] : [`${max} marks`]),
          markers(question, username),
          `${marked} of ${answers.length} done`,
        ]}
        actions={picker}
      />
      <Box sx={{ maxWidth: 480, mt: -2, mb: 2 }}>
        <ProgressRow
          label="Answers marked"
          value={marked}
          max={answers.length}
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gap: `${space.cardGap}px`,
          alignItems: "start",
          gridTemplateColumns: "minmax(0, 1fr)",
          gridTemplateAreas: '"answer" "marks" "queue"',
          [theme.breakpoints.up("md")]: {
            gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
            gridTemplateAreas: '"queue answer" "queue marks"',
          },
          // Room for three columns beside the sidebar without squeezing the answer.
          [theme.breakpoints.up(1360)]: {
            gridTemplateColumns: "320px minmax(0, 1fr) 360px",
            gridTemplateAreas: '"queue answer marks"',
          },
        }}
      >
        <Box sx={{ gridArea: "queue" }}>
          <AnswerQueue
            answers={answers}
            max={max}
            currentId={current.id}
            drafts={drafts}
            unsaved={unsaved}
            filter={filter}
            onFilter={setFilter}
            shown={shown}
            others={others}
            onOpen={open}
            onRetry={(id) => save(id, unsaved[id].body)}
          />
        </Box>

        <Card
          component="section"
          aria-label="Answer"
          sx={{ gridArea: "answer" }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 2,
              px: 2.5,
              py: 2,
              borderBottom: `1px solid ${t.line}`,
            }}
          >
            <Typography variant="h5" component="h2">
              {candidateLabel(current)}
            </Typography>
            <Button
              variant="outlined"
              startIcon={<ChevronRightIcon />}
              onClick={() => move(1)}
              disabled={shown.at(-1).id === current.id}
            >
              Next
            </Button>
          </Box>
          <Box sx={{ p: 2.5 }}>
            {overtaken ? (
              <Alert severity="warning" sx={{ mb: 2 }}>
                {current.marked_by?.name ?? "Someone else"} just saved this
                answer. If you save yours, you can choose which to keep.
              </Alert>
            ) : (
              colleague && (
                <Alert severity="info" sx={{ mb: 2 }}>
                  {colleague} is marking this answer.
                </Alert>
              )
            )}
            <Typography
              variant="subtitle2"
              component="h3"
              sx={{ color: t.ink3 }}
            >
              Question
            </Typography>
            <Typography sx={{ whiteSpace: "pre-wrap", mb: 2 }}>
              {question.question_text}
            </Typography>
            <Typography
              variant="subtitle2"
              component="h3"
              sx={{ color: t.ink3 }}
            >
              Answer
            </Typography>
            {current.submission_link ? (
              <Link
                href={current.submission_link}
                target="_blank"
                rel="noreferrer"
                sx={{ color: t.accent, overflowWrap: "anywhere" }}
              >
                {current.submission_link}
              </Link>
            ) : (
              <Typography sx={{ color: t.ink2 }}>
                No link was submitted. Mark from the answer sheet.
              </Typography>
            )}
            {current.marked_by && !entry && (
              <Typography variant="body2" sx={{ color: t.ink3, mt: 2 }}>
                Last changed by {current.marked_by.name}
              </Typography>
            )}
          </Box>
        </Card>

        <Box sx={{ gridArea: "marks" }}>
          <MarksPanel
            max={max}
            rubric={rubric}
            draft={draft}
            activeLine={activeLine}
            entry={entry}
            commentRef={commentRef}
            onLine={(index) => {
              if (index !== activeLine) setTyping(false);
              setLine(index);
            }}
            onMarks={pickMarks}
            onComment={(comment) => edit({ comment })}
            onSave={saveAndNext}
            onSkip={skip}
            onEditRubric={() => setDialog("rubric")}
          />
          <Typography
            role="status"
            sx={{ color: t.ink2, mt: 1.5, minHeight: 24 }}
          >
            {note}
          </Typography>
        </Box>
      </Box>

      <ShortcutsDialog
        open={dialog === "shortcuts"}
        onClose={() => setDialog(null)}
      />
      {dialog === "rubric" && (
        <RubricDialog question={question} onClose={() => setDialog(null)} />
      )}
      {collided && (
        <CollisionDialog
          answer={collided}
          entry={unsaved[collidedId]}
          max={max}
          onKeep={() => discard(collided.id)}
          onReplace={() => {
            const { body, saved } = unsaved[collidedId];
            save(collided.id, { ...body, expected_marked_at: saved.marked_at });
          }}
        />
      )}
    </>
  );
}
