const ROLES = {
  1: "Webmaster",
  2: "Project associate",
  3: "Project leader",
  4: "Coordinator",
};

// Shown for the year and the role when we don't know the year.
const UNKNOWN = "—";

export function roleName(year) {
  if (!year) return UNKNOWN;
  return ROLES[year] || "Emeritus coordinator";
}

export function yearName(year) {
  if (!year) return UNKNOWN;
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[year] || "th";
  return `${year}${suffix} year`;
}
