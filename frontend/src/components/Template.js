// The app shell: the sidebar on laptops, a bottom bar on phones. Every signed-in page renders inside it.
import { useEffect, useMemo } from "react";
import { Link as RouterLink, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  BottomNavigation,
  BottomNavigationAction,
  Box,
  ButtonBase,
  Menu,
  MenuItem,
  Paper,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useState } from "react";
import HomeOutlinedIcon from "@mui/icons-material/HomeOutlined";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutlineOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import MeetingRoomOutlinedIcon from "@mui/icons-material/MeetingRoomOutlined";
import PhoneOutlinedIcon from "@mui/icons-material/PhoneOutlined";
import BadgeOutlinedIcon from "@mui/icons-material/BadgeOutlined";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import KeyboardTabIcon from "@mui/icons-material/KeyboardTab";
import ProfilePopover from "./ProfilePopOver";
import { setAnchorEl } from "../features/profilePopOverSlice";
import { useGetSeasonsQuery } from "../services/api";
import { InitialsAvatar } from "../design/components";
import { radius, sidebarWidth } from "../design/tokens";

const SEASON_KEY = "inbound.season";

// `season: true` items open the current season's page.
const GROUPS = [
  {
    label: "Recruitment",
    items: [
      {
        label: "Home",
        icon: HomeOutlinedIcon,
        to: "/dashboard",
        paths: ["/", "/dashboard"],
      },
      {
        label: "Candidates",
        icon: PeopleOutlineIcon,
        season: true,
        paths: ["/student/"],
      },
      {
        label: "Rounds and marks",
        icon: TableChartOutlinedIcon,
        season: true,
        paths: ["/season"],
      },
      {
        label: "Marking",
        icon: EditOutlinedIcon,
        to: "/assessment",
        paths: ["/assessment"],
      },
      {
        label: "Interviews",
        icon: MeetingRoomOutlinedIcon,
        to: "/panels",
        paths: ["/panels", "/panel/"],
      },
      {
        label: "Call list",
        icon: PhoneOutlinedIcon,
        to: "/information",
        paths: ["/information"],
      },
    ],
  },
  {
    label: "Team",
    items: [
      {
        label: "Members",
        icon: BadgeOutlinedIcon,
        to: "/users",
        paths: ["/users"],
      },
      {
        label: "Chat",
        icon: ChatBubbleOutlineIcon,
        to: "/chat",
        paths: ["/chat"],
      },
    ],
  },
];

const PHONE_TABS = [
  {
    label: "Home",
    icon: HomeOutlinedIcon,
    to: "/dashboard",
    paths: ["/", "/dashboard"],
  },
  {
    label: "Calls",
    icon: PhoneOutlinedIcon,
    to: "/information",
    paths: ["/information"],
  },
  {
    label: "Panels",
    icon: MeetingRoomOutlinedIcon,
    to: "/panels",
    paths: ["/panels", "/panel/"],
  },
  { label: "Chat", icon: ChatBubbleOutlineIcon, to: "/chat", paths: ["/chat"] },
];

function isActive(item, pathname) {
  return item.paths.some((path) =>
    path === "/" ? pathname === "/" : pathname.startsWith(path),
  );
}

function yearLabel(year) {
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[year] || "th";
  return year ? `${year}${suffix} year, IMG` : "IMG";
}

// The season the season-wide links open: the one in the URL, else the last one picked, else the newest.
export function useCurrentSeason() {
  const { data: seasons = [] } = useGetSeasonsQuery();
  const location = useLocation();
  const fromUrl = new URLSearchParams(location.search).get("sid");

  useEffect(() => {
    if (fromUrl) localStorage.setItem(SEASON_KEY, fromUrl);
  }, [fromUrl]);

  const id = fromUrl || localStorage.getItem(SEASON_KEY);
  const current = useMemo(() => {
    const byId = seasons.find((season) => String(season.id) === String(id));
    if (byId) return byId;
    return [...seasons].sort((a, b) => b.session - a.session || b.id - a.id)[0];
  }, [seasons, id]);
  return { seasons, current };
}

