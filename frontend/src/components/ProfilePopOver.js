import React from "react";
import { Box, Button, Divider, Popover, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { setAnchorEl } from "../features/profilePopOverSlice";
import { changeTheme } from "../features/themeSlice";
import BackendClient from "../BackendClient";
import { InitialsAvatar, SegmentedControl } from "../design/components";

function Row({ label, value }) {
  const t = useTheme().palette.tokens;
  return (
    <Box
      sx={{ display: "flex", justifyContent: "space-between", gap: 2, py: 0.5 }}
    >
      <Typography variant="body2" sx={{ color: t.ink3 }}>
        {label}
      </Typography>
      <Typography variant="body2" noWrap>
        {value}
      </Typography>
    </Box>
  );
}

export default function ProfilePopover() {
  const t = useTheme().palette.tokens;
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const anchorEl = useSelector((state) => state.profilePopOver.anchorEl);
  const user = useSelector((state) => state.user);
  const themeName = useSelector((state) => state.theme.theme);
  const close = () => dispatch(setAnchorEl(null));

  return (
    <Popover
      open={Boolean(anchorEl)}
      anchorEl={anchorEl}
      onClose={close}
      anchorOrigin={{ vertical: "top", horizontal: "right" }}
      transformOrigin={{ vertical: "bottom", horizontal: "left" }}
    >
      <Box sx={{ width: 288, p: 2 }}>
        <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1.5 }}>
          <InitialsAvatar name={user.name} size={40} />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 600, fontSize: 15 }} noWrap>
              {user.name}
            </Typography>
            <Typography variant="body2" sx={{ color: t.ink3 }} noWrap>
              {user.email}
            </Typography>
          </Box>
        </Box>
        <Row label="Enrolment number" value={user.username} />
        <Row label="Year" value={user.year} />
        <Divider sx={{ my: 1.5 }} />
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Typography variant="body2" sx={{ color: t.ink3 }}>
            Theme
          </Typography>
          <SegmentedControl
            label="Theme"
            value={themeName}
            onChange={(name) => dispatch(changeTheme(name))}
            options={[
              { value: "Light", label: "Light" },
              { value: "Dark", label: "Dark" },
            ]}
          />
        </Box>
        <Divider sx={{ my: 1.5 }} />
        <Button
          fullWidth
          variant="outlined"
          sx={{ color: t.bad }}
          onClick={() => {
            BackendClient.get("logout/").then(() => {
              close();
              navigate("/login");
            });
          }}
        >
          Sign out
        </Button>
      </Box>
    </Popover>
  );
}
