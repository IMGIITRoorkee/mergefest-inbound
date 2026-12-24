# How Inbound works

## The data model

All the models are in [`backend/mainapp/models/`](../backend/mainapp/models), one per file.

```mermaid
erDiagram
    Season ||--o{ Round : has
    Round ||--o{ Section : has
    Section ||--o{ Question : has
    Season ||--o{ Candidate : "applied to"
    Candidate ||--o{ Round_Info : "is in round"
    Round ||--o{ Round_Info : ""
    Candidate ||--o{ Sectional_Marks : ""
    Section ||--o{ Sectional_Marks : ""
    Candidate ||--o{ Question_Status : ""
    Question ||--o{ Question_Status : ""
    Question ||--o{ RubricLine : "marked on"
    RubricLine ||--o{ RubricMark : ""
    Question_Status ||--o{ RubricMark : ""
    Season ||--o{ Interview_Panel : has
    Interview_Panel }o--o{ User : members
    Round_Info }o--o| Interview_Panel : "interviewed by"
    Candidate ||--o{ Waitlist : "waiting for"
    Candidate ||--o{ InfoToConvey : "to be told"
    User ||--o{ Chats : sends
```

| Model | What one row is |
| --- | --- |
| `User` | An IMG member. Comes from Channel i on first login. `year` decides what they can do |
| `Season` | One recruitment drive, e.g. "Developer recruitment 2026" (`season_type` is developer or designer) |
| `Round` | A step of the season: test (`T`), tech interview (`IT`), HR interview (`IH`) or project (`P`) |
| `Section`, `Question` | What a round is marked on. Questions have assignees, the members who mark them |
| `Candidate` | A student who applied. `is_exterminated` means they're out |
| `Round_Info` | A candidate in a round: total marks, normalised marks, remarks, panel, project link |
| `Sectional_Marks`, `Question_Status` | A candidate's marks for one section or question |
| `RubricLine`, `RubricMark` | One line of a question's rubric, and an answer's marks for it |
| `Interview_Panel` | A room with members, and who they're interviewing right now |
| `Waitlist` | Candidates waiting for a panel in a round |
| `InfoToConvey` | Something a candidate has to be told, and whether they have been |
| `Chats` | A chat message, for everyone (`panel` empty) or for one panel |

## How marks flow

When a candidate is added to a round (`POST /api/round_candidates/` or `multiple_create/`), `create_empty_marks()` creates one `Sectional_Marks` row per section and one `Question_Status` row per question, all empty (`NULL`). Adding a section or question later adds rows for everyone already in the round.
A candidate has only one row per section and per question, so nothing is counted twice. The database enforces it, and saving a second one through the API gives a 400.

Section totals, round totals and their z-scores are worked out in one place: `recalculate(round)` in [`backend/mainapp/marks.py`](../backend/mainapp/marks.py).
It runs in one transaction and takes a handful of queries however big the round is.
Every request that changes marks calls it: changing a question's marks (`PATCH /api/marks/<id>/`) or a section's marks, adding or removing a question, section or candidate, and moving candidates between rounds.
Reading marks never writes to the database.

- A section with questions adds up its questions. A section without questions (interviews, projects) keeps the marks typed into it.
- A round adds up its sections.
- Unmarked is `NULL` everywhere, never 0. Totals skip unmarked answers, and if nothing is marked, the total is `NULL` too.
- Normalised marks are z-scores: (marks − mean) ÷ standard deviation, among the candidates who have marks. Unmarked candidates have none.

The shortlisting table comes from `GET /api/round_candidates/get_marks_by_round/<round>/?percent=50&filter-field=total_marks`. Its columns come from `GET /api/sections/get_section_groups/<round>/`.

### Marking one answer

`PATCH /api/marks/<id>/` saves one answer, in [`backend/mainapp/marking.py`](../backend/mainapp/marking.py). It takes `comment` and either `marks` or `rubric_marks: [{line, marks}]`.

- Marks are whole numbers from 0 to the question's max marks. Anything else gets 400 with the reason.
- A rubric is optional. Its lines must add up to the question's max marks, so `PUT /api/questions/<id>/rubric/` replaces all of them together. With a rubric, the answer's marks are the sum of its lines. Typing a total instead (in the marks grid) clears the lines.
- Each save records `marked_by` and `marked_at`. Send the `marked_at` you started from as `expected_marked_at`, and if someone changed the answer since, you get 409 with their version in `saved` and nothing is overwritten.

## Marking without names

A 4th year can hide the names in a test round while it's marked (`PATCH /api/rounds/<id>/` with `blind_marking`). Each candidate in the round then has a random code like `T-482`, saved as `Round_Info.blind_code`. Codes never change once given, and each round has its own.

