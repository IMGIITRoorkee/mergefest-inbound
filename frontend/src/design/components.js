// The building blocks of the redesign. /kit shows each one; screens should use these, not restyle MUI.
import {
  Avatar,
  Box,
  Button,
  ButtonBase,
  Card,
  Divider,
  Link,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import CloseIcon from "@mui/icons-material/Close";
import { messageWidth, radius, space } from "./tokens";

function useTokens() {
  return useTheme().palette.tokens;
}

export function PageHeader({ trail, title, meta = [], actions }) {
  const t = useTokens();
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "flex-start",
        gap: 2,
        mb: 3,
        flexWrap: "wrap",
      }}
    >
      <Box sx={{ flex: 1, minWidth: 240 }}>
        {trail && (
          <Typography variant="body2" sx={{ color: t.ink3, mb: 0.5 }}>
            {trail}
          </Typography>
        )}
        <Typography variant="h2" component="h1">
          {title}
        </Typography>
        {meta.length > 0 && (
          <Typography sx={{ color: t.ink2, mt: 0.75, fontSize: 15 }}>
            {meta.join(" · ")}
          </Typography>
        )}
      </Box>
      {actions && <Box sx={{ display: "flex", gap: 1 }}>{actions}</Box>}
    </Box>
  );
}

// A white card with a title row. `link` is { label, onClick } and says where it goes, never "View all".
export function SectionCard({ title, aside, link, children, padded = false }) {
  const t = useTokens();
  return (
    <Card>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          px: `${space.cardPadding}px`,
          py: 2,
          borderBottom: `1px solid ${t.line}`,
        }}
      >
        <Typography variant="h6" component="h2">
          {title}
        </Typography>
        {aside && (
          <Typography variant="body2" sx={{ color: t.ink3 }}>
            {aside}
          </Typography>
        )}
        {link && (
          <Link
            component="button"
            underline="hover"
            onClick={link.onClick}
            sx={{ color: t.accent, fontSize: 15, fontWeight: 500 }}
          >
            {link.label}
          </Link>
        )}
      </Box>
      <Box sx={padded ? { p: `${space.cardPadding}px` } : undefined}>
        {children}
      </Box>
    </Card>
  );
}

const TONES = {
  ok: ["ok", "okSoft"],
  warn: ["warn", "warnSoft"],
  bad: ["bad", "badSoft"],
  accent: ["accent", "accentSoft"],
  neutral: ["ink2", "ground"],
};

// A status pill. Colour carries meaning: ok = marked/free/told, warn = not marked/over time/to call, bad = eliminated.
export function StatusChip({ tone = "neutral", dot = false, children }) {
  const t = useTokens();
  const [fg, bg] = TONES[tone];
  return (
    <Box
      component="span"
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 0.75,
        px: 1.25,
        height: 26,
        borderRadius: 999,
        fontSize: 13,
        fontWeight: 500,
        color: t[fg],
        backgroundColor: t[bg],
        whiteSpace: "nowrap",
      }}
    >
      {dot && (
        <Box
          component="span"
          sx={{
            width: 6,
            height: 6,
            borderRadius: "50%",
            backgroundColor: t[fg],
          }}
        />
      )}
      {children}
    </Box>
  );
}

// Unmarked is its own state, never a silent 0.
export function NotMarked() {
  const t = useTokens();
  return (
    <Box
      component="span"
      sx={{
        display: "inline-block",
        px: 1,
        py: 0.25,
        fontSize: 13,
        fontWeight: 500,
        color: t.warn,
        backgroundColor: t.warnSoft,
        border: `1px dashed ${t.warn}`,
        borderRadius: 1,
      }}
    >
      Not marked
    </Box>
  );
}

// The square tile in front of a task: its tone says what kind of task it is.
export function IconTile({ tone = "accent", children }) {
  const t = useTokens();
  const [fg, bg] = TONES[tone];
  return (
    <Box
      sx={{
        width: 40,
        height: 40,
        flexShrink: 0,
        borderRadius: `${radius.control}px`,
        display: "grid",
        placeItems: "center",
        color: t[fg],
        backgroundColor: t[bg],
        "& svg": { fontSize: 20 },
      }}
    >
      {children}
    </Box>
  );
}

// A key on the keyboard, for shortcut hints.
export function Kbd({ children }) {
  const t = useTokens();
  return (
    <Box
      component="kbd"
      sx={{
        display: "inline-block",
        minWidth: 24,
        px: 0.75,
        py: 0.25,
        textAlign: "center",
        typography: "caption",
        color: t.ink2,
        backgroundColor: t.surface,
        border: `1px solid ${t.line}`,
        borderBottomWidth: 2,
        borderRadius: 1,
      }}
    >
      {children}
    </Box>
  );
}

// Initials on a soft tint. The same name always gets the same tint, and every pair passes 4.5:1.
// Red is left out: it means eliminated.
const AVATAR_TONES = ["accent", "ok", "warn"];

