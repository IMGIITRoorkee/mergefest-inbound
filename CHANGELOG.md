# Changelog

## 0.1.0 (unreleased)

Inbound as IMG last used it in 2023, set up to run on a laptop for MergeFest 2026.

- One repo for the backend and frontend, with fresh history. No keys or passwords from the old repos are in it.
- Runs with no setup: SQLite, an in-memory channel layer and emails printed to the terminal. Postgres, Redis, SMTP and Channel i are turned on from the environment (`backend/.env.example`).
- `manage.py seed` makes three made-up seasons, and `/api/dev_login/` logs you in as any seeded user while `DEV_LOGIN` is on. `DEV_LOGIN` can't be on in production.
- Django 4.1 to 5.2, Channels 3 to 4, and current versions of the other backend packages.
- Websockets accept logged-in users only, and a chat message's sender is whoever is logged in, not whoever the message says.
- Users can no longer be changed through the API, so nobody can edit their own year.
- A season's default year is the current year, not the year the server started.
- The frontend reads the backend's address from `VITE_*` variables (`frontend/.env.example`), and builds again (it imported a `WEBSOCKET_HOST` that no longer existed).
- The frontend runs on Vite instead of Create React App, which is no longer maintained: `npm run dev` starts it, and `npm test` runs its tests with Vitest. ESLint keeps Create React App's rules, so the warnings are the same.
- MUI 5 to 9 and MUI X DataGrid 5 to 9. Grids save edits through `processRowUpdate` and read the new selection shape, with helpers in `frontend/src/components/grid.js`.
- Removed the unused `socket.io-client`, `ws`, `react-use-websocket`, `websocket` and `web-vitals` packages.
- RTK Query for fetching data, in `frontend/src/services/api.js`. The Home page and the sidebar load and change seasons through it.
- Live updates go through one `useSocket` hook, which closes its socket when you leave the page. Pages used to open a new socket on every render and never close them. The panel room's chat and panel updates work again: their addresses were wrong.
- The backend no longer prints debug output, including candidates' CSV rows and Channel i user data. It logs through Django's `LOGGING` instead (`LOG_LEVEL` in `backend/.env.example`), and ruff's `T20` rule stops new `print()` calls.
- Marking an answer no longer fails with a server error when other answers in its section are unmarked. Unmarked means NULL everywhere: totals skip unmarked answers, and a section or round with nothing marked has no total or z-score instead of 0.
- Totals and z-scores are worked out in one place, `mainapp/marks.py`, in one transaction. Marking one answer takes 9 queries instead of about 200, and reading the marks table no longer writes to the database. Deleting a question, adding a candidate and typing marks into an interview section now update the totals straight away.
- One permission model in `mainapp/permissions.py`, tested year by year for every endpoint. 1st and 2nd years can no longer change round results or candidates, 3rd years can no longer change this season's marks, nobody can set totals or z-scores directly, and logged-out requests get 403 instead of a server error. The marks list (`/api/marks/`) works again.
- A new look to build the redesign on: colours, type and spacing as tokens in `frontend/src/design`, a MUI theme made from them with light and dark versions, the Inter font in place of Roboto, and building blocks for headers, cards, status chips, progress bars and the selection bar. `/kit` shows all of them, and `docs/design` has the target screens.
- A new sidebar with a season picker, grouped links and your profile, and a bottom bar on phones. The theme switch moved into the profile menu.
- A 4th year can hide names while a test round is marked. Markers see a random code for each candidate, and the API sends no name or candidate id with that round's marks.
- A new Marking page: one question at a time, from the keyboard, with rubrics and comments. Two people can mark the same question and see where the other is. If both save the same answer, the second one chooses which mark to keep. Marks above a question's max are refused.
- A new team chat: messages grouped by sender and day, your own on the right, and the box to write in always on screen. It stays at the newest message unless you've scrolled up, and then a "New messages" button takes you there. A message that can't be sent stays in the box.
- Tests, CI, ruff, a contributing guide and docs.
