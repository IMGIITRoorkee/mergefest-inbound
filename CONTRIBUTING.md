# Contributing

Inbound is the app IMG's seniors run recruitment on. Think about a 4th year marking forty answer sheets the night before results, or a panel in LHC waiting for the next candidate.
It is part of MergeFest 2026 by IMG, IIT Roorkee.

## Setup

You need Git, Python 3.10 or newer and Node 24.
Check with `python --version` and `node --version`.
On Linux and macOS the command may be `python3` instead of `python`. On Ubuntu you may also need `sudo apt install python3-venv`.

Fork the repo on GitHub, then clone your fork:

```sh
git clone https://github.com/<your-username>/mergefest-inbound.git
cd mergefest-inbound
git remote add upstream https://github.com/IMGIITRoorkee/mergefest-inbound.git
```

### Backend

In one terminal:

```sh
cd backend
python -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed
python manage.py runserver
```

On Windows in PowerShell, activate with `.venv\Scripts\Activate.ps1`.
If PowerShell says running scripts is disabled, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once and try again.
In Command Prompt, activate with `.venv\Scripts\activate.bat`.

`seed` fills the database with three made-up seasons, 52 candidates and six IMG members. It should end with "Seeded 3 seasons, 52 candidates and 6 IMG members."
To start again from a clean slate, run `python manage.py seed --reset`.

Leave `runserver` running, and open <http://localhost:8000/api/dev_login/> to check it's working: you should see six names.

Activate the venv again whenever you open a new terminal in `backend/`.
Your prompt shows `(.venv)` when it's active.

You don't need Postgres, Redis or a `.env` file. The defaults use SQLite, keep websocket messages in memory and print emails in the terminal.
To change a setting, copy `backend/.env.example` to `backend/.env`.

### Frontend

In another terminal:

```sh
cd frontend
npm ci
npm run dev
```

Then open <http://localhost:3000>, click **Login With Omniport** and pick a user.
On your laptop the button goes to a list of seeded users instead of Channel i.

Log in as different years to see what each one sees:

| Who | Year | Sees |
| --- | --- | --- |
| Aarav Sharma, Meera Iyer | 4th | Everything. Also admins at <http://localhost:8000/admin/> |
| Kabir Singh, Ananya Rao | 3rd | Almost everything |
| Rohan Verma, Isha Gupta | 2nd | Seasons, panels and contact details, but no marks or questions |

To log out, open <http://localhost:8000/api/logout/>, or use a private window for a second user.

If port 3000 is taken, `npm run dev` uses the next free one and prints it. The backend only accepts logins from port 3000, so also set `FRONTEND_HOST` and `FRONTEND_ORIGINS` in `backend/.env` (see `.env.example`).

[docs/how-it-works.md](docs/how-it-works.md) explains the data model, how marks are calculated and who can do what. Read it before your first backend issue.

[docs/design](docs/design/README.md) has the redesigned screens and the rules for building them, and <http://localhost:3000/kit> shows the colours, type and building blocks. Read it before your first frontend issue.

## Checks

Run these before pushing.
CI runs the same ones on your pull request.

```sh
# in backend/, with the venv active
pytest
ruff check .
ruff format .
python manage.py makemigrations --check --dry-run

# in frontend/
npm run lint
npm test
npm run build
```

If you changed a page, the API or live updates, also run the end-to-end tests.
They start their own backend and frontend on ports 8100 and 3100 with fresh seeded data, then click through the app in Chromium:

```sh
# in frontend/, with the backend's venv active
npx playwright install chromium   # once
npm run e2e
```

If your Python is called `python3`, run `PYTHON=python3 npm run e2e`.
The tests are in `frontend/e2e/`.

`ruff format .` fixes the formatting of your files, so commit what it changes.
If you changed a model, run `python manage.py makemigrations` and commit the new migration too.

The old code has some lint problems. CI lets them stay but fails if there are more:

