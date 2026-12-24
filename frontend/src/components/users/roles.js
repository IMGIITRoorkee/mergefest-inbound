const ROLES = {
  1: "Webmaster",
  2: "Project associate",
  3: "Project leader",
  4: "Coordinator",
};

export function roleName(year) {
  return ROLES[year] || "Emeritus coordinator";
}

export function yearName(year) {
  if (!year) return "";
  const suffix = { 1: "st", 2: "nd", 3: "rd" }[year] || "th";
  return `${year}${suffix} year`;
}
