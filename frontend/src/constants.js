// Set these in frontend/.env.local to point at a different backend (see .env.example).
// All three end in a slash.
export const BACKEND_HOST =
  process.env.REACT_APP_BACKEND_HOST || "http://localhost:8000/api/";
export const FRONTEND_HOST =
  process.env.REACT_APP_FRONTEND_HOST || "http://localhost:3000/";
export const WEBSOCKET_HOST =
  process.env.REACT_APP_WEBSOCKET_HOST || "ws://localhost:8000/ws/";
