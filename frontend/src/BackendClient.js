import axios from "axios";
import { BACKEND_HOST } from "./constants";

axios.defaults.xsrfHeaderName = "X-CSRFTOKEN";
axios.defaults.xsrfCookieName = "csrftoken";
axios.defaults.headers.post["Content-Type"] = "multipart/form-data";

const BackendClient = axios.create({
  baseURL: BACKEND_HOST,
  withCredentials: true,
  // The backend is on another origin (another port, on a laptop), and axios only sends the CSRF token
  // there when asked. Without it Django refuses every change with 403.
  withXSRFToken: true,
});

export default BackendClient;
