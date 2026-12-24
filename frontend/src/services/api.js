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
  tagTypes: ["Season", "Information"],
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
    getInformation: build.query({
      query: (seasonId) => ({ url: "info/", params: { season: seasonId } }),
      providesTags: ["Information"],
    }),
    updateInformation: build.mutation({
      query: ({ id, ...changes }) => ({
        url: `info/${id}/`,
        method: "patch",
        data: changes,
      }),
      invalidatesTags: ["Information"],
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
  }),
});

export const {
  useGetSeasonsQuery,
  useAddSeasonMutation,
  useUpdateSeasonMutation,
  useDeleteSeasonMutation,
  useGetInformationQuery,
  useUpdateInformationMutation,
  useSendInformationEmailMutation,
  useUpdateRoundCandidateTimeMutation,
} = api;
