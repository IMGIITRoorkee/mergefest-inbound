import { createSlice } from "@reduxjs/toolkit";

export const chatSlice = createSlice({
  name: "chat",
  initialState: {
    chatData: [],
  },
  reducers: {
    setChatData: (state, action) => {
      state.chatData = action.payload;
    },
    // Newest first, the order the API sends them in.
    addChat: (state, action) => {
      state.chatData.unshift(action.payload);
    },
  },
});

export const { setChatData, addChat } = chatSlice.actions;
export default chatSlice.reducer;
