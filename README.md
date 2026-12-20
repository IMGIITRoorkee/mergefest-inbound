# Inbound

IMG's recruitment manager. A season runs from the written test to the last interview. In Inbound, seniors set up its rounds, mark every candidate question by question, run interview panels from a live waitlist, and decide who goes through.

![Marks for a written test: one column per section and question, one row per candidate](docs/marks.png)

## Where it's going

IMG used Inbound for its 2023 recruitment, then it sat untouched for three years. The goal is to get it ready for IMG's next recruitment season: fix what broke, make marking fast and fair across panels, and make it something each new batch of IMG maintainers can run and extend.

Everything here runs on your laptop with made-up data. You don't need Channel i, Postgres or Redis.

## The redesign

Inbound is getting a new look, one screen at a time.

**Done:** the new sidebar (with a season picker) and a bottom bar on phones, the colours, type and spacing as tokens, a dark theme, and the building blocks every screen should use: headers, cards, status chips, the "Not marked" chip, progress bars and the selection bar. See them all at <http://localhost:3000/kit> once it's running. Every page already sits in the new sidebar, but what's inside each page still has the old look, as in the screenshots here.

**To do, as MergeFest issues:**

| Screen | Target | Issue |
| --- | --- | --- |
| Sign-in | [picture](docs/design/phone-and-sign-in.png) | [#20](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/20) (easy) |
| Home | [picture](docs/design/home.png) | [#39](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/39) (medium) |
| Interviews and the waitlist | [picture](docs/design/interviews.png) | [#40](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/40) (medium) |
| Panel room | [picture](docs/design/panel-room.png) | [#41](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/41) (medium) |
| Call list on phones | [picture](docs/design/phone-and-sign-in.png) | [#42](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/42) (medium) |
| Members | the [kit](http://localhost:3000/kit) and the rules | [#43](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/43) (medium) |
| Team chat | the [kit](http://localhost:3000/kit) and the rules | [#44](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/44) (medium) |
| Rounds and marks grid | [picture](docs/design/rounds-and-marks.png) | [#46](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/46) (hard) |
| Marking one question at a time, from the keyboard | [picture](docs/design/marking.png) | [#47](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/47) (hard) |

Alongside them: an accessibility check in CI ([#45](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/45)) and marking without seeing names ([#49](https://github.com/IMGIITRoorkee/mergefest-inbound/issues/49)). [docs/design](docs/design/README.md) has the rules every redesign follows, including the dark theme and phones.

## What it does

- **Seasons and rounds.** A season (say, Developer recruitment 2026) has rounds: a written test, interviews and a project. Each round has sections, and sections have questions.
- **Marking.** Every candidate in a round gets a row for each section and question. Marks add up to section and round totals. Each total is also normalised (a z-score), so you can compare candidates across sections that were marked differently.
- **Shortlisting.** Show the top N% by total, by a section or by a question. Then move them to the next round or eliminate them.
- **Interview panels.** Panels have members, a room and a type. A live waitlist shows who's next, and a panel page has a timer and the candidate's details.
- **Information to convey.** A list of who has to be told what ("selected for the tech interview"), and whether someone has called them yet.
- **Chat.** A live chat for everyone, plus one per panel.
- **Years.** 3rd and 4th years run the season. 1st and 2nd years see candidates' contact details so they can call them, but not marks or CGs.

![The panels page: the panels with their members and current candidate, and the waitlist](docs/panels.png)

## What's in here

```mermaid
flowchart LR
    subgraph app["Inbound runs as two apps"]
        direction LR
        FE["frontend<br/>React + Vite"] -->|"REST API (/api/)"| BE["backend<br/>Django + DRF"]
        FE <-->|"websockets (/ws/)<br/>marks, waitlist, chat"| BE
        BE --- DB[("SQLite<br/>or Postgres")]
        BE --- CL["Channel layer<br/>in memory or Redis"]
    end
    OAUTH["Channel i<br/>OAuth sign-in"] -.->|"real sign-in"| BE
    SEED["manage.py seed<br/>and dev login"] -.->|"made-up data"| DB
    style app stroke:#2f81f7,stroke-width:3px
```

| Folder | What it is |
| --- | --- |
| [`backend/`](backend) | Django 5.2, Django REST Framework and Channels. The `mainapp` app has the models, the JSON API under `/api/` and the websockets under `/ws/` |
| [`frontend/`](frontend) | React 18 with MUI 9, Redux Toolkit and RTK Query, built with Vite. [`src/design`](frontend/src/design) has the tokens and building blocks of the redesign |
| [`docs/`](docs) | [How Inbound works](docs/how-it-works.md): the data model, how marks flow, and who can do what |

## Run it

You need Python 3.10+ and Node 24. [CONTRIBUTING.md](CONTRIBUTING.md) has the full steps, including Windows.

```sh
# terminal 1
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
python manage.py migrate
python manage.py seed
python manage.py runserver

# terminal 2
cd frontend
npm ci
npm run dev
```

Open <http://localhost:3000>, click **Login With Omniport** and pick anyone from the list. The list only appears on your laptop.

![The dev login page lists six made-up IMG members from 2nd to 4th year](docs/dev-login.png)
