// End-to-end tests: the real backend with seeded data, the built frontend, and Chromium.
// They use their own ports and database (backend/e2e.sqlite3), so your dev servers can keep running.
//
//   npm run e2e
//
// The backend runs with `python`; set PYTHON if yours is called something else, e.g. PYTHON=python3.
import { defineConfig, devices } from "@playwright/test";
import { BACKEND, FRONTEND, WEBSOCKET } from "./e2e/hosts.mjs";

const python = process.env.PYTHON || "python";
const CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.e2e.mjs",
  // One seeded database for every test, and one test changes a mark, so run them in order.
  workers: 1,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: FRONTEND,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `${python} manage.py migrate -v0 && ${python} manage.py seed --reset && ${python} manage.py runserver 8100 --noreload`,
      cwd: "../backend",
      url: `${BACKEND}api/check_login/`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        DATABASE_URL: "sqlite:///e2e.sqlite3",
        BACKEND_HOST: `${BACKEND}api/`,
        FRONTEND_HOST: FRONTEND,
        FRONTEND_ORIGINS: FRONTEND.slice(0, -1),
        DEV_LOGIN: "true",
      },
    },
    {
      command: "npx vite build && npx vite preview --port 3100 --strictPort",
      url: FRONTEND,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        VITE_BACKEND_HOST: `${BACKEND}api/`,
        VITE_FRONTEND_HOST: FRONTEND,
        VITE_WEBSOCKET_HOST: WEBSOCKET,
      },
    },
  ],
});
