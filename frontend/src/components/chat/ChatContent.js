// The team chat: one room for all of IMG.
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Box, Button, Card, Typography } from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import getChats from "../../requests/getChats";
import { addChat } from "../../features/chatSlice";
import useSocket from "../../hooks/useSocket";
import { channels, readChat } from "../../hooks/socketEvents";
import {
  LabelledDivider,
  MessageGroup,
  PageHeader,
} from "../../design/components";
import groupChats, { dayLabel, timeLabel } from "./groupChats";
import MessageBox from "./MessageBox";
import useNewest from "./useNewest";

export default function ChatContent() {
  const username = useSelector((state) => state.user.username);
  const chats = useSelector((state) => state.chat.chatData);
  const dispatch = useDispatch();
  const { list, content, onScroll, unread, onArrive, toNewest } = useNewest();
  const days = useMemo(() => groupChats(chats), [chats]);
  // Until the first fetch is over, an empty list doesn't mean there are no messages.
  const [loading, setLoading] = useState(true);

  const send = useSocket(channels.chat(0), (data) => {
    const chat = readChat(data);
    if (!chat) return;
    dispatch(addChat(chat));
    onArrive();
  });

  useEffect(() => {
    getChats()(dispatch).finally(() => setLoading(false));
  }, [dispatch]);

  const onSend = (message) => {
    const sent = send({ message, sender: username });
    if (sent) toNewest();
    return sent;
  };

  return (
    <>
      <PageHeader title="Team chat" meta={["Everyone in IMG"]} />
      <Card
        sx={{
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Box
          sx={{
            position: "relative",
            flex: 1,
            minHeight: 0,
            display: "flex",
            flexDirection: "column",
          }}
        >
          <Box
            ref={list}
            onScroll={onScroll}
            role="log"
            aria-label="Messages"
            tabIndex={0}
            sx={{
              flex: 1,
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
            }}
          >
            {/* The auto margin keeps a short chat at the bottom, next to the box to write in. */}
            <Box
              ref={content}
              sx={{
                mt: "auto",
                display: "grid",
                gap: 2.5,
                p: { xs: 1.5, md: 2.5 },
              }}
            >
              {days.length === 0 && (
                <Typography
                  sx={{ color: "text.secondary", textAlign: "center" }}
                >
                  {loading ? "Loading messages…" : "No messages yet"}
                </Typography>
              )}
              {days.map((day) => [
                <LabelledDivider key={day.date.toISOString()}>
                  {dayLabel(day.date)}
                </LabelledDivider>,
                ...day.groups.map((group) => (
                  <MessageGroup
                    key={`${group.date.toISOString()} ${group.sender.username}`}
                    own={group.sender.username === username}
                    name={group.sender.name}
                    time={timeLabel(group.date)}
                    messages={group.messages}
                  />
                )),
              ])}
            </Box>
          </Box>
          {unread && (
            <Button
              variant="contained"
              size="small"
              startIcon={<ArrowDownwardIcon />}
              onClick={() => {
                toNewest();
                list.current.focus();
              }}
              sx={{
                position: "absolute",
                bottom: (theme) => theme.spacing(1.5),
                left: "50%",
                transform: "translateX(-50%)",
              }}
            >
              New messages
            </Button>
          )}
        </Box>
        <MessageBox onSend={onSend} />
      </Card>
    </>
  );
}
