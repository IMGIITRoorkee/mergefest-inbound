// The members: a table on laptops, a single-column list on phones.
import {
  Box,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { InitialsAvatar } from "../../design/components";
import { space } from "../../design/tokens";
import { roleName, yearName } from "./roles";

const gutter = space.cardPadding / 8; // the theme's spacing step is 8

function PhoneList({ members }) {
  const t = useTheme().palette.tokens;
  return (
    <Box component="ul" sx={{ listStyle: "none", m: 0, p: 0 }}>
      {members.map((member) => (
        <Box
          component="li"
          key={member.username}
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            px: gutter,
            py: 1.5,
            borderTop: 1,
            borderColor: t.line,
            "&:first-of-type": { borderTop: 0 },
          }}
        >
          <InitialsAvatar name={member.name} />
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ overflowWrap: "anywhere" }}>
              {member.name}
            </Typography>
            <Typography variant="body2" sx={{ color: t.ink3 }}>
              {member.year
                ? `${yearName(member.year)} · ${roleName(member.year)}`
                : yearName(member.year)}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}

function MemberTable({ members }) {
  const t = useTheme().palette.tokens;
  return (
    <Table
      aria-label="Members"
      sx={{
        "& .MuiTableCell-root": {
          px: gutter,
          py: 1.5,
          borderColor: t.line,
          typography: "body1",
          color: t.ink2,
        },
        "& .MuiTableCell-head": {
          py: 1,
          typography: "subtitle2",
          color: t.ink3,
        },
        "& tbody tr:last-of-type .MuiTableCell-root": { borderBottom: 0 },
      }}
    >
      <TableHead>
        <TableRow>
          <TableCell>Name</TableCell>
          <TableCell>Year</TableCell>
          <TableCell>Role</TableCell>
          <TableCell>Email</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {members.map((member) => (
          <TableRow key={member.username}>
            <TableCell>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5 }}>
                <InitialsAvatar name={member.name} />
                <Typography variant="subtitle1" sx={{ color: t.ink }}>
                  {member.name}
                </Typography>
              </Box>
            </TableCell>
            <TableCell>{yearName(member.year)}</TableCell>
            <TableCell>{roleName(member.year)}</TableCell>
            <TableCell sx={{ overflowWrap: "anywhere" }}>
              {member.email ? (
                <Link
                  href={`mailto:${member.email}`}
                  underline="hover"
                  sx={{ color: t.ink2 }}
                >
                  {member.email}
                </Link>
              ) : (
                "—"
              )}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export default function MemberList({ members }) {
  const phone = useMediaQuery(useTheme().breakpoints.down("md"));
  return phone ? (
    <PhoneList members={members} />
  ) : (
    <MemberTable members={members} />
  );
}