While it's on:

- A response with the round's marks has `candidate_code` and no name or candidate id. A response with a name has none of the round's marks. Every serializer asks `is_blind(round)` in `permissions.py`.
- Asking for one candidate's marks (`?student=`) leaves the round out, and its rows are sorted by code, because the candidates' order would give the codes away.
- Its candidates can't be moved to another round.

`GET /api/rounds/<id>/blind_codes/` is for writing codes on answer sheets, and is the only response with codes and names together, even after names are shown. Whoever downloads it shouldn't mark that round. This keeps names out of sight. It doesn't stop a 4th year who goes looking, in `/admin/` for example.

## Who can do what

All the rules are in [`backend/mainapp/permissions.py`](../backend/mainapp/permissions.py) and depend only on `User.year`.
[`backend/tests/test_permissions.py`](../backend/tests/test_permissions.py) checks every cell of this table.

| | 1st and 2nd years | 3rd years | 4th years |
| --- | --- | --- | --- |
| Seasons, rounds, panels, candidates, round results | Read | Read and change | Read and change |
| Candidates' contact details | Yes, to call them | Yes | Yes |
| CGs | No | Yes | Yes |
| Sections and questions | No | Read and change | Read and change |
| Marks and totals | No | Only seasons at least two years old | Yes |
| Marking a round without names, and its code list | No | No | Yes |
| Waitlist, information to convey, chat | Read and change | Read and change | Read and change |

- Detail requests check the existing object's permissions through `get_object()`. Mark creates apply the same check to every proposed row before saving. A mark's question or section and candidate are fixed once it is created.
- Totals and z-scores (`_marks_obtained`, `normalized_marks`) are read-only for everyone. Only `mainapp/marks.py` changes them.
- Where a user can't see marks, round results leave the marks out, and the marks table is empty.

Users can't be changed through the API. They come from Channel i, or from `manage.py seed` on your laptop.

## Fetching data

New code fetches through RTK Query in [`frontend/src/services/api.js`](../frontend/src/services/api.js). Each endpoint lists the tags it provides or invalidates, so a change (adding a season, say) refetches every list that shows it, and two components asking for the same thing share one request. The Home page and the sidebar's season picker are the worked example: see `components/dashboard/` and its test, `SeasonCards.test.js`.

The Marking page (`components/assessment/`) uses it too. A mark shows as saved while the request is on its way, and `useMarkSaver.js` keeps it in `localStorage` until the server has it, so a failed save can be retried, and is sent again after a reload.

The other pages still use the older pattern: a function in `src/requests/` that fetches with `BackendClient` and stores the result in a slice in `src/features/`. Each page is its own issue to move over; when you move one, delete the request file and the slice it filled once nothing else uses them.

## Live updates

The frontend opens websockets to `/ws/`, routed in [`backend/Inbound/asgi.py`](../backend/Inbound/asgi.py):

| Path | Used for |
| --- | --- |
| `/ws/anchor` | Tells the season page that marks changed |
| `/ws/panelws/` | Tells the panels pages that a panel changed |
| `/ws/marking/<question>/` | Who is marking which answer of a question, and each mark as it's saved. Only for members who can see the season's marks |
| `/ws/chat/<room>/` | Chat. Room `0` is everyone, otherwise a panel's id |

In the frontend, every component listens through one hook, `useSocket(channel, onMessage)` in [`frontend/src/hooks/useSocket.js`](../frontend/src/hooks/useSocket.js). It opens the socket when the component mounts, closes it when the component unmounts, and returns a `send` function. The channel names and functions that read each kind of message are in [`socketEvents.js`](../frontend/src/hooks/socketEvents.js). Never call `new WebSocket` in a component.

Only logged-in users can connect. On your laptop, messages go through an in-memory channel layer inside `runserver`. On a server with more than one process, set `REDIS_URL`.

On the marking channel, each marker's page says which answer it has open every 20 seconds, and `useMarkingRoom.js` forgets anyone it hasn't heard from for 45. The server keeps no list, so a closed laptop can't leave an answer locked. Messages carry the mark row's id and never the candidate. If two people do save the same answer, `expected_marked_at` catches it (see [Marking one answer](#marking-one-answer)).

## Logging in

In production, **Login With Omniport** goes through Channel i OAuth (`/api/send_token_request/` → Channel i → `/api/get_oauth_token/`). Only people with IMG's Maintainer role get in.

On your laptop, `DEV_LOGIN` is on, and the same button goes to `/api/dev_login/` instead, where you pick a seeded user. `DEV_LOGIN` can't be turned on when `PRODUCTION` is on.
