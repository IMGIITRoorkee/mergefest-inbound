// Keeps a scrolling list at its newest message, at the bottom, unless you've scrolled up to read.
import { useCallback, useEffect, useRef, useState } from "react";

// This close to the bottom still counts as being there: scroll positions can be fractions of a pixel.
const SLACK = 8;

/**
 * Put `list` and `onScroll` on the box that scrolls, and `content` on the one child inside it. Call
 * `onArrive` when a message comes in: `unread` turns true if you've scrolled up.
 */
export default function useNewest() {
  const list = useRef(null);
  const content = useRef(null);
  const atNewest = useRef(true);
  const [unread, setUnread] = useState(false);

  const toNewest = useCallback(() => {
    atNewest.current = true;
    setUnread(false);
    list.current.scrollTop = list.current.scrollHeight;
  }, []);

  const onScroll = () => {
    const { scrollHeight, scrollTop, clientHeight } = list.current;
    atNewest.current = scrollHeight - scrollTop - clientHeight <= SLACK;
    if (atNewest.current) setUnread(false);
  };

  const onArrive = () => {
    if (!atNewest.current) setUnread(true);
  };

  // A new message makes the content taller. A longer draft or a turned phone makes the list shorter.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (atNewest.current) list.current.scrollTop = list.current.scrollHeight;
    });
    observer.observe(list.current);
    observer.observe(content.current);
    return () => observer.disconnect();
  }, []);

  return { list, content, onScroll, unread, onArrive, toNewest };
}
