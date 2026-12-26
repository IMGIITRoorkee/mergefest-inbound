// One live connection to the backend, opened when a component mounts and closed when it unmounts.
//
//   const send = useSocket(channels.chat(0), (data) => { ... });
//
// `onMessage` gets the `data` of each message (see socketEvents.js to read it). `send` sends JSON once
// the socket is open, and returns whether it did. Passing a null channel opens nothing.
import { useCallback, useEffect, useRef } from "react";
import { WEBSOCKET_HOST } from "../constants";

export default function useSocket(channel, onMessage) {
  const socket = useRef(null);
  const handler = useRef(onMessage);

  // Always call the latest handler, so callers don't reconnect when it changes.
  useEffect(() => {
    handler.current = onMessage;
  });

  useEffect(() => {
    if (!channel) return undefined;
    const ws = new WebSocket(WEBSOCKET_HOST + channel);
    socket.current = ws;
    ws.onmessage = (event) => {
      let message;
      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }
      if (handler.current) handler.current(message.data);
    };
    return () => {
      socket.current = null;
      ws.close();
    };
  }, [channel]);

  return useCallback((payload) => {
    const ws = socket.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify(payload));
    return true;
  }, []);
}
