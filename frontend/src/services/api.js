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
    const response = await BackendClient.request({
      url,
      method,
      data,
      params,
      withXSRFToken: true,
    });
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

export const api = createApi({
  reducerPath: "api",
  baseQuery: backendQuery,
  tagTypes: [
    "Season",
    "Question",
    "Answer",
    "Panel",
    "Round",
    "RoundCandidate",
    "Candidate",
    "SectionalMark",
    "Project",
    "PanelChat",
  ],
  endpoints: (build) => ({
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
    getCandidate: build.query({
      query: (id) => ({ url: `candidates/${id}/` }),
      providesTags: (result, error, id) => [{ type: "Candidate", id }],
    }),
    getSectionalMarks: build.query({
      query: ({ round, student }) => ({
        url: "sectional_marks/",
        params: { section__round: round, student },
      }),
      providesTags: ["SectionalMark"],
    }),
    getProjectsByRound: build.query({
      query: (roundId) => ({
        url: `round_candidates/get_projects_by_round/${roundId}/`,
      }),
      providesTags: (result, error, roundId) => [{ type: "Project", id: roundId }],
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
  useGetSeasonsQuery,
  useAddSeasonMutation,
  useUpdateSeasonMutation,
  useDeleteSeasonMutation,
  useGetRoundsQuery,
  useGetAssignedQuestionsQuery,
  useSaveRubricMutation,
  useGetAnswersQuery,
  useSaveAnswerMutation,
  useGetPanelQuery,
  useGetRoundQuery,
  useGetRoundCandidatesQuery,
  useGetCandidateQuery,
  useGetSectionalMarksQuery,
  useGetProjectsByRoundQuery,
  useGetPanelChatsQuery,
  useUpdatePanelMutation,
  useEndInterviewMutation,
  useUpdateRoundCandidateMutation,
  useUpdateSectionalMarkMutation,
} = api;
