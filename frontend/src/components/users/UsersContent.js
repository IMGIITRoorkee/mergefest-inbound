import { useState } from "react";
import {
  Box,
  Button,
  InputAdornment,
  TextField,
  Typography,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";
import SearchIcon from "@mui/icons-material/Search";
import { PageHeader, SectionCard } from "../../design/components";
import { useGetUsersQuery } from "../../services/api";
import MemberList from "./MemberList";

export default function UsersContent() {
  const t = useTheme().palette.tokens;
  const { data, isFetching, refetch } = useGetUsersQuery();
  const [search, setSearch] = useState("");

  const members = (data || []).filter((user) => user.name);
  const query = search.trim().toLowerCase();
  const shown = members.filter((member) =>
    member.name.toLowerCase().includes(query),
  );
  // isFetching, not isLoading, so a retry after an error counts as loading too.
  const loading = !data && isFetching;
  const failed = !data && !isFetching;

  let message = null;
  if (loading) message = "Loading members…";
  else if (members.length === 0) message = "No members yet";
  else if (shown.length === 0) message = "No members match";

  return (
    <>
      <PageHeader
        title="Members"
        meta={
          data
            ? [`${members.length} ${members.length === 1 ? "member" : "members"}`]
            : []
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
        aside={data && query ? `${shown.length} of ${members.length}` : undefined}
      >
        {failed ? (
          <Box role="alert" sx={{ textAlign: "center", px: 2, py: 4 }}>
            <Typography sx={{ color: t.ink2, mb: 2 }}>
              Couldn't load the members
            </Typography>
            <Button variant="outlined" onClick={() => refetch()}>
              Retry
            </Button>
          </Box>
        ) : message ? (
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