export function initials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (
    parts
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "?"
  );
}

export function InitialsAvatar({ name, size = 32 }) {
  const t = useTokens();
  let hash = 0;
  for (const ch of name || "") hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const [fg, bg] = TONES[AVATAR_TONES[hash % AVATAR_TONES.length]];
  return (
    <Avatar
      alt={name}
      sx={{
        width: size,
        height: size,
        color: t[fg],
        backgroundColor: t[bg],
        fontSize: 13,
      }}
    >
      {initials(name)}
    </Avatar>
  );
}

// Two to four options side by side, one picked. `options` is [{ value, label }].
export function SegmentedControl({ options, value, onChange, label }) {
  const t = useTokens();
  return (
    <Box
      role="radiogroup"
      aria-label={label}
      sx={{
        display: "inline-flex",
        p: 0.5,
        gap: 0.5,
        border: `1px solid ${t.line}`,
        borderRadius: `${radius.control}px`,
        backgroundColor: t.surface,
      }}
    >
      {options.map((option) => {
        const picked = option.value === value;
        return (
          <ButtonBase
            key={option.value}
            role="radio"
            aria-checked={picked}
            onClick={() => onChange(option.value)}
            sx={{
              px: 1.5,
              height: 32,
              borderRadius: "6px",
              fontSize: 14,
              fontWeight: 500,
              color: picked ? t.surface : t.ink2,
              backgroundColor: picked ? t.ink : "transparent",
            }}
          >
            {option.label}
          </ButtonBase>
        );
      })}
    </Box>
  );
}

// A labelled bar with the value beside it, e.g. "16 / 30". Done turns green.
export function ProgressRow({ label, value, max, children }) {
  const t = useTokens();
  const share = max ? Math.min(value / max, 1) : 0;
  return (
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: "minmax(120px, 180px) 1fr auto auto",
        alignItems: "center",
        gap: 2,
        py: 1.25,
      }}
    >
      <Typography sx={{ fontSize: 15 }}>{label}</Typography>
      <Box
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
        sx={{
          height: 6,
          borderRadius: 3,
          backgroundColor: t.line,
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            width: `${share * 100}%`,
            height: "100%",
            backgroundColor: share === 1 ? t.ok : t.accent,
          }}
        />
      </Box>
      <Typography
        sx={{ color: t.ink2, fontSize: 15, minWidth: 56, textAlign: "right" }}
      >
        {value} / {max}
      </Typography>
      <Box sx={{ display: "flex" }}>{children}</Box>
    </Box>
  );
}

// The floating bar for bulk actions. The only element with a shadow.
export function SelectionBar({ count, note, actions, onClear }) {
  const t = useTokens();
  return (
    <Box
      sx={{
        display: "inline-flex",
        alignItems: "center",
        gap: 1.5,
        px: 2,
        py: 1,
        borderRadius: `${radius.card}px`,
        backgroundColor: t.inverse,
        color: "#FFFFFF",
        boxShadow: "0 8px 24px rgba(21, 23, 28, 0.24)",
      }}
    >
      <Typography sx={{ fontWeight: 500, fontSize: 15 }}>
        {count} selected
      </Typography>
      {note && (
        <Typography sx={{ color: "rgba(255, 255, 255, 0.72)", fontSize: 15 }}>
          {note}
        </Typography>
      )}
      {actions}
      <Button
        onClick={onClear}
        aria-label="Clear the selection"
        sx={{ color: "#FFFFFF", minWidth: 36 }}
      >
        <CloseIcon fontSize="small" />
      </Button>
    </Box>
  );
}

// Messages one person sent in a row, under one avatar, name and time. `own` puts them on the right.
export function MessageGroup({ name, time, messages, own = false }) {
  const t = useTokens();
  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: own ? "row-reverse" : "row",
        gap: 1.5,
      }}
    >
      <InitialsAvatar name={name} />
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: own ? "flex-end" : "flex-start",
          gap: 0.5,
          minWidth: 0,
          maxWidth: messageWidth,
        }}
      >
        <Typography variant="body2" sx={{ color: t.ink3 }}>
          <Box component="span" sx={{ color: t.ink, fontWeight: 500 }}>
            {own ? "You" : name}
          </Box>{" "}
          {time}
        </Typography>
        {messages.map((message, index) => (
          <Typography
            key={index}
            sx={{
              maxWidth: "100%",
              px: 1.5,
              py: 1,
              border: `1px solid ${t.line}`,
              borderRadius: `${radius.card}px`,
              backgroundColor: own ? t.ground : t.surface,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
            }}
          >
            {message}
          </Typography>
        ))}
      </Box>
    </Box>
  );
}

// A label in the middle of a line, e.g. the day above that day's messages.
export function LabelledDivider({ children }) {
  const t = useTokens();
  return (
    <Divider sx={{ color: t.ink3, typography: "body2" }}>{children}</Divider>
  );
}
