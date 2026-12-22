import { useEffect, useRef } from "react";
import { Box, Button, ButtonBase, Card, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import {
  NotMarked,
  SegmentedControl,
  StatusChip,
} from "../../design/components";
import { candidateLabel, outOf } from "./marks";

function AnswerRow({ answer, max, current, draft, entry, onOpen, onRetry }) {
  const t = useTheme().palette.tokens;
  const row = useRef(null);
  useEffect(() => {
    if (current) row.current?.scrollIntoView?.({ block: "nearest" });
  }, [current]);

  let status = <NotMarked />;
  if (draft) status = <StatusChip>Not saved yet</StatusChip>;
  else if (answer.marks !== null)
    status = <StatusChip tone="ok">{outOf(answer.marks, max)}</StatusChip>;

  return (
    <Box
      component="li"
      ref={row}
      sx={{
        display: "flex",
        alignItems: "center",
        borderTop: `1px solid ${t.line}`,
        boxShadow: current ? `inset 3px 0 0 ${t.accent}` : "none",
        backgroundColor: current ? t.accentSoft : "transparent",
      }}
    >
      <ButtonBase
        aria-current={current ? "true" : undefined}
        onClick={onOpen}
        sx={{
          flex: 1,
          minWidth: 0,
          justifyContent: "space-between",
          gap: 1,
          px: 2,
          minHeight: 48,
          textAlign: "left",
        }}
      >
        <Typography noWrap sx={{ fontWeight: 500, minWidth: 0 }}>
          {candidateLabel(answer)}
        </Typography>
        {entry?.status !== "failed" && status}
      </ButtonBase>
      {entry?.status === "failed" && (
        <Button
          size="small"
          onClick={onRetry}
          sx={{ color: t.bad, mr: 1, flexShrink: 0 }}
        >
          Not saved, retry
        </Button>
      )}
    </Box>
  );
}

export default function AnswerQueue({
  answers,
  max,
  currentId,
  drafts,
  unsaved,
  filter,
  onFilter,
  shown,
  onOpen,
  onRetry,
}) {
  const marked = answers.filter((answer) => answer.marks !== null).length;
  const t = useTheme().palette.tokens;
  return (
    <Card component="section" aria-label="Answers">
      <Box sx={{ p: 1.5 }}>
        <SegmentedControl
          label="Show"
          value={filter}
          onChange={onFilter}
          options={[
            { value: "all", label: "All" },
            {
              value: "unmarked",
              label: `Not marked ${answers.length - marked}`,
            },
            { value: "marked", label: `Marked ${marked}` },
          ]}
        />
      </Box>
      <Box
        component="ul"
        sx={{
          listStyle: "none",
          m: 0,
          p: 0,
          maxHeight: { xs: 360, lg: "calc(100vh - 260px)" },
          overflowY: "auto",
        }}
      >
        {shown.map((answer) => (
          <AnswerRow
            key={answer.id}
            answer={answer}
            max={max}
            current={answer.id === currentId}
            draft={Boolean(drafts[answer.id])}
            entry={unsaved[answer.id]}
            onOpen={() => onOpen(answer.id)}
            onRetry={() => onRetry(answer.id)}
          />
        ))}
      </Box>
      {shown.length === 0 && (
        <Typography sx={{ color: t.ink2, px: 2, pb: 2 }}>
          {filter === "marked"
            ? "Nothing is marked yet."
            : "Every answer is marked."}
        </Typography>
      )}
    </Card>
  );
}
