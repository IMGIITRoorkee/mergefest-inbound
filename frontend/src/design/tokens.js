// The design tokens. Change a colour, size or radius here, never in a component.
// Contrast: ink-2 on surface is 7.5:1 and ink-3 is 5.4:1, so both pass WCAG AA for body text.

export const light = {
  ground: "#F5F6F8", // page background
  surface: "#FFFFFF", // cards, tables, inputs
  ink: "#15171C", // headings, values, main text
  ink2: "#4F5563", // secondary text
  ink3: "#646B78", // labels and meta
  line: "#E6E8EC", // card borders, dividers
  accent: "#2350D8", // the one accent: main buttons, links, focus, the active page
  accentSoft: "#EBF0FC",
  ok: "#17663B", // marked, free, told
  okSoft: "#E7F4EC",
  warn: "#8A5200", // not marked, over time, to call
  warnSoft: "#FDF2DF",
  bad: "#A8231B", // eliminated, errors
  badSoft: "#FCEBE9",
  inverse: "#15171C", // the floating selection bar
};

export const dark = {
  ground: "#111318",
  surface: "#1A1D23",
  ink: "#F1F2F4",
  ink2: "#B9BEC8",
  ink3: "#9DA3AE",
  line: "#2B2F37",
  accent: "#8AA6FF",
  accentSoft: "#1F2A47",
  ok: "#7FD3A0",
  okSoft: "#163323",
  warn: "#F2BF6C",
  warnSoft: "#3A2B12",
  bad: "#F4978F",
  badSoft: "#3D1C1A",
  inverse: "#2E333D",
};

export const font =
  '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

// Size / weight. 13 px is the smallest text anywhere.
export const type = {
  timer: { fontSize: 30, fontWeight: 600, lineHeight: 1.2 },
  pageTitle: { fontSize: 26, fontWeight: 600, lineHeight: 1.25 },
  cardTitle: { fontSize: 16, fontWeight: 600, lineHeight: 1.4 },
  body: { fontSize: 14, fontWeight: 400, lineHeight: 1.5 },
  label: { fontSize: 13, fontWeight: 500, lineHeight: 1.4 },
};

// Spacing steps, in px: 4, 8, 12, 16, 20, 24, 32. Cards sit 24 apart with 20 inside.
export const space = { cardGap: 24, cardPadding: 20 };

export const radius = { card: 12, control: 8 };

export const sidebarWidth = 248;

// Chat messages: short enough lines to read on a wide screen, and room beside them on a phone.
export const messageWidth = "min(80%, 60ch)";

// Fixed widths keep the checkbox and candidate aligned while marks scroll.
export const marksGrid = {
  checkbox: 44,
  name: 152,
  compactName: 124,
  score: 90,
  row: 48,
  header: 56,
  group: 36,
  height: 690,
  divider: 2,
};
