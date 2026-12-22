// Who else is marking this question right now. Everyone says which answer they have open every 20 seconds;
// someone not heard from for 45 seconds is gone, so a closed laptop frees its answer by itself.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import useSocket from "../../hooks/useSocket";
import { channels, readMarkingEvent } from "../../hooks/socketEvents";
import { putAnswer } from "../../services/api";

const REPEAT = 20_000;
const GONE_AFTER = 45_000;
// Listen for this long before taking an answer, so a newcomer doesn't open one that is already taken.
const SETTLE = 1_000;

/**
 * @returns {{ others: Map<number, string>, settled: boolean }} who has each answer open (by name), and whether
 *   we've been here long enough to have heard from everyone.
 */
export default function useMarkingRoom(question, answer, username) {
  const dispatch = useDispatch();
  const [people, setPeople] = useState({});
  const [settled, setSettled] = useState(false);

  const send = useSocket(channels.marking(question), (data) => {
    const event = readMarkingEvent(data);
    if (event.kind === "saved") dispatch(putAnswer(question, event.answer));
    if (event.kind === "joined") say();
    if (event.kind === "marking" && event.marker.username !== username) {
      setPeople((now) => ({
        ...now,
        [event.marker.username]: {
          name: event.marker.name,
          answer: event.answer,
          at: Date.now(),
        },
      }));
    }
  });
  const say = useCallback(() => {
    if (settled) send({ answer });
  }, [answer, send, settled]);

  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), SETTLE);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    say();
    const timer = setInterval(say, REPEAT);
    return () => clearInterval(timer);
  }, [say]);

  useEffect(() => {
    const timer = setInterval(() => {
      const recent = ([, person]) => Date.now() - person.at < GONE_AFTER;
      setPeople((now) => {
        const left = Object.entries(now).filter(recent);
        return left.length === Object.keys(now).length
          ? now
          : Object.fromEntries(left);
      });
    }, 5_000);
    return () => clearInterval(timer);
  }, []);

  const others = useMemo(
    () =>
      new Map(
        Object.values(people)
          .filter((person) => person.answer !== null)
          .map((person) => [person.answer, person.name]),
      ),
    [people],
  );
  return { others, settled };
}
