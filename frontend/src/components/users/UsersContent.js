import { useState } from "react";
import { useSelector } from "react-redux";
import { InputAdornment, TextField, Typography } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import SearchIcon from "@mui/icons-material/Search";
import { PageHeader, SectionCard } from "../../design/components";
import MemberList from "./MemberList";

export default function UsersContent() {
  const t = useTheme().palette.tokens;
  const { userListData, isLoading } = useSelector((state) => state.userList);
  const [search, setSearch] = useState("");

  const members = userListData.filter((user) => user.name);
  const query = search.trim().toLowerCase();
  const shown = members.filter((member) =>
    member.name.toLowerCase().includes(query),
  );
  const loading = isLoading && members.length === 0;

  let message = null;
  if (loading) message = "Loading members…";
  else if (members.length === 0) message = "No members yet";
  else if (shown.length === 0) message = "No members match";

  return (
    <>
      <PageHeader
        title="Members"
        meta={
          loading
            ? []
            : [`${members.length} ${members.length === 1 ? "member" : "members"}`]
        }
      />
      <TextField
        size="small"
        color="secondary"
        placeholder="Search by name"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        sx={{ mb: 2, width: { xs: "100%", md: "auto" } }}
        slotProps={{
          htmlInput: { "aria-label": "Search members by name" },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" sx={{ color: t.ink3 }} />
              </InputAdornment>
            ),
          },
        }}
      />
      <SectionCard
        title="All members"
        aside={query ? `${shown.length} of ${members.length}` : undefined}
      >
        {message ? (
          <Typography
            role="status"
            sx={{ color: t.ink2, textAlign: "center", px: 2, py: 4 }}
          >
            {message}
          </Typography>
        ) : (
          <MemberList members={shown} />
        )}
      </SectionCard>
    </>
  );
}
