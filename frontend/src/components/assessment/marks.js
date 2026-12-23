// The marking page's rules, without any React: typing marks, what an unsaved change looks like, and who's next.

// Digits build up a number, and the number never goes above the max: out of 10, "1" then "0" is 10,
// and out of 25, "3" then "4" is 4, because 34 isn't possible. The first digit replaces what was there.
export function typeDigit(value, digit, max, continues) {
  const longer = continues && value !== null ? value * 10 + digit : digit;
  if (max === null || longer <= max) return longer;
  return digit <= max ? digit : value;
}

// Blind rounds send a code instead of the candidate. Show whichever came.
export function candidateLabel(answer) {
  return answer.candidate_code ?? answer.student?.name ?? "Candidate";
}

export function sumOfLines(lines) {
  const marked = Object.values(lines).filter((marks) => marks !== null);
  return marked.length ? marked.reduce((sum, marks) => sum + marks, 0) : null;
}

function linesOf(answer, rubric) {
  const saved = Object.fromEntries(
    answer.rubric_marks.map((row) => [row.line, row.marks]),
  );
  return Object.fromEntries(
    rubric.map((line) => [line.id, saved[line.id] ?? null]),
  );
}

// What the marker is typing for one answer. `base` is the version they started from, and `start` what it said,
// so a save sends only what they changed themselves, even if someone else changed the answer meanwhile.
export function startDraft(answer, rubric) {
  const start = {
    marks: answer.marks,
    lines: linesOf(answer, rubric),
    comment: answer.comment ?? "",
  };
  return { ...start, start, base: answer.marked_at };
}

// The PATCH that saves a draft, or null if there is nothing to save.
export function bodyOf(draft, rubric) {
  const { start } = draft;
  const lines = rubric.some(({ id }) => draft.lines[id] !== start.lines[id]);
  const marks = !lines && draft.marks !== start.marks;
  const comment = draft.comment !== start.comment;
  if (!lines && !marks && !comment) return null;
  const body = { expected_marked_at: draft.base };
  if (comment) body.comment = draft.comment;
  if (marks) body.marks = draft.marks;
  if (lines) {
    body.rubric_marks = rubric.map((line) => ({
      line: line.id,
      marks: draft.lines[line.id],
    }));
  }
  return body;
}

// The answer as it will be once `body` is saved.
export function withBody(answer, body) {
  const next = { ...answer };
  if ("comment" in body) next.comment = body.comment;
  if ("marks" in body) next.marks = body.marks;
  if (body.rubric_marks) {
    next.rubric_marks = body.rubric_marks.filter((row) => row.marks !== null);
    next.marks = sumOfLines(
      Object.fromEntries(body.rubric_marks.map((row) => [row.line, row.marks])),
    );
  }
  return next;
}

// The next answer nobody has marked, after `id` and then from the top. `skip` holds ids to leave out.
export function nextUnmarked(answers, id, skip = new Set()) {
  const at = answers.findIndex((answer) => answer.id === id);
  const inOrder = [
    ...answers.slice(at + 1),
    ...answers.slice(0, Math.max(at, 0)),
  ];
  return inOrder.find(
    (answer) => answer.marks === null && !skip.has(answer.id),
  );
}

export function outOf(marks, max) {
  return max === null ? `${marks}` : `${marks} / ${max}`;
}