function SeasonPicker({ seasons, current }) {
  const t = useTheme().palette.tokens;
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [anchor, setAnchor] = useState(null);
  return (
    <>
      <ButtonBase
        onClick={(event) => setAnchor(event.currentTarget)}
        aria-haspopup="menu"
        sx={{
          width: "100%",
          justifyContent: "space-between",
          textAlign: "left",
          px: 1.5,
          py: 1.25,
          border: `1px solid ${t.line}`,
          borderRadius: `${radius.control}px`,
          backgroundColor: t.surface,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" sx={{ color: t.ink3 }}>
            Season
          </Typography>
          <Typography noWrap sx={{ fontSize: 14, fontWeight: 500 }}>
            {current ? current.name : "No seasons yet"}
          </Typography>
        </Box>
        <ExpandMoreIcon sx={{ color: t.ink3 }} />
      </ButtonBase>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
      >
        {seasons.map((season) => (
          <MenuItem
            key={season.id}
            selected={current && season.id === current.id}
            onClick={() => {
              setAnchor(null);
              localStorage.setItem(SEASON_KEY, season.id);
              // Marking has its own page for each season; everywhere else, open the season.
              const page = pathname === "/assessment" ? pathname : "/season";
              navigate(`${page}?sid=${season.id}`);
            }}
          >
            {season.name}
          </MenuItem>
        ))}
      </Menu>
    </>
  );
}

function NavItem({ item, to, active }) {
  const t = useTheme().palette.tokens;
  const Icon = item.icon;
  return (
    <ButtonBase
      component={RouterLink}
      to={to}
      aria-current={active ? "page" : undefined}
      sx={{
        width: "100%",
        justifyContent: "flex-start",
        gap: 1.5,
        px: 1.25,
        height: 42,
        borderRadius: `${radius.control}px`,
        color: active ? t.accent : t.ink,
        backgroundColor: active ? t.accentSoft : "transparent",
        fontSize: 15,
        fontWeight: 500,
        "&:hover": { backgroundColor: active ? t.accentSoft : t.line },
      }}
    >
      <Icon sx={{ fontSize: 20, color: active ? t.accent : t.ink2 }} />
      {item.label}
    </ButtonBase>
  );
}

function Sidebar() {
  const t = useTheme().palette.tokens;
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const user = useSelector((state) => state.user);
  const { seasons, current } = useCurrentSeason();
  const seasonLink = current ? `/season?sid=${current.id}` : "/dashboard";

  return (
    <Box
      component="nav"
      aria-label="Main"
      sx={{
        width: sidebarWidth,
        flexShrink: 0,
        position: "sticky",
        top: 0,
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        px: 2,
        pt: 2.5,
        borderRight: `1px solid ${t.line}`,
        backgroundColor: t.ground,
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.25,
          px: 0.5,
          mb: 2.5,
        }}
      >
        <Box
          sx={{
            width: 32,
            height: 32,
            borderRadius: "8px",
            display: "grid",
            placeItems: "center",
            backgroundColor: t.ink,
          }}
        >
          <KeyboardTabIcon sx={{ fontSize: 18, color: t.surface }} />
        </Box>
        <Typography sx={{ fontSize: 20, fontWeight: 600 }}>Inbound</Typography>
      </Box>

      <SeasonPicker seasons={seasons} current={current} />

      <Box sx={{ flex: 1, overflowY: "auto", mt: 2 }}>
        {GROUPS.map((group) => (
          <Box key={group.label} sx={{ mt: 2 }}>
            <Typography
              variant="subtitle2"
              sx={{ color: t.ink3, px: 1.25, mb: 0.75 }}
            >
              {group.label}
            </Typography>
            {group.items.map((item) => (
              <NavItem
                key={item.label}
                item={item}
                to={item.season ? seasonLink : item.to}
                active={isActive(item, pathname)}
              />
            ))}
          </Box>
        ))}
      </Box>

      <ButtonBase
        aria-label="Your profile, theme and sign out"
        onClick={(event) => dispatch(setAnchorEl(event.currentTarget))}
        sx={{
          justifyContent: "flex-start",
          textAlign: "left",
          gap: 1.25,
          mx: -1,
          px: 1,
          py: 1.5,
          borderTop: `1px solid ${t.line}`,
          borderRadius: `${radius.control}px`,
          "&:hover": { backgroundColor: t.line },
        }}
      >
        <InitialsAvatar name={user.name} size={36} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography noWrap sx={{ fontSize: 15, fontWeight: 500 }}>
            {user.name || "Not signed in"}
          </Typography>
          <Typography variant="body2" sx={{ color: t.ink3 }}>
            {yearLabel(user.year)}
          </Typography>
        </Box>
        <ChevronRightIcon fontSize="small" sx={{ color: t.ink2 }} />
      </ButtonBase>
    </Box>
  );
}

function PhoneTabs() {
  const t = useTheme().palette.tokens;
  const { pathname } = useLocation();
  const active = PHONE_TABS.findIndex((tab) => isActive(tab, pathname));
  return (
    <Paper
      component="nav"
      aria-label="Main"
      square
      sx={{
        position: "fixed",
        left: 0,
        right: 0,
        bottom: 0,
        borderTop: `1px solid ${t.line}`,
        zIndex: 10,
      }}
    >
      <BottomNavigation
        showLabels
        value={active === -1 ? false : active}
        sx={{ height: 64 }}
      >
        {PHONE_TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <BottomNavigationAction
              key={tab.label}
              label={tab.label}
              icon={<Icon />}
              component={RouterLink}
              to={tab.to}
              sx={{
                color: t.ink2,
                "&.Mui-selected": { color: t.accent },
                "& .MuiBottomNavigationAction-label": { fontSize: 13 },
              }}
            />
          );
        })}
      </BottomNavigation>
    </Paper>
  );
}

// `fill` makes the page exactly as tall as the screen, for pages that scroll inside themselves (chat).
export default function Shell({ content, children, fill = false }) {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down("md"));
  return (
    <Box
      sx={{
        display: "flex",
        minHeight: "100vh",
        backgroundColor: theme.palette.tokens.ground,
      }}
    >
      {!phone && <Sidebar />}
      <Box
        component="main"
        sx={{
          flex: 1,
          minWidth: 0,
          px: { xs: 2, md: 5 },
          pt: { xs: 2.5, md: 4 },
          pb: { xs: 11, md: 4 },
          ...(fill && {
            height: "100dvh",
            display: "flex",
            flexDirection: "column",
          }),
        }}
      >
        {content ?? children}
      </Box>
      {phone && <PhoneTabs />}
      <ProfilePopover />
    </Box>
  );
}
