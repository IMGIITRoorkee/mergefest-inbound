// Every request to the backend should go through here. Each endpoint says what it reads or changes,
// and RTK Query caches the result, shares it between components and refetches after a change.
//
//   const { data: seasons = [], isLoading } = useGetSeasonsQuery();
//   const [addSeason] = useAddSeasonMutation();
//
// To move a page over: add its endpoints below with the tags they provide or invalidate, use the
// generated hooks in the page, and delete the old file in src/requests and the slice it filled.
// The Home page (components/dashboard) is the worked example.
import { createApi } from "@reduxjs/toolkit/query/react";
import BackendClient from "../BackendClient";

// Uses BackendClient (axios), so requests carry the session cookie and CSRF token like the rest of the app.
async function backendQuery({ url, method = "get", data, params }) {
  try {
    const response = await BackendClient.request({ url, method, data, params });
    return { data: response.data };
  } catch (error) {
    return {
      error: {
        status: error.response ? error.response.status : "FETCH_ERROR",
        data: error.response ? error.response.data : error.message,
      },
    };
  }
}

// Wait for every write before invalidating, including when only some succeed.
function candidateBatch(method, data) {
  return {
    async queryFn(ids, _api, _options, baseQuery) {
      const results = await Promise.all(
        ids.map((id) => baseQuery({ url: `candidates/${id}/`, method, data })),
      );
      return results.find((result) => result.error) || { data: null };
    },
    invalidatesTags: (_result, _error, ids) => [
      ...ids.map((id) => ({ type: "Candidate", id })),
      { type: "Candidate", id: "LIST" },
    ],
  };
}