- `backend/pyproject.toml` lists, file by file, the ruff rules each old file still breaks.
- `npm run lint` fails if the frontend has more ESLint warnings than the `--max-warnings` number in `frontend/package.json`.

Don't edit either list or the number in your pull request, even when you fix warnings. Many people work at once, and edits to the same lines clash. Maintainers lower them after merging.

## Picking an issue

Issues are labelled [easy](https://github.com/IMGIITRoorkee/mergefest-inbound/labels/easy), [medium](https://github.com/IMGIITRoorkee/mergefest-inbound/labels/medium) and [hard](https://github.com/IMGIITRoorkee/mergefest-inbound/labels/hard).
If this is your first time here, start with an easy one.

Comment on an open issue to ask for it, and wait to be assigned before starting.
If the issue asks for a proposal, post your plan as a comment first and wait for a maintainer to agree.

Each issue ends with "Done when", what has to work before it's merged, and "Attach", what to put in the pull request to show it.

Follow the MergeFest rules at <https://mergefest.channeli.in>.

Start each issue on a new branch from an up-to-date `main`:

```sh
git checkout main
git pull upstream main
git checkout -b fix-max-marks
```

## Pull requests

- One issue per pull request, from a branch in your fork.
- The pull request must close that issue (`Closes #12`), and you must be assigned to it (CI fails without it).
- The title says what the pull request does, e.g. "Show each question's real max marks on the assessment page".
- The title becomes the commit message when merged, so leave out issue numbers and prefixes like `feat:`.
- If it isn't finished yet, open it as a draft.
- Add or update tests in `backend/tests/` when you change backend behaviour. Put new tests in a new file named after your issue, e.g. `tests/test_delete_question.py`, so they don't clash with someone else's. For a bug, write the test first and check it fails without your fix.
- If `main` moved on while you worked and GitHub says your branch has conflicts, run `git pull upstream main`, fix the files it lists, commit and push. Ask on the issue if you're stuck.
- Changes to the frontend need screenshots, before and after if you changed something that was already there. Add a screen recording if it involves anything live: the timer, the waitlist, chat.
- Changes to the backend need the output of the command or API call you changed.
- Fill in every section of the pull request template: a **Summary** that shows the change as a diff, tree or diagram, **Evidence** as a before and after, and the **Merge Danger** (can a revert undo it, and what could break).

## Review

Every pull request needs two things before it can be merged:

- **CI passes.** The `CI passed` and `Linked issue` checks must be green.
- **A maintainer approves it.** Maintainers are listed in [`.github/CODEOWNERS`](.github/CODEOWNERS) and are asked to review automatically.

Reviewers may ask for changes. Push new commits to the same branch instead of opening a new pull request, reply to every comment, and resolve a conversation only once you've dealt with it. A new push dismisses earlier approvals, so ask for a re-review when you're done. Maintainers squash-merge, so your pull request title becomes the commit message.

## Ground rules

### Candidates' data

Inbound holds real students' names, phone numbers, CGs and interview remarks when IMG uses it. None of that ever goes in this repo, an issue or a pull request:

- Use only the seeded data, or data you make up, in tests, screenshots, recordings and sample CSV files.
- Make-believe contact details use `@example.com` emails and phone numbers starting with `00000`, like `seed` does.
- Never paste a real recruitment CSV, database dump or screenshot from the real Inbound.

### Secrets

Never commit a `.env` file, a password, a Channel i client secret or any other key. CI scans every commit and fails if it finds one.
If you commit one by mistake, tell a maintainer straight away. Removing it in a later commit isn't enough, because it stays in the history.

## Reporting bugs and security issues

To report a bug, open an issue with the bug report form.

Don't open a public issue for a security problem, such as a way to see marks you shouldn't or to act as another user. Report it privately as [SECURITY.md](SECURITY.md) explains.

## AI tools

You can use AI tools, but say which ones in the pull request, and be ready to explain every line of your code.
