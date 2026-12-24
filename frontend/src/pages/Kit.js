// /kit: every token and building block on one page. Check here before adding a new style to a screen.
import { useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import CheckLogin from "../CheckLogin";
import { Box, Button, Card, TextField, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import AssignmentOutlinedIcon from "@mui/icons-material/AssignmentOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import MeetingRoomOutlinedIcon from "@mui/icons-material/MeetingRoomOutlined";
import Shell from "../components/Template";
import {
  IconTile,
  InitialsAvatar,
  Kbd,
  LabelledDivider,
  MessageGroup,
  NotMarked,
  PageHeader,
  ProgressRow,
  SectionCard,
  SegmentedControl,
  SelectionBar,
  StatusChip,
} from "../design/components";
import { radius, type } from "../design/tokens";

const COLOURS = [
  ["ground", "Page background"],
  ["surface", "Cards, tables, inputs"],
  ["ink", "Headings, values"],
  ["ink2", "Secondary text"],
  ["ink3", "Labels, meta"],
  ["line", "Borders, dividers"],
  ["accent", "Main actions, links, focus"],
  ["ok", "Marked, free, told"],
  ["warn", "Not marked, over time"],
  ["bad", "Eliminated, errors"],
];

const TYPE = [
  ["timer", "Big timer", "12:40"],
  ["pageTitle", "Page title", "Rounds and marks"],
  ["cardTitle", "Card title", "Things to do"],
  ["body", "Body", "Two panels have finished; three are still running."],
  ["label", "Label", "Season so far"],
];

function Swatch({ name, use }) {
  const t = useTheme().palette.tokens;
  return (
    <Box>
      <Box
        sx={{
          height: 56,
          borderRadius: `${radius.control}px`,
          backgroundColor: t[name],
          border: `1px solid ${t.line}`,
        }}
      />
      <Typography sx={{ fontWeight: 500, mt: 1 }}>{name}</Typography>
      <Typography variant="body2" sx={{ color: t.ink3 }}>
        {t[name]} · {use}
      </Typography>
    </Box>
  );
}

function Section({ title, children }) {
  return (
    <Box component="section" sx={{ mb: 4 }}>
      <Typography variant="h6" component="h2" sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

export default function Kit() {
  const t = useTheme().palette.tokens;
  const [view, setView] = useState("marks");
  const dispatch = useDispatch();
  useEffect(() => {
    CheckLogin(dispatch);
  }, [dispatch]);
  return (
    <Shell>
      <Box sx={{ maxWidth: 1080 }}>
        <PageHeader
          trail="Design"
          title="Kit"
          meta={["Tokens and building blocks", "src/design"]}
          actions={<Button variant="contained">Main action</Button>}
        />

        <Section title="Colour">
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
              gap: 2,
            }}
          >
            {COLOURS.map(([name, use]) => (
              <Swatch key={name} name={name} use={use} />
            ))}
          </Box>
        </Section>

        <Section title="Type">
          <Card sx={{ p: 2.5 }}>
            {TYPE.map(([key, label, sample]) => (
              <Box
                key={key}
                sx={{ display: "flex", alignItems: "baseline", gap: 3, py: 1 }}
              >
                <Typography
                  variant="body2"
                  sx={{ color: t.ink3, width: 160, flexShrink: 0 }}
                >
                  {label} · {type[key].fontSize}/{type[key].fontWeight}
                </Typography>
                <Typography sx={type[key]}>{sample}</Typography>
              </Box>
            ))}
          </Card>
        </Section>

        <Section title="Buttons and inputs">
          <Box
            sx={{
              display: "flex",
              gap: 1.5,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <Button variant="contained">Shortlist</Button>
            <Button variant="outlined">Export</Button>
            <Button>Cancel</Button>
            <Button variant="contained" disabled>
              Disabled
            </Button>
            <TextField size="small" placeholder="Search candidates" />
            <SegmentedControl
              label="Show"
              value={view}
              onChange={setView}
              options={[
                { value: "marks", label: "Marks" },
                { value: "normalised", label: "Normalised" },
              ]}
            />
          </Box>
        </Section>

        <Section title="Status">
          <Box
            sx={{
              display: "flex",
              gap: 1,
              flexWrap: "wrap",
              alignItems: "center",
            }}
          >
            <StatusChip tone="ok" dot>
              Free
            </StatusChip>
            <StatusChip tone="warn" dot>
              Over time
            </StatusChip>
            <StatusChip tone="bad">Eliminated</StatusChip>
            <StatusChip tone="accent">In interview</StatusChip>
            <StatusChip>Waiting</StatusChip>
            <NotMarked />
          </Box>
        </Section>

        <Section title="People">
          <Box sx={{ display: "flex", gap: 1.5 }}>
            {[
              "Aarav Sharma",
              "Meera Iyer",
              "Kabir Singh",
              "Ananya Rao",
              "Rohan Gupta",
            ].map((name) => (
              <InitialsAvatar key={name} name={name} />
            ))}
          </Box>
        </Section>

        <Section title="Keyboard hints">
          <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
            <Kbd>Enter</Kbd> save <Kbd>J</Kbd> <Kbd>K</Kbd> move
          </Box>
        </Section>

        <Section title="Cards">
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              gap: 3,
            }}
          >
            <SectionCard title="Things to do" aside="3 tasks">
              {[
                [
                  AssignmentOutlinedIcon,
                  "accent",
                  "Mark Round 2 answers",
                  "14 left",
                ],
                [
                  PhoneOutlinedIcon,
                  "warn",
                  "Tell 6 candidates their slots",
                  "Due today",
                ],
                [
                  MeetingRoomOutlinedIcon,
                  "ok",
                  "Panel B is free",
                  "Since 10:40",
                ],
              ].map(([Icon, tone, title, meta]) => (
                <Box
                  key={title}
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    gap: 1.5,
                    px: 2.5,
                    py: 1.5,
                    borderTop: `1px solid ${t.line}`,
                    "&:first-of-type": { borderTop: 0 },
                  }}
                >
                  <IconTile tone={tone}>
                    <Icon />
                  </IconTile>
                  <Box>
                    <Typography sx={{ fontWeight: 500, fontSize: 15 }}>
                      {title}
                    </Typography>
                    <Typography variant="body2" sx={{ color: t.ink3 }}>
                      {meta}
                    </Typography>
                  </Box>
                </Box>
              ))}
            </SectionCard>
            <SectionCard
              title="Marking progress"
              link={{ label: "Open marking", onClick: () => {} }}
              padded
            >
              <ProgressRow label="Round 1 · Test" value={30} max={30} />
              <ProgressRow label="Round 2 · Interview" value={16} max={30} />
            </SectionCard>
          </Box>
        </Section>

        <Section title="Messages">
          <Card sx={{ p: 2.5, display: "grid", gap: 2.5 }}>
            <LabelledDivider>Yesterday</LabelledDivider>
            <MessageGroup
              name="Meera Iyer"
              time="5:41 pm"
              messages={["LHC 101 is free."]}
            />
            <MessageGroup
              own
              name="Aarav Sharma"
              time="5:44 pm"
              messages={["Sending Gauri over."]}
            />
            <LabelledDivider>Today</LabelledDivider>
            <MessageGroup
              name="Kabir Singh"
              time="10:02 am"
              messages={[
                "Several in a row share one avatar, name and time.",
                "A long message wraps before its lines get hard to read, however wide the screen is. On a phone, the bubble leaves some room on the other side.",
              ]}
            />
            <MessageGroup
              own
              name="Aarav Sharma"
              time="10:05 am"
              messages={[
                "Your own are on the right.",
                "They wrap at the same width, and they are neutral: the accent is only for actions, links, focus and the page you're on.",
              ]}
            />
          </Card>
        </Section>

        <Section title="Selection bar">
          <SelectionBar
            count={4}
            note="Round 2 · Interview"
            onClear={() => {}}
            actions={
              <Button variant="contained" size="small">
                Move to Round 3
              </Button>
            }
          />
        </Section>
      </Box>
    </Shell>
  );
}