export const api = createApi({
  reducerPath: "api",
  baseQuery: backendQuery,
  tagTypes: [
    "Season",
    "User",
    "Question",
    "Answer",
    "Information",
    "Panel",
    "Round",
    "RoundCandidate",
    "Candidate",
    "SectionalMark",
    "PanelChat",
  ],
  endpoints: (build) => ({
    getCandidate: build.query({
      query: (id) => ({ url: `candidates/${id}/` }),
      providesTags: (result, error, id) => [{ type: "Candidate", id }],
    }),
    getRoundCandidates: build.query({
      query: ({ round, student } = {}) => ({
        url: "round_candidates/",
        params: {
          ...(round != null ? { round } : {}),
          ...(student != null ? { student } : {}),
        },
      }),
      providesTags: ["RoundCandidate"],
    }),
    getSectionalMarks: build.query({
      query: ({ round, student }) => ({
        url: "sectional_marks/",
        params: { section__round: round, student },
      }),
      providesTags: ["SectionalMark"],
    }),
    getSeasonCandidates: build.query({
      query: (season) => ({ url: "candidates/", params: { season } }),
      providesTags: (candidates = []) => [
        { type: "Candidate", id: "LIST" },
        ...candidates.map(({ id }) => ({ type: "Candidate", id })),
      ],
    }),
    updateCandidate: build.mutation({
      query: ({ id, seasonId, ...changes }) => ({
        url: `candidates/${id}/`,
        method: "patch",
        data: changes,
      }),
      async onQueryStarted(
        { seasonId, id, ...changes },
        { dispatch, queryFulfilled },
      ) {
        let saved;
        try {
          saved = (await queryFulfilled).data;
        } catch {
          return;
        }
        // Overlapping saves can lose an invalidation during a list refetch.
        dispatch(
          api.util.updateQueryData("getSeasonCandidates", seasonId, (rows) => {
            const row = rows.find((item) => item.id === id);
            if (!row) return;
            for (const key of Object.keys(changes)) {
              row[key] =
                saved && Object.prototype.hasOwnProperty.call(saved, key)
                  ? saved[key]
                  : changes[key];
            }
          }),
        );
      },
    }),
    deleteCandidates: build.mutation(candidateBatch("delete")),
    rejectCandidates: build.mutation(
      candidateBatch("patch", { is_exterminated: true }),
    ),
    uploadCandidates: build.mutation({
      query: (data) => ({
        url: "candidates/upload_data_through_file/",
        method: "post",
        data,
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : [{ type: "Candidate", id: "LIST" }],
    }),
    getSeasons: build.query({
      query: () => ({ url: "seasons/" }),
      providesTags: ["Season"],
    }),
    addSeason: build.mutation({
      query: (season) => ({ url: "seasons/", method: "post", data: season }),
      invalidatesTags: ["Season"],
    }),
    updateSeason: build.mutation({
      query: ({ id, ...changes }) => ({
        url: `seasons/${id}/`,
        method: "patch",
        data: changes,
      }),
      invalidatesTags: ["Season"],
    }),
    deleteSeason: build.mutation({
      query: (id) => ({ url: `seasons/${id}/`, method: "delete" }),
      invalidatesTags: ["Season"],
    }),
    getUsers: build.query({
      query: () => ({ url: "users/" }),
      providesTags: ["User"],
    }),
    getInformation: build.query({
      query: (seasonId) => ({ url: "info/", params: { season: seasonId } }),
      providesTags: ["Information"],
    }),
    updateInformation: build.mutation({
      query: ({ id, is_conveyed }) => ({
        url: `info/${id}/`,
        method: "patch",
        data: { is_conveyed },
      }),
      async onQueryStarted(
        { seasonId, id, is_conveyed },
        { dispatch, queryFulfilled },
      ) {
        try {
          await queryFulfilled;
        } catch {
          return;
        }
        // Overlapping saves can lose an invalidation during a list refetch.
        dispatch(
          api.util.updateQueryData("getInformation", seasonId, (rows) => {
            const row = rows.find((item) => item.id === id);
            if (row) row.is_conveyed = is_conveyed;
          }),
        );
      },
    }),
    sendInformationEmail: build.mutation({
      query: (id) => ({ url: `info/${id}/email/`, method: "post" }),
    }),
    updateRoundCandidateTime: build.mutation({
      query: ({ id, time_start }) => ({
        url: `round_candidates/${id}/`,
        method: "patch",
        data: { time_start },
      }),
      invalidatesTags: ["Information"],
    }),
    getRounds: build.query({
      query: (season) => ({ url: "rounds/", params: { season } }),
      providesTags: ["Round"],
    }),
    getAssignedQuestions: build.query({
      query: ({ season, username }) => ({
        url: `questions/get_questions_by_asignee/${season}/${username}/`,
      }),
      providesTags: ["Question"],
    }),
    // Replaces the whole rubric: its lines have to add up to the question's max marks.
    saveRubric: build.mutation({
      query: ({ question, lines }) => ({
        url: `questions/${question}/rubric/`,
        method: "put",
        data: lines,
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : ["Question", "Answer"],
    }),
    // Everyone's answers to one question, in the order they are marked. Blind rounds go by code, because row
    // ids follow the candidate list.
    getAnswers: build.query({
      query: (question) => ({
        url: `marks/get_status_by_question/${question}/`,
      }),
      transformResponse: ({ checked, unchecked }) =>
        [...checked, ...unchecked].sort((a, b) =>
          a.candidate_code
            ? a.candidate_code.localeCompare(b.candidate_code)
            : a.id - b.id,
        ),
      providesTags: ["Answer"],
    }),
    // On success, or a collision (409), puts the server's version into the list without refetching it.
    saveAnswer: build.mutation({
      query: ({ id, body }) => ({
        url: `marks/${id}/`,
        method: "patch",
        data: body,
      }),
      async onQueryStarted({ question }, { dispatch, queryFulfilled }) {
        let saved;
        try {
          saved = (await queryFulfilled).data;
        } catch ({ error }) {
          saved = error?.data?.saved;
        }
        if (saved) dispatch(putAnswer(question, saved));
      },
    }),
    // Panel room endpoints
    getPanel: build.query({
      query: (id) => ({ url: `panels/${id}/` }),
      providesTags: (result, error, id) => [{ type: "Panel", id }],
    }),
    getRound: build.query({
      query: (id) => ({ url: `rounds/${id}/` }),
      providesTags: (result, error, id) => [{ type: "Round", id }],
    }),
    getPanelChats: build.query({
      query: (panelId) => ({ url: "chats/", params: { panel: panelId } }),
      providesTags: (result, error, panelId) => [{ type: "PanelChat", id: panelId }],
    }),
    updatePanel: build.mutation({
      query: ({ id, ...changes }) => ({
        url: `panels/${id}/`,
        method: "patch",
        data: changes,
      }),
      invalidatesTags: (result, error, { id }) => [{ type: "Panel", id }],
    }),
    endInterview: build.mutation({
      query: (id) => ({
        url: `panels/${id}/end_interview/`,
        method: "post",
      }),
      invalidatesTags: (result, error, id) => [
        { type: "Panel", id },
        "RoundCandidate",
      ],
    }),
    updateRoundCandidate: build.mutation({
      query: ({ id, ...changes }) => ({
        url: `round_candidates/${id}/`,
        method: "patch",
        data: changes,
      }),
      invalidatesTags: ["RoundCandidate"],
    }),
    updateSectionalMark: build.mutation({
      query: ({ id, ...changes }) => ({
        url: `sectional_marks/${id}/`,
        method: "patch",
        data: changes,
      }),
      invalidatesTags: ["SectionalMark", "RoundCandidate"],
    }),
  }),
});

// Put a saved mark into the open list, unless the list already has a newer one.
export function putAnswer(question, saved) {
  return api.util.updateQueryData("getAnswers", question, (answers) => {
    const answer = answers.find(({ id }) => id === saved.id);
    if (!answer) return;
    if (
      answer.marked_at &&
      new Date(saved.marked_at) < new Date(answer.marked_at)
    )
      return;
    for (const field of [
      "marks",
      "comment",
      "rubric_marks",
      "marked_by",
      "marked_at",
    ]) {
      answer[field] = saved[field];
    }
  });
}

export const {
  useGetCandidateQuery,
  useGetRoundCandidatesQuery,
  useGetSectionalMarksQuery,
  useGetSeasonCandidatesQuery,
  useUpdateCandidateMutation,
  useDeleteCandidatesMutation,
  useRejectCandidatesMutation,
  useUploadCandidatesMutation,
  useGetSeasonsQuery,
  useAddSeasonMutation,
  useUpdateSeasonMutation,
  useDeleteSeasonMutation,
  useGetUsersQuery,
  useGetInformationQuery,
  useUpdateInformationMutation,
  useSendInformationEmailMutation,
  useUpdateRoundCandidateTimeMutation,
  useGetRoundsQuery,
  useGetAssignedQuestionsQuery,
  useSaveRubricMutation,
  useGetAnswersQuery,
  useSaveAnswerMutation,
  useGetPanelQuery,
  useGetRoundQuery,
  useLazyGetRoundCandidatesQuery,
  useGetPanelChatsQuery,
  useUpdatePanelMutation,
  useEndInterviewMutation,
  useUpdateRoundCandidateMutation,
  useUpdateSectionalMarkMutation,
} = api;
