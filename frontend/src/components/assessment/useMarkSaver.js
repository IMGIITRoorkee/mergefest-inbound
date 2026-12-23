// Saves marks in the background. A mark shows as saved straight away; until the server has it, it's also kept
// in localStorage, so a failed save or a reload never loses it.
import { useCallback, useEffect, useRef, useState } from "react";
import { useSaveAnswerMutation } from "../../services/api";
import { withBody } from "./marks";

function read(key) {
  try {
    const bodies = JSON.parse(localStorage.getItem(key)) ?? {};
    return Object.fromEntries(
      Object.entries(bodies).map(([id, body]) => [
        id,
        { body, status: "failed" },
      ]),
    );
  } catch {
    return {};
  }
}

function write(key, unsaved) {
  const bodies = Object.entries(unsaved).map(([id, entry]) => [id, entry.body]);
  if (bodies.length) {
    localStorage.setItem(key, JSON.stringify(Object.fromEntries(bodies)));
  } else {
    localStorage.removeItem(key);
  }
}

function reason(error) {
  if (error.status === "FETCH_ERROR") return "Inbound can't be reached.";
  const messages = Object.values(error.data ?? {}).flat();
  return typeof messages[0] === "string" ? messages[0] : "The save failed.";
}

// Nothing to decide: they gave the same marks, or it's our own save whose reply got lost.
function agrees(saved, body) {
  const wanted = withBody(saved, body);
  const lines = (answer) =>
    answer.rubric_marks.map(({ line, marks }) => `${line}:${marks}`).sort();
  return (
    saved.marks === wanted.marks &&
    (saved.comment ?? "") === (wanted.comment ?? "") &&
    String(lines(saved)) === String(lines(wanted))
  );
}

/** unsaved: { [answer id]: { body, status: "saving" | "failed" | "collided", error?, saved? } } */
export default function useMarkSaver(question, username) {
  const key = `inbound.unsaved-marks.${username}.${question}`;
  const [unsaved, setUnsaved] = useState(() => read(key));
  const [saveAnswer] = useSaveAnswerMutation();
  const latest = useRef(unsaved);

  const set = useCallback(
    (id, entry) => {
      const next = { ...latest.current, [id]: entry };
      if (!entry) delete next[id];
      latest.current = next;
      write(key, next);
      setUnsaved(next);
    },
    [key],
  );

  const save = useCallback(
    async (id, body) => {
      set(id, { body, status: "saving" });
      const { error } = await saveAnswer({ id, question, body });
      if (!error) {
        set(id, null);
      } else if (error.status === 409) {
        const { saved } = error.data;
        set(
          id,
          agrees(saved, body) ? null : { body, status: "collided", saved },
        );
      } else {
        set(id, { body, status: "failed", error: reason(error) });
      }
    },
    [question, saveAnswer, set],
  );

  // Try whatever the last visit left behind, once.
  const retried = useRef(false);
  useEffect(() => {
    if (retried.current) return;
    retried.current = true;
    for (const [id, { body }] of Object.entries(latest.current)) {
      save(Number(id), body);
    }
  }, [save]);

  const discard = useCallback((id) => set(id, null), [set]);

  return { unsaved, save, discard };
}
