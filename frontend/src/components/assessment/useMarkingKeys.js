import { useEffect, useRef } from "react";

const TYPING = "input, textarea, select, [contenteditable=true]";

// Keyboard shortcuts for the whole page. `keys` maps a key to what it does; `digit` gets 0 to 9.
// They stay quiet while you type in a field, while a dialog is open (`off`), and for browser shortcuts.
export default function useMarkingKeys({ keys, digit, off }) {
  const latest = useRef();
  useEffect(() => {
    latest.current = { keys, digit, off };
  });

  useEffect(() => {
    function onKeyDown(event) {
      const now = latest.current;
      if (now.off || event.defaultPrevented) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target.closest?.(TYPING)) return;

      if (/^[0-9]$/.test(event.key)) {
        event.preventDefault();
        // After clicking Skip or a name, the Enter that follows a mark should save it, not click again.
        event.target.closest?.("button")?.blur();
        now.digit(Number(event.key));
        return;
      }
      const name = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const action = now.keys[name];
      if (!action) return;
      if (name === "Enter") {
        // Enter presses the focused button, as everywhere, unless it's the mark you already picked.
        const button = event.target.closest?.("button, a, [role=button]");
        if (
          event.repeat ||
          (button && button.getAttribute("aria-pressed") !== "true")
        )
          return;
      }
      event.preventDefault();
      action();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
