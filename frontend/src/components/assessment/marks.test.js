import {
  bodyOf,
  candidateLabel,
  nextUnmarked,
  startDraft,
  typeDigit,
  withBody,
} from "./marks";

function type(digits, max) {
  let value = null;
  [...digits].forEach((digit, i) => {
    value = typeDigit(value, Number(digit), max, i > 0);
  });
  return value;
}

test.each([
  ["7", 10, 7],
  ["10", 10, 10],
  ["1", 10, 1],
  ["73", 10, 3],
  ["05", 10, 5],
  ["23", 25, 23],
  ["34", 25, 4],
  ["9", 4, null],
  ["120", null, 120],
])("typing %s out of %s gives %s", (digits, max, expected) => {
  expect(type(digits, max)).toBe(expected);
});

test("the first digit replaces a mark that was already there", () => {
  expect(typeDigit(1, 0, 10, false)).toBe(0);
});

const answer = {
  id: 1,
  marks: null,
  comment: null,
  marked_at: null,
  rubric_marks: [],
};
const rubric = [{ id: 5 }, { id: 6 }];

test("an untouched draft saves nothing, and 0 is not the same as unmarked", () => {
  const draft = startDraft(answer, []);
  expect(bodyOf(draft, [])).toBeNull();
  expect(bodyOf({ ...draft, marks: 0 }, [])).toEqual({
    marks: 0,
    expected_marked_at: null,
  });
});

test("a rubric sends its lines, never the total, and shows their sum", () => {
  const draft = { ...startDraft(answer, rubric), lines: { 5: 4, 6: 0 } };
  const body = bodyOf(draft, rubric);
  expect(body).toEqual({
    rubric_marks: [
      { line: 5, marks: 4 },
      { line: 6, marks: 0 },
    ],
    expected_marked_at: null,
  });
  expect(withBody(answer, body).marks).toBe(4);
});

test("next goes forward, wraps round and leaves out skipped answers", () => {
  const answers = [
    { id: 1, marks: null },
    { id: 2, marks: 5 },
    { id: 3, marks: null },
    { id: 4, marks: null },
  ];
  expect(nextUnmarked(answers, 1).id).toBe(3);
  expect(nextUnmarked(answers, 4).id).toBe(1);
  expect(nextUnmarked(answers, 1, new Set([3])).id).toBe(4);
  expect(nextUnmarked([{ id: 1, marks: null }], 1)).toBeUndefined();
});

test("a blind round shows the code it is given", () => {
  expect(candidateLabel({ candidate_code: "T-482" })).toBe("T-482");
  expect(candidateLabel({ student: { name: "Gauri Menon" } })).toBe(
    "Gauri Menon",
  );
});
