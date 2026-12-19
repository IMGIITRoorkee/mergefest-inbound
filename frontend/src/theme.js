import { createTheme } from "@mui/material";
import { dark, font, light, radius, type } from "./design/tokens";

// The older screens read palette roles directly (themes[name].secondary.main and so on).
// They keep working, mapped onto the tokens, until each screen is redesigned.
function palette(mode, t) {
  return {
    mode,
    tokens: t,
    primary: { main: t.surface, contrastText: t.ink, light: t.line },
    secondary: {
      main: t.accent,
      contrastText: mode === "light" ? "#FFFFFF" : t.ground,
    },
    background: { default: t.ground, paper: t.surface },
    text: { primary: t.ink, secondary: t.ink2, disabled: t.ink3 },
    divider: t.line,
    red: { main: t.bad, contrastText: t.surface },
    green: { main: t.ok, contrastText: t.surface },
    error: { main: t.bad },
    warning: { main: t.warn },
    success: { main: t.ok },
  };
}

const themes = {
  Light: palette("light", light),
  Dark: palette("dark", dark),
};

export function buildTheme(name) {
  const p = themes[name] || themes.Light;
  const t = p.tokens;
  return createTheme({
    palette: p,
    shape: { borderRadius: radius.control },
    typography: {
      fontFamily: font,
      fontSize: 14,
      h1: type.timer,
      h2: type.pageTitle,
      h3: { fontSize: 22, fontWeight: 600, lineHeight: 1.3 },
      h4: { fontSize: 20, fontWeight: 600, lineHeight: 1.3 },
      h5: { fontSize: 18, fontWeight: 600, lineHeight: 1.35 },
      h6: type.cardTitle,
      subtitle1: { fontSize: 15, fontWeight: 500, lineHeight: 1.4 },
      subtitle2: type.label,
      body1: type.body,
      body2: { fontSize: 13, fontWeight: 400, lineHeight: 1.45 },
      caption: { fontSize: 13, lineHeight: 1.4 },
      overline: { ...type.label, textTransform: "none", letterSpacing: 0 },
      button: {
        fontSize: 14,
        fontWeight: 500,
        textTransform: "none",
        letterSpacing: 0,
      },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: {
            backgroundColor: t.ground,
            color: t.ink,
            fontVariantNumeric: "tabular-nums",
          },
          "*:focus-visible": {
            outline: `2px solid ${t.accent}`,
            outlineOffset: 2,
          },
        },
      },
      MuiButton: {
        // "primary" is the old surface role, so buttons default to the accent.
        defaultProps: { disableElevation: true, color: "secondary" },
        styleOverrides: {
          root: {
            borderRadius: radius.control,
            minHeight: 36,
            paddingInline: 14,
          },
          outlined: {
            borderColor: t.line,
            color: t.ink,
            backgroundColor: t.surface,
          },
        },
      },
      MuiPaper: {
        defaultProps: { elevation: 0 },
        styleOverrides: { root: { backgroundImage: "none" } },
      },
      MuiPopover: {
        styleOverrides: {
          paper: {
            border: `1px solid ${t.line}`,
            borderRadius: radius.control,
          },
        },
      },
      MuiMenu: {
        styleOverrides: {
          paper: {
            border: `1px solid ${t.line}`,
            borderRadius: radius.control,
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: {
            border: `1px solid ${t.line}`,
            borderRadius: radius.card,
            boxShadow: "none",
          },
        },
      },
      MuiTab: {
        styleOverrides: {
          root: {
            textTransform: "none",
            fontWeight: 500,
            fontSize: 14,
            minHeight: 40,
          },
        },
      },
      MuiChip: {
        styleOverrides: { root: { fontSize: 13, fontWeight: 500, height: 26 } },
      },
      MuiOutlinedInput: {
        styleOverrides: {
          root: {
            borderRadius: radius.control,
            backgroundColor: t.surface,
            "& .MuiOutlinedInput-notchedOutline": { borderColor: t.line },
          },
        },
      },
      MuiTooltip: {
        styleOverrides: { tooltip: { fontSize: 13 } },
      },
      MuiAvatar: {
        styleOverrides: { root: { fontSize: 13, fontWeight: 600 } },
      },
      MuiDataGrid: {
        styleOverrides: {
          root: {
            border: `1px solid ${t.line}`,
            borderRadius: radius.card,
            backgroundColor: t.surface,
            fontVariantNumeric: "tabular-nums",
          },
        },
      },
    },
  });
}

export default themes;
