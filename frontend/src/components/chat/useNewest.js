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
  const lastTop = useRef(0);
  const [unread, setUnread] = useState(false);

  const scrollDown = useCallback(() => {
    list.current.scrollTop = list.current.scrollHeight;
    lastTop.current = list.current.scrollTop;
  }, []);

  const toNewest = useCallback(() => {
    atNewest.current = true;
    setUnread(false);
    scrollDown();
  }, [scrollDown]);

  const onScroll = () => {
    const { scrollHeight, scrollTop, clientHeight } = list.current;
    if (scrollHeight - scrollTop - clientHeight <= SLACK) {
      atNewest.current = true;
      setUnread(false);
    } else if (scrollTop < lastTop.current) {
      // Only moving up means you've left. When messages come quickly, the event for our own scroll
      // down can run after the next one has already made the list longer.
      atNewest.current = false;
    }
    lastTop.current = scrollTop;
  };

  const onArrive = () => {
    if (!atNewest.current) setUnread(true);
  };

  // A new message makes the content taller. A longer draft or a turned phone makes the list shorter.
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (atNewest.current) scrollDown();
    });
    observer.observe(list.current);
    observer.observe(content.current);
    return () => observer.disconnect();
  }, [scrollDown]);

  return { list, content, onScroll, unread, onArrive, toNewest };
}
